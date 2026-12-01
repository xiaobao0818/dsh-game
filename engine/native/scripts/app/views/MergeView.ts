/* MergeView.ts —— 合成塔防的原生 Cocos 视图：网格/路径用 Graphics，单位与敌人用 Prefab + 节点池 */
import { _decorator, Component, Node, Label, Graphics, Sprite, UIOpacity, NodePool, instantiate, Prefab, Color, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

function C(hex, a) {
  const h = String(hex || '#ffffff').replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return new Color(parseInt(n.slice(0, 2), 16) || 255, parseInt(n.slice(2, 4), 16) || 255, parseInt(n.slice(4, 6), 16) || 255, a == null ? 255 : a);
}
const TIER_COLORS = ['#8fd3ff', '#62d68f', '#ffd76a', '#ff9f43', '#ff5d5d', '#c86bff'];

@ccclass('MergeView')
export class MergeView extends Component {
  @property(Prefab) unitPrefab = null;
  @property(Prefab) enemyPrefab = null;
  @property(Prefab) popupPrefab = null;

  bind(app, level) {
    this.app = app;
    this.level = level;
    this.W = app.W; this.H = app.H;
    this.pal = (app.content.theme && app.content.theme.palette) || {};
    if (!this.bg) {
      this.bg = this.makeLayer('MergeBg', 0);
      this.grid = this.makeLayer('MergeGrid', 1);
      this.fx = this.makeLayer('MergeFx', 4);
      this.unitLayer = this.makeLayer('MergeUnits', 2);
      this.enemyLayer = this.makeLayer('MergeEnemies', 3);
      this.popupLayer = this.makeLayer('MergePopups', 6);
      this.bgG = this.bg.addComponent(Graphics);
      this.gridG = this.grid.addComponent(Graphics);
      this.fxG = this.fx.addComponent(Graphics);
    }
    this.unitPool = this.unitPool || new NodePool();
    this.enemyPool = this.enemyPool || new NodePool();
    this.popPool = this.popPool || new NodePool();
    this.unitNodes = new Map();
    this.enemyNodes = new Map();
    this.popNodes = [];
    this.tracers = [];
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
    g.fillColor = C(p.sky ? p.sky[0] : '#0d1024');
    g.rect(-W / 2, -H / 2, W, H); g.fill();
    g.fillColor = C(p.sky ? p.sky[1] : '#2a1633', 150);
    g.rect(-W / 2, -H / 2 + H * 0.45, W, H * 0.55); g.fill();
    // 路径（横向带）
    const path = this.level.path;
    if (path && path.length >= 2) {
      const y = path[0].y;
      g.fillColor = C(p.ground || '#3b2b3f');
      const a = this.L(-60, y - 46), b = this.L(W + 60, y + 46);
      g.rect(a.x, b.y, W + 120, 92); g.fill();
      g.strokeColor = C(p.accent2 || '#ff7a59', 140); g.lineWidth = 3;
      g.moveTo(a.x, this.H / 2 - y); g.lineTo(b.x, this.H / 2 - y); g.stroke();
    }
    // 山门（道路终点）
    const gate = this.L(60, this.level.path ? this.level.path[0].y : 150);
    g.fillColor = C(p.enemy2 || '#6f2436');
    g.roundRect(gate.x - 18, gate.y - 56, 40, 112, 8); g.fill();
    g.strokeColor = C(p.accent || '#ffcf5c', 180); g.lineWidth = 3;
    g.roundRect(gate.x - 18, gate.y - 56, 40, 112, 8); g.stroke();
  }

  render(rule) {
    const s = rule.snapshot();
    this.W = this.app.W; this.H = this.app.H;
    const selected = s.selectedUnitId;
    // 网格
    const g = this.gridG;
    g.clear();
    const gr = s.grid;
    for (let row = 0; row < gr.rows; row++) {
      for (let col = 0; col < gr.cols; col++) {
        const dx = gr.x + col * gr.cell + gr.cell / 2;
        const dy = gr.y + row * gr.cell + gr.cell / 2;
        const p = this.L(dx, dy);
        const unit = s.units.find((u) => u.col === col && u.row === row);
        g.fillColor = unit ? C(this.pal.accent || '#ffcf5c', 22) : C('#ffffff', 10);
        g.roundRect(p.x - gr.cell / 2 + 4, p.y - gr.cell / 2 + 4, gr.cell - 8, gr.cell - 8, 12); g.fill();
        g.strokeColor = C('#ffffff', 34); g.lineWidth = 1.5;
        g.roundRect(p.x - gr.cell / 2 + 4, p.y - gr.cell / 2 + 4, gr.cell - 8, gr.cell - 8, 12); g.stroke();
        if (selected && unit && unit.id === selected) {
          g.strokeColor = C(this.pal.accent || '#ffcf5c', 230); g.lineWidth = 4;
          g.roundRect(p.x - gr.cell / 2 + 2, p.y - gr.cell / 2 + 2, gr.cell - 4, gr.cell - 4, 14); g.stroke();
        }
      }
    }
    // 范围圈（选中单位）
    if (selected) {
      const u = s.units.find((x) => x.id === selected);
      if (u) {
        const c = this.L(gr.x + u.col * gr.cell + gr.cell / 2, gr.y + u.row * gr.cell + gr.cell / 2);
        g.strokeColor = C(this.pal.accent || '#ffcf5c', 120); g.lineWidth = 2;
        g.circle(c.x, c.y, u.range); g.stroke();
      }
    }
    this.syncUnits(s);
    this.syncEnemies(s);
    this.drawFx(rule, s);
    this.syncPopups(s);
    // 单位攻击线
    this.drainTracers(rule);
  }

  syncUnits(s) {
    const seen = new Set();
    for (const u of s.units) {
      seen.add(u.id);
      let node = this.unitNodes.get(u.id);
      if (!node) {
        node = this.unitPool.size() > 0 ? this.unitPool.get() : (this.unitPrefab ? instantiate(this.unitPrefab) : null);
        if (!node) continue;
        this.unitLayer.addChild(node);
        this.unitNodes.set(u.id, node);
      }
      const gr = s.grid;
      const dx = gr.x + u.col * gr.cell + gr.cell / 2;
      const dy = gr.y + u.row * gr.cell + gr.cell / 2;
      node.setPosition(dx - this.W / 2, this.H / 2 - dy, 0);
      const scale = 0.82 + u.tier * 0.14 + (u.flash ? 0.12 : 0);
      node.setScale(scale, scale, 1);
      const sprite = node.getComponent(Sprite);
      if (sprite) { sprite.color = C(TIER_COLORS[Math.min(TIER_COLORS.length - 1, u.tier - 1)]); sprite.enabled = !!this.app.sprites.unit; sprite.spriteFrame = this.app.sprites.unit || sprite.spriteFrame; }
      const label = node.getComponentInChildren(Label);
      if (label) { label.string = String(u.tier) + (u.buffs ? '↑' + u.buffs : ''); label.fontSize = u.tier >= 4 ? 24 : 20; }
    }
    for (const [id, node] of this.unitNodes) {
      if (seen.has(id)) continue;
      this.unitLayer.removeChild(node);
      this.unitPool.put(node);
      this.unitNodes.delete(id);
    }
  }

  syncEnemies(s) {
    const seen = new Set();
    for (const e of s.enemies) {
      seen.add(e.id);
      let node = this.enemyNodes.get(e.id);
      if (!node) {
        node = this.enemyPool.size() > 0 ? this.enemyPool.get() : (this.enemyPrefab ? instantiate(this.enemyPrefab) : null);
        if (!node) continue;
        this.enemyLayer.addChild(node);
        this.enemyNodes.set(e.id, node);
      }
      node.setPosition(e.x - this.W / 2, this.H / 2 - e.y, 0);
      const sc = (e.boss ? 1.35 : 0.9) * (e.maxHp > 200 ? 1.15 : 1);
      node.setScale(sc, sc, 1);
      const sprite = node.getComponent(Sprite);
      if (sprite) { sprite.color = e.boss ? C(this.pal.danger || '#ff5d5d') : C(this.pal.enemy || '#c85a6a'); sprite.enabled = !!this.app.sprites.enemy; sprite.spriteFrame = (e.boss ? this.app.sprites.boss : this.app.sprites.enemy) || this.app.sprites.enemy || sprite.spriteFrame; }
      const label = node.getComponentInChildren(Label);
      if (label) label.string = e.boss ? 'BOSS' : '';
    }
    for (const [id, node] of this.enemyNodes) {
      if (seen.has(id)) continue;
      this.enemyLayer.removeChild(node);
      this.enemyPool.put(node);
      this.enemyNodes.delete(id);
    }
  }

  drawFx(rule, s) {
    const g = this.fxG;
    g.clear();
    // 敌人血条
    for (const e of s.enemies) {
      const p = this.L(e.x, e.y - 30);
      const w = e.boss ? 84 : 44, h = 6;
      g.fillColor = C('#00000099');
      g.rect(p.x - w / 2, p.y, w, h); g.fill();
      g.fillColor = C(e.boss ? (this.pal.danger || '#ff5d5d') : (this.pal.ok || '#62d68f'));
      g.rect(p.x - w / 2, p.y, Math.max(1, w * Math.max(0, e.hp / e.maxHp)), h); g.fill();
    }
    // 命中拖影
    for (const t of this.tracers) {
      const k = Math.max(0, t.life / 0.14);
      g.strokeColor = C(this.pal.accent || '#ffcf5c', Math.round(200 * k)); g.lineWidth = 2 + 2 * k;
      const a = this.L(t.x1, t.y1), b = this.L(t.x2, t.y2);
      g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
  }

  drainTracers(rule) {
    for (const t of this.tracers) t.life -= 1 / 60;
    this.tracers = this.tracers.filter((t) => t.life > 0).slice(-40);
    const events = rule.drainEvents ? rule.drainEvents() : [];
    for (const ev of events) {
      if (ev.type === 'hit') this.tracers.push({ x1: ev.x, y1: ev.y, x2: ev.tx, y2: ev.ty, life: 0.14 });
      else if (ev.type === 'kill') { this.app.sfx('hit'); this.spawnRing(ev.x, ev.y, ev.boss ? '#ff5d5d' : this.pal.accent || '#ffcf5c'); }
      else if (ev.type === 'place') this.app.sfx('click');
      else if (ev.type === 'merge') this.app.sfx('win');
      else if (ev.type === 'leak') this.app.sfx('lose');
      else if (ev.type === 'win') this.app.sfx('win');
      else if (ev.type === 'lose') this.app.sfx('lose');
    }
  }

  spawnRing(x, y, col) { this.rings = this.rings || []; this.rings.push({ x, y, t: 0, col }); if (this.rings.length > 18) this.rings.shift(); }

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
      node.setPosition(p.x - this.W / 2, this.H / 2 - p.y - p.t * 46, 0);
      const label = node.getComponentInChildren(Label);
      if (label) { label.string = p.text; label.color = C(p.color); }
      const op = node.getComponent(UIOpacity);
      if (op) op.opacity = Math.max(0, 255 * (1 - p.t / p.life));
    }
  }

  onTap(x, y) { if (this.rule) return this.rule.tap(x, y); return false; }
  attach(rule) { this.rule = rule; }
}
