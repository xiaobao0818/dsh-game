/* GameApp.ts —— 原生 Cocos 游戏宿主：场景流、标题/选关/战斗/暂停/结算/设置/结局、
 * 输入、存档、音频、固定步长、调试接口（window.__game）。
 * 规则层在 assets/scripts/rules/*（纯逻辑），本组件只做输入→动作→视图。
 */
import {
  _decorator, Component, Node, Label, Graphics, Button, UITransform, Color, Vec3,
  Prefab, SpriteFrame, resources, input, Input, profiler, director, UIOpacity, Canvas,
} from 'cc';
import { CONTENT } from '../game/content';
import { RuleBridge } from './RuleBridge';
import { SaveStore } from './SaveStore';
import { AudioManager } from './AudioManager';
import { MergeView } from './views/MergeView';
import { HookView } from './views/HookView';
import { makeNode, makeLabel, makeButton, makeToggle, makeBar, clearNode, color, place } from './UI';

const { ccclass, property } = _decorator;

@ccclass('GameApp')
export class GameApp extends Component {
  @property(Node) worldRoot: Node = null;
  @property(Node) uiRoot: Node = null;
  @property(Node) titleScreen: Node = null;
  @property(Node) levelsScreen: Node = null;
  @property(Node) playScreen: Node = null;
  @property(Node) resultScreen: Node = null;
  @property(Node) pauseScreen: Node = null;
  @property(Node) settingsScreen: Node = null;
  @property(Node) endingScreen: Node = null;
  @property(Prefab) unitPrefab: Prefab = null;
  @property(Prefab) enemyPrefab: Prefab = null;
  @property(Prefab) pickupPrefab: Prefab = null;
  @property(Prefab) popupPrefab: Prefab = null;
  // 可在编辑器里直接改的调参字段（序列化属性）
  @property timeScale: number = 1;
  @property spawnSeed: number = 0;
  @property showDebugHints: boolean = false;
  @property(Color) accentColor: Color = new Color(255, 207, 92, 255);

  /* ------------------------------ 生命周期 ------------------------------ */
  start() {
    this.content = CONTENT;
    this.W = this.content.designResolution.width;
    this.H = this.content.designResolution.height;
    this.portrait = this.content.orientation === 'portrait';
    this.pal = (this.content.theme && this.content.theme.palette) || {};
    const canvas = this.node.parent;
    this.canvasTf = canvas ? canvas.getComponent(UITransform) : null;
    this.sprites = {};
    this.buttons = [];
    this.scene = 'title';
    this.levelId = 0;
    this.paused = false;
    this.finishing = 0;
    this.fps = 60;
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    this.save = new SaveStore(this.content.gameId || this.content.slug, this.content.saveDefaults || {});
    this.audio = new AudioManager();
    this.audio.init(this.node);
    this.audio.setMusic(!!this.save.settings.music);
    this.audio.setSfx(!!this.save.settings.sfx);
    this.bridge = new RuleBridge();
    this.bridge.timeScale = this.timeScale;
    this.resourcesReady = false;
    this.loadAssets();
    this.buildScreens();
    this.bindInput();
    this.show('title');
    this.exposeDebug();
    // 关闭引擎自带的 FPS/统计浮层（验收截图里只保留游戏 UI）
    try { if (profiler && profiler.hideStats) profiler.hideStats(); } catch (e) { /* 非调试构建没有 profiler */ }
    this.scheduleOnce(() => this.audio.playMusic('bgm'), 0.3);
  }

  loadAssets() {
    const load = (path, key) => new Promise((resolve) => {
      resources.load(path, SpriteFrame, (err, sf) => { if (!err && sf) this.sprites[key] = sf; resolve(); });
    });
    Promise.all([
      load('sprites/unit/spriteFrame', 'unit'),
      load('sprites/enemy/spriteFrame', 'enemy'),
      load('sprites/boss/spriteFrame', 'boss'),
      load('sprites/pickup/spriteFrame', 'pickup'),
      load('sprites/popup/spriteFrame', 'popup'),
    ]).then(() => {
      this.resourcesReady = true;
      this.audio.load();
    });
  }

  /* ------------------------------ 屏幕 ------------------------------ */
  screens() {
    return {
      title: this.titleScreen, levels: this.levelsScreen, play: this.playScreen,
      result: this.resultScreen, pause: this.pauseScreen, settings: this.settingsScreen, ending: this.endingScreen,
    };
  }
  buildScreens() {
    const s = this.screens();
    for (const k of Object.keys(s)) {
      if (!s[k]) s[k] = makeNode('Screen_' + k, this.uiRoot, this.W, this.H);
      s[k].active = false;
    }
    this.buttons = [];
  }
  show(name) {
    const s = this.screens();
    for (const k of Object.keys(s)) if (s[k]) s[k].active = k === name;
    this.scene = name;
    this.buttons = [];
    if (name === 'title') this.buildTitle();
    else if (name === 'levels') this.buildLevels();
    else if (name === 'play') this.buildHud();
    else if (name === 'result') this.buildResult();
    else if (name === 'pause') this.buildPause();
    else if (name === 'settings') this.buildSettings();
    else if (name === 'ending') this.buildEnding();
  }

  clearScreen(node) { clearNode(node); this.buttons = []; }

  titleText(parent, text, size, hex, dx, dy, opts) {
    return makeLabel(parent, text, size, hex, dx, dy, Object.assign({ W: this.W, H: this.H, bold: true, align: 'center' }, opts || {}));
  }
  addButton(parent, opts) {
    const btn = makeButton(parent, Object.assign({ W: this.W, H: this.H }, opts));
    this.buttons.push(btn);
    return btn;
  }

  buildTitle() {
    const node = this.titleScreen;
    this.clearScreen(node);
    const g = makeNode('TitleBg', node, this.W, this.H).addComponent(Graphics);
    g.fillColor = color(this.pal.sky ? this.pal.sky[0] : '#0d1024');
    g.rect(-this.W / 2, -this.H / 2, this.W, this.H); g.fill();
    g.fillColor = color(this.pal.sky ? this.pal.sky[1] : '#2a1633', 170);
    g.rect(-this.W / 2, -this.H / 2, this.W, this.H * 0.55); g.fill();
    // 装饰：山门剪影
    g.fillColor = color(this.pal.groundDark || '#211827');
    g.rect(-this.W / 2, -this.H / 2, this.W, this.H * 0.28); g.fill();
    this.titleText(node, this.content.title, this.portrait ? 62 : 72, '#ffe9b0', this.W / 2, this.H * (this.portrait ? 0.16 : 0.2));
    this.titleText(node, this.content.tagline || '', 22, '#ffffffcc', this.W / 2, this.H * (this.portrait ? 0.16 : 0.2) + 66, { bold: false });
    const next = Math.min(this.save.data.unlocked || 1, this.content.levels.length);
    const label = (this.save.data.totalClears || 0) > 0 ? '继续游戏 · 第' + next + '关' : '开始游戏';
    this.addButton(node, { name: 'start', label, x: this.W / 2, y: this.H * (this.portrait ? 0.52 : 0.6), w: Math.min(460, this.W * 0.6), h: 82, size: 30, fill: this.hexOfAccent(), stroke: '#ffffff55', onClick: () => { this.audio.sfxPlay('click'); this.startLevel(next); } });
    const sw = Math.min(220, this.W * 0.26), gap = 14;
    const y2 = this.H * (this.portrait ? 0.52 : 0.6) + 100;
    const items = [['选关', () => this.show('levels')], ['设置', () => this.show('settings')]];
    const totalW = items.length * sw + (items.length - 1) * gap;
    items.forEach(([lb, fn], i) => this.addButton(node, { label: lb, x: this.W / 2 - totalW / 2 + i * (sw + gap) + sw / 2, y: y2, w: sw, h: 54, size: 21, fill: '#1a1f33cc', stroke: '#ffffff55', color: '#ffe9b0', onClick: () => { this.audio.sfxPlay('click'); fn(); } }));
    this.titleText(node, '目标：' + (this.content.help.goal || '').slice(0, 42), 17, '#ffffff99', this.W / 2, y2 + 70, { bold: false });
    this.titleText(node, '原生 Cocos · 触控/鼠标 · 本地存档', 15, '#ffffff77', this.W / 2, this.H - 30, { bold: false });
  }
  /** 供视图层调用音效（view 只认 app.sfx） */
  sfx(name) { try { this.audio.sfxPlay(name); } catch (e) { /* 无音频环境忽略 */ } }
  haptic(ms) { if (this.save.settings.haptic && typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(ms || 8); } catch (e) { /* ignore */ } } }
  hexOfAccent() {
    const c = this.accentColor;
    if (!c) return this.pal.accent || '#ffcf5c';
    const hx = (v) => ('0' + Math.round(v).toString(16)).slice(-2);
    return '#' + hx(c.r) + hx(c.g) + hx(c.b);
  }

  buildLevels() {
    const node = this.levelsScreen;
    this.clearScreen(node);
    const g = makeNode('LevelsBg', node, this.W, this.H).addComponent(Graphics);
    g.fillColor = color('#12162a'); g.rect(-this.W / 2, -this.H / 2, this.W, this.H); g.fill();
    this.titleText(node, '选择关卡', 40, '#ffffff', this.W / 2, 70);
    this.titleText(node, '★ ' + this.save.totalStars() + ' / ' + this.content.levels.length * 3, 20, '#ffd76a', this.W - 90, 70, { bold: false });
    this.addButton(node, { label: '←', x: 56, y: 66, w: 64, h: 54, size: 26, fill: '#ffffff22', onClick: () => this.show('title') });
    const cols = this.portrait ? 4 : 8;
    const cellW = Math.min(110, (this.W - 120) / cols);
    const startX = (this.W - cols * cellW) / 2 + cellW / 2;
    const startY = 190;
    this.content.levels.forEach((lv, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = startX + col * cellW;
      const y = startY + row * (cellW + 16);
      const unlocked = this.save.isUnlocked(lv.id);
      const stars = this.save.starOf(lv.id);
      const card = makeNode('Lv' + lv.id, node, cellW - 8, cellW - 8);
      place(card, x, y, this.W, this.H);
      const cg = card.addComponent(Graphics);
      cg.fillColor = color(unlocked ? (lv.boss ? '#5c2436' : '#202840') : '#181a24');
      cg.roundRect(-(cellW - 8) / 2, -(cellW - 8) / 2, cellW - 8, cellW - 8, 14); cg.fill();
      cg.strokeColor = color(stars > 0 ? '#ffd76a' : '#ffffff33'); cg.lineWidth = 2;
      cg.roundRect(-(cellW - 8) / 2, -(cellW - 8) / 2, cellW - 8, cellW - 8, 14); cg.stroke();
      const lab = makeLabel(card, unlocked ? String(lv.id) : '锁', 26, unlocked ? '#ffffff' : '#ffffff44', 0, 4);
      lab.node.setPosition(0, 16, 0);
      const sub = makeLabel(card, unlocked ? (stars > 0 ? '★'.repeat(stars) : '未通关') : '未解锁', 13, stars > 0 ? '#ffd76a' : '#ffffff66', 0, -22);
      sub.node.setPosition(0, -24, 0);
      if (unlocked) {
        const b = card.addComponent(Button);
        b.transition = Button.Transition.SCALE;
        b.zoomScale = 0.94;
        card.on(Button.EventType.CLICK, () => { this.audio.sfxPlay('click'); this.startLevel(lv.id); });
        const cardRect = { x: x - (cellW - 8) / 2, y: y - (cellW - 8) / 2, w: cellW - 8, h: cellW - 8 };
        this.buttons.push({ node: card, label: lab.label, rect: cardRect, r: cardRect, text: 'Lv' + lv.id, action: () => this.startLevel(lv.id) });
      }
    });
  }

  /* ------------------------------ 战斗 ------------------------------ */
  startLevel(id) {
    const level = this.bridge.levelById(id);
    if (!level) return false;
    this.levelId = level.id;
    this.finishing = 0;
    this.paused = false;
    this.rule = this.bridge.start(level.id, this.spawnSeed);
    if (this.view && this.view.node && this.view.node.isValid) { this.view.node.destroy(); }
    const holder = new Node('World_' + this.content.genre);
    this.worldRoot.addChild(holder);
    this.view = holder.addComponent(this.content.genre === 'hook' ? HookView : MergeView);
    if (this.view instanceof MergeView) { this.view.unitPrefab = this.unitPrefab; this.view.enemyPrefab = this.enemyPrefab; this.view.popupPrefab = this.popupPrefab; }
    else { this.view.pickupPrefab = this.pickupPrefab; this.view.popupPrefab = this.popupPrefab; }
    this.view.bind(this, level);
    this.view.attach(this.rule);
    this.show('play');
    return true;
  }

  buildHud() {
    const node = this.playScreen;
    this.clearScreen(node);
    this.hudG = makeNode('HudBg', node, this.W, this.H).addComponent(Graphics);
    this.hudLabels = {};
    const y0 = 34;
    this.hudLabels.title = makeLabel(node, '', 20, '#ffffff', 26, y0, { W: this.W, H: this.H, align: 'left' });
    this.hudLabels.title.node.setPosition(-this.W / 2 + 26, this.H / 2 - y0, 0);
    this.hudLabels.gold = makeLabel(node, '', 20, '#ffd76a', 0, 0, { W: this.W, H: this.H, align: 'right' });
    this.hudLabels.gold.node.setPosition(this.W / 2 - 108, this.H / 2 - 34, 0);
    this.hudLabels.info = makeLabel(node, '', 17, '#ffffffcc', 0, 0, { W: this.W, H: this.H, bold: false, align: 'left' });
    this.hudLabels.hint = makeLabel(node, '', 16, '#ffffffaa', 0, 0, { W: this.W, H: this.H, bold: false, align: 'left' });
    this.addButton(node, { name: 'pause', label: '⏸', x: this.W - 46, y: 38, w: 62, h: 52, size: 24, fill: '#0a0e18aa', stroke: '#ffffff33', onClick: () => this.pause(true) });
  }

  drawHud() {
    if (this.scene !== 'play' || !this.rule) return;
    const s = this.rule.snapshot();
    const g = this.hudG;
    g.clear();
    // 顶部条
    g.fillColor = color('#0b0f1ccc');
    g.rect(-this.W / 2, this.H / 2 - 82, this.W, 82); g.fill();
    const lv = this.bridge.level;
    this.hudLabels.title.label.string = '第' + lv.id + '关 · ' + lv.name;
    // 金币
    const goldText = this.content.genre === 'hook' ? '得分 ' + s.score + ' / ' + s.quota : '金币 ' + Math.round(s.gold);
    this.hudLabels.gold.label.string = goldText;
    this.hudLabels.gold.node.setPosition(this.W / 2 - 108, this.H / 2 - 34, 0);
    if (this.content.genre === 'hook') {
      this.hudLabels.info.label.string = '时间 ' + Math.ceil(s.time) + 's · 体力 ' + s.stamina + '/' + s.staminaMax + (s.item ? ' · 抓住 ' + s.item.name : '');
      const ratio = s.quota > 0 ? Math.min(1, s.score / s.quota) : 0;
      makeBar(g, 20, 92, this.W - 40, 12, ratio, this.pal.ok || '#62d68f', this.pal.accent || '#ffcf5c', this.W, this.H);
      this.hudLabels.hint.label.string = '点击发射钩爪 · 回收时下滑加速';
    } else {
      this.hudLabels.info.label.string = '山门 ' + Math.max(0, Math.round(s.baseHp)) + '/' + s.baseHpMax + ' · 波次 ' + s.spawned + '/' + s.totalEnemies + ' · 击杀 ' + s.kills;
      makeBar(g, 20, 92, this.W - 40, 12, s.baseHp / Math.max(1, s.baseHpMax), this.pal.ok || '#62d68f', this.pal.danger || '#ff5d5d', this.W, this.H);
      const sel = s.units.find((u) => u.id === s.selectedUnitId);
      this.hudLabels.hint.label.string = sel ? ('已选 Lv.' + sel.tier + '（范围 ' + sel.range + '，增益 +' + Math.round(sel.buff * 100) + '%）· 点同级合成 / 再点出售') : '点空格放兵 · 点两个同级单位合成';
    }
    this.hudLabels.info.node.setPosition(-this.W / 2 + 22, this.H / 2 - 58, 0);
    // 提示放到底部（顶栏只有 82px，避免压到战斗区/被裁切）
    this.hudLabels.hint.node.setPosition(-this.W / 2 + 22, -this.H / 2 + 26, 0);
  }

  pause(on) {
    if (this.scene !== 'play' && on) return;
    this.paused = !!on;
    if (on) {
      this.show('pause');
      this.pauseScreen.active = true;
      this.playScreen.active = true;
      this.scene = 'pause';
    } else {
      this.pauseScreen.active = false;
      this.playScreen.active = true;
      this.scene = 'play';
    }
  }

  buildPause() {
    const node = this.pauseScreen;
    this.clearScreen(node);
    const g = makeNode('PauseBg', node, this.W, this.H).addComponent(Graphics);
    g.fillColor = color('#060810aa'); g.rect(-this.W / 2, -this.H / 2, this.W, this.H); g.fill();
    const pw = Math.min(520, this.W * 0.62), ph = 420;
    const px = this.W / 2, py = this.H / 2 - 20;
    g.fillColor = color('#14182ccc'); g.roundRect(-pw / 2, -ph / 2, pw, ph, 22); g.fill();
    this.titleText(node, '已暂停', 34, '#ffffff', px, py - 150);
    this.addButton(node, { label: '继续', x: px, y: py - 60, w: pw * 0.7, h: 58, size: 24, fill: this.hexOfAccent(), color: '#1a1206', onClick: () => this.pause(false) });
    this.addButton(node, { label: '重开本关', x: px, y: py + 10, w: pw * 0.7, h: 54, size: 22, fill: '#ffffff22', onClick: () => { this.pause(false); this.startLevel(this.levelId); } });
    this.addButton(node, { label: '返回选关', x: px, y: py + 78, w: pw * 0.7, h: 50, size: 21, fill: '#ffffff18', onClick: () => { this.paused = false; this.show('levels'); } });
    this.addToggle(node, 'music', '音乐', this.save.settings.music, px - pw * 0.18, py + 150, 150, (v) => { this.save.setSetting('music', v); this.audio.setMusic(v); });
    this.addToggle(node, 'sfx', '音效', this.save.settings.sfx, px + pw * 0.18, py + 150, 150, (v) => { this.save.setSetting('sfx', v); this.audio.setSfx(v); });
  }

  addToggle(parent, key, label, on, x, y, w, onChange) {
    let state = !!on;
    const btn = makeToggle(parent, {
      W: this.W, H: this.H, name: key, label, on: state, x, y, w, h: 50, size: 19, fill: '#ffffff14', stroke: '#ffffff33',
      onChange: (v) => { state = v; onChange(v); },
    });
    this.buttons.push(btn);
    return btn;
  }

  buildSettings() {
    const node = this.settingsScreen;
    this.clearScreen(node);
    const g = makeNode('SetBg', node, this.W, this.H).addComponent(Graphics);
    g.fillColor = color('#12162a'); g.rect(-this.W / 2, -this.H / 2, this.W, this.H); g.fill();
    this.titleText(node, '设置', 38, '#ffffff', this.W / 2, 70);
    this.addButton(node, { label: '←', x: 56, y: 66, w: 64, h: 54, size: 26, fill: '#ffffff22', onClick: () => this.show('title') });
    const x = this.W / 2, w = Math.min(560, this.W * 0.7);
    let y = 180;
    this.addToggle(node, 'music', '音乐', this.save.settings.music, x, y, w, (v) => { this.save.setSetting('music', v); this.audio.setMusic(v); }); y += 74;
    this.addToggle(node, 'sfx', '音效', this.save.settings.sfx, x, y, w, (v) => { this.save.setSetting('sfx', v); this.audio.setSfx(v); }); y += 74;
    this.addToggle(node, 'haptic', '震动反馈', this.save.settings.haptic, x, y, w, (v) => this.save.setSetting('haptic', v)); y += 74;
    this.addToggle(node, 'lowfx', '低动态效果', this.save.settings.lowfx, x, y, w, (v) => this.save.setSetting('lowfx', v)); y += 90;
    this.addButton(node, { label: '清除存档', x, y, w, h: 56, size: 21, fill: '#ff5d5d55', stroke: '#ff8888aa', onClick: () => { this.save.reset(); this.show('title'); } });
    this.titleText(node, '存档只在本机；刷新/重开浏览器会保留。', 15, '#ffffff88', x, y + 60, { bold: false });
  }

  finishLevel() {
    if (!this.rule) return;
    const res = this.rule.result ? this.rule.result() : { win: this.rule.status === 'won', stars: 0, score: 0 };
    const win = this.rule.status === 'won';
    this.lastResult = res;
    if (win) this.save.complete(this.levelId, res.stars, res.score);
    this.paused = false;
    const isLast = this.levelId >= this.content.levels.length;
    if (win && isLast) { this.show('ending'); return; }
    this.show('result');
  }

  buildResult() {
    const node = this.resultScreen;
    this.clearScreen(node);
    const res = this.lastResult || { win: false, stars: 0, score: 0 };
    const g = makeNode('ResBg', node, this.W, this.H).addComponent(Graphics);
    g.fillColor = color('#060810cc'); g.rect(-this.W / 2, -this.H / 2, this.W, this.H); g.fill();
    const pw = Math.min(600, this.W * 0.72), ph = 420, px = this.W / 2, py = this.H / 2;
    g.fillColor = color('#161a2eee'); g.roundRect(px - this.W / 2 - pw / 2, this.H / 2 - py - ph / 2, pw, ph, 24); g.fill();
    this.titleText(node, res.win ? '通关！' : '再战一次', 44, res.win ? '#ffd76a' : '#ff8a8a', px, py - 140);
    this.titleText(node, '第 ' + this.levelId + ' 关 · 得分 ' + (res.score || 0), 20, '#ffffffaa', px, py - 92, { bold: false });
    const stars = res.win ? (res.stars || 1) : 0;
    this.titleText(node, '★'.repeat(stars) + '☆'.repeat(3 - stars), 40, '#ffd76a', px, py - 40);
    if (res.win) {
      const next = this.levelId + 1;
      this.addButton(node, { label: next <= this.content.levels.length ? '下一关' : '查看结局', x: px, y: py + 50, w: pw * 0.68, h: 60, size: 25, fill: this.hexOfAccent(), color: '#1a1206', onClick: () => this.startLevel(Math.min(next, this.content.levels.length)) });
      this.addButton(node, { label: '重玩', x: px, y: py + 118, w: pw * 0.68, h: 50, size: 21, fill: '#ffffff22', onClick: () => this.startLevel(this.levelId) });
      this.addButton(node, { label: '返回选关', x: px, y: py + 178, w: pw * 0.68, h: 46, size: 19, fill: '#ffffff14', onClick: () => this.show('levels') });
    } else {
      this.addButton(node, { label: '再来一次', x: px, y: py + 50, w: pw * 0.68, h: 62, size: 25, fill: this.hexOfAccent(), color: '#1a1206', onClick: () => this.startLevel(this.levelId) });
      this.addButton(node, { label: '返回选关', x: px, y: py + 126, w: pw * 0.68, h: 46, size: 19, fill: '#ffffff14', onClick: () => this.show('levels') });
    }
  }

  buildEnding() {
    const node = this.endingScreen;
    this.clearScreen(node);
    const g = makeNode('EndBg', node, this.W, this.H).addComponent(Graphics);
    g.fillColor = color('#070912'); g.rect(-this.W / 2, -this.H / 2, this.W, this.H); g.fill();
    for (let i = 0; i < 40; i++) {
      g.fillColor = color('#ffffff', 40 + (i % 5) * 20);
      g.circle(-this.W / 2 + (i * 97) % this.W, -this.H / 2 + (i * 53) % this.H, 1.6); g.fill();
    }
    this.titleText(node, '结局 · 守住了', 52, '#ffd76a', this.W / 2, this.H * 0.24);
    this.titleText(node, this.content.title + ' 全部 ' + this.content.levels.length + ' 关完成', 24, '#ffffff', this.W / 2, this.H * 0.24 + 66, { bold: false });
    const total = this.save.totalStars();
    this.titleText(node, '★ ' + total + ' / ' + this.content.levels.length * 3 + ' · 通关次数 ' + (this.save.data.totalClears || 0), 20, '#ffd76acc', this.W / 2, this.H * 0.24 + 112, { bold: false });
    this.titleText(node, this.content.genre === 'hook' ? '打捞队带着满船宝物返航，港口的灯为你亮起。' : '最后一只来敌倒下，山门的灯重新亮起。', 19, '#ffffffcc', this.W / 2, this.H * 0.5, { bold: false });
    this.addButton(node, { label: '再来一轮', x: this.W / 2, y: this.H * 0.62, w: Math.min(420, this.W * 0.6), h: 64, size: 24, fill: this.hexOfAccent(), color: '#1a1206', onClick: () => this.startLevel(1) });
    this.addButton(node, { label: '返回标题', x: this.W / 2, y: this.H * 0.62 + 84, w: Math.min(420, this.W * 0.6), h: 54, size: 21, fill: '#ffffff22', onClick: () => this.show('title') });
  }

  /* ------------------------------ 输入 ------------------------------ */
  bindInput() {
    this.touchStart = null;
    this.drag = null;
    input.on(Input.EventType.TOUCH_START, (e) => this.onTouchStart(e), this);
    input.on(Input.EventType.TOUCH_MOVE, (e) => this.onTouchMove(e), this);
    input.on(Input.EventType.TOUCH_END, (e) => this.onTouchEnd(e), this);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') { if (this.scene === 'play') this.pause(true); else if (this.scene === 'pause') this.pause(false); }
        if (ev.key === 'Enter' || ev.key === ' ') { if (this.scene === 'title') this.startLevel(Math.min(this.save.data.unlocked || 1, this.content.levels.length)); else if (this.scene === 'result' && this.lastResult && this.lastResult.win) this.startLevel(Math.min(this.levelId + 1, this.content.levels.length)); }
      });
    }
  }
  toDesign(e) {
    const ui = e.getUILocation();
    if (this.canvasTf) {
      const local = this.canvasTf.convertToNodeSpaceAR(new Vec3(ui.x, ui.y, 0));
      return { x: local.x + this.W / 2, y: this.H / 2 - local.y };
    }
    return { x: ui.x, y: ui.y };
  }
  hitButton(x, y) {
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      const r = b.rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return b;
    }
    return null;
  }
  onTouchStart(e) { const p = this.toDesign(e); this.touchStart = p; this.drag = { x: p.x, y: p.y }; }
  onTouchMove(e) {
    if (!this.drag) return;
    const p = this.toDesign(e);
    this.drag.dx = p.x - this.drag.x;
    this.drag.dy = p.y - this.drag.y;
  }
  onTouchEnd(e) {
    const p = this.toDesign(e);
    const btn = this.hitButton(p.x, p.y);
    if (btn && btn.action) { btn.action(); this.touchStart = null; this.drag = null; return; }
    if (this.scene === 'play' && !this.paused && this.view) {
      const d = this.drag;
      if (d && Math.abs(d.dy || 0) > 40 && Math.abs(d.dy) > Math.abs(d.dx || 0) * 1.2 && this.view.onSwipe) {
        this.view.onSwipe(d.dx || 0, d.dy);
      } else if (this.view.onTap) this.view.onTap(p.x, p.y);
    }
    this.touchStart = null;
    this.drag = null;
  }

  /* ------------------------------ 每帧 ------------------------------ */
  update(dt) {
    this.fpsAcc += dt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) { this.fps = this.fpsFrames / this.fpsAcc; this.fpsAcc = 0; this.fpsFrames = 0; }
    if (this.scene === 'play' && !this.paused && this.rule) {
      this.bridge.update(dt);
      if (this.view) this.view.render(this.rule);
      this.drawHud();
      if (this.rule.status !== 'playing' && !this.finishing) this.finishing = 0.9;
      if (this.finishing > 0) {
        this.finishing -= dt;
        if (this.finishing <= 0) { this.finishing = 0; this.finishLevel(); }
      }
    }
  }

  /* ------------------------------ 调试接口 ------------------------------ */
  exposeDebug() {
    if (typeof window === 'undefined') return;
    const app = this;
    const api = {
      get scene() { return app.scene; },
      get levelId() { return app.levelId; },
      get rule() { return app.rule; },
      get save() { return app.save; },
      get W() { return app.W; },
      get H() { return app.H; },
      get portrait() { return app.portrait; },
      get fps() { return app.fps; },
      get buttons() { return app.buttons; },
      get content() { return app.content; },
      get paused() { return app.paused; },
      begin() { app.audio.playMusic('bgm'); },
      startLevel(id) { return app.startLevel(id); },
      pause(on) { app.pause(!!on); },
      show(name) { app.show(name); return app.scene; },
      finishLevel() { app.finishLevel(); },
      fastForward(seconds) {
        if (app.scene !== 'play' || !app.rule) return 'no-play';
        const steps = Math.round((seconds || 60) * 60);
        for (let i = 0; i < steps && app.rule.status === 'playing'; i++) { app.rule.bot(1 / 60); app.bridge.update(1 / 60); }
        if (app.view) app.view.render(app.rule);
        app.drawHud();
        return app.rule.status;
      },
      simulateAll(opts) { return app.bridge.simulateAll(opts || {}); },
      simulateLevel(id, opts) { const lv = app.bridge.levelById(id); return app.bridge.simulate(lv, opts || {}); },
      onDown(x, y) {
        const btn = app.hitButton(x, y);
        if (btn && btn.action) { btn.action(); return 'button'; }
        if (app.scene === 'play' && !app.paused && app.view && app.view.onTap) { app.view.onTap(x, y); return 'rule'; }
        return 'none';
      },
      onUp() {},
      get tuning() { return { timeScale: app.timeScale, spawnSeed: app.spawnSeed, accent: app.hexOfAccent() }; },
      // ---- 验收/审美清单用：把「画面里有什么」变成可计算的事实（只读） ----
      uiInventory() {
        const scene = director.getScene();
        let canvasNode = scene && scene.getChildByName('Canvas');
        if (!canvasNode) canvasNode = (scene && scene.children.find((c) => c.getComponent(Canvas))) || null;
        const canvasTf = canvasNode && canvasNode.getComponent(UITransform);
        if (!canvasTf) return { worldCanvas: { x: 0, y: 0, w: app.W, h: app.H }, design: { W: app.W, H: app.H }, nodes: [] };
        const cb = canvasTf.getBoundingBoxToWorld();
        const nodes: any[] = [];
        const walk = (n: Node, parentPath: string) => {
          n.children.forEach((c) => {
            const tf = c.getComponent(UITransform);
            const path = parentPath ? parentPath + '/' + c.name : c.name;
            const item: any = { name: c.name, path, parent: parentPath, active: c.activeInHierarchy, opacity: 255 };
            const op = c.getComponent(UIOpacity); if (op) item.opacity = op.opacity;
            if (tf) { const b = tf.getBoundingBoxToWorld(); item.world = { x: b.x, y: b.y, w: b.width, h: b.height }; }
            const lb = c.getComponent(Label);
            if (lb) item.label = { text: lb.string || '', fontSize: lb.fontSize, overflow: lb.overflow, align: lb.horizontalAlign, color: '#' + (lb.color && lb.color.toHEX ? lb.color.toHEX('#rrggbb') : 'ffffff') };
            if (c.getComponent(Button)) item.button = true;
            nodes.push(item);
            walk(c, path);
          });
        };
        walk(canvasNode, 'Canvas');
        return { worldCanvas: { x: cb.x, y: cb.y, w: cb.width, h: cb.height }, design: { W: app.W, H: app.H }, nodes };
      },
      layoutInfo() {
        const lv: any = app.bridge.level || {};
        const playAreas: any[] = [];
        const W = app.W, H = app.H;
        if (app.content.genre === 'merge' && lv.grid) {
          const g = lv.grid;
          playAreas.push({ name: 'grid', rect: { x: g.x - W / 2, y: H / 2 - g.y - g.rows * g.cell, w: g.cols * g.cell, h: g.rows * g.cell } });
        } else if (app.content.genre === 'hook' && lv.field) {
          const f = lv.field;
          playAreas.push({ name: 'field', rect: { x: f.x - W / 2, y: H / 2 - f.y - f.h, w: f.w, h: f.h } });
        }
        return { W, H, playAreas, hud: { x: -W / 2, y: H / 2 - 82, w: W, h: 82 } };
      },
      paletteInfo() {
        const p: any = app.pal || {};
        const ink = p.ink || '#0d1024';
        const ui = p.ui || 'rgba(14,18,32,.86)';
        const sky = (p.sky && p.sky[1]) || '#2a1633';
        return {
          pairs: [
            { label: '正文 text / 深底 ink', fg: p.text || '#ffffff', bg: ink },
            { label: '强调 accent / 深底 ink', fg: p.accent || '#ffcf5c', bg: ink },
            { label: '正文 text / 面板 ui', fg: p.text || '#ffffff', bg: ui },
            { label: '危险 danger / 面板 ui', fg: p.danger || '#ff5d5d', bg: ui },
            { label: '成功 ok / 面板 ui', fg: p.ok || '#62d68f', bg: ui },
            { label: '正文 text / 天空 sky', fg: p.text || '#ffffff', bg: sky },
          ],
          colors: p,
        };
      },
    };
    window.__game = api;
    window.__gs = { W: this.W, H: this.H, genre: this.content.genre, runtime: 'cocos-native' };
  }
}
