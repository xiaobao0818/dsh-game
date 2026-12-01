/* UI.ts —— 原生 Cocos UI 小工具（Label / Button / Panel / Toggle），全部用原生组件 */
import { Node, Label, Graphics, Button, UITransform, Color, UIOpacity, Layout, Widget } from 'cc';

export function color(hex, a) {
  const h = String(hex || '#ffffff').replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(n.slice(0, 2), 16) || 255;
  const g = parseInt(n.slice(2, 4), 16) || 255;
  const b = parseInt(n.slice(4, 6), 16) || 255;
  return new Color(r, g, b, a == null ? 255 : a);
}

export function makeNode(name, parent, w, h) {
  const node = new Node(name);
  const tf = node.addComponent(UITransform);
  tf.setContentSize(w || 0, h || 0);
  tf.setAnchorPoint(0.5, 0.5);
  if (parent) parent.addChild(node);
  return node;
}

/** 设计坐标（左上原点，y 向下）→ Cocos 局部坐标（中心原点，y 向上） */
export function place(node, dx, dy, W, H) {
  node.setPosition(dx - W / 2, H / 2 - dy, 0);
}

export function makeLabel(parent, text, size, hex, dx, dy, opts) {
  const o = opts || {};
  const node = makeNode('Label', parent, o.w || 0, o.h || 0);
  const label = node.addComponent(Label);
  label.string = String(text == null ? '' : text);
  label.fontSize = size || 20;
  label.lineHeight = o.lineHeight || Math.round((size || 20) * 1.2);
  label.color = color(hex || '#ffffff', o.alpha == null ? 255 : o.alpha);
  label.horizontalAlign = o.align === 'left' ? Label.HorizontalAlign.LEFT : o.align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
  label.verticalAlign = Label.VerticalAlign.CENTER;
  label.overflow = Label.Overflow.NONE;
  label.isBold = !!o.bold;
  // 左/右对齐时把锚点放到对应边，避免文字以中心为基准被裁掉
  const tf = node.getComponent(UITransform);
  if (tf) {
    if (o.align === 'left') tf.setAnchorPoint(0, 0.5);
    else if (o.align === 'right') tf.setAnchorPoint(1, 0.5);
  }
  if (dx != null && o.W != null && o.H != null) place(node, dx, dy, o.W, o.H);
  return { node, label };
}

export function drawPanel(g, dx, dy, w, h, radius, fillHex, strokeHex, W, H) {
  // g 所在节点为全屏容器（设计坐标左上原点）
  const x = dx - W / 2, y = H / 2 - dy;
  g.lineWidth = 2;
  if (fillHex) { g.fillColor = color(fillHex); }
  if (strokeHex) { g.strokeColor = color(strokeHex); }
  g.roundRect(x, y - h, w, h, radius == null ? 14 : radius);
  if (fillHex) g.fill();
  if (strokeHex) g.stroke();
}

/** 按钮：UITransform + Graphics 底 + Label + 原生 Button；点击回调由 handler 承担 */
export function makeButton(parent, opts) {
  const W = opts.W, H = opts.H;
  const node = makeNode('Btn_' + (opts.name || opts.label), parent, opts.w, opts.h);
  place(node, opts.x, opts.y, W, H);
  const g = node.addComponent(Graphics);
  const fill = opts.fill || '#2a2f4a';
  const stroke = opts.stroke || '#ffffff44';
  // 按钮底画在自身局部坐标（以节点中心为原点）
  g.clear();
  g.fillColor = color(fill);
  g.strokeColor = color(stroke);
  g.lineWidth = 2;
  g.roundRect(-opts.w / 2, -opts.h / 2, opts.w, opts.h, opts.radius == null ? 12 : opts.radius);
  g.fill();
  g.stroke();
  const lab = makeLabel(node, opts.label, opts.size || 22, opts.color || '#ffffff', 0, 0, { bold: true, w: opts.w, h: opts.h });
  lab.node.setPosition(0, 0, 0);
  const button = node.addComponent(Button);
  button.transition = Button.Transition.SCALE;
  button.zoomScale = 0.96;
  const rect = { x: opts.x - opts.w / 2, y: opts.y - opts.h / 2, w: opts.w, h: opts.h };
  const btn = { node, label: lab.label, rect, r: rect, text: opts.label, action: opts.onClick };
  node.on(Button.EventType.CLICK, () => { if (opts.onClick) opts.onClick(); });
  return btn;
}

export function makeToggle(parent, opts) {
  const btn = makeButton(parent, Object.assign({}, opts, {
    label: (opts.label || '') + '：' + (opts.on ? '开' : '关'),
    onClick: () => { opts.on = !opts.on; btn.label.string = (opts.label || '') + '：' + (opts.on ? '开' : '关'); opts.onChange(opts.on); },
  }));
  return btn;
}

export function makeBar(g, dx, dy, w, h, ratio, c1, c2, W, H) {
  const x = dx - W / 2, y = H / 2 - dy - h;
  g.fillColor = color('#00000066');
  g.roundRect(x, y, w, h, h / 2); g.fill();
  const r = Math.max(0, Math.min(1, ratio));
  if (r > 0) {
    g.fillColor = color(c1 || '#62d68f');
    g.roundRect(x, y, Math.max(2, w * r), h, h / 2); g.fill();
  }
}

export function clearNode(node) {
  if (!node) return;
  for (const c of node.children.slice()) c.destroy();
}
