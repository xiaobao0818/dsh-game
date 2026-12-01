/* HookView.ts —— 钩爪打捞的原生 Cocos 视图：钩爪/水面用 Graphics，打捞物用 Prefab + 节点池 */
import { _decorator, Component, Node, Label, Graphics, Sprite, UIOpacity, NodePool, instantiate, Prefab, Color } from 'cc';
const { ccclass, property } = _decorator;

function C(hex, a) {
  const h = String(hex || '#ffffff').replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return new Color(parseInt(n.slice(0, 2), 16) || 255, parseInt(n.slice(2, 4), 16) || 255, parseInt(n.slice(4, 6), 16) || 255, a == null ? 255 : a);
}

@ccclass('HookView')
export class HookView extends Component {
  @property(Prefab) pickupPrefab = null;
  @property(Prefab) popupPrefab = null;

  bind(app, level) {
    this.app = app;
    this.level = level;
    this.W = app.W; this.H = app.H;
    this.pal = (app.content.theme && app.content.theme.palette) || {};
    if (!this.bg) {
      this.bg = this.makeLayer('HookBg', 0);
      this.fx = this.makeLayer('HookFx', 3);
      this.itemLayer = this.makeLayer('HookItems', 2);
      this.popupLayer = this.makeLayer('HookPopups', 5);
      this.claw = this.makeLayer('HookClaw', 4);
      this.bgG = this.bg.addComponent(Graphics);
      this.fxG = this.fx.addComponent(Graphics);
      this.clawG = this.claw.addComponent(Graphics);
    }
    this.itemPool = this.itemPool || new NodePool();
    this.popPool = this.popPool || new NodePool();
    this.itemNodes = new Map();
    this.popNodes = [];
    this.drawStatic();
    this.app.audio && this.app.audio.playMusic('bgm');
  }
  makeLayer(name, z) {
    const n = new Node(name);
    n.addComponent(UIOpacity);
    this.node.addChild(n);
    n.setSiblingIndex(Math.min(z, this.node.children.length - 1));
    return n;
  }
  L(dx, dy) { return { x: dx - this.W / 2, y: this.H / 2 - dy }; }

  drawStatic() {
    const g = this.bgG, W = this.W, H = this.H, p = this.pal;
    g.clear();
    // 天空/海面/海底三段
    g.fillColor = C(p.sky ? p.sky[0] : '#0d1024');
    g.rect(-W / 2, -H / 2, W, H); g.fill();
    const seaY = this.H / 2 - 300;
    g.fillColor = C(p.hero2 || '#3f7ea8', 90);
    g.rect(-W / 2, -H / 2, W, seaY + H / 2); g.fill();
    g.fillColor = C('#03121f', 170);
    g.rect(-W / 2, -H / 2, W, H / 2 - 300); g.fill();
    // 水面波纹
    g.strokeColor = C(p.hero || '#8fd3ff', 90); g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const y = seaY + 26 + i * 26;
      g.moveTo(-W / 2, y);
      for (let x = -W / 2; x <= W / 2; x += 40) g.lineTo(x, y + Math.sin(x / 60 + i) * 5);
      g.stroke();
    }
    // 支点
    const a = this.L(this.level.anchor.x, this.level.anchor.y);
    g.fillColor = C(p.accent || '#ffcf5c');
    g.circle(a.x, a.y, 16); g.fill();
    g.fillColor = C('#ffffff', 40);
    g.circle(a.x, a.y, 26); g.fill();
    // 摆角虚线
    const maxA = (this.level.swingLimit || 68) * Math.PI / 180;
    g.strokeColor = C('#ffffff', 40); g.lineWidth = 2;
    for (const ang of [-maxA, maxA]) {
      g.moveTo(a.x, a.y);
      g.lineTo(a.x + Math.sin(ang) * (this.level.maxLen || 900), a.y - Math.cos(ang) * (this.level.maxLen || 900));
      g.stroke();
    }
  }

  render(rule) {
    const s = rule.snapshot();
    this.syncItems(s);
    this.drawClaw(s);
    this.syncPopups(s);
    this.drainEvents(rule);
  }

  syncItems(s) {
    const seen = new Set();
    for (const it of s.items) {
      if (it.carried) { seen.add(it.id); continue; }
      seen.add(it.id);
      let node = this.itemNodes.get(it.id);
      if (!node) {
        node = this.itemPool.size() > 0 ? this.itemPool.get() : (this.pickupPrefab ? instantiate(this.pickupPrefab) : null);
        if (!node) continue;
        this.itemLayer.addChild(node);
        this.itemNodes.set(it.id, node);
      }
      node.active = true;
      node.setPosition(it.x - this.W / 2, this.H / 2 - it.y, 0);
      const sc = 0.7 + Math.min(0.7, it.weight * 0.1);
      node.setScale(sc, sc, 1);
      node.angle = 0;
      const sprite = node.getComponent(Sprite);
      if (sprite) { sprite.color = C(it.color); sprite.enabled = !!this.app.sprites.pickup; sprite.spriteFrame = this.app.sprites.pickup || sprite.spriteFrame; }
      const label = node.getComponentInChildren(Label);
      if (label) { label.string = String(it.value); label.fontSize = 15; }
    }
    for (const [id, node] of this.itemNodes) {
      if (seen.has(id)) continue;
      this.itemLayer.removeChild(node);
      this.itemPool.put(node);
      this.itemNodes.delete(id);
    }
  }

  drawClaw(s) {
    const g = this.clawG;
    g.clear();
    const a = this.L(s.anchor.x, s.anchor.y);
    const t = this.L(s.tip.x, s.tip.y);
    g.strokeColor = C(this.pal.text || '#ffffff', 220); g.lineWidth = 3;
    g.moveTo(a.x, a.y); g.lineTo(t.x, t.y); g.stroke();
    g.fillColor = C(this.pal.accent || '#ffcf5c');
    g.circle(t.x, t.y, 9); g.fill();
    // 抓取物跟随钩尖
    if (s.item) {
      const sc = 0.7 + Math.min(0.7, s.item.weight * 0.1);
      const node = this.itemNodes.get(s.item.id);
      if (node) {
        node.active = true;
        node.setPosition(t.x, t.y - 22, 0);
        node.setScale(sc, sc, 1);
        const sprite = node.getComponent(Sprite);
        const def = s.items.find((x) => x.id === s.item.id);
        if (sprite) { sprite.color = C(def && def.color); sprite.spriteFrame = this.app.sprites.pickup || sprite.spriteFrame; }
        const label = node.getComponentInChildren(Label);
        if (label) label.string = String(s.item.value);
      }
    }
    // 体力指示（钩爪旁）
    const bx = a.x - 60, by = a.y - 74;
    for (let i = 0; i < s.staminaMax; i++) {
      g.fillColor = i < s.stamina ? C(this.pal.ok || '#62d68f') : C('#ffffff', 40);
      g.circle(bx + i * 20, by, 7); g.fill();
    }
    if (s.boostT > 0) {
      g.strokeColor = C(this.pal.accent || '#ffcf5c', 200); g.lineWidth = 4;
      g.circle(t.x, t.y, 16); g.stroke();
    }
    // 连击
    if (s.combo > 0) {
      g.fillColor = C(this.pal.accent2 || '#ff7a59', 200);
      g.circle(a.x + 96, a.y + 6, 14); g.fill();
    }
  }

  drainEvents(rule) {
    const events = rule.drainEvents ? rule.drainEvents() : [];
    for (const ev of events) {
      if (ev.type === 'grab') this.app.sfx('hit');
      else if (ev.type === 'collect') this.app.sfx('click');
      else if (ev.type === 'fire') this.app.sfx('click');
      else if (ev.type === 'boost') this.app.sfx('hit');
      else if (ev.type === 'win') this.app.sfx('win');
      else if (ev.type === 'lose') this.app.sfx('lose');
      else if (ev.type === 'stamina') this.app.sfx('click');
    }
  }

  syncPopups(s) {
    const pops = s.popups || [];
    while (this.popNodes.length < pops.length) {
      let node = this.popPool.size() > 0 ? this.popPool.get() : (this.popupPrefab ? instantiate(this.popupPrefab) : null);
      if (!node) break;
      this.popupLayer.addChild(node);
      this.popNodes.push(node);
    }
    for (let i = 0; i < this.popNodes.length; i++) {
      const node = this.popNodes[i];
      const p = pops[i];
      if (!p) { node.active = false; continue; }
      node.active = true;
      node.setPosition(p.x - this.W / 2, this.H / 2 - p.y - p.t * 40, 0);
      const label = node.getComponentInChildren(Label);
      if (label) { label.string = p.text; label.color = C(p.color); }
      const op = node.getComponent(UIOpacity);
      if (op) op.opacity = Math.max(0, 255 * (1 - p.t / p.life));
    }
  }

  onTap(x, y) { if (this.rule) return this.rule.tap(x, y); return false; }
  onSwipe(dx, dy) { if (this.rule && this.rule.swipe) return this.rule.swipe(dx, dy); return false; }
  attach(rule) { this.rule = rule; }
}
