/* =========================================================================
 * engine/studio/chrome.mjs —— 无头 Chrome / CDP 小工具（预览捕获、视频录制复用）
 * 仅用 Node 内置能力 + 系统 Chrome；找不到 Chrome 时返回 envMissing。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const CHROME_CANDIDATES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);

export function findChrome() {
  return CHROME_CANDIDATES.find((p) => { try { return fs.existsSync(p); } catch (e) { return false; } }) || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class HeadlessChrome {
  constructor({ width = 1280, height = 720, chrome = '', args = [] } = {}) {
    this.width = width; this.height = height; this.chrome = chrome || findChrome(); this.extraArgs = args;
    this.proc = null; this.ws = null; this.userData = null; this.id = 0; this.cbs = new Map(); this.closed = false;
  }
  async launch() {
    if (!this.chrome) throw Object.assign(new Error('未找到 Chrome/Chromium（可用 CHROME 环境变量指定）'), { envMissing: 'chrome' });
    this.userData = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'xb-chrome-'));
    this.proc = spawn(this.chrome, [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${this.userData}`,
      `--window-size=${this.width},${this.height}`, '--hide-scrollbars', '--mute-audio',
      '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      ...this.extraArgs, 'about:blank',
    ], { stdio: 'ignore' });
    const portFile = path.join(this.userData, 'DevToolsActivePort');
    let target = null, devPort = 0;
    for (let i = 0; i < 160; i++) {
      try {
        if (!devPort) { const lines = fs.readFileSync(portFile, 'utf8').trim().split('\n'); devPort = parseInt(lines[0], 10) || 0; }
        if (devPort) { const list = await (await fetch(`http://127.0.0.1:${devPort}/json/list`)).json(); target = list.find((t) => t.type === 'page'); if (target) break; }
      } catch (e) { /* retry */ }
      await sleep(120);
    }
    if (!target) { await this.close(); throw Object.assign(new Error('无头 Chrome CDP 未就绪'), { envMissing: 'cdp' }); }
    this.ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      let d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (d.id && this.cbs.has(d.id)) { this.cbs.get(d.id)(d); this.cbs.delete(d.id); }
    };
    await this.send('Runtime.enable'); await this.send('Page.enable');
    await this.send('Emulation.setDeviceMetricsOverride', { width: this.width, height: this.height, deviceScaleFactor: 1, mobile: this.width < this.height });
    return this;
  }
  send(method, params = {}) {
    return new Promise((res, rej) => {
      if (!this.ws || this.closed) return rej(new Error('Chrome 连接已关闭'));
      const i = ++this.id;
      const timer = setTimeout(() => { this.cbs.delete(i); rej(new Error('CDP 超时：' + method)); }, 30000);
      this.cbs.set(i, (d) => { clearTimeout(timer); res(d); });
      this.ws.send(JSON.stringify({ id: i, method, params }));
    });
  }
  async navigate(url, { waitMs = 400 } = {}) {
    await this.send('Page.navigate', { url });
    await sleep(waitMs);
  }
  async evalJS(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const ex = r.result && r.result.exceptionDetails;
    if (ex) throw new Error('页面脚本异常：' + ((ex.exception && ex.exception.description) || ex.text || 'unknown'));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async waitFor(expression, { timeoutMs = 20000, intervalMs = 200 } = {}) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try { const v = await this.evalJS(expression); if (v) return v; } catch (e) { /* retry */ }
      await sleep(intervalMs);
    }
    return null;
  }
  async screenshot(filePath) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(r.result.data, 'base64');
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, buf);
    return { file: filePath, bytes: buf.length };
  }
  async close() {
    if (this.closed) return;
    this.closed = true;
    try { if (this.ws) this.ws.close(); } catch (e) { /* ignore */ }
    try { if (this.proc) this.proc.kill('SIGKILL'); } catch (e) { /* ignore */ }
    await sleep(120);
    try { if (this.userData) fs.rmSync(this.userData, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}
