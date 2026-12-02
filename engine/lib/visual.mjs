/* =========================================================================
 * visual.mjs —— 「审美/可读性清单」的可计算部分
 *
 * 来自《驯服Agent》的教训：审美不能只靠一句「好看」，要拆成可逐项检查的清单：
 *   - 元素是否跑出画面 / 被裁掉
 *   - 文字是否超出自身矩形（溢出/截断）
 *   - 可交互元素是否被 HUD 压住、是否够大
 *   - 文字与底色的对比度是否达标
 *   - 关键 UI 是否落在安全区内
 *
 * 这里只做纯函数（不依赖浏览器/Cocos）：输入是运行时采集的节点清单（世界坐标 AABB）、
 * 布局（设计坐标）、调色板；输出问题列表。浏览器侧只负责「采集事实」。
 * ========================================================================= */

/** 设计坐标（原点在画布中心，+y 向上，单位=设计像素）的矩形 */
export const rect = (x, y, w, h) => ({ x, y, w, h });
export const centerRect = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
export const rectRight = (r) => r.x + r.w;
export const rectTop = (r) => r.y + r.h;

export function rectsIntersect(a, b, eps = 0.5) {
  return a.x + eps < rectRight(b) && rectRight(a) - eps > b.x && a.y + eps < rectTop(b) && rectTop(a) - eps > b.y;
}

export function containsRect(outer, inner, tol = 1) {
  return inner.x >= outer.x - tol && inner.y >= outer.y - tol
    && rectRight(inner) <= rectRight(outer) + tol && rectTop(inner) <= rectTop(outer) + tol;
}

/** 解析 #rgb / #rrggbb / #rrggbbaa / rgba(r,g,b,a) / rgb(...) */
export function parseColor(input, fallback = { r: 255, g: 255, b: 255, a: 1 }) {
  if (input == null) return fallback;
  const s = String(input).trim();
  try {
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16), a: 1 };
      if (h.length === 4) return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16), a: parseInt(h[3] + h[3], 16) / 255 };
      if (h.length === 6) return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
      if (h.length === 8) return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: parseInt(h.slice(6, 8), 16) / 255 };
    }
    const m = /^rgba?\(([^)]+)\)$/i.exec(s);
    if (m) {
      const p = m[1].split(',').map((x) => parseFloat(x));
      return { r: p[0] || 0, g: p[1] || 0, b: p[2] || 0, a: p.length > 3 ? p[3] : 1 };
    }
  } catch (e) { /* fallthrough */ }
  return fallback;
}

/** 半透明色叠在不透明底色上 */
export function composite(fg, bg) {
  const a = fg.a == null ? 1 : fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

export function relativeLuminance(c) {
  const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}

/** WCAG 对比度；半透明前景先叠到底色上，半透明底色先叠到 base 上 */
export function contrastRatio(fgInput, bgInput, base = { r: 0, g: 0, b: 0, a: 1 }) {
  const fg = parseColor(fgInput);
  const bgRaw = parseColor(bgInput);
  const bg = bgRaw.a < 1 ? composite(bgRaw, base) : bgRaw;
  const f = fg.a < 1 ? composite(fg, bg) : fg;
  const l1 = relativeLuminance(f), l2 = relativeLuminance(bg);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

/** 估算单行文字宽度（CJK 全宽，ASCII 约 0.56 字号，数字约 0.56） */
export function estimateTextWidth(text, fontSize) {
  let units = 0;
  for (const ch of String(text || '')) {
    const code = ch.codePointAt(0);
    if (code < 128) units += /[0-9]/.test(ch) ? 0.56 : /[a-zA-Z]/.test(ch) ? 0.56 : /[\s.,:;'"|!()\-]/.test(ch) ? 0.3 : 0.55;
    else units += 1;
  }
  return units * (fontSize || 20);
}

/** 世界坐标 AABB → 设计坐标（原点画布中心，单位设计像素） */
export function worldToDesign(world, worldCanvas, design) {
  const scale = worldCanvas.w / design.W || 1;
  const x = (world.x - worldCanvas.x) / scale - design.W / 2;
  const y = (world.y - worldCanvas.y) / scale - design.H / 2;
  return { x, y, w: world.w / scale, h: world.h / scale };
}

const LABEL_OVERFLOW_NONE = 0;   // NONE：节点会自动撑到文字尺寸，contentSize 可作宽度参考
const LABEL_OVERFLOW_CLAMP = 1;  // CLAMP：超出节点会被裁掉，才是真正的「裁切」风险

/**
 * 分析一次 UI 采集：
 * @param {object} input { inventory:{worldCanvas, design, nodes}, layout:{W,H,playAreas,hud}, palette:{pairs, colors} }
 * @param {object} opts { minTouch=44, bodyContrast=4.5, largeContrast=3, screenTol=2, textSlack=1.06, hudOverlapTol=1 }
 * @returns {{ok:boolean, issues:Array, stats:object}}
 */
export function analyzeVisual(input, opts = {}) {
  const o = { minTouch: 44, bodyContrast: 4.5, largeContrast: 3, screenTol: 2, textSlack: 1.06, hudOverlapTol: 1, ...opts };
  const inventory = input.inventory || {};
  const layout = input.layout || {};
  const design = inventory.design || { W: layout.W, H: layout.H };
  const worldCanvas = inventory.worldCanvas || { x: 0, y: 0, w: design.W, h: design.H };
  const canvasRect = { x: -design.W / 2, y: -design.H / 2, w: design.W, h: design.H };
  const issues = [];
  const stats = { nodes: 0, labels: 0, buttons: 0, minButtonH: null, minButtonW: null, checkedContrast: 0, worstContrast: null };
  const add = (severity, type, node, detail, extra) => issues.push({ severity, type, path: node && node.path, detail, ...(extra || {}) });

  const nodes = (inventory.nodes || []).filter((n) => n && n.active !== false);
  for (const n of nodes) {
    const isCanvas = n.name === 'Canvas' || n.path === 'Canvas';
    if (!n.world || isCanvas) continue;
    const r = worldToDesign(n.world, worldCanvas, design);
    if (!(r.w > 0.5 && r.h > 0.5)) continue;
    stats.nodes++;
    const inside = containsRect(canvasRect, r, o.screenTol);
    if (!inside) {
      const over = Math.max(canvasRect.x - r.x, r.x + r.w - (canvasRect.x + canvasRect.w), canvasRect.y - r.y, r.y + r.h - (canvasRect.y + canvasRect.h));
      add(over > 8 ? 'fail' : 'warn', 'offscreen', n, `节点超出画面 ${over.toFixed(1)}px`, { rect: r });
    }
    const label = n.label;
    if (label && String(label.text || '').length) {
      stats.labels++;
      const font = label.fontSize || 20;
      const est = estimateTextWidth(label.text, font);
      // overflow===NONE 时 Cocos 一般会自动撑开节点；若节点仍明显小于估算宽度，说明被裁
      // CLAMP 时超宽=真的会被裁；NONE 时节点会自撑开，宽度估算只作「异常大」的弱告警
      if (r.w > 6 && label.overflow === LABEL_OVERFLOW_CLAMP && est > r.w * o.textSlack + 2) {
        add('fail', 'text-clip', n, `CLAMP 文字估算 ${Math.round(est)}px > 节点 ${Math.round(r.w)}px（"${String(label.text).slice(0, 18)}"）`, { rect: r, estimatedWidth: est });
      } else if (r.w > 6 && label.overflow === LABEL_OVERFLOW_NONE && est > r.w * 1.8) {
        add('warn', 'text-width-suspect', n, `文字估算 ${Math.round(est)}px 远大于节点 ${Math.round(r.w)}px（"${String(label.text).slice(0, 18)}"）`, { rect: r, estimatedWidth: est });
      }
      if (!String(label.text).trim()) add('warn', 'empty-label', n, '空文字节点仍占位');
    }
    if (n.button) {
      stats.buttons++;
      const h = r.h, w = r.w;
      stats.minButtonH = stats.minButtonH == null ? h : Math.min(stats.minButtonH, h);
      stats.minButtonW = stats.minButtonW == null ? w : Math.min(stats.minButtonW, w);
      if (h < o.minTouch || w < o.minTouch) {
        add('fail', 'touch-small', n, `可点区域 ${w.toFixed(0)}×${h.toFixed(0)} < ${o.minTouch}`, { rect: r });
      }
    }
  }

  // HUD 与战斗区重叠：只查 HUD 栏里的可点元素/文字是否压到 playArea
  const playAreas = layout.playAreas || [];
  const hud = layout.hud;
  if (playAreas.length) {
    for (const n of nodes) {
      if (!n.world || n.name === 'Canvas') continue;
      if (!(n.button || n.label)) continue;
      const r = worldToDesign(n.world, worldCanvas, design);
      if (!(r.w > 0.5 && r.h > 0.5)) continue;
      for (const pa of playAreas) {
        if (!pa || !pa.rect) continue;
        if (rectsIntersect(r, pa.rect, o.hudOverlapTol)) {
          // 只把「在 HUD 区域内的元素」算作压住战斗区；战斗区自己绘制的内容不算
          const inHud = hud && containsRect(hud, r, 2);
          if (inHud && n.button) add('warn', 'hud-overlap', n, `HUD 元素与 ${pa.name} 重叠`, { rect: r, area: pa.name });
        }
      }
    }
  }

  // 对比度
  const pairs = (input.palette && input.palette.pairs) || [];
  if (pairs.length) {
    for (const p of pairs) {
      const ratio = contrastRatio(p.fg, p.bg);
      const need = p.large ? o.largeContrast : o.bodyContrast;
      stats.checkedContrast++;
      if (stats.worstContrast == null || ratio < stats.worstContrast.ratio) stats.worstContrast = { label: p.label, ratio, need };
      if (ratio < need) add(ratio < need * 0.8 ? 'fail' : 'warn', 'contrast', null, `${p.label} 对比度 ${ratio}:1 < ${need}:1`, { fg: p.fg, bg: p.bg, ratio, need });
    }
  }

  const fails = issues.filter((x) => x.severity === 'fail').length;
  const warns = issues.length - fails;
  return { ok: fails === 0, issues, stats: { ...stats, fails, warns, canvas: canvasRect } };
}

/** 人类可读的一行摘要（给回执/文档用） */
export function summarizeVisual(result) {
  if (!result) return '未采集视觉清单';
  const s = result.stats || {};
  const bad = (result.issues || []).filter((i) => i.severity !== 'info');
  const head = `节点 ${s.nodes || 0} / 文字 ${s.labels || 0} / 可点 ${s.buttons || 0}；最小可点 ${s.minButtonH == null ? '?' : Math.round(s.minButtonH) + 'px'}`;
  if (!bad.length) return head + '；无越界/裁切/压盖/低对比问题';
  return head + '；问题 ' + bad.length + ' 项：' + bad.slice(0, 4).map((i) => i.type + (i.path ? '(' + i.path + ')' : '')).join('、');
}
