/* ============================================================================
 * 星陨之门 · Starfall Gate — DSH plugin intro 3D realtime showcase
 * ----------------------------------------------------------------------------
 * 100% code-generated cinematic 3D scene (Three.js + custom shaders + canvas
 * painted sky + post-processing) used by the Xiaobao Game Engine plugin detail
 * section as a "3D game demo" and "how a 3D game is made" story.
 *
 * Query params:  ?stage=final|lighting|wireframe|blockout   ?shot=1  ?nohud=1
 * Public API:    window.__XB3D = { setStage, ready, ... }
 * ========================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const Q = new URLSearchParams(location.search);
const SHOT = Q.has('shot');
const STILL = SHOT || Q.has('still');
const INIT_STAGE = Q.get('stage') || 'final';
const TAU = Math.PI * 2;

/* ----------------------------- deterministic rng --------------------------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry32(20261215);
const rr = (a, b) => a + (b - a) * R();

/* ------------------------------- tiny debug UI ----------------------------- */
function debug(msg) {
  if (!Q.has('debug')) return;
  let el = document.getElementById('xb3d-debug');
  if (!el) { el = document.createElement('pre'); el.id = 'xb3d-debug'; el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;color:#ffd77a;background:#000b;font:11px monospace;padding:8px;white-space:pre-wrap;max-width:90vw;'; document.body.appendChild(el); }
  el.textContent = String(msg).slice(0, 2000);
}
window.addEventListener('error', (e) => debug('ERR ' + (e.message || e)));
const _ce = console.error.bind(console);
console.error = (...a) => { debug(a.map(String).join(' ')); _ce(...a); };

/* ================================ SKY PAINT ================================ */
function makeSkyTexture() {
  const W = 2048, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rnd = mulberry32(9001);
  // deep night gradient — horizon band sits around 0.63H
  const lg = g.createLinearGradient(0, 0, 0, H);
  lg.addColorStop(0, '#010207');
  lg.addColorStop(0.22, '#030510');
  lg.addColorStop(0.42, '#060a20');
  lg.addColorStop(0.54, '#0b1738');
  lg.addColorStop(0.615, '#14244c');
  lg.addColorStop(0.66, '#24335e');
  lg.addColorStop(0.72, '#0e1734');
  lg.addColorStop(1, '#070b1c');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);

  g.globalCompositeOperation = 'lighter';

  // big soft nebula banks (violet / blue / cyan) — mostly upper 2/3
  const palette = [[120, 84, 255], [52, 122, 255], [40, 214, 245], [255, 118, 176], [255, 178, 96]];
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = H * (0.04 + rnd() * 0.56), rad = 130 + rnd() * 420;
    const col = palette[Math.floor(rnd() * palette.length)];
    const a = 0.035 + rnd() * 0.075;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
    grd.addColorStop(0.55, `rgba(${col[0]},${col[1]},${col[2]},${a * 0.35})`);
    grd.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // spiral galaxy in upper-left sky
  {
    g.save(); g.translate(W * 0.265, H * 0.235); g.rotate(-0.5);
    let gg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.15);
    gg.addColorStop(0, 'rgba(170,190,255,.28)'); gg.addColorStop(0.4, 'rgba(110,120,255,.12)'); gg.addColorStop(1, 'rgba(80,90,255,0)');
    g.fillStyle = gg; g.beginPath(); g.ellipse(0, 0, W * 0.15, W * 0.09, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 1300; i++) {
      const t = Math.pow(rnd(), 0.68);
      const ang = t * 7.6 + (i % 2) * Math.PI + rnd() * 0.5;
      const rad = 16 + t * W * 0.115;
      const x = Math.cos(ang) * rad * (0.95 + rnd() * 0.25);
      const y = Math.sin(ang) * rad * 0.42 * (0.9 + rnd() * 0.3);
      const a = (1 - t) * 0.55 + 0.12;
      g.fillStyle = i % 7 === 0 ? `rgba(255,220,190,${a})` : `rgba(${170 + Math.floor(rnd() * 50)},${195 + Math.floor(rnd() * 40)},255,${a})`;
      g.beginPath(); g.arc(x, y, 0.5 + rnd() * 1.4, 0, TAU); g.fill();
    }
    gg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.025);
    gg.addColorStop(0, 'rgba(255,250,235,.98)'); gg.addColorStop(0.35, 'rgba(200,220,255,.6)'); gg.addColorStop(1, 'rgba(160,180,255,0)');
    g.fillStyle = gg; g.beginPath(); g.ellipse(0, 0, W * 0.025, W * 0.018, 0, 0, TAU); g.fill();
    g.restore();
  }
  // warm rose / amber nebula fringes
  for (let i = 0; i < 12; i++) {
    const x = W * (0.6 + rnd() * 0.38), y = H * (0.03 + rnd() * 0.42), rad = 90 + rnd() * 210;
    const grd2 = g.createRadialGradient(x, y, 0, x, y, rad);
    grd2.addColorStop(0, `rgba(255,${120 + Math.floor(rnd() * 70)},${110 + Math.floor(rnd() * 70)},${0.055 + rnd() * 0.055})`);
    grd2.addColorStop(1, 'rgba(255,120,120,0)');
    g.fillStyle = grd2; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Milky Way diagonal dust band
  for (let i = 0; i < 1400; i++) {
    const t = rnd();
    const x = W * (0.08 + 0.83 * t) + (rnd() - 0.5) * 200;
    const y = H * (0.64 - 0.45 * t) + (rnd() - 0.5) * (70 + 90 * rnd());
    const r = 0.5 + rnd() * 1.3;
    g.fillStyle = `rgba(${180 + Math.floor(rnd() * 60)},${200 + Math.floor(rnd() * 40)},255,${0.12 + rnd() * 0.35})`;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  g.globalAlpha = 0.3;
  g.fillStyle = '#9bb8ff';
  g.save(); g.translate(W * 0.5, H * 0.42); g.rotate(-0.38); g.scale(1, 0.22);
  const mg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.52);
  mg.addColorStop(0, 'rgba(160,180,255,.35)'); mg.addColorStop(1, 'rgba(160,180,255,0)');
  g.fillStyle = mg; g.beginPath(); g.arc(0, 0, W * 0.52, 0, TAU); g.fill(); g.restore();
  g.globalAlpha = 1;

  // aurora curtains (top-left / right) — blurred wavy ribbons
  try { g.filter = 'blur(26px)'; } catch (e) { /* ignore */ }
  const aurora = (x0, x1, y0, amp, colA, colB, width) => {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const grd = g.createLinearGradient(x0, 0, x1, 0);
    grd.addColorStop(0, colA); grd.addColorStop(0.45, colB); grd.addColorStop(1, 'rgba(80,200,255,0)');
    g.strokeStyle = grd; g.lineWidth = width; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      for (let x = x0; x <= x1; x += 18) {
        const tt = (x - x0) / (x1 - x0);
        const y = y0 + Math.sin(tt * 6.2 + k * 1.3) * amp + Math.sin(tt * 17 + k) * amp * 0.28 - tt * 35;
        if (x === x0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.globalAlpha = 0.22 - k * 0.035;
      g.stroke();
    }
    g.restore();
  };
  aurora(-60, 980, 155, 62, 'rgba(40,235,200,.15)', 'rgba(100,130,255,.55)', 82);
  aurora(60, 880, 250, 42, 'rgba(130,80,255,.12)', 'rgba(90,210,255,.5)', 44);
  aurora(1080, 2080, 120, 58, 'rgba(90,130,255,.1)', 'rgba(190,100,255,.5)', 72);
  aurora(1160, 2000, 235, 34, 'rgba(60,220,255,.1)', 'rgba(255,120,190,.33)', 36);
  try { g.filter = 'none'; } catch (e) { /* ignore */ }

  // stars
  for (let i = 0; i < 1100; i++) {
    const x = rnd() * W, y = Math.pow(rnd(), 1.25) * H * 0.64;
    const r = 0.45 + Math.pow(rnd(), 2.2) * 1.8;
    const a = 0.25 + rnd() * 0.65;
    g.fillStyle = rnd() < 0.14 ? `rgba(255,226,166,${a})` : rnd() < 0.3 ? `rgba(160,230,255,${a})` : `rgba(225,232,255,${a})`;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // bright stars + cross sparkles
  for (let i = 0; i < 20; i++) {
    const x = rnd() * W, y = rnd() * H * 0.56;
    const rad = 5 + rnd() * 12;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(235,242,255,.95)'); grd.addColorStop(0.3, 'rgba(180,205,255,.5)'); grd.addColorStop(1, 'rgba(140,170,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    const sl = 5 + rnd() * 14;
    g.strokeStyle = 'rgba(230,240,255,.55)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x - sl, y); g.lineTo(x + sl, y); g.moveTo(x, y - sl * 0.7); g.lineTo(x, y + sl * 0.7); g.stroke();
  }

  // ringed planet in upper right sky
  {
    const px = W * 0.79, py = H * 0.205, pr = 58;
    // halo
    let halo = g.createRadialGradient(px, py, pr * 0.7, px, py, pr * 5.4);
    halo.addColorStop(0, 'rgba(150,190,255,.3)'); halo.addColorStop(0.35, 'rgba(120,150,255,.12)'); halo.addColorStop(1, 'rgba(100,130,255,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(px, py, pr * 5.4, 0, TAU); g.fill();
    // rings behind
    g.save(); g.translate(px, py); g.rotate(-0.42);
    g.strokeStyle = 'rgba(214,226,255,.5)'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, pr * 2.5, pr * 0.62, 0, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(160,190,255,.28)'; g.lineWidth = 12; g.beginPath(); g.ellipse(0, 0, pr * 2.05, pr * 0.5, 0, 0, TAU); g.stroke();
    g.restore();
    // planet body
    const pg = g.createRadialGradient(px - pr * 0.34, py - pr * 0.38, pr * 0.1, px, py, pr);
    pg.addColorStop(0, 'rgba(238,242,255,.97)'); pg.addColorStop(0.36, 'rgba(176,200,255,.93)'); pg.addColorStop(0.72, 'rgba(98,128,220,.9)'); pg.addColorStop(1, 'rgba(38,52,120,.92)');
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    // thin crescent edge light
    g.strokeStyle = 'rgba(230,240,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, pr - 1, -2.4, -0.5); g.stroke();
    // front ring arc
    g.save(); g.translate(px, py); g.rotate(-0.42);
    g.strokeStyle = 'rgba(228,236,255,.65)'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, pr * 2.5, pr * 0.62, 0, 0.15, Math.PI - 0.15); g.stroke();
    g.restore();
  }

  // far mountain silhouettes around the horizon band (y ~ .63–.72 H)
  const ridge = (baseY, amp, color, seed, step) => {
    const r2 = mulberry32(seed);
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, H);
    let x = 0;
    while (x < W) {
      const y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp * (0.4 + r2() * 0.7) - r2() * amp * 0.2;
      g.lineTo(x, y); x += step + r2() * step * 0.8;
    }
    g.lineTo(W, H); g.closePath(); g.fill();
  };
  ridge(H * 0.705, 120, 'rgba(12,22,52,.92)', 42, 90);
  ridge(H * 0.725, 86, 'rgba(8,14,36,.96)', 108, 70);
  ridge(H * 0.748, 52, 'rgba(5,9,24,.98)', 301, 48);
  // distant ruined spires along the horizon
  {
    const r3 = mulberry32(8181);
    const spire = (cx, base, h, w, col) => {
      g.fillStyle = col; g.beginPath();
      g.moveTo(cx - w, base); g.lineTo(cx - w * 0.78, base - h * 0.72); g.lineTo(cx - w * 0.5, base - h * 0.7);
      g.lineTo(cx - w * 0.34, base - h * 0.93); g.lineTo(cx, base - h); g.lineTo(cx + w * 0.28, base - h * 0.9);
      g.lineTo(cx + w * 0.4, base - h * 0.55); g.lineTo(cx + w * 0.7, base - h * 0.5); g.lineTo(cx + w, base); g.closePath(); g.fill();
    };
    for (let i = 0; i < 20; i++) {
      const cx = r3() * W;
      if (cx > W * 0.31 && cx < W * 0.69) continue;
      spire(cx, H * 0.68, 22 + r3() * 88, 8 + r3() * 22, 'rgba(6,10,25,.86)');
    }
    // two broken arches flanking the gate
    for (const [cx, sgn] of [[W * 0.105, 1], [W * 0.895, -1]]) {
      g.strokeStyle = 'rgba(6,10,25,.92)'; g.lineWidth = 16; g.lineCap = 'butt';
      g.beginPath(); g.moveTo(cx - 60 * sgn, H * 0.69); g.lineTo(cx - 60 * sgn, H * 0.60);
      g.quadraticCurveTo(cx, H * 0.54, cx + 66 * sgn, H * 0.60); g.stroke();
      g.lineWidth = 8; g.beginPath(); g.moveTo(cx + 66 * sgn, H * 0.60); g.lineTo(cx + 62 * sgn, H * 0.69); g.stroke();
      // tiny window lights
      g.fillStyle = 'rgba(255,208,130,.85)';
      for (let k = 0; k < 3; k++) { g.fillRect(cx - 38 * sgn + k * 22, H * 0.645 + k * 9, 5, 8); }
    }
  }

  // horizon glow & haze
  const hz = g.createLinearGradient(0, H * 0.64, 0, H * 0.85);
  hz.addColorStop(0, 'rgba(90,140,255,0)');
  hz.addColorStop(0.4, 'rgba(110,150,255,.15)');
  hz.addColorStop(0.52, 'rgba(90,130,255,.06)');
  hz.addColorStop(1, 'rgba(30,50,120,0)');
  g.fillStyle = hz; g.fillRect(0, H * 0.6, W, H * 0.35);

  // soft glow behind the gate (screen center) — big violet/cyan halo
  let cg = g.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.42);
  cg.addColorStop(0, 'rgba(120,110,255,.30)'); cg.addColorStop(0.35, 'rgba(80,110,255,.16)'); cg.addColorStop(0.7, 'rgba(60,120,255,.05)'); cg.addColorStop(1, 'rgba(60,120,255,0)');
  g.fillStyle = cg; g.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/* ============================ procedural textures ========================== */
function glowTexture(size = 128, inner = 'rgba(255,255,255,1)', mid = 'rgba(160,190,255,.5)', outer = 'rgba(80,120,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner); grd.addColorStop(0.25, mid); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function softDiscTexture(size = 96, color = '255,255,255') {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${color},1)`); grd.addColorStop(0.4, `rgba(${color},.55)`); grd.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
function sparkTexture(size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.translate(size / 2, size / 2);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, size / 2);
  grd.addColorStop(0, 'rgba(255,250,235,.95)'); grd.addColorStop(0.18, 'rgba(200,220,255,.5)'); grd.addColorStop(0.5, 'rgba(120,160,255,.16)'); grd.addColorStop(1, 'rgba(80,120,255,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(0, 0, size / 2, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,250,235,.85)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-size * 0.48, 0); g.lineTo(size * 0.48, 0); g.moveTo(0, -size * 0.36); g.lineTo(0, size * 0.36); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* rune ring texture — glyph-like strokes arranged around a circle, for a flat ring */
function runeRingTexture(size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  const rnd = mulberry32(31337);
  const N = 34;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    g.save(); g.rotate(a); g.translate(0, -size * 0.452);
    g.strokeStyle = i % 3 === 0 ? 'rgba(255,214,130,.95)' : 'rgba(150,225,255,.85)';
    g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = i % 3 === 0 ? 'rgba(255,200,100,.9)' : 'rgba(100,210,255,.9)'; g.shadowBlur = 10;
    g.beginPath();
    const S = size * 0.021;
    // generate a random glyph (3–5 strokes)
    const parts = 3 + Math.floor(rnd() * 2);
    for (let k = 0; k < parts; k++) {
      const x1 = (rnd() - 0.5) * S * 1.6, y1 = (rnd() - 0.5) * S * 2.2;
      const x2 = (rnd() - 0.5) * S * 1.6, y2 = (rnd() - 0.5) * S * 2.2;
      if (k === 0) g.moveTo(x1, y1); else g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      if (rnd() < 0.4) g.lineTo(x2 + (rnd() - 0.5) * S, y2 + (rnd() - 0.5) * S);
    }
    g.stroke(); g.restore();
  }
  // thin broken rings
  g.strokeStyle = 'rgba(255,220,150,.4)'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, size * (0.482 - i * 0.001), i * 0.7, i * 0.7 + 0.9); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/* circular magic circle on the water in front of the gate */
function magicCircleTexture(size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.translate(size / 2, size / 2);
  const rnd = mulberry32(777);
  const col = 'rgba(130,225,255,.85)';
  g.strokeStyle = col; g.lineWidth = 2.4;
  for (const rad of [0.46, 0.425, 0.31, 0.18, 0.105]) { g.beginPath(); g.arc(0, 0, size * rad, 0, TAU); g.stroke(); }
  // radial lines & ticks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    g.save(); g.rotate(a); g.beginPath();
    const l = i % 6 === 0 ? 0.07 : 0.025;
    g.moveTo(0, -size * 0.46); g.lineTo(0, -size * (0.46 - l)); g.stroke();
    g.restore();
  }
  // triangles / star polygons
  const poly = (n, rad, rot, lw, color) => {
    g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
    for (let i = 0; i <= n; i++) { const a = rot + (i / n) * TAU; const x = Math.cos(a) * size * rad, y = Math.sin(a) * size * rad; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  };
  poly(3, 0.31, -Math.PI / 2, 2.6, 'rgba(255,214,130,.65)');
  poly(3, 0.31, Math.PI / 2, 2.6, 'rgba(255,214,130,.5)');
  poly(6, 0.18, 0, 2.2, 'rgba(160,230,255,.7)');
  // glyphs around band
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + 0.1; g.save(); g.rotate(a); g.translate(0, -size * 0.365);
    g.strokeStyle = 'rgba(170,235,255,.8)'; g.lineWidth = 2; g.beginPath();
    const s = size * 0.012;
    for (let k = 0; k < 3; k++) { g.moveTo((rnd() - 0.5) * s, (rnd() - 0.5) * s * 1.7); g.lineTo((rnd() - 0.5) * s, (rnd() - 0.5) * s * 1.7); }
    g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/* ================================== RENDER ================================= */
const app = document.getElementById('xb3d-canvas-wrap') || document.body;
const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(SHOT ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 400);
const camBase = new THREE.Vector3(0.85, 3.85, 20.1);
camera.position.copy(camBase);
const camTarget = new THREE.Vector3(0.0, 7.05, -8.8);
camera.lookAt(camTarget);

const SKY = makeSkyTexture();
scene.background = SKY;
scene.fog = new THREE.FogExp2(0x081024, 0.0105);

// environment reflections: generate a tiny equirect from the same sky palette
{
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256; const eg = ec.getContext('2d');
  const el = eg.createLinearGradient(0, 0, 0, 256);
  el.addColorStop(0, '#0a1240'); el.addColorStop(0.42, '#21346f'); el.addColorStop(0.52, '#48588a'); el.addColorStop(0.62, '#101a38'); el.addColorStop(1, '#03050d');
  eg.fillStyle = el; eg.fillRect(0, 0, 512, 256);
  // warm portal & moon lobes
  let rg = eg.createRadialGradient(256, 122, 0, 256, 122, 110); rg.addColorStop(0, 'rgba(185,160,255,.95)'); rg.addColorStop(0.35, 'rgba(110,110,255,.5)'); rg.addColorStop(1, 'rgba(60,70,200,0)'); eg.fillStyle = rg; eg.fillRect(0, 0, 512, 256);
  rg = eg.createRadialGradient(112, 52, 0, 112, 52, 50); rg.addColorStop(0, 'rgba(230,240,255,.9)'); rg.addColorStop(1, 'rgba(140,170,255,0)'); eg.fillStyle = rg; eg.fillRect(0, 0, 512, 256);
  const eq = new THREE.CanvasTexture(ec); eq.mapping = THREE.EquirectangularReflectionMapping; eq.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer); pmrem.compileEquirectangularShader();
  scene.environment = pmrem.fromEquirectangular(eq).texture;
  scene.environmentIntensity = 0.27;
  eq.dispose(); pmrem.dispose();
}

/* lighting */
const hemi = new THREE.HemisphereLight(0x5968c8, 0x0a0e20, 0.85);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xa9c2ff, 2.2); moon.position.set(-8, 15, 7); scene.add(moon);
const rim = new THREE.DirectionalLight(0xffc27a, 2.0); rim.position.set(9, 7, -6); scene.add(rim);
const portalLight = new THREE.PointLight(0x9b7bff, 120, 46, 2.0); portalLight.position.set(0, 7.5, -6.5); scene.add(portalLight);
const portalGold = new THREE.PointLight(0xffc36b, 70, 38, 2.0); portalGold.position.set(0.6, 8.8, -7.6); scene.add(portalGold);
const gateCyan = new THREE.PointLight(0x5ad8ff, 70, 38, 2.0); gateCyan.position.set(-5.6, 4.5, -7.0); scene.add(gateCyan);

/* ------------------------------- water mirror ------------------------------ */
const WaterShader = {
  name: 'StarfallWater',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uFogColor: { value: new THREE.Color(0x0a1735) }, uFogDensity: { value: 0.0125 },
    uGlow: { value: new THREE.Color(0x7a6cff) },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec3 vW;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vUv = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uFogColor; uniform float uFogDensity;
    varying vec4 vUv; varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main() {
      vec3 V = normalize(cameraPosition - vW);
      float dist = length(cameraPosition - vW);
      vec2 p = vW.xz;
      // layered ripples
      float n = noise(p * 0.55 + vec2(uTime * 0.14, uTime * 0.09));
      float n2 = noise(p * 1.6 - vec2(uTime * 0.24, uTime * 0.16));
      float n3 = noise(p * 4.2 + vec2(uTime * 0.3, -uTime * 0.42));
      vec2 ripple = vec2(n * 0.6 + n2 * 0.35 + n3 * 0.2, n2 * 0.55 + n3 * 0.3) - 0.52;
      vec2 ruv = vUv.xy / vUv.w + ripple * (0.010 + 0.014 / (1.0 + dist * 0.05));
      vec3 refl = texture2D(tDiffuse, ruv).rgb;
      float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.2);
      float streak = pow(max(0.0, noise(p * vec2(1.9, 0.9) + vec2(0.0, uTime * 0.2)) - 0.62), 1.6) * 2.6;
      vec3 deep = vec3(0.004, 0.008, 0.021);
      vec3 col = mix(deep, refl * vec3(0.36, 0.42, 0.62), clamp(0.13 + fres * 0.68, 0.0, 1.0));
      // blue-violet rim glow under the gate
      float g = exp(-dot(p - vec2(0.0, -7.0), p - vec2(0.0, -7.0)) * 0.012);
      col += vec3(0.16, 0.12, 0.4) * g * 0.3;
      col += vec3(0.38, 0.52, 0.78) * streak * (0.25 + fres * 0.75) * 0.36;
      col += vec3(0.42, 0.3, 0.15) * pow(max(0.0, noise(p * 0.25 + 9.0) - 0.55), 2.0) * 0.22;
      float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist * 2.0);
      col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }`,
};
const waterGeo = new THREE.PlaneGeometry(340, 340);
const water = new Reflector(waterGeo, {
  clipBias: 0.003, textureWidth: 1024, textureHeight: 1024, color: 0x8899aa, multisample: 0,
  shader: WaterShader,
});
water.rotation.x = -Math.PI / 2; water.position.y = 0.0; water.renderOrder = -1;
water.material.transparent = false;
water.material.uniforms.uTime.value = 0;
scene.add(water);

/* ---------------------------------- gate ---------------------------------- */
const GATE = new THREE.Group();
GATE.position.set(0, 7.35, -10.0);
GATE.rotation.z = 0.028; GATE.rotation.y = -0.045;
scene.add(GATE);

const std = [];   // meshes that take part in wireframe/blockout swaps
const fx = [];    // objects hidden in wireframe/blockout
function trackStd(mesh, orig) { mesh.userData.origMat = orig || mesh.material; std.push(mesh); return mesh; }
function trackFx(obj) { fx.push(obj); return obj; }

const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2b3154, roughness: 0.52, metalness: 0.55, emissive: 0x050a1c, emissiveIntensity: 0.8 });
const stoneDark = new THREE.MeshStandardMaterial({ color: 0x161a33, roughness: 0.78, metalness: 0.3 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a14e, roughness: 0.34, metalness: 0.9, emissive: 0x8a5a18, emissiveIntensity: 1.1 });
const glowGold = new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });

// main torus ring
const ringGeo = new THREE.TorusGeometry(6.55, 0.62, 30, 220);
const ringMesh = new THREE.Mesh(ringGeo, stoneMat); GATE.add(ringMesh); trackStd(ringMesh);
// subtle gold trim ring + inner lip
const trim1 = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.09, 12, 220), goldMat); trim1.position.z = 0.6; GATE.add(trim1); trackStd(trim1);
const trim2 = new THREE.Mesh(new THREE.TorusGeometry(5.92, 0.06, 10, 200), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); trim2.position.z = 0.45; GATE.add(trim2); trackFx(trim2);
const trim3 = new THREE.Mesh(new THREE.TorusGeometry(7.02, 0.045, 10, 200), new THREE.MeshBasicMaterial({ color: 0xffd38a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); trim3.position.z = 0.2; GATE.add(trim3); trackFx(trim3);

// chunky stone segments around the ring (carved blocks feel)
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * TAU + 0.08;
  const rad = 6.55;
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.36, 1.28), stoneMat);
  block.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
  block.rotation.z = a; block.rotation.x = 0.1;
  block.scale.set(1, i % 2 ? 1.0 : 1.18, 1);
  GATE.add(block); trackStd(block);
}

// rune ring (flat, radial glyphs, additive)
const runeTex = runeRingTexture(1024);
const runeRing = new THREE.Mesh(new THREE.RingGeometry(6.93, 7.62, 160, 1), new THREE.MeshBasicMaterial({
  map: runeTex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, color: 0xffe6b8,
}));
runeRing.position.z = 0.35; GATE.add(runeRing); trackFx(runeRing);

// outer faint halo ring
const haloRing = new THREE.Mesh(new THREE.RingGeometry(7.5, 9.6, 128, 1), new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime; void main(){ vec2 c=vUv-.5; float r=length(c)*2.0; float a=smoothstep(0.78,0.92,r)*smoothstep(1.0,0.91,r); float ang=atan(c.y,c.x); a*=0.55+0.25*sin(ang*12.0+uTime*0.5); gl_FragColor=vec4(vec3(0.55,0.42,0.95)*a*0.65,a*0.5); }`,
}));
haloRing.position.z = -0.2; GATE.add(haloRing); trackFx(haloRing);

// portal
const portalMat = new THREE.ShaderMaterial({
  transparent: false, depthWrite: false, side: THREE.DoubleSide, fog: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform float uTime; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return v; }
    void main(){
      vec2 c = vUv*2.0-1.0; float r = length(c); float ang = atan(c.y,c.x);
      if (r > 1.0) discard;
      float lr = log(max(r, 0.06));
      float swirl = ang + lr * 2.15 - uTime * 0.11;
      vec2 q = vec2(cos(swirl), sin(swirl)) * (0.45 + r * 2.6);
      float n  = fbm(q * 1.45 + vec2(3.1, uTime * 0.05));
      float n2 = fbm(q * 3.8 + vec2(uTime * 0.07, 1.7));
      float n3 = fbm(q * 9.0 - vec2(uTime * 0.03, 4.2));
      float arms = 0.5 + 0.5 * sin(ang * 3.0 + lr * 4.0 - uTime * 0.35 + n * 3.5);
      float fil = pow(1.0 - abs(n2 * 2.0 - 1.0), 5.0);
      float fil2 = pow(1.0 - abs(n3 * 2.0 - 1.0), 8.0);
      vec3 deep   = vec3(0.004, 0.003, 0.022);
      vec3 indigo = vec3(0.018, 0.026, 0.15);
      vec3 violet = vec3(0.28, 0.075, 0.70);
      vec3 cyan   = vec3(0.07, 0.48, 0.82);
      vec3 gold   = vec3(1.0, 0.62, 0.25);
      vec3 col = mix(deep, indigo, smoothstep(0.2, 0.8, n));
      col += violet * pow(arms, 2.6) * smoothstep(0.18, 0.8, n2) * 0.78;
      col += cyan * pow(max(0.0, n2 - 0.42), 2.0) * (0.25 + 0.75 * arms) * 0.36;
      col += vec3(0.38, 0.45, 1.0) * fil * (0.35 + 0.65 * arms) * 0.3;
      col += vec3(0.55, 0.7, 1.0) * fil2 * 0.16;
      col += gold * exp(-pow((r - 0.365) * 44.0, 2.0)) * 0.5;
      col += vec3(0.4, 0.55, 1.0) * exp(-pow((r - 0.62) * 12.0, 2.0)) * 0.1;
      col += vec3(0.62, 0.1, 0.5) * pow(max(0.0, n2 - 0.45), 2.0) * smoothstep(0.3, 0.7, r) * smoothstep(0.97, 0.8, r) * 1.2;
      col += gold * exp(-pow((r - 0.972) * 38.0, 2.0)) * 1.05;
      col += vec3(0.26, 0.54, 1.0) * exp(-pow((r - 0.885) * 44.0, 2.0)) * 0.34;
      col += vec3(0.55, 0.68, 1.0) * exp(-pow((r - 0.988) * 90.0, 2.0)) * 0.32;
      col += vec3(1.0, 0.72, 0.36) * pow(max(0.0, sin(ang * 36.0 + n * 3.0)), 10.0) * exp(-pow((r - 0.95) * 24.0, 2.0)) * 0.22;
      col *= 1.0 - 0.45 * smoothstep(0.48, 0.56, r) * smoothstep(0.68, 0.60, r);
      col *= smoothstep(1.005, 0.965, r);
      col *= 0.62;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const portal = new THREE.Mesh(new THREE.CircleGeometry(5.97, 128), portalMat);
portal.position.z = -0.42; GATE.add(portal); trackFx(portal);

// inner cosmic body / eclipse disk with rim
const eclipseMat = new THREE.MeshBasicMaterial({ color: 0x02020a, fog: false });
const eclipse = new THREE.Mesh(new THREE.CircleGeometry(1.95, 72), eclipseMat); eclipse.position.z = -0.36; GATE.add(eclipse); trackFx(eclipse);
const eclipseRim = new THREE.Mesh(new THREE.RingGeometry(1.94, 2.12, 96), new THREE.MeshBasicMaterial({ color: 0xffe5ad, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); eclipseRim.position.z = -0.34; GATE.add(eclipseRim); trackFx(eclipseRim);
// eclipse halo sprite
const eclipseGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(256, 'rgba(255,236,200,.95)', 'rgba(255,190,120,.35)', 'rgba(160,120,255,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false }));
eclipseGlow.scale.set(6.5, 6.5, 1); eclipseGlow.position.z = -0.6; GATE.add(eclipseGlow); trackFx(eclipseGlow);

// giant soft portal aura sprite
const auraMat = new THREE.SpriteMaterial({ map: glowTexture(256, 'rgba(160,150,255,.5)', 'rgba(90,120,255,.18)', 'rgba(50,80,255,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.15, fog: false });
const aura = new THREE.Sprite(auraMat); aura.scale.set(26, 26, 1); aura.position.set(0, 7.6, -10); scene.add(aura); trackFx(aura);

// rune sprites orbiting ring
const runeSprites = [];
const runeGlyphs = ['✦', '⟁', '◈', '⧉', '☉', '⌁', '⟟', '✧', '⌖', '⋈'];
function glyphTexture(sym, hue = '255,222,150') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = `rgba(${hue},1)`; g.font = '700 86px "Songti SC", "STSong", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = `rgba(${hue},.9)`; g.shadowBlur = 22;
  g.fillText(sym, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
for (let i = 0; i < 12; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTexture(runeGlyphs[i % runeGlyphs.length], i % 4 === 0 ? '150,232,255' : '255,222,150'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, fog: false }));
  const a = (i / 12) * TAU; sp.userData = { a, rad: 7.95 + (i % 3) * 0.32, speed: 0.045 + (i % 2) * 0.02, bob: i * 1.7 };
  sp.scale.set(0.85, 0.85, 1);
  GATE.add(sp); runeSprites.push(sp); trackFx(sp);
}

// floating debris orbit around gate (stone shards)
const debris = [];
for (let i = 0; i < 22; i++) {
  const geo = new THREE.IcosahedronGeometry(0.28 + R() * 0.48, 0);
  const m = new THREE.Mesh(geo, i % 5 === 0 ? goldMat : stoneMat);
  // keep the portal view clear: shards orbit outside the ring silhouette
  let dx, dy;
  if (i < 5) { dx = (R() - 0.5) * 9; dy = 13.2 + R() * 3.4; }
  else { const sgn = i % 2 ? 1 : -1; dx = sgn * (7.2 + R() * 6.2); dy = 1.2 + R() * 11.5; }
  const dz = -10.5 + R() * 5.4;
  m.userData = { x: dx, y: dy, z: dz, ph: R() * TAU, bob: 0.2 + R() * 0.45, spin: 0.08 + R() * 0.25, rx: R() * TAU };
  m.scale.set(1, 0.5 + R() * 0.5, 0.65 + R() * 0.5);
  m.position.set(dx, dy, dz);
  m.rotation.set(R() * TAU, R() * TAU, R() * TAU);
  scene.add(m); debris.push(m); trackStd(m);
}

// floating lanterns / motes (warm)
const warmGlow = glowTexture(128, 'rgba(255,238,190,1)', 'rgba(255,180,90,.55)', 'rgba(255,120,40,0)');
const coolGlow = glowTexture(128, 'rgba(200,245,255,1)', 'rgba(80,190,255,.55)', 'rgba(40,90,255,0)');
const lanternGroup = new THREE.Group(); scene.add(lanternGroup);
const lanterns = [];
for (let i = 0; i < 15; i++) {
  const x = rr(-13, 13), z = rr(-6, 8), y = rr(0.35, 2.8) + (i % 3) * 0.4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmGlow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85, fog: false }));
  const s = rr(0.35, 1.15); sp.scale.set(s, s, 1); sp.position.set(x, y, z);
  sp.userData = { baseY: y, ph: R() * TAU, sp: 0.4 + R() * 0.5 };
  lanternGroup.add(sp); lanterns.push(sp);
}

/* ---------------------------- pillars / ruins ---------------------------- */
const ruinMat = new THREE.MeshStandardMaterial({ color: 0x1a2038, roughness: 0.85, metalness: 0.15 });
function addObelisk(x, z, h, w = 1.35, tilt = 0) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.62, w, h, 4, 1), ruinMat);
  body.rotation.y = Math.PI / 4; body.position.y = h / 2;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.72, w * 0.62, 0.3, 4), ruinMat); cap.rotation.y = Math.PI / 4; cap.position.y = h + 0.15;
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.16, h * 0.5), new THREE.MeshBasicMaterial({ color: iLanternColour(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  rune.position.set(0, h * 0.5, w * 0.9);
  g.add(body, cap, rune); g.position.set(x, 0, z); g.rotation.z = tilt;
  scene.add(g); trackStd(body, ruinMat); trackStd(cap, ruinMat); trackFx(rune);
  return g;
}
let _lc = 0;
function iLanternColour() { return _lc++ % 2 ? 0x87e6ff : 0xffd58a; }
addObelisk(-11.5, -7.0, 7.2, 1.5, 0.03); addObelisk(12.2, -6.3, 8.4, 1.6, -0.05);
addObelisk(-15.5, -1.0, 4.4, 1.2, 0.16); addObelisk(15.0, 0.5, 5.0, 1.3, -0.12);
addObelisk(-17.5, -11.0, 9.5, 1.8, 0.02); addObelisk(18.2, -12, 10.5, 1.9, 0.03);

/* broken causeway of slabs from foreground toward gate */
const causeway = new THREE.Group(); scene.add(causeway);
const slabMat = new THREE.MeshStandardMaterial({ color: 0x20253f, roughness: 0.42, metalness: 0.5, emissive: 0x05091a, emissiveIntensity: 0.7 });
for (let i = 0; i < 11; i++) {
  const t = i / 10;
  const z = 7.5 - t * 13.5;
  const x = Math.sin(i * 1.55) * 0.9 - 0.6;
  const y = 0.15 + Math.sin(t * Math.PI) * 0.9;
  const w = 1.7 + Math.sin(t * 9) * 0.35;
  const h = 0.28 + R() * 0.12;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.25 + R() * 0.4), slabMat);
  slab.position.set(x, y, z); slab.rotation.y = Math.sin(i * 2.1) * 0.35 + 0.15; slab.rotation.z = (R() - 0.5) * 0.12;
  causeway.add(slab); trackStd(slab);
  if (i % 2 === 0) {
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 0.05), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    rim.rotation.x = -Math.PI / 2; rim.position.set(x, y + h / 2 + 0.02, z); causeway.add(rim); trackFx(rim);
  }
}

/* foreground silhouette rocks */
function rock(scale, x, y, z, mat = ruinMat) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.72 + R() * 0.55;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(scale[0], scale[1], scale[2]); m.position.set(x, y, z); m.rotation.y = R() * TAU;
  scene.add(m); trackStd(m); return m;
}
rock([3.7, 1.25, 2.7], -6.2, 0.2, 8.4); rock([2.6, 0.95, 2.0], -8.3, 0.1, 7.6); rock([1.15, 0.75, 1.1], -3.7, 0.15, 8.8);
rock([2.9, 0.7, 2.1], 6.3, 0.0, 7.2); rock([1.4, 0.5, 1.2], 4.4, 0.05, 7.6);
rock([1.0, 0.6, 0.9], -4.95, 1.1, 8.2, stoneMat);
// tiny warm crystals on near rocks
for (let i = 0; i < 5; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmGlow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false }));
  sp.scale.set(0.3, 0.3, 1); sp.position.set(rr(-8.5, -4.3), rr(0.8, 1.5), rr(7.4, 8.8)); scene.add(sp); trackFx(sp);
}

/* hero: the Starwalker — a backlit cloaked swordbearer (custom rim shader) */
const hero = new THREE.Group();
const heroMat = new THREE.ShaderMaterial({
  transparent: false, side: THREE.FrontSide,
  uniforms: { uRim: { value: new THREE.Color(0x89dcff) }, uRim2: { value: new THREE.Color(0xffc98a) }, uTime: { value: 0 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `
    uniform vec3 uRim; uniform vec3 uRim2; uniform float uTime;
    varying vec3 vN; varying vec3 vV;
    void main(){
      vec3 n = normalize(vN); vec3 v = normalize(vV);
      float f = 1.0 - clamp(dot(n, v), 0.0, 1.0);
      vec3 base = vec3(0.003, 0.004, 0.012) + vec3(0.012, 0.016, 0.035) * pow(1.0 - f, 2.0);
      vec3 col = base + uRim * pow(f, 3.4) * 0.42 + uRim2 * pow(f, 6.0) * 0.2;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const heroMatDouble = heroMat.clone(); heroMatDouble.side = THREE.DoubleSide;
let swordGlowSprite, heroScarfPivot, heroSwordGlow;
{
  function hp(geo, x, y, z, rx = 0, ry = 0, rz = 0, mat = heroMat) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    hero.add(m); trackStd(m); m.userData.isHero = true; return m;
  }
  // legs / boots
  hp(new THREE.CapsuleGeometry(0.105, 0.68, 4, 10), -0.15, 0.61, 0, 0.04, 0, 0.02);
  hp(new THREE.CapsuleGeometry(0.105, 0.68, 4, 10), 0.16, 0.61, 0.06, -0.06, 0, -0.03);
  hp(new THREE.BoxGeometry(0.2, 0.16, 0.34), -0.15, 0.09, 0.05, 0, 0.08, 0);
  hp(new THREE.BoxGeometry(0.2, 0.16, 0.34), 0.17, 0.09, 0.1, 0, -0.06, 0);
  // long flowing coat (lathe)
  const coatPts = [];
  const prof = [[0.03, 0.0], [0.5, 0.03], [0.55, 0.14], [0.43, 0.42], [0.34, 0.72], [0.27, 1.02], [0.24, 1.18]];
  for (const [r, y] of prof) coatPts.push(new THREE.Vector2(r, y));
  const coat = new THREE.LatheGeometry(coatPts, 20);
  const coatM = hp(coat, 0, 0.02, 0, 0, 0, 0, heroMatDouble); coatM.scale.set(1.0, 1.0, 0.72);
  // torso & shoulders
  hp(new THREE.CapsuleGeometry(0.25, 0.5, 6, 14), 0, 1.42, 0, 0.03, 0, 0.02);
  hp(new THREE.SphereGeometry(0.36, 16, 10), -0.27, 1.7, 0.01, 0, 0, 0.2).scale.set(0.9, 0.52, 0.7);
  hp(new THREE.SphereGeometry(0.36, 16, 10), 0.27, 1.7, 0.01, 0, 0, -0.2).scale.set(0.9, 0.52, 0.7);
  // neck / head / hood
  hp(new THREE.CylinderGeometry(0.085, 0.11, 0.16, 10), 0, 1.91, 0);
  hp(new THREE.SphereGeometry(0.165, 16, 12), 0, 2.06, 0.01);
  hp(new THREE.ConeGeometry(0.23, 0.44, 12, 1, true), 0, 2.19, -0.05, 0.16, 0, 0).scale.set(1, 1, 1.15);
  hp(new THREE.TorusGeometry(0.18, 0.035, 8, 20), 0, 1.99, 0.05, 1.3, 0, 0);
  // left arm resting, right arm holding the blade
  hp(new THREE.CapsuleGeometry(0.075, 0.46, 4, 8), -0.36, 1.52, 0.02, 0.06, 0, 0.16);
  hp(new THREE.CapsuleGeometry(0.075, 0.4, 4, 8), 0.42, 1.42, 0.12, -0.35, 0, -0.34);
  hp(new THREE.SphereGeometry(0.095, 10, 8), 0.56, 1.16, 0.24);
  // long sword — white-cyan blade held low, pointing at the sea
  const bladeTex = (() => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 512; const g = c.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 0, 512);
    lg.addColorStop(0, 'rgba(255,250,225,1)'); lg.addColorStop(0.12, 'rgba(210,246,255,1)'); lg.addColorStop(0.6, 'rgba(120,220,255,.95)'); lg.addColorStop(0.92, 'rgba(90,190,255,.5)'); lg.addColorStop(1, 'rgba(80,170,255,0)');
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(48, 0); g.lineTo(60, 34); g.lineTo(60, 470); g.lineTo(48, 512); g.lineTo(36, 470); g.lineTo(36, 34); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(48, 24); g.lineTo(48, 500); g.stroke();
    // runes along the blade
    g.strokeStyle = 'rgba(30,60,100,.8)'; g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) { const y = 96 + i * 36; g.beginPath(); g.moveTo(44, y); g.lineTo(51, y + 12); g.lineTo(46, y + 20); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const bladeMat = new THREE.MeshBasicMaterial({ map: bladeTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 2.45), bladeMat);
  blade.position.set(0.66, 1.18, 0.27); blade.rotation.z = -0.3; blade.rotation.y = 0.1; hero.add(blade); trackFx(blade);
  const bladeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: coolGlow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, fog: false }));
  bladeGlow.scale.set(2.6, 2.6, 1); bladeGlow.position.set(0.72, 1.5, 0.32); hero.add(bladeGlow); heroSwordGlow = bladeGlow; trackFx(bladeGlow);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.09), goldMat); guard.position.set(0.57, 2.02, 0.27); guard.rotation.z = -0.3; hero.add(guard); trackStd(guard, goldMat);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.4, 8), heroMat); hilt.position.set(0.51, 1.83, 0.27); hilt.rotation.z = -0.3; hero.add(hilt); trackStd(hilt);
  // scarf / cloak tail streaming to the left
  heroScarfPivot = new THREE.Group(); heroScarfPivot.position.set(-0.26, 1.78, -0.04); hero.add(heroScarfPivot);
  for (let i = 0; i < 2; i++) {
    const geo = new THREE.PlaneGeometry(0.26 - i * 0.06, 1.32 - i * 0.22, 1, 8);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) { const v = (pos.getY(k) + 0.66) / 1.32; pos.setZ(k, Math.sin(v * 3.6 + i) * 0.12); pos.setX(k, pos.getX(k) - v * 0.16); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, heroMatDouble); m.position.set(-0.35 - i * 0.07, -0.42, -i * 0.07); m.rotation.z = 0.85; m.rotation.y = 0.2;
    heroScarfPivot.add(m); trackStd(m);
  }
  hero.position.set(-0.72, 1.0, 1.9);
  hero.rotation.y = 0.22;
  hero.scale.setScalar(0.9);
  scene.add(hero);
  const swordPt = new THREE.PointLight(0x9fefff, 4, 4, 2.0); swordPt.position.set(0.7, 1.7, 0.3); hero.add(swordPt);
}
// reeds / grass silhouettes on the foreground rocks (frame the shot)
{
  function blade(x, z, h, lean, mat) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 3), mat);
    m.position.set(x, h * 0.42, z); m.rotation.z = lean; m.rotation.y = R() * 2;
    scene.add(m); trackStd(m, heroMat);
  }
  for (let i = 0; i < 26; i++) blade(-8.4 + R() * 3.6, 8.8 + R() * 0.9, 0.9 + R() * 1.7, (R() - 0.5) * 0.6, heroMat);
  for (let i = 0; i < 18; i++) blade(4.8 + R() * 2.6, 8.0 + R() * 0.9, 0.7 + R() * 1.3, (R() - 0.5) * 0.6, heroMat);
  // tiny glow flowers
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 3 ? coolGlow : warmGlow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8, fog: false }));
    const s = 0.22 + R() * 0.22; sp.scale.set(s, s, 1); sp.position.set(R() < 0.5 ? -8.2 + R() * 3.2 : 4.9 + R() * 2.2, 0.5 + R() * 0.9, 8.4 + R() * 1.1); scene.add(sp); trackFx(sp);
  }
}

/* ------------------------------- particles -------------------------------- */
const PN = 760;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PN * 3), pSeed = new Float32Array(PN), pSize = new Float32Array(PN), pCol = new Float32Array(PN * 3);
for (let i = 0; i < PN; i++) {
  const a = R() * TAU, rad = R() * 22;
  pPos[i * 3] = Math.cos(a) * rad * 0.8;
  pPos[i * 3 + 1] = R() * 17;
  pPos[i * 3 + 2] = -12 + Math.sin(a) * rad * 0.75 + R() * 8;
  pSeed[i] = R() * 100; pSize[i] = 0.5 + Math.pow(R(), 2) * 2.6;
  const warm = R() < 0.55;
  if (warm) { pCol[i * 3] = 1.0; pCol[i * 3 + 1] = 0.78; pCol[i * 3 + 2] = 0.45; } else { pCol[i * 3] = 0.5; pCol[i * 3 + 1] = 0.82; pCol[i * 3 + 2] = 1.0; }
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
pGeo.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3));
const pMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uTime: { value: 0 }, uPix: { value: 1 } },
  vertexShader: /* glsl */`
    attribute float aSeed; attribute float aSize; attribute vec3 aCol;
    uniform float uTime; varying vec3 vCol; varying float vA;
    void main(){
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.22 + 0.18 * fract(aSeed * 0.37)) + aSeed * 0.7, 17.0) + 0.2;
      p.x += sin(uTime * 0.35 + aSeed * 3.1) * 0.9;
      p.z += cos(uTime * 0.27 + aSeed * 2.3) * 0.6;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = aSize * (62.0 / -mv.z) * (0.65 + 0.35 * sin(uTime * 1.3 + aSeed * 5.0));
      vCol = aCol; vA = 0.35 + 0.55 * smoothstep(0.0, 2.0, p.y);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vCol; varying float vA;
    void main(){
      vec2 c = gl_PointCoord - 0.5; float d = length(c);
      float a = smoothstep(0.5, 0.0, d); a = pow(a, 2.5);
      gl_FragColor = vec4(vCol * (0.7 + a*0.8), a * vA * 0.7);
    }`,
});
const particles = new THREE.Points(pGeo, pMat); particles.frustumCulled = false; scene.add(particles); trackFx(particles);

/* sparkles near gate */
const sparkTex = sparkTexture(128);
const sparkles = [];
for (let i = 0; i < 16; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: i % 3 ? 0xbfe8ff : 0xffdf9e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85, fog: false }));
  const a = R() * TAU, rad = 6.5 + R() * 3.4;
  sp.position.set(Math.cos(a) * rad, 7.35 + Math.sin(a) * rad, -9.4 + R() * 1.5);
  const s = 0.5 + R() * 1.1; sp.scale.set(s, s, 1);
  sp.userData = { ph: R() * TAU, sp: 0.7 + R() * 1.3, base: s };
  scene.add(sp); sparkles.push(sp); trackFx(sp);
}

/* soft mist banks near the water line */
{
  const mc = document.createElement('canvas'); mc.width = 512; mc.height = 128; const mg = mc.getContext('2d');
  const mrd = mulberry32(511);
  for (let i = 0; i < 80; i++) {
    const x = mrd() * 512, y = 56 + (mrd() - 0.5) * 40, r = 20 + mrd() * 80;
    const rg = mg.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(175,205,255,${0.08 + mrd() * 0.1})`); rg.addColorStop(1, 'rgba(140,180,255,0)');
    mg.fillStyle = rg; mg.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  for (const [x, y, z, w, h, op] of [[0, 1.3, -2.2, 46, 4.2, 0.3], [-6, 0.9, 1.5, 30, 2.6, 0.22], [7, 1.0, 0.5, 26, 2.4, 0.18]]) {
    const mm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: mt, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0x7c97d4 }));
    mm.position.set(x, y, z); mm.renderOrder = 2; scene.add(mm); trackFx(mm);
  }
}

/* magic circle on the water in front of the gate */
let magicCircle, magicTex;
{
  magicTex = magicCircleTexture(1024);
  const mat = new THREE.MeshBasicMaterial({ map: magicTex, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0x9fe8ff, fog: false });
  magicCircle = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 15.5), mat);
  magicCircle.rotation.x = -Math.PI / 2; magicCircle.position.set(0, 0.035, -4.2);
  scene.add(magicCircle); trackFx(magicCircle);
}

/* ----------------------------- dust / mist planes ------------------------- */
// faint vertical light shafts above gate (additive planes)
const rayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime;
    void main(){ float x = abs(vUv.x-0.5)*2.0; float a = pow(1.0-x, 2.2) * sin(vUv.y*3.14159); a *= 0.55 + 0.45*sin(uTime*0.4+vUv.x*9.0); gl_FragColor = vec4(vec3(0.62,0.72,1.0)*a*0.34, a*0.4); }`,
});
const shafts = [];
for (const [x, w, h, rot] of [[0, 13, 26, 0], [-5.5, 5, 20, -0.22], [5.5, 5, 20, 0.22]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), rayMat);
  m.position.set(x, 14, -11.5); m.rotation.z = rot; scene.add(m); shafts.push(m); trackFx(m);
}

/* ============================== post-processing =========================== */
const composer = new EffectComposer(renderer);
composer.setPixelRatio(renderer.getPixelRatio());
composer.setSize(window.innerWidth, window.innerHeight);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const GodRayShader = {
  uniforms: { tDiffuse: { value: null }, uCenter: { value: new THREE.Vector2(0.5, 0.55) }, uStrength: { value: 0.34 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uCenter; uniform float uStrength; varying vec2 vUv;
    void main(){
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      vec2 d = vUv - uCenter;
      float r = length(d);
      vec2 stepv = d * 0.030;
      vec2 p = vUv;
      float w = 1.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 24; i++) {
        p -= stepv;
        vec3 s = texture2D(tDiffuse, p).rgb;
        acc += max(s - vec3(0.62), 0.0) * w;
        w *= 0.93;
      }
      acc /= 24.0;
      float mask = smoothstep(0.02, 0.26, r) * smoothstep(0.92, 0.32, r);
      gl_FragColor = vec4(base + acc * vec3(0.63, 0.7, 1.0) * uStrength * mask, 1.0);
    }`,
};
const godPass = new ShaderPass(GodRayShader);
composer.addPass(godPass);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.36, 0.55, 0.94);
composer.addPass(bloomPass);
const outputPass = new OutputPass();
composer.addPass(outputPass);
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.36 }, uGrain: { value: 0.028 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; uniform float uGrain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + c * r2 * 0.008).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - c * r2 * 0.008).b;
      float lum = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(vec3(lum), col, 1.14);
      col = (col - 0.5) * 1.055 + 0.5;
      // split-tone: cool shadows, warm highlights
      col += (vec3(-0.018, -0.008, 0.028) * (1.0 - smoothstep(0.0, 0.45, lum)) + vec3(0.026, 0.014, -0.012) * smoothstep(0.45, 1.0, lum));
      // vignette
      float v = smoothstep(1.02, 0.28, length(c * vec2(1.0, 0.82)) * 1.25);
      col *= mix(1.0 - uVig, 1.0, v);
      // subtle lifting of blacks toward ink blue
      col = max(col + vec3(0.008, 0.010, 0.018), 0.0);
      col += (hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 40.0) - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }`,
};
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);

/* ============================== stage switching =========================== */
const clayMat = new THREE.MeshStandardMaterial({ color: 0xcfc9bf, roughness: 0.92, metalness: 0.0 });
const wireMat = new THREE.MeshBasicMaterial({ color: 0x79d6ff, wireframe: true, transparent: true, opacity: 0.55, fog: false });
const wireMatGold = new THREE.MeshBasicMaterial({ color: 0xffd28a, wireframe: true, transparent: true, opacity: 0.7, fog: false });
const blockoutWaterMat = new THREE.MeshBasicMaterial({ color: 0x222835 });
let grid, gridDark, blockGround;
{
  grid = new THREE.GridHelper(120, 60, 0x6fd8ff, 0x274a72);
  grid.position.set(0, 0.06, -6); grid.material.transparent = true; grid.material.opacity = 0.38; grid.visible = false; scene.add(grid); trackFx(grid);
  blockGround = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ color: 0x141923, fog: true }));
  blockGround.rotation.x = -Math.PI / 2; blockGround.position.set(0, -0.04, -4); blockGround.visible = false; scene.add(blockGround);
}
let stage = 'final';
let allSprites = null;
const STAGES = ['final', 'lighting', 'wireframe', 'blockout'];
function setStage(s) {
  if (!STAGES.includes(s)) s = 'final';
  stage = s;
  const wire = s === 'wireframe', block = s === 'blockout', light = s === 'lighting';
  if (!allSprites) { allSprites = []; scene.traverse((o) => { if (o.isSprite || o.isPoints) allSprites.push(o); }); }
  for (const o of allSprites) o.visible = !(wire || block);
  // standard geometry
  for (const m of std) {
    if (wire) m.material = m.userData.origMat === goldMat ? wireMatGold : wireMat;
    else if (block) m.material = clayMat;
    else m.material = m.userData.origMat || m.material;
  }
  // fx objects
  for (const o of fx) { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) o.visible = !(wire || block); }
  // water
  if (wire) { water.visible = false; }
  else if (block) { water.visible = false; }
  else water.visible = true;
  // sky
  if (wire) scene.background = new THREE.Color(0x05070d);
  else if (block) scene.background = new THREE.Color(0x0c1018);
  else scene.background = SKY;
  scene.fog.color.set(block ? 0x0c1018 : wire ? 0x05070d : 0x081024);
  scene.fog.density = block ? 0.006 : wire ? 0.006 : 0.0105;
  grid.visible = wire || block;
  blockGround.visible = wire || block;
  blockGround.material.color.setHex(block ? 0x171c26 : 0x06080e);
  // post
  bloomPass.enabled = !(wire || block);
  gradePass.enabled = !(wire || block);
  godPass.enabled = !(wire || block);
  if (godPass.enabled) godPass.uniforms.uStrength.value = light ? 0.18 : 0.34;
  if (block || wire) {
    // neutral lighting for the clay / wire pass
    hemi.intensity = block ? 1.15 : 0.8; moon.intensity = block ? 2.6 : 0.8; rim.intensity = block ? 1.0 : 0.6;
    portalLight.intensity = block ? 60 : 0; portalGold.intensity = 0; gateCyan.intensity = 0;
    if (block) { portalLight.color.set(0xffffff); portalLight.position.set(-4, 9, 4); }
  } else {
    hemi.intensity = 0.85; moon.intensity = 2.2; rim.intensity = 2.0;
    portalLight.color.set(0x9b7bff); portalLight.position.set(0, 7.5, -6.5); portalLight.intensity = 120;
    portalGold.intensity = 70; gateCyan.intensity = 70;
  }
  renderer.toneMappingExposure = block ? 1.15 : wire ? 1.2 : 0.9;
  document.body.dataset.stage = s;
  window.__XB3D && (window.__XB3D.stage = s);
  if (window.__XB3D_HOOK) window.__XB3D_HOOK(s);
}

/* ================================== motion ================================ */
const clock = new THREE.Clock();
let elapsed = 0;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});
let paused = false, raf = 0;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloomPass.setSize(w, h * (renderer.getPixelRatio() ? 1 : 1));
}
window.addEventListener('resize', resize);

let fpsSmooth = 60;
function tick() {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) elapsed += dt;
  const t = elapsed;
  // camera drift + pointer parallax
  pointer.x += (pointer.tx - pointer.x) * 0.035; pointer.y += (pointer.ty - pointer.y) * 0.035;
  const cx = camBase.x + Math.sin(t * 0.07) * 0.85 + pointer.x * 0.9;
  const cy = camBase.y + Math.sin(t * 0.11 + 0.7) * 0.22 - pointer.y * 0.45;
  const cz = camBase.z + Math.sin(t * 0.06 + 1.1) * 0.55;
  camera.position.set(cx, cy, cz);
  camera.lookAt(camTarget.x + pointer.x * 0.35, camTarget.y - pointer.y * 0.28, camTarget.z);
  camera.updateMatrixWorld();
  { const pv = new THREE.Vector3(0, 7.35, -10.0).project(camera); godPass.uniforms.uCenter.value.set(pv.x * 0.5 + 0.5, pv.y * 0.5 + 0.5); }
  // shader & object animation
  water.material.uniforms.uTime.value = t;
  portalMat.uniforms.uTime.value = t;
  haloRing.material.uniforms.uTime.value = t;
  for (const s of shafts) s.material.uniforms.uTime.value = t;
  pMat.uniforms.uTime.value = t;
  gradePass.uniforms.uTime.value = t;
  runeRing.material.rotation === undefined;
  runeRing.rotation.z = t * 0.035;
  magicCircle.rotation.z = -t * 0.025;
  // rune orbit sprites
  for (const sp of runeSprites) {
    const d = sp.userData; const a = d.a + t * d.speed;
    sp.position.set(Math.cos(a) * d.rad, Math.sin(a) * d.rad, 0.9 + Math.sin(t * 0.6 + d.bob) * 0.25);
    sp.material.opacity = 0.62 + 0.3 * Math.sin(t * 1.1 + d.bob);
  }
  // debris orbit
  for (const d of debris) { const u = d.userData; d.position.y = u.y + Math.sin(t * 0.42 + u.ph) * u.bob; d.position.x = u.x + Math.sin(t * 0.3 + u.ph) * 0.28; d.rotation.y += dt * u.spin * 0.4; d.rotation.x += dt * u.spin * 0.2; }
  // lanterns float
  for (const l of lanterns) { const u = l.userData; l.position.y = u.baseY + Math.sin(t * u.sp + u.ph) * 0.28; }
  // sparkles twinkle
  for (const s of sparkles) { const u = s.userData; const k = u.base * (0.72 + 0.34 * Math.sin(t * u.sp + u.ph)); s.scale.set(k, k, 1); s.material.opacity = 0.55 + 0.42 * Math.abs(Math.sin(t * u.sp * 0.8 + u.ph)); }
  // hero scarf sway minimal (skip)
  // eclipse pulse
  eclipseRim.material.opacity = 0.78 + 0.18 * Math.sin(t * 1.2);
  eclipseGlow.material.opacity = 0.34 + 0.08 * Math.sin(t * 0.9);
  aura.material.opacity = 0.15 + 0.03 * Math.sin(t * 0.5);
  // bloom breathing subtle
  if (!bloomPass.enabled) bloomPass.strength = 0.36; else bloomPass.strength = 0.36 + Math.sin(t * 0.55) * 0.03;
  // fps
  fpsSmooth += ((dt > 0 ? 1 / dt : 60) - fpsSmooth) * 0.08;
  composer.render();
}

/* ================================== boot ================================== */
setStage(INIT_STAGE);
if (Q.has('nohud')) document.body.classList.add('nohud');
if (SHOT) document.body.classList.add('shot');
resize();
if (STILL) {
  elapsed = parseFloat(Q.get('t') || '2.2');
  paused = true;
  for (let i = 0; i < 3; i++) { tick(); cancelAnimationFrame(raf); }
  window.__XB3D = { setStage, stage, ready: true, renderer, fps: 60 };
} else {
  window.__XB3D = { setStage, stage, ready: true, renderer, get fps() { return Math.round(fpsSmooth); }, pause: (v) => { paused = !!v; } };
  tick();
}
