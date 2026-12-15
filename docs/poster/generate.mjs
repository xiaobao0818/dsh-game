#!/usr/bin/env node
/**
 * 小宝游戏引擎 · DSH 插件介绍主视觉生成器（v2.3）
 * ------------------------------------------------------------------
 * 用代码生成 640×300 的插件详情「功能讲解图」：一张图讲清
 *   一句话/资料 → 完整游戏 → 实时预览 → 选区直改 → 5 角色 AI 引导 → 视频审片 → 24 门禁
 * 由 HTML + CSS + 内联 SVG 组成画面，Chrome headless 截图（2× = 1280×600），cwebp 输出 WebP。
 *
 *   node docs/poster/generate.mjs            # 生成 docs/preview.{zh,en}.webp
 *   node docs/poster/generate.mjs --large    # 额外生成 3× 大图（给 README / 文档）
 *   node docs/poster/generate.mjs --keep     # 保留中间 HTML / PNG 到 docs/poster/build/
 *
 * 依赖：Google Chrome（或 CHROME 环境变量）、cwebp（或 cwebp 不可用时保留 PNG）。
 * 想改画面：改 COPY（文案）或 buildHtml()（结构/样式），重跑即可。无需设计软件。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, '..');
const BUILD = path.join(HERE, 'build');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CWEBP = process.env.CWEBP || 'cwebp';
const args = new Set(process.argv.slice(2));

/* ------------------------------- 文案（只放极短标签） ------------------------------- */
const COPY = {
  zh: {
    title: '小宝游戏引擎',
    tagline: '顶栏「游戏」→ 星夜工作台 · 一句话，造出一个完整游戏',
    meta: ['自动验收 9/9', 'DSH PLUGIN', 'v2.3'],
    briefLabel: '一句话 <i>/</i> 一份资料',
    briefQuote: '做一个塔防，<br>30 关，手机横屏',
    files: ['MD', 'CSV', 'XLSX', 'PDF', 'IMG'],
    live: '实时预览',
    hud: 'Cocos 3.8 · 第 5 关 · 60 FPS',
    pick: '选关',
    play: '开始游戏',
    sel: '选区 → AI 直接改',
    ok: '自动验收 9/9',
    dirTitle: 'AI 开发引导',
    dirSub: '5 角色评审 × 制作人综合',
    roles: ['关', '数', '玩', '美', 'QA'],
    roleNames: ['关卡与玩法', '系统与数值', '玩家体验', '美术与 UI', 'QA 与风险'],
    opts: ['冻结三处规格口径', '补齐结算与引导', '重排 3–8 关曲线'],
    filmA: '演示视频',
    filmB: 'AI 审片 38',
    feats: [
      ['一句话生成', '或资料 · 双运行时', 'bolt'],
      ['实时预览选区', '点选 · 框选 · 命中', 'target'],
      ['AI 直接改', '改源码 · 验收 · 回滚', 'wand'],
      ['AI 开发引导', '5 角色 · 可执行方案', 'sparkles'],
      ['视频审片', '录制 · 评分 · 建议', 'film'],
      ['24 道门禁', 'HTML5 · Cocos 3.8', 'shield'],
    ],
    watermark: 'XIAOBAO GAME ENGINE',
    producer: '+ 制作人',
    topPick: '★ 首选',
  },
  en: {
    title: 'Xiaobao Game Engine',
    tagline: 'Top bar “Game” → Starry Studio · whole playable games from one sentence',
    meta: ['9/9 auto-verified', 'DSH PLUGIN', 'v2.3'],
    briefLabel: 'One sentence <i>/</i> docs',
    briefQuote: 'Make a tower defense,<br>30 levels, mobile',
    files: ['MD', 'CSV', 'XLSX', 'PDF', 'IMG'],
    live: 'Live preview',
    hud: 'Cocos 3.8 · Lv 5 · 60 FPS',
    pick: 'Levels',
    play: 'Start game',
    sel: 'Select → AI direct edit',
    ok: '9/9 auto-verified',
    dirTitle: 'AI Director',
    dirSub: '5 roles × producer synthesis',
    roles: ['LV', 'SYS', 'PLY', 'ART', 'QA'],
    roleNames: ['Levels & play', 'Systems & balance', 'Player experience', 'Art & UI', 'QA & release'],
    opts: ['Freeze the spec', 'Fix results + guide', 'Re-balance Lv 3–8'],
    filmA: 'Demo video',
    filmB: 'AI review 38',
    feats: [
      ['Brief → Game', 'or docs · 2 runtimes', 'bolt'],
      ['Live preview', 'click · drag · select', 'target'],
      ['AI direct edit', 'edit→verify→rollback', 'wand'],
      ['AI Director', '5 roles · real plans', 'sparkles'],
      ['Video review', 'record · score · fix', 'film'],
      ['24 gates', 'HTML5 · Cocos 3.8', 'shield'],
    ],
    watermark: 'XIAOBAO GAME ENGINE',
    producer: '+ producer',
    topPick: '★ top pick',
  },
};

/* ------------------------------- 小图标（24 网格线性） ------------------------------- */
const IC = {
  bolt: '<path d="M13.2 2.4 5 13.3h5.4L9.2 21.6 18 10.5h-5.6l.8-8.1Z"/>',
  target: '<circle cx="12" cy="12" r="6.2"/><path d="M12 2.6v4M12 17.4v4M2.6 12h4M17.4 12h4"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  wand: '<path d="M4 20 15.4 8.6"/><path d="m15 5 .9 2.1L18 8l-2.1.9L15 11l-.9-2.1L12 8l2.1-.9L15 5Z"/><path d="m19.3 12.4.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z"/><path d="m8.6 4 .5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5.5-1.2Z"/>',
  sparkles: '<path d="M11 3.4 12.9 8l4.7 1.9-4.7 1.9L11 16.4l-1.9-4.6L4.4 9.9 9.1 8 11 3.4Z"/><path d="m18.4 14 .9 2.2 2.1.9-2.1.9-.9 2.2-.9-2.2-2.1-.9 2.1-.9.9-2.2Z"/><path d="m4.9 16 .45 1.1 1.1.45-1.1.45L4.9 19.1l-.45-1.1-1.1-.45 1.1-.45L4.9 16Z"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M3 15h18M8 5v14M16 5v14"/><path d="m10.4 9.2 4.2 2.8-4.2 2.8V9.2Z" fill="currentColor" stroke="none"/>',
  shield: '<path d="M12 2.9 4.6 5.9v5.2c0 4.6 3 8.3 7.4 10 4.4-1.7 7.4-5.4 7.4-10V5.9L12 2.9Z"/><path d="m8.6 11.9 2.3 2.3 4.4-4.6"/>',
  chat: '<path d="M4 6.6C4 4.9 5.4 3.5 7.1 3.5h9.8c1.7 0 3.1 1.4 3.1 3.1v7c0 1.7-1.4 3.1-3.1 3.1H10l-4.6 3.2c-0.7.5-1.4 0-1.4-.9V6.6Z"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M19.4 13.6a7.6 7.6 0 0 0 0-3.2l2-1.5-2-3.4-2.4.9a7.8 7.8 0 0 0-2.8-1.6L14 2h-4l-.2 2.8a7.8 7.8 0 0 0-2.8 1.6l-2.4-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3.2l-2 1.5 2 3.4 2.4-.9a7.8 7.8 0 0 0 2.8 1.6L10 22h4l.2-2.8a7.8 7.8 0 0 0 2.8-1.6l2.4.9 2-3.4-2-1.5Z"/>',
};

function svgIcon(name, size = 14, stroke = 1.9) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${IC[name] || ''}</svg>`;
}

/* 顶栏 / 面板通用品牌标 */
const BRAND_SVG = `<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
<defs><linearGradient id="bm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f7dff"/><stop offset=".55" stop-color="#5b7cff"/><stop offset="1" stop-color="#3aa7ff"/></linearGradient></defs>
<rect width="32" height="32" rx="9.6" fill="url(#bm)"/>
<rect x=".8" y=".8" width="30.4" height="30.4" rx="8.8" fill="none" stroke="#fff" stroke-opacity=".26" stroke-width=".9"/>
<path d="M9.2 12.1h13.6c2.5 0 4.5 1.9 4.9 4.3l.5 3.2c.4 2.5-1.5 4.6-3.9 4.6-1.3 0-2.4-.5-3.1-1.5l-1.2-1.6c-.8-1-2.2-1-3 0l-1.2 1.6c-.7 1-1.8 1.5-3.1 1.5-2.4 0-4.3-2.1-3.9-4.6l.5-3.2c.4-2.4 2.4-4.3 4.9-4.3Z" fill="#fff" fill-opacity=".97"/>
<path d="M11.6 14.8v4.1M9.6 16.85h4.1" stroke="#5a58ca" stroke-width="2.1" stroke-linecap="round"/>
<circle cx="21.2" cy="15.9" r="1.7" fill="#ffcf5c"/><circle cx="23.6" cy="18.5" r="1.35" fill="#ff8fd8"/>
<path d="m25 5.3 1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2 1.2-3Z" fill="#ffd77a"/>
<circle cx="8.8" cy="7" r="1.25" fill="#9ef0ff"/><circle cx="6.2" cy="10.3" r=".8" fill="#9ef0ff" fill-opacity=".8"/>
</svg>`;

/* 确定性星点 */
function starsSvg(seed = 90210) {
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  let out = '';
  for (let i = 0; i < 54; i++) {
    const x = +(rnd() * 640).toFixed(1), y = +(rnd() * 300).toFixed(1), r = +(0.35 + rnd() * 0.95).toFixed(2), o = +(0.22 + rnd() * 0.5).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 6 === 0 ? '#ffd77a' : i % 4 === 0 ? '#8fe8ff' : '#aeb8ff'}" opacity="${o}"/>`;
  }
  const spark = (x, y, k, c, o = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-6Q.6-.6 6 0 .6.6 0 6 -.6.6-6 0 -.6-.6 0-6Z" fill="${c}" opacity="${o}"/>`;
  out += spark(411, 49, 1.05, '#ffe1a0') + spark(25, 49, 0.8, '#a7efff');
  out += spark(611, 196, 0.7, '#d3ccff') + spark(163, 30, 0.62, '#ffe1a0');
  out += spark(474, 192, 0.6, '#92ecff') + spark(350, 23, 0.55, '#cfc4ff');
  out += spark(570, 78, 0.45, '#ffe1a0', 0.75);
  return `<svg class="stars" viewBox="0 0 640 300" aria-hidden="true">${out}</svg>`;
}

/* 游戏主板（5×3 合成棋盘 + 单位 + 合成弧光） */
function boardSvg() {
  const TS = 31, GAP = 4, COLS = 5, ROWS = 3;
  const bw = COLS * TS + (COLS - 1) * GAP; // 171
  const x0 = (252 - bw) / 2;               // 40.5
  const y0 = 2;
  // 0 空，1 青，2 紫，3 金
  const cells = [
    [1, 2, 3, 1, 0],
    [2, 0, 3, 3, 2],
    [0, 1, 2, 0, 1],
  ];
  const orbFill = { 1: 'url(#ob1)', 2: 'url(#ob2)', 3: 'url(#ob3)' };
  const orbEdge = { 1: '#9ff0ff', 2: '#d5c9ff', 3: '#ffe9ad' };
  const orbNum = { 1: '1', 2: '2', 3: '3' };
  const orbTxt = { 1: '#062b48', 2: '#1c1159', 3: '#3a2400' };
  let out = '';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = x0 + c * (TS + GAP), y = y0 + r * (TS + GAP);
      const hot = (r === 1 && (c === 2 || c === 3));
      out += `<rect x="${x}" y="${y}" width="${TS}" height="${TS}" rx="7" fill="${hot ? 'url(#tileHot)' : 'url(#tile)'}" stroke="${hot ? 'rgba(255,214,119,.62)' : 'rgba(148,142,255,.26)'}" stroke-width=".7"/>`;
      out += `<path d="M${x + 5} ${y + 1.2}h${TS - 10}" stroke="#fff" stroke-opacity="${hot ? '.24' : '.1'}" stroke-width=".8" stroke-linecap="round"/>`;
    }
  }
  // 合成弧光：金 3×3 两颗合成
  const cx1 = x0 + 2 * (TS + GAP) + TS / 2, cx2 = x0 + 3 * (TS + GAP) + TS / 2;
  const cy = y0 + 1 * (TS + GAP) + TS / 2;
  out += `<path d="M${cx1} ${cy - 8} Q${(cx1 + cx2) / 2} ${cy - 36} ${cx2} ${cy - 8}" fill="none" stroke="url(#beam)" stroke-width="2.4" stroke-linecap="round" filter="url(#glow)" opacity=".95"/>`;
  out += `<path d="M${cx1} ${cy - 8} Q${(cx1 + cx2) / 2} ${cy - 36} ${cx2} ${cy - 8}" fill="none" stroke="#fff4cf" stroke-width=".7" stroke-dasharray="2 3" opacity=".75"/>`;
  out += `<circle cx="${(cx1 + cx2) / 2}" cy="${cy - 21}" r="2.1" fill="#fff6d6" filter="url(#glow)"/>`;
  out += `<path transform="translate(${cx2 + 9} ${cy - 25}) scale(.5)" d="M0-6Q.6-.6 6 0 .6.6 0 6 -.6.6-6 0 -.6-.6 0-6Z" fill="#ffe3a0"/>`;
  out += `<path transform="translate(${cx1 - 10} ${cy - 22}) scale(.32)" d="M0-6Q.6-.6 6 0 .6.6 0 6 -.6.6-6 0 -.6-.6 0-6Z" fill="#fff3c8"/>`;
  // 单位
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const v = cells[r][c];
      if (!v) continue;
      const cx = x0 + c * (TS + GAP) + TS / 2, cy2 = y0 + r * (TS + GAP) + TS / 2;
      out += `<circle cx="${cx}" cy="${cy2 - 1}" r="15.5" fill="${orbEdge[v]}" opacity=".16" filter="url(#glow)"/>`;
      out += `<circle cx="${cx}" cy="${cy2}" r="12.4" fill="#0a0a20" opacity=".9"/>`;
      out += `<circle cx="${cx}" cy="${cy2}" r="11.4" fill="${orbFill[v]}" stroke="${orbEdge[v]}" stroke-opacity=".72" stroke-width=".8"/>`;
      out += `<ellipse cx="${cx - 3.4}" cy="${cy2 - 5}" rx="5.2" ry="2.6" fill="#fff" opacity=".34" transform="rotate(-24 ${cx - 3.4} ${cy2 - 5})"/>`;
      out += `<circle cx="${cx}" cy="${cy2}" r="8.2" fill="none" stroke="${orbTxt[v]}" stroke-opacity=".18" stroke-width=".8"/>`;
      out += `<text x="${cx}" y="${cy2 + 3.2}" text-anchor="middle" font-size="9" font-weight="800" fill="${orbTxt[v]}" font-family="-apple-system, 'SF Pro Display', 'Helvetica Neue', Arial, sans-serif">${orbNum[v]}</text>`;
    }
  }
  return `<svg class="board" viewBox="0 0 252 106" aria-hidden="true">
<defs>
  <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211d50"/><stop offset=".5" stop-color="#17153c"/><stop offset="1" stop-color="#100e2a"/></linearGradient>
  <linearGradient id="tileHot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c2e6e"/><stop offset="1" stop-color="#251b4d"/></linearGradient>
  <radialGradient id="ob1" cx=".34" cy=".26" r=".82"><stop offset="0" stop-color="#e8fbff"/><stop offset=".36" stop-color="#74dcff"/><stop offset=".8" stop-color="#2e9cff"/><stop offset="1" stop-color="#154bcf"/></radialGradient>
  <radialGradient id="ob2" cx=".34" cy=".26" r=".82"><stop offset="0" stop-color="#f0ebff"/><stop offset=".38" stop-color="#b7a5ff"/><stop offset=".8" stop-color="#8163ff"/><stop offset="1" stop-color="#3c24b8"/></radialGradient>
  <radialGradient id="ob3" cx=".34" cy=".26" r=".82"><stop offset="0" stop-color="#fffbe8"/><stop offset=".38" stop-color="#ffe08e"/><stop offset=".8" stop-color="#ffb53e"/><stop offset="1" stop-color="#b46a0d"/></radialGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffcf5c"/><stop offset=".5" stop-color="#fff4cc"/><stop offset="1" stop-color="#ffcf5c"/></linearGradient>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
${out}
</svg>`;
}

/* 角色头像颜色（与工作台 5 角色一致） */
const ROLES = [
  { bg: 'linear-gradient(145deg,#a898ff,#6652ff)', ring: '#b9adff' },
  { bg: 'linear-gradient(145deg,#7fdcff,#2b8fff)', ring: '#9ee2ff' },
  { bg: 'linear-gradient(145deg,#7dffbf,#1bb27a)', ring: '#95ffd0' },
  { bg: 'linear-gradient(145deg,#ffe29a,#ff9d2e)', ring: '#ffe3a0' },
  { bg: 'linear-gradient(145deg,#ffa8ba,#f0507a)', ring: '#ffb7c6' },
];

/* ----------------------------------- 样式 ----------------------------------- */
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#05060f;overflow:hidden;height:100%}
.stage{position:relative;width:640px;height:300px;overflow:hidden;color:#eef0ff;isolation:isolate;
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif;
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;transform-origin:0 0}

/* ---------- 星夜底 ---------- */
.base{position:absolute;inset:0;background:
  radial-gradient(430px 300px at 12% -14%,rgba(111,86,255,.58),transparent 70%),
  radial-gradient(430px 330px at 95% 108%,rgba(41,140,255,.38),transparent 72%),
  radial-gradient(330px 260px at 58% 42%,rgba(89,63,230,.34),transparent 74%),
  linear-gradient(155deg,#0b0c20 0%,#070918 46%,#050710 100%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(168,176,255,.28) .7px,transparent 1px);background-size:15px 15px;opacity:.5;
  -webkit-mask-image:radial-gradient(85% 95% at 50% 38%,#000 18%,transparent 82%)}
.floor{position:absolute;left:-36%;right:-36%;bottom:-132px;height:320px;opacity:.88;
  background-image:linear-gradient(rgba(130,140,255,.2) 1px,transparent 1px),linear-gradient(90deg,rgba(130,140,255,.2) 1px,transparent 1px);
  background-size:46px 34px;transform:perspective(430px) rotateX(64deg);transform-origin:50% 100%;
  -webkit-mask-image:linear-gradient(to top,#000 0%,rgba(0,0,0,.45) 42%,transparent 88%)}
.orbit{position:absolute;left:66px;top:63px;width:492px;height:190px;border-radius:50%;border:1px solid rgba(142,131,255,.2);transform:rotate(-8deg)}
.orbit.o2{left:124px;top:86px;width:390px;height:128px;border-color:rgba(74,196,255,.17)}
.orbit.o3{left:260px;top:30px;width:240px;height:230px;border-radius:50%;border:1px dashed rgba(255,215,122,.13);transform:rotate(18deg)}
.beamlight{position:absolute;left:262px;top:-130px;width:110px;height:470px;transform:rotate(29deg);filter:blur(19px);opacity:.5;
  background:linear-gradient(to bottom,transparent,rgba(154,143,255,.32),rgba(110,200,255,.16),transparent)}
.vignette{position:absolute;inset:0;background:radial-gradient(120% 130% at 50% 45%,transparent 55%,rgba(2,3,10,.62) 100%);pointer-events:none}
.stars{position:absolute;inset:0;width:640px;height:300px}
.stars path{filter:drop-shadow(0 0 3px rgba(255,225,160,.7))}

/* ---------- 顶栏 ---------- */
.brand{position:absolute;left:16px;top:10px;right:16px;display:flex;align-items:center;gap:9px;z-index:20}
.mark{width:32px;height:32px;border-radius:10px;flex:none;filter:drop-shadow(0 7px 14px rgba(84,110,255,.46))}
.mark svg{display:block}
.bt{min-width:0}
.bname{font-size:19px;font-weight:800;letter-spacing:.02em;line-height:1.16;background:linear-gradient(180deg,#ffffff 20%,#cdd3ff 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.btag{font-size:8.7px;color:#9da7c9;margin-top:2.5px;letter-spacing:.035em;white-space:nowrap}
.bmeta{margin-left:auto;display:flex;gap:5px;align-items:center;flex:none}
.pill{height:18px;padding:0 7px;border-radius:6px;display:inline-flex;align-items:center;gap:3.5px;font-size:7.4px;font-weight:650;letter-spacing:.03em;white-space:nowrap;border:1px solid rgba(160,170,255,.18);color:#c2c9e6;background:rgba(18,20,44,.72)}
.pill.ok{color:#8df5c3;border-color:rgba(61,220,151,.32);background:rgba(21,66,54,.42)}
.pill.ver{color:#ffe2a0;border-color:rgba(255,207,92,.34);background:rgba(66,48,16,.46);font-weight:750}
.pill .pd{width:4px;height:4px;border-radius:50%;background:currentColor;box-shadow:0 0 6px currentColor}

/* ---------- 一句话气泡 ---------- */
.brief{position:absolute;left:18px;top:75px;width:147px;padding:9px 10px 8px;border-radius:15px 15px 15px 5px;z-index:8;
  background:linear-gradient(152deg,rgba(35,34,78,.94),rgba(15,16,38,.95));
  border:1px solid rgba(152,141,255,.37);
  box-shadow:0 16px 32px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.11),0 0 30px rgba(111,86,255,.16)}
.blab{display:flex;align-items:center;gap:4px;font-size:7.6px;font-weight:650;color:#c9c1ff;letter-spacing:.05em;white-space:nowrap}
.blab i{font-style:normal;color:#6e75a0;font-weight:400}
.blab .bd{width:3.4px;height:3.4px;border-radius:50%;background:#ffd77a;box-shadow:0 0 6px #ffd77a;margin-left:auto}
.bq{font-size:11.3px;font-weight:650;line-height:1.58;color:#f7f6ff;margin-top:4px;letter-spacing:.015em}
.caret{display:inline-block;width:1.4px;height:10px;border-radius:1px;background:#ffd77a;margin-left:2px;vertical-align:-1px;box-shadow:0 0 6px rgba(255,215,122,.7)}
.bfiles{display:flex;gap:2.5px;margin-top:6px;align-items:center}
.file{font-size:5.6px;font-weight:800;letter-spacing:.025em;padding:1.5px 3px;border-radius:3.2px;line-height:1.25;border:1px solid transparent}
.f-md{color:#c9c1ff;background:rgba(124,108,255,.2);border-color:rgba(150,139,255,.32)}
.f-csv{color:#93e8ff;background:rgba(61,214,255,.13);border-color:rgba(61,214,255,.28)}
.f-xlsx{color:#97f3c8;background:rgba(61,220,151,.13);border-color:rgba(61,220,151,.28)}
.f-pdf{color:#ffb3c1;background:rgba(255,123,147,.13);border-color:rgba(255,123,147,.28)}
.f-img{color:#ffe3a0;background:rgba(255,207,92,.13);border-color:rgba(255,207,92,.28)}

/* ---------- 实时预览 / 游戏屏 ---------- */
.screen{position:absolute;left:187px;top:43px;width:252px;height:166px;border-radius:15px;z-index:5;overflow:hidden;
  background:linear-gradient(168deg,#17183d 0%,#0c0d25 52%,#12102d 100%);
  border:1px solid rgba(166,157,255,.5);
  box-shadow:0 26px 46px rgba(0,0,0,.62),0 0 52px rgba(100,88,255,.42),0 0 100px rgba(86,108,255,.16),0 0 0 5px rgba(124,108,255,.06),inset 0 1px 0 rgba(255,255,255,.16);
  transform:rotate(-1.4deg)}
.screen:before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(95% 72% at 50% -12%,rgba(130,112,255,.34),transparent 62%)}
.screen:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.075) 41%,transparent 52%)}
.stop{position:absolute;left:0;top:0;right:0;height:24px;display:flex;align-items:center;gap:4px;padding:0 9px;z-index:2;font-size:6.9px;color:#c8cfea;letter-spacing:.03em}
.live{width:4.4px;height:4.4px;border-radius:50%;background:#3ddc97;box-shadow:0 0 6px #3ddc97;flex:none}
.sright{margin-left:auto;color:#808aad;font-size:6.5px;letter-spacing:.02em}
.board{position:absolute;left:0;top:22px;width:252px;height:106px;display:block;z-index:1}
.sbtn{position:absolute;z-index:3;display:flex;align-items:center;justify-content:center;font-weight:700;letter-spacing:.02em;border-radius:6px}
.sbtn.sl{left:38px;top:139px;width:45px;height:18px;font-size:7px;color:#cbd3ef;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.13)}
.sbtn.sg{left:88px;top:136px;width:92px;height:22px;font-size:8.6px;color:#3b2500;border-radius:8px;
  background:linear-gradient(180deg,#ffe492 0%,#ffb43f 100%);box-shadow:0 5px 13px rgba(255,171,55,.36),inset 0 1px 0 rgba(255,255,255,.55)}
.sbtn.ss{left:186px;top:138px;width:27px;height:19px;color:#ffe4a4;background:rgba(255,207,92,.12);border:1px solid rgba(255,207,92,.46);box-shadow:0 0 10px rgba(255,191,71,.16)}
.sbtn.ss svg{width:11px;height:11px}

.reticle{position:absolute;left:181px;top:132px;width:37px;height:31px;z-index:8}
.reticle i{position:absolute;width:8px;height:8px;border:0 solid #ffd77a;filter:drop-shadow(0 0 3.5px rgba(255,207,92,.95))}
.reticle .tl{left:0;top:0;border-left-width:1.5px;border-top-width:1.5px;border-top-left-radius:3px}
.reticle .tr{right:0;top:0;border-right-width:1.5px;border-top-width:1.5px;border-top-right-radius:3px}
.reticle .bl{left:0;bottom:0;border-left-width:1.5px;border-bottom-width:1.5px;border-bottom-left-radius:3px}
.reticle .br{right:0;bottom:0;border-right-width:1.5px;border-bottom-width:1.5px;border-bottom-right-radius:3px}
.reticle .scan{left:2px;right:2px;top:50%;height:.8px;width:auto;border:0;background:linear-gradient(90deg,transparent,#fff0c0,transparent);opacity:.9}

.seltag{position:absolute;left:315px;top:206px;z-index:12;height:20px;padding:0 8px 0 6px;border-radius:7px;display:flex;align-items:center;gap:3.5px;
  font-size:7.9px;font-weight:700;letter-spacing:.02em;white-space:nowrap;color:#ffe4a6;
  background:linear-gradient(180deg,#3f2e13,#241a0b);border:1px solid #c79a41;
  box-shadow:0 6px 14px rgba(0,0,0,.45),0 0 14px rgba(255,191,71,.25),inset 0 1px 0 rgba(255,255,255,.14)}
.seltag svg{width:10px;height:10px;color:#ffd77a}
.seltag:before{content:"";position:absolute;left:34px;top:-6px;width:1px;height:6px;background:linear-gradient(#ffd77a,transparent)}

/* ---------- AI 开发引导浮卡 ---------- */
.director{position:absolute;left:454px;top:53px;width:170px;height:137px;padding:9px 9px 8px;border-radius:15px;z-index:6;transform:rotate(1.1deg);
  background:linear-gradient(158deg,rgba(33,29,76,.95),rgba(12,13,32,.96));
  border:1px solid rgba(166,150,255,.38);
  box-shadow:0 22px 38px rgba(0,0,0,.55),0 0 34px rgba(110,88,255,.24),inset 0 1px 0 rgba(255,255,255,.11)}
.director:before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(90% 70% at 18% 0%,rgba(140,120,255,.26),transparent 65%)}
.dhead{display:flex;align-items:center;gap:4px;font-size:10.2px;font-weight:760;letter-spacing:.015em;color:#f4f2ff;position:relative}
.dhead svg{width:12px;height:12px;color:#c7b8ff}
.dhead .live{margin-left:auto;width:4px;height:4px}
.dsub{font-size:6.9px;color:#9ba4c5;margin-top:2px;letter-spacing:.03em;position:relative}
.avatars{display:flex;align-items:center;gap:3px;margin:6px 0 5px;position:relative}
.av{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:5.8px;font-weight:800;letter-spacing:.02em;color:#160d2c;
  border:1px solid rgba(255,255,255,.42);box-shadow:0 0 10px var(--glow,rgba(255,255,255,.2)),inset 0 1px 0 rgba(255,255,255,.45)}
.av.lv{--glow:rgba(124,108,255,.65)} .av.sy{--glow:rgba(61,214,255,.6)} .av.pl{--glow:rgba(61,220,151,.6)}
.av.ar{--glow:rgba(255,207,92,.6)} .av.qa{--glow:rgba(255,123,147,.6)}
.av.more{margin-left:auto;width:auto;height:auto;border:0;background:none;box-shadow:none;font-size:6.1px;font-weight:600;color:#8f98b8;letter-spacing:.02em;white-space:nowrap;flex:none}
.opt{position:relative;display:flex;align-items:center;gap:4px;height:17px;padding:0 4px 0 3px;border-radius:5px;font-size:7.2px;font-weight:600;letter-spacing:.015em;color:#b9c1df;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.055);margin-top:3px;white-space:nowrap}
.opt b{flex:none;width:10px;height:10px;border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:5.8px;font-weight:800;color:#8f98b8;background:rgba(255,255,255,.08)}
.opt.top{color:#ffe9b4;background:linear-gradient(90deg,rgba(255,207,92,.19),rgba(255,207,92,.055));border-color:rgba(255,207,92,.42);box-shadow:0 0 10px rgba(255,191,71,.12)}
.opt.top b{color:#2b1c00;background:linear-gradient(180deg,#ffe38f,#ffb53e)}
.opt .star{margin-left:auto;color:#ffd77a;font-size:6.4px;letter-spacing:.02em}
.opt.dim{opacity:.72}

/* ---------- 演示视频带 ---------- */
.film{position:absolute;left:21px;top:178px;width:150px;height:34px;z-index:8;border-radius:9px;display:flex;align-items:center;gap:6px;padding:0 7px;
  background:linear-gradient(160deg,rgba(20,20,46,.95),rgba(9,10,25,.96));border:1px solid rgba(140,150,255,.26);
  box-shadow:0 14px 24px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);transform:rotate(-2.2deg)}
.film:before,.film:after{content:"";position:absolute;left:8px;right:8px;height:2px;opacity:.55;
  background-image:radial-gradient(circle,rgba(255,255,255,.5) .7px,transparent .9px);background-size:5px 2px}
.film:before{top:2px}.film:after{bottom:2px}
.frames{display:flex;gap:2px;flex:none}
.fr{width:21px;height:15px;border-radius:2.4px;overflow:hidden;position:relative;border:1px solid rgba(255,255,255,.15);
  background:linear-gradient(160deg,#2b2766,#0d1030)}
.fr:before{content:"";position:absolute;inset:0;background:
  radial-gradient(circle at 30% 62%,#ffe08e 0 2px,transparent 2.5px),radial-gradient(circle at 62% 44%,#8fe4ff 0 2.2px,transparent 2.8px),radial-gradient(circle at 80% 70%,#c5a4ff 0 1.6px,transparent 2px)}
.fr.mid{background:linear-gradient(160deg,#3d2a75,#131637)}
.fr.mid:after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-style:solid;border-width:3.2px 0 3.2px 5px;border-color:transparent transparent transparent #fff8}
.fl{display:flex;flex-direction:column;gap:1px;line-height:1.2}
.fl .a{font-size:7px;color:#949dbd;letter-spacing:.03em}
.fl .b{font-size:7.9px;font-weight:750;color:#ffe2a0;letter-spacing:.015em;white-space:nowrap}

/* ---------- 底部 6 功能图例 ---------- */
.rail{position:absolute;left:11px;top:236px;width:618px;height:54px;z-index:30;display:flex;align-items:stretch;padding:0 3px;border-radius:14px;
  background:linear-gradient(180deg,rgba(21,21,48,.95),rgba(9,10,25,.96));
  border:1px solid rgba(141,148,255,.24);
  box-shadow:0 14px 30px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.08),0 0 28px rgba(90,80,220,.1)}
.feat{flex:1;min-width:0;display:flex;align-items:center;gap:5px;padding:0 4.5px;position:relative}
.feat+.feat:before{content:"";position:absolute;left:0;top:15px;bottom:15px;width:1px;background:linear-gradient(180deg,transparent,rgba(160,170,255,.17),transparent)}
.fi{flex:none;width:21px;height:21px;border-radius:6.6px;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 4px 10px rgba(0,0,0,.3)}
.fi svg{width:12.5px;height:12.5px}
.fi.violet{background:linear-gradient(145deg,#a18fff,#5a66ff)} .fi.blue{background:linear-gradient(145deg,#66d8ff,#2f86ff)}
.fi.gold{background:linear-gradient(145deg,#ffe391,#ffa32f);color:#3b2500} .fi.pink{background:linear-gradient(145deg,#ffa1da,#8a68ff)}
.fi.teal{background:linear-gradient(145deg,#62e9d7,#248bc9)} .fi.green{background:linear-gradient(145deg,#70edb7,#189f75)}
.ft{font-size:9.5px;font-weight:760;line-height:1.28;letter-spacing:.012em;color:#f1f2fd;white-space:nowrap}
.fs{font-size:7.15px;color:#8f98ba;line-height:1.32;margin-top:1.2px;letter-spacing:.012em;white-space:nowrap}

/* ---------- 少量氛围 ---------- */
.linkdots{position:absolute;left:441px;top:116px;width:13px;display:flex;flex-direction:column;gap:2.5px;z-index:9;align-items:center}
.linkdots i{width:2.6px;height:2.6px;border-radius:50%;background:#ffd77a;box-shadow:0 0 5px rgba(255,207,92,.85);opacity:.8}
.linkdots i:nth-child(2){opacity:.55;margin-left:2px}
.sparkring{position:absolute;left:568px;top:44px;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,215,122,.22);z-index:4}
.sparkring:before{content:"";position:absolute;left:50%;top:50%;width:5px;height:5px;transform:translate(-50%,-50%);border-radius:50%;background:#ffd77a;box-shadow:0 0 10px #ffd77a}
.bokeh{position:absolute;border-radius:50%;filter:blur(22px);pointer-events:none;z-index:1}
.bokeh.b1{left:28px;top:40px;width:110px;height:110px;background:rgba(112,86,255,.25)}
.bokeh.b2{left:560px;top:150px;width:130px;height:130px;background:rgba(64,180,255,.18)}
.bokeh.b3{left:300px;top:174px;width:130px;height:70px;background:rgba(255,190,90,.14)}
.stage:after{content:"";position:absolute;inset:0;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(150,160,255,.16);pointer-events:none;z-index:98}
.wm{position:absolute;right:14px;bottom:5px;font-size:5.6px;font-weight:700;letter-spacing:.34em;color:rgba(175,183,225,.28);z-index:40}
`;

/* ----------------------------------- 生成 ----------------------------------- */
function buildHtml(L, scale = 2) {
  const feats = L.feats.map(([t, s, ic], i) => {
    const grads = ['violet', 'blue', 'gold', 'pink', 'teal', 'green'];
    return `<div class="feat"><div class="fi ${grads[i]}">${svgIcon(ic, 13, 2.1)}</div><div><div class="ft">${t}</div><div class="fs">${s}</div></div></div>`;
  }).join('');
  const avatars = ROLES.map((r, i) => `<div class="av ${['lv', 'sy', 'pl', 'ar', 'qa'][i]}" style="background:${r.bg}" title="${L.roleNames[i]}">${L.roles[i]}</div>`).join('');
  const opts = L.opts.map((o, i) => `<div class="opt ${i === 0 ? 'top' : i === 2 ? 'dim' : ''}"><b>${i + 1}</b>${o}${i === 0 ? `<span class="star">${L.topPick}</span>` : ''}</div>`).join('');
  const files = L.files.map((f, i) => `<span class="file f-${['md', 'csv', 'xlsx', 'pdf', 'img'][i]}">${f}</span>`).join('');
  const meta = `<span class="pill ok"><span class="pd"></span>${L.meta[0]}</span><span class="pill">${L.meta[1]}</span><span class="pill ver">${L.meta[2]}</span>`;

  return `<!doctype html><html lang="${L === COPY.zh ? 'zh-CN' : 'en'}"><head><meta charset="utf-8"><title>${L.title} · feature poster</title>
<style>${CSS}.stage{transform:scale(${scale})}${L === COPY.en ? `
.bq{font-size:10.6px;line-height:1.52}
.seltag{font-size:7.2px;left:315px}
.director .opt{font-size:6.8px}
.rail .ft{font-size:9.1px;letter-spacing:.003em}
.rail .fs{font-size:6.55px;letter-spacing:0}
.rail .feat{gap:4.5px;padding:0 4px}
.btag{letter-spacing:.01em}
` : ''}</style></head>
<body><div class="stage">
  <div class="base"></div>
  <div class="dots"></div>
  <div class="floor"></div>
  <div class="beamlight"></div>
  <div class="orbit"></div><div class="orbit o2"></div><div class="orbit o3"></div>
  ${starsSvg()}
  <div class="bokeh b1"></div><div class="bokeh b2"></div><div class="bokeh b3"></div>
  <div class="sparkring"></div>

  <header class="brand">
    <div class="mark">${BRAND_SVG}</div>
    <div class="bt">
      <div class="bname">${L.title}</div>
      <div class="btag">${L.tagline}</div>
    </div>
    <div class="bmeta">${meta}</div>
  </header>

  <div class="brief">
    <div class="blab"><span>✦</span>${L.briefLabel}<span class="bd"></span></div>
    <div class="bq">${L.briefQuote}<span class="caret"></span></div>
    <div class="bfiles">${files}</div>
  </div>

  <svg style="position:absolute;left:0;top:0;width:640px;height:300px;z-index:4;pointer-events:none" viewBox="0 0 640 300" aria-hidden="true">
    <defs>
      <linearGradient id="flow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9f8dff" stop-opacity=".25"/><stop offset=".55" stop-color="#ffd77a" stop-opacity=".95"/><stop offset="1" stop-color="#ffe6ab"/></linearGradient>
      <filter id="fg" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.4"/></filter>
    </defs>
    <path d="M162 112 C 176 112 176 125 187 127" fill="none" stroke="url(#flow)" stroke-width="2" stroke-dasharray="1.7 3.2" stroke-linecap="round" filter="url(#fg)" opacity=".8"/>
    <path d="M162 112 C 176 112 176 125 187 127" fill="none" stroke="#ffe8b8" stroke-width="1.05" stroke-dasharray="1.7 3.2" stroke-linecap="round"/>
    <path d="m186 127-6-2.8v5.6l6-2.8Z" fill="#ffe2a0"/>
    <circle cx="175" cy="121" r="2.4" fill="#ffd77a" opacity=".75" filter="url(#fg)"/>
  </svg>

  <div class="screen">
    <div class="stop"><span class="live"></span><span>${L.live}</span><span class="sright">${L.hud}</span></div>
    ${boardSvg()}
    <div class="sbtn sl">${L.pick}</div>
    <div class="sbtn sg">${L.play}</div>
    <div class="sbtn ss">${svgIcon('gear', 11, 2.1)}</div>
    <div class="reticle"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i><i class="scan"></i></div>
  </div>
  <div class="seltag">${svgIcon('wand', 10, 2.2)}${L.sel}</div>

  <div class="linkdots"><i></i><i></i><i></i></div>

  <div class="director">
    <div class="dhead">${svgIcon('sparkles', 12, 2)}<span>${L.dirTitle}</span><span class="live"></span></div>
    <div class="dsub">${L.dirSub}</div>
    <div class="avatars">${avatars}<span class="av more">${L.producer}</span></div>
    ${opts}
  </div>

  <div class="film">
    <div class="frames"><div class="fr"></div><div class="fr mid"></div><div class="fr"></div></div>
    <div class="fl"><span class="a">${L.filmA}</span><span class="b">${L.filmB}</span></div>
  </div>

  <footer class="rail">${feats}</footer>
  <div class="wm">${L.watermark}</div>
</div></body></html>`;
}

/* ----------------------------------- CLI ----------------------------------- */
function run(cmd, argv, opts = {}) {
  return execFileSync(cmd, argv, { stdio: 'pipe', ...opts });
}

function render(lang, { scale = 2, outName }) {
  const L = COPY[lang];
  fs.mkdirSync(BUILD, { recursive: true });
  const htmlPath = path.join(BUILD, `poster.${lang}.html`);
  fs.writeFileSync(htmlPath, buildHtml(L, scale));
  const pngPath = path.join(BUILD, `poster.${lang}@${scale}x.png`);
  const chromeDir = path.join(BUILD, `chrome-${lang}-${scale}`);
  fs.mkdirSync(chromeDir, { recursive: true });
  run(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--force-device-scale-factor=1', `--window-size=${640 * scale},${300 * scale}`,
    `--user-data-dir=${chromeDir}`, `--screenshot=${pngPath}`, `file://${htmlPath}`,
  ], { timeout: 60000 });
  if (!fs.existsSync(pngPath)) throw new Error('Chrome did not write ' + pngPath);
  const webpPath = path.join(DOCS, outName);
  let finalPath = pngPath;
  try {
    run(CWEBP, ['-quiet', '-q', '91', '-m', '6', '-metadata', 'none', pngPath, '-o', webpPath], { timeout: 60000 });
    finalPath = webpPath;
  } catch (e) {
    console.warn('[poster] cwebp unavailable, keeping PNG:', e.message.slice(0, 120));
    const pngOut = path.join(DOCS, outName.replace(/\.webp$/, '.png'));
    fs.copyFileSync(pngPath, pngOut); finalPath = pngOut;
  }
  if (!args.has('--keep')) {
    fs.rmSync(chromeDir, { recursive: true, force: true });
    fs.rmSync(htmlPath, { force: true });
    fs.rmSync(pngPath, { force: true });
  }
  const kb = Math.round(fs.statSync(finalPath).size / 1024);
  console.log(`[poster] ${lang} ${scale}× → ${path.relative(process.cwd(), finalPath)} (${kb} KB)`);
  return finalPath;
}

fs.mkdirSync(BUILD, { recursive: true });
for (const lang of ['zh', 'en']) {
  render(lang, { scale: 2, outName: `preview.${lang}.webp` });
  if (args.has('--large')) render(lang, { scale: 3, outName: `poster/preview.${lang}.large.webp` });
}
