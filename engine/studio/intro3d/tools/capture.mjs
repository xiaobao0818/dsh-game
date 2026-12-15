// Headless-Chrome screenshot helper (CDP, software WebGL).
// Usage: node tools/capture.mjs <url> <out.png> [width] [height] [waitMs] [dpr]
//   e.g. node tools/capture.mjs 'file:///.../intro3d/index.html?shot=1&stage=blockout' /tmp/blockout.png 1280 720 5000
// For live iframe stills use `?still=1&t=2.2` (deterministic frame, HUD visible).
// For clean art stills use `?shot=1&t=2.2&stage=final|lighting|wireframe|blockout` (HUD hidden).
// For the cover: node tools/capture.mjs "file:///.../intro3d/cover.html?lang=zh" docs/preview3d.zh.webp 1280 720 3000
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const url = process.argv[2]; const out = process.argv[3] || '/tmp/xb3d-shot.png';
const W = +(process.argv[4] || 1280), H = +(process.argv[5] || 720), waitMs = +(process.argv[6] || 5000);
const DPR = +(process.argv[7] || 1);
const port = 9333 + Math.floor(Math.random() * 200);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/xb3d-capture-${port}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/json`); const j = await r.json(); target = j.find((t) => t.type === 'page'); if (target) break; } catch (e) {} await sleep(150); }
if (!target) { console.error('no Chrome page target'); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { console.error('[exception]', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 2000)); } });
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await new Promise((r) => ws.addEventListener('open', r));
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
await send('Page.navigate', { url });
await sleep(waitMs);
const shot = await send('Page.captureScreenshot', { format: 'png' });
if (shot.result?.data) { fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64')); console.log('wrote', out, fs.statSync(out).size); } else { console.error('no screenshot', JSON.stringify(shot).slice(0, 300)); process.exitCode = 1; }
ws.close(); chrome.kill(); await sleep(200); process.exit(process.exitCode || 0);
