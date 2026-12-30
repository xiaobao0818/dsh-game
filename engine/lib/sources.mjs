/* =========================================================================
 * sources.mjs —— 资料导入：一句话 / Markdown / TXT / JSON / CSV / 图片
 *                 DOCX / PDF / XLSX 由 Harness 抽取后交给同一套来源索引
 *
 * 产出 design/sources.json：
 *  - 原始文件复制到 design/sources/raw/（保留原始字节与 sha256）
 *  - 每个来源有稳定 ID（SRC-001…）、类型、标题、提取状态、原文定位块
 *  - 提取失败/需要 Harness 时保留具体文件名与原因，不伪造内容
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const SOURCES_SCHEMA = 1;
const RAW_DIR = path.join('design', 'sources', 'raw');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const extOf = (f) => path.extname(f).toLowerCase();
const baseOf = (f) => path.basename(f);

/* ------------------------------ 文本提取 ------------------------------ */
function extractMarkdown(text, relName) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let heading = '';
  let buf = [];
  let startLine = 0;
  const flush = () => {
    const t = buf.join('\n').trim();
    if (t) blocks.push({ locator: { kind: 'section', title: heading || relName, fromLine: startLine + 1, toLine: startLine + buf.length }, text: t });
    buf = [];
  };
  lines.forEach((line, i) => {
    if (/^#{1,6}\s+/.test(line)) {
      flush();
      heading = line.replace(/^#{1,6}\s+/, '').trim();
      startLine = i;
      buf.push(line);
    } else {
      if (!buf.length) startLine = i;
      buf.push(line);
    }
  });
  flush();
  const tables = [];
  const split = line => line.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim());
  for (let i=0;i<lines.length-1;i++) {
    const header=split(lines[i]);
    if (!header.some(h=>/^(关卡|关|level|id)$/i.test(h)) || header.some(h=>/要求|优先级|需求|priority/i.test(h))) continue;
    if (!lines[i].includes('|') || !split(lines[i+1]).every(c=>/^:?-{2,}:?$/.test(c))) continue;
    const table={header,rows:[],firstRow:i+3};
    for(let k=i+2;k<lines.length && lines[k].includes('|');k++) table.rows.push(split(lines[k]));
    tables.push(table);
  }
  if(tables.length>1) return {status:'failed',reason:'一份文档有多张关卡表，请合并',blocks};
  return { status:'ok',blocks,table:tables[0] };
}

function extractText(text, relName) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let buf = [];
  let start = 0;
  const flush = () => {
    const t = buf.join('\n').trim();
    if (t) blocks.push({ locator: { kind: 'line', fromLine: start + 1, toLine: start + buf.length }, text: t });
    buf = [];
  };
  lines.forEach((line, i) => {
    if (!line.trim()) { flush(); start = i + 1; }
    else { if (!buf.length) start = i; buf.push(line); }
  });
  flush();
  return { status: 'ok', blocks };
}

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c === '\r') { /* skip */ }
    else cell += c;
  }
  if (quoted) throw new Error('CSV 引号未闭合');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => String(v).trim() !== ''));
}

function extractCsv(text, relName) {
  const rows = parseCsv(text);
  if (!rows.length) return { status: 'failed', reason: 'CSV 为空', blocks: [] };
  const header = rows[0].map((h) => String(h).trim());
  const blocks = rows.slice(1).map((r, i) => {
    const obj = {};
    header.forEach((h, j) => { obj[h || ('col' + (j + 1))] = String(r[j] == null ? '' : r[j]).trim(); });
    return { locator: { kind: 'row', row: i + 2, cells: header.map((h, j) => colName(j) + (i + 2)) }, text: JSON.stringify(obj, null, 0), data: obj };
  });
  return { status: 'ok', blocks, table: { header, rows: rows.slice(1) } };
}
function colName(i) { let s = ''; i += 1; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; }

function extractJson(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return { status: 'failed', reason: 'JSON 解析失败：' + e.message, blocks: [] }; }
  const blocks = [];
  const walk = (v, ptr, depth) => {
    if (depth > 2) return;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [k, val] of Object.entries(v)) {
        if (val && typeof val === 'object') walk(val, ptr + '/' + k, depth + 1);
        else blocks.push({ locator: { kind: 'json-pointer', pointer: ptr + '/' + k }, text: `${k}: ${JSON.stringify(val)}`, key: k, value: val });
      }
    } else if (Array.isArray(v)) {
      v.slice(0, 30).forEach((val, i) => {
        if (val && typeof val === 'object') walk(val, ptr + '/' + i, depth + 1);
        else blocks.push({ locator: { kind: 'json-pointer', pointer: ptr + '/' + i }, text: JSON.stringify(val) });
      });
    }
  };
  walk(obj, '', 0);
  return { status: 'ok', blocks, data: obj };
}

export function imageSize(buf) {
  // PNG
  if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), format: 'png' };
  // JPEG：扫描 SOF 段
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5), format: 'jpeg' };
      }
      i += 2 + len;
    }
    return { width: null, height: null, format: 'jpeg' };
  }
  return { width: null, height: null, format: 'unknown' };
}

function extractImage(buf, relName) {
  const size = imageSize(buf);
  return {
    status: 'partial',
    reason: '图片只索引元数据与用途；图中的文字/数值需要人工或 Harness 识别后写入规格',
    blocks: [{ locator: { kind: 'image', file: relName, width: size.width, height: size.height, format: size.format }, text: `图片 ${relName}（${size.width || '?'}×${size.height || '?'}，${size.format}）` }],
    image: { ...size, bytes: buf.length },
  };
}

/** Harness 侧抽取结果旁车：<file>.extracted.json → { status, blocks:[{locator,text}], reason } */
function readSidecar(absPath) {
  const side = absPath + '.extracted.json';
  if (!fs.existsSync(side)) return null;
  try {
    const j = JSON.parse(fs.readFileSync(side, 'utf8'));
    if (!j || !Array.isArray(j.blocks)) return null;
    return { status: j.status || 'ok', reason: j.reason || '', blocks: j.blocks, by: j.by || 'harness', tool: j.tool || null };
  } catch (e) { return null; }
}

/* ------------------------------ 主入口 ------------------------------ */
/**
 * 导入资料并写出 design/sources.json。
 * files: 文件路径数组（可为相对工程目录的路径）
 * 返回 sources 对象（也写入 design/sources.json）
 */
export function importSources({ dir, files = [], brief = '', notes = '', runId = null, copyRaw = true }) {
  const projectDir = path.resolve(dir);
  const rawDir = path.join(projectDir, RAW_DIR);
  fs.mkdirSync(rawDir, { recursive: true });
  const items = [];
  const warnings = [];
  let n = 0;
  const push = (item) => { n++; item.id = 'SRC-' + String(n).padStart(3, '0'); items.push(item); return item; };

  if (brief && String(brief).trim()) {
    push({
      id: null, kind: 'brief', title: '一句话需求', path: null, bytes: Buffer.byteLength(String(brief)), sha256: sha256(Buffer.from(String(brief))),
      importedAt: new Date().toISOString(), originalPath: null,
      extraction: { status: 'ok', blocks: [{ locator: { kind: 'user-input', field: 'brief' }, text: String(brief).trim() }] },
    });
  }
  if (notes && String(notes).trim()) {
    push({
      id: null, kind: 'notes', title: '用户补充说明', path: null, bytes: Buffer.byteLength(String(notes)), sha256: sha256(Buffer.from(String(notes))),
      importedAt: new Date().toISOString(), originalPath: null,
      extraction: { status: 'ok', blocks: [{ locator: { kind: 'user-input', field: 'notes' }, text: String(notes).trim() }] },
    });
  }

  for (const f of files) {
    const abs = path.isAbsolute(f) ? f : path.resolve(projectDir, f);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) { warnings.push('文件不存在，已跳过：' + f); continue; }
    const buf = fs.readFileSync(abs);
    const ext = extOf(abs);
    const relStored = path.posix.join(RAW_DIR.split(path.sep).join('/'), baseOf(abs));
    let storedPath = relStored;
    if (copyRaw) {
      let dest = path.join(rawDir, baseOf(abs));
      // 同名不同内容 → 加序号，避免覆盖
      let k = 1;
      while (fs.existsSync(dest)) {
        const old = fs.readFileSync(dest);
        if (sha256(old) === sha256(buf)) break;
        dest = path.join(rawDir, path.basename(abs, ext) + '-' + (++k) + ext);
      }
      fs.writeFileSync(dest, buf);
      storedPath = path.relative(projectDir, dest).split(path.sep).join('/');
    }
    const item = {
      id: null, kind: null, title: baseOf(abs), path: storedPath, originalPath: abs,
      bytes: buf.length, sha256: sha256(buf), importedAt: new Date().toISOString(),
      extraction: { status: 'failed', reason: '未识别的文件类型', blocks: [] },
    };
    const side = readSidecar(abs);
    try {
      if (side && ['.docx', '.pdf', '.xlsx', '.xls', '.pptx'].includes(ext)) {
        item.kind = ext.slice(1);
        item.extraction = { status: side.status, reason: side.reason, blocks: side.blocks, by: side.by, tool: side.tool };
      } else if (ext === '.md' || ext === '.markdown') {
        item.kind = 'markdown'; item.extraction = extractMarkdown(buf.toString('utf8'), baseOf(abs));
      } else if (ext === '.txt') {
        item.kind = 'text'; item.extraction = extractText(buf.toString('utf8'), baseOf(abs));
      } else if (ext === '.json') {
        item.kind = 'json'; item.extraction = extractJson(buf.toString('utf8'));
      } else if (ext === '.csv') {
        item.kind = 'csv'; item.extraction = extractCsv(buf.toString('utf8'), baseOf(abs));
        if (item.extraction.status === 'ok') item.extraction.locators = item.extraction.blocks.length;
      } else if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
        item.kind = 'image'; item.extraction = extractImage(buf, baseOf(abs));
      } else if (['.docx', '.pdf', '.xlsx', '.xls', '.pptx'].includes(ext)) {
        item.kind = ext.slice(1);
        item.extraction = { status: 'harness-required', reason: '引擎不解析 ' + ext.toUpperCase() + '；需要 Harness 用解析工具抽取为 ' + baseOf(abs) + '.extracted.json（保留段落/页码/单元格）', blocks: [] };
      } else {
        item.extraction = { status: 'failed', reason: '不支持的文件类型：' + (ext || '(无扩展名)'), blocks: [] };
      }
    } catch (e) {
      item.extraction = { status: 'failed', reason: '读取失败：' + (e && e.message || e), blocks: [] };
    }
    item.extraction.locatorCount = item.extraction.blocks.length;
    push(item);
  }

  const sources = {
    schemaVersion: SOURCES_SCHEMA, createdAt: new Date().toISOString(), runId,
    projectDir, brief: String(brief || '').trim(), notes: String(notes || '').trim(),
    items, warnings,
    summary: {
      total: items.length,
      byKind: items.reduce((m, it) => ((m[it.kind] = (m[it.kind] || 0) + 1), m), {}),
      byStatus: items.reduce((m, it) => ((m[it.extraction.status] = (m[it.extraction.status] || 0) + 1), m), {}),
      failed: items.filter((it) => it.extraction.status === 'failed').map((it) => ({ id: it.id, title: it.title, reason: it.extraction.reason })),
      harnessRequired: items.filter((it) => it.extraction.status === 'harness-required').map((it) => ({ id: it.id, title: it.title, reason: it.extraction.reason })),
    },
  };
  fs.mkdirSync(path.join(projectDir, 'design'), { recursive: true });
  fs.writeFileSync(path.join(projectDir, 'design', 'sources.json'), JSON.stringify(sources, null, 2) + '\n');
  return sources;
}

/** 读取已导入的资料索引 */
export function loadSources(projectDir) {
  try { return JSON.parse(fs.readFileSync(path.join(projectDir, 'design', 'sources.json'), 'utf8')); } catch (e) { return null; }
}

/** 在来源里按关键词找一段文本（供规格生成定位） */
export function findText(sources, re) {
  if (!sources) return null;
  for (const it of sources.items || []) {
    for (const b of (it.extraction && it.extraction.blocks) || []) {
      if (re.test(b.text || '')) return { srcId: it.id, locator: b.locator, text: b.text };
    }
  }
  return null;
}

/** 汇总所有 markdown/表格里的需求表（列名含 编号/要求/优先级） */
export function extractRequirementTables(sources) {
  const out = [];
  if (!sources) return out;
  for (const it of sources.items || []) {
    if (it.kind !== 'markdown') continue;
    const blocks = (it.extraction && it.extraction.blocks) || [];
    for (const b of blocks) {
      const rows = parseMarkdownTable(b.text);
      if (!rows.length) continue;
      const header = rows[0].map((h) => String(h).trim());
      const hasId = header.some((h) => /编号|ID|需求/i.test(h));
      const hasReq = header.some((h) => /要求|描述|规则|内容/i.test(h));
      if (!hasId || !hasReq) continue;
      for (const r of rows.slice(1)) {
        const obj = {};
        header.forEach((h, i) => { obj[h] = String(r[i] == null ? '' : r[i]).trim(); });
        out.push({ srcId: it.id, locator: b.locator, row: obj, header });
      }
    }
  }
  return out;
}

export function parseMarkdownTable(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => /^\s*\|.*\|\s*$/.test(l));
  if (lines.length < 3) return [];
  const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((s) => s.trim());
  const header = cells(lines[0]);
  if (!/^[\s:-]+$/.test(lines[1].replace(/\|/g, ''))) return [];
  const rows = [header];
  for (const line of lines.slice(2)) rows.push(cells(line));
  return rows;
}
