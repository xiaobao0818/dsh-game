/* =========================================================================
 * run.mjs —— 运行上下文：唯一 runId / 独立暂存目录 / 互斥锁 / 原子发布 / 历史留存
 *
 * 设计目标（M1）：
 *  - 每次 CLI 调用都有唯一 runId，证据（日志、报告、构建产物）先写到
 *    <project>/delivery/runs/<runId>/ 下，只有本次流程成功才发布到用户可见路径。
 *  - 失败时用户可见产物保持原样（可回退），失败原因写进 delivery/latest-run.json。
 *  - 同一工程的写操作互斥；进程被强杀留下的锁可按 pid 存活与超时回收。
 *  - 发布是「先归档旧产物 → 再 rename 新产物」的原子替换，归档可按 runId 回退。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const RUNS_DIR = path.join('delivery', 'runs');
export const KEEP_RUNS = 12;
export const KEEP_ARCHIVES = 6;
export const LOCK_FILE = '.dsh-run.lock';
export const LOCK_STALE_MS = 2 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');

export function newRunId(date = new Date()) {
  const ts = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${ts}-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
}

export function sha256File(file) {
  try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); } catch (e) { return null; }
}
export function sha256Text(text) { return crypto.createHash('sha256').update(String(text)).digest('hex'); }

export function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
export function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }

export class BusyError extends Error {
  constructor(message, detail) { super(message); this.name = 'BusyError'; this.code = 'E_BUSY'; this.detail = detail; }
}

/** 进程是否仍存活（跨平台，仅用于回收过期锁） */
export function pidAlive(pid) {
  if (!pid || !Number.isFinite(pid)) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e && e.code === 'EPERM'; }
}

/**
 * 工程级互斥锁。返回 release 函数（幂等）。
 * 进程崩溃后：进程退出后回收，活跃的长任务保留写锁。
 */
export function acquireLock(dir, { runId = newRunId(), now = Date.now(), staleMs = LOCK_STALE_MS } = {}) {
  const root = path.resolve(dir);
  const file = path.join(root, LOCK_FILE);
  fs.mkdirSync(root, { recursive: true });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const fd = fs.openSync(file, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, runId, startedAt: new Date(now).toISOString(), cwd: process.cwd() }));
      fs.closeSync(fd);
      let released = false;
      return {
        file, runId,
        release() {
          if (released) return; released = true;
          try {
            const cur = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (cur && cur.runId === runId) fs.unlinkSync(file);
          } catch (e) { /* 已被别人回收 */ }
        },
      };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let info = null;
      try { info = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { info = null; }
      // An exclusive creator may still be writing the JSON.
      if (!info) {
        let stat;
        try { stat = fs.statSync(file); } catch { continue; }
        if (now - stat.mtimeMs < Math.min(staleMs, 30000)) throw new BusyError('工程正在加锁', { dir:root,lockFile:file });
      }
      const age = info && info.startedAt ? now - Date.parse(info.startedAt) : Infinity;
      const alive = info ? pidAlive(info.pid) : false;
      if (!info || !alive) {
        try { fs.unlinkSync(file); } catch (err) { /* 竞争回收 */ }
        continue;
      }
      throw new BusyError(
        `工程正在被另一个本次运行占用：pid=${info.pid} runId=${info.runId || '?'}（${Math.round(age / 1000)}s 前开始）`,
        { dir: root, holder: info, lockFile: file },
      );
    }
  }
  throw new BusyError('无法获取工程写锁（多次回收过期锁失败）', { dir: root, lockFile: file });
}

/** 运行上下文：证据先落盘到本 run 独立目录 */
export class Run {
  constructor({ dir, command, engine = 'html', argv = [], publishRoot = null }) {
    this.dir = path.resolve(dir);
    this.id = newRunId();
    this.command = command;
    this.engine = engine;
    this.argv = argv.map(String);
    this.startedAt = new Date().toISOString();
    this.root = path.join(this.dir, RUNS_DIR, this.id);
    this.staging = path.join(this.root, 'staging');
    this.logDir = path.join(this.root, 'logs');
    this.evidenceDir = path.join(this.root, 'evidence');
    this.publishRoot = publishRoot ? path.resolve(publishRoot) : this.dir;
    for (const d of [this.staging, this.logDir, this.evidenceDir]) fs.mkdirSync(d, { recursive: true });
    this.status = 'running';
    this.artifacts = [];
    this.replaced = [];
  }
  rel(p) { return path.relative(this.dir, p).split(path.sep).join('/'); }
  log(name, text) {
    fs.mkdirSync(this.logDir, { recursive: true });
    const file = path.join(this.logDir, name);
    fs.appendFileSync(file, String(text).replace(/\s+$/, '') + '\n');
    return file;
  }
  writeJson(name, obj) {
    const file = path.join(this.root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
    return file;
  }
  readJson(file, fallback = null) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
  }
  /** 记录「本次没有覆盖、用户可见的旧产物」——失败时明确它是否还能用 */
  noteExisting(target) {
    if (!isFile(target) && !isDir(target)) return null;
    const info = { path: this.rel(target), exists: true, mtime: fs.statSync(target).mtime.toISOString() };
    if (isFile(target)) { info.bytes = fs.statSync(target).size; info.sha256 = sha256File(target); }
    return info;
  }
  /**
   * 原子发布：把 staging 里的条目移动到工程内目标路径。
   * 旧目标先归档到 delivery/archive/<runId>/，失败可回退。
   * entries: [{ from, to, type: 'file'|'dir' }]
   */
  publish(entries) {
    const archiveRoot = path.join(this.dir, 'delivery', 'archive', this.id);
    const done = [], changed = [], seen = new Set();
    const ops = entries.map(({from,to,type}) => {
      from = path.resolve(from); to = path.resolve(to);
      if (!fs.existsSync(from)) throw new Error('暂存条目不存在 ' + this.rel(from));
      if (!to.startsWith(this.dir + path.sep) || seen.has(to)) throw new Error('非法或重复发布路径 ' + to);
      seen.add(to);
      const keep = fs.existsSync(to) ? path.join(archiveRoot, path.relative(this.dir,to)) : null;
      if (keep && fs.existsSync(keep)) throw new Error('归档路径已存在 ' + keep);
      return {from,to,keep,type:type || (isDir(from) ? 'dir' : 'file')};
    });
    try {
      for (const op of ops) {
        const {from,to,keep,type} = op;
        fs.mkdirSync(path.dirname(to),{recursive:true});
        if (keep) {
          fs.mkdirSync(path.dirname(keep),{recursive:true});
          fs.renameSync(to,keep);
        }
        changed.push(op);
        fs.renameSync(from,to);
        op.installed = true;
        done.push({path:this.rel(to),type});
      }
    } catch (err) {
      const failures = [];
      for (const {to,keep,from,installed} of changed.reverse()) {
        try {
          if (installed) fs.renameSync(to,from);
          if (keep) fs.renameSync(keep,to);
        } catch (rollback) { failures.push(rollback.message); }
      }
      if (failures.length) err.message += '，请核对归档 ' + archiveRoot + ' ' + failures.join(' / ');
      throw err;
    }
    for (const {to,keep} of ops) if (keep) this.replaced.push({path:this.rel(to),archivedAt:keep,archivedTo:this.rel(keep)});
    this.artifacts.push(...done);
    return done;
  }
  finish(status, extra = {}) {
    this.status = status;
    this.endedAt = new Date().toISOString();
    const record = {
      runId: this.id, command: this.command, engine: this.engine, argv: this.argv,
      dir: this.dir, startedAt: this.startedAt, endedAt: this.endedAt, status,
      node: process.version, platform: process.platform, arch: process.arch,
      artifacts: this.artifacts, replaced: this.replaced, ...extra,
    };
    this.writeJson('run.json', record);
    writeLatestRun(this.dir, record);
    pruneRuns(this.dir);
    return record;
  }
}

/** 读取 delivery/latest-run.json（不存在返回 null） */
export function readLatestRun(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'delivery', 'latest-run.json'), 'utf8')); } catch (e) { return null; }
}

/** 原子写 delivery/latest-run.json */
export function writeLatestRun(dir, record) {
  const file = path.join(dir, 'delivery', 'latest-run.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

/** 保留最近 N 次 run 与归档，避免仓库膨胀 */
export function pruneRuns(dir, { keepRuns = KEEP_RUNS, keepArchives = KEEP_ARCHIVES } = {}) {
  const list = (sub) => {
    const d = path.join(dir, sub);
    if (!isDir(d)) return [];
    return fs.readdirSync(d).filter((n) => isDir(path.join(d, n))).sort();
  };
  for (const [sub, keep] of [[RUNS_DIR, keepRuns], [path.join('delivery', 'archive'), keepArchives]]) {
    const items = list(sub);
    for (const old of items.slice(0, Math.max(0, items.length - keep))) {
      try { fs.rmSync(path.join(dir, sub, old), { recursive: true, force: true }); } catch (e) { /* 非致命 */ }
    }
  }
}

/** 子进程执行：统一超时 / 启动失败 / 日志落盘 */
export async function runProcess(cmd, args, { cwd, env, timeout = 300000, logFile = null } = {}) {
  const { spawn } = await import('node:child_process');
  const started = Date.now();
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { cwd, env: env ? { ...process.env, ...env } : process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      resolve({ code: -2, stdout: '', stderr: String(e && e.message || e), spawnError: true, ms: 0, timedOut: false });
      return;
    }
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGKILL'); } catch (e) { /* ignore */ }
    }, timeout);
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ code: -2, stdout: out, stderr: err + '\n' + String(e && e.message || e), spawnError: true, ms: Date.now() - started, timedOut });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (logFile) {
        try {
          fs.mkdirSync(path.dirname(logFile), { recursive: true });
          fs.writeFileSync(logFile, `$ ${cmd} ${args.join(' ')}\n# exit=${code} timeout=${timedOut} ms=${Date.now() - started}\n\n[stdout]\n${out}\n[stderr]\n${err}\n`);
        } catch (e) { /* 日志失败不影响结果 */ }
      }
      resolve({ code, stdout: out, stderr: err, spawnError: false, ms: Date.now() - started, timedOut, logFile });
    });
  });
}

/** 结构化错误回执 */
export function errorReceipt(error, extra = {}) {
  const code = (error && error.code) || 'E_FAIL';
  return {
    ok: false,
    error: { code, message: String((error && error.message) || error), ...(error && error.detail ? { detail: error.detail } : {}) },
    delivery: { status: 'fail', missing: [], failures: [{ code, message: String((error && error.message) || error) }] },
    ...extra,
  };
}
