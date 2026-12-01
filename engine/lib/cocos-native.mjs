/* =========================================================================
 * cocos-native.mjs —— 生成「原生 Cocos Creator 3.8」工程
 *
 * 与旧版桥接模板（cocos-build.mjs）的区别：
 *  - 真实场景层级：Canvas/Camera/GameRoot(WorldRoot/UIRoot/Screens)
 *  - 真实 Prefab：Unit / Enemy / Pickup / PopText（含 UITransform/Sprite/Graphics/Label）
 *  - 序列化属性：GameApp 上的 Node/Prefab 引用 + 可调数值/颜色，编辑器可直接改
 *  - 纯逻辑规则层在 assets/scripts/rules/*（Node 可直接跑，也用于逐关仿真）
 *  - 资源：resources/sprites/*.png、resources/audio/*.wav（带稳定 uuid 的 meta）
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNativeContent } from './native-content.mjs';
import { compressUuid, stableUuid } from './cocos-build.mjs';

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NATIVE = path.join(ENGINE, 'native');
const read = (p) => fs.readFileSync(p, 'utf8');
const readNative = (p) => read(path.join(NATIVE, p));
const readCocosJson = (p) => JSON.parse(read(path.join(ENGINE, 'cocos', p)));

const UI_LAYER = 33554432;

/* ------------------------------ 资源生成 ------------------------------ */
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  let c = ~0;
  for (const b of td) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); }
  const crc = Buffer.alloc(4); crc.writeUInt32BE((~c) >>> 0, 0);
  return Buffer.concat([len, td, crc]);
}
function makePng(w, h, draw) {
  const px = new Uint8Array(w * h * 4);
  const api = {
    w, h,
    blend(x, y, r, g, b, a) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const o = (y * w + x) * 4;
      const sa = a / 255, da = px[o + 3] / 255;
      const oa = sa + da * (1 - sa);
      if (oa <= 0) return;
      px[o] = Math.round((r * sa + px[o] * da * (1 - sa)) / oa);
      px[o + 1] = Math.round((g * sa + px[o + 1] * da * (1 - sa)) / oa);
      px[o + 2] = Math.round((b * sa + px[o + 2] * da * (1 - sa)) / oa);
      px[o + 3] = Math.round(oa * 255);
    },
    circle(cx, cy, rad, r, g, b, a) {
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= rad) api.blend(x, y, r, g, b, a * Math.min(1, rad - d + 0.5));
      }
    },
    ring(cx, cy, rad, thick, r, g, b, a) {
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= rad && d >= rad - thick) api.blend(x, y, r, g, b, a);
      }
    },
    rect(x0, y0, ww, hh, r, g, b, a) {
      for (let y = Math.floor(y0); y < y0 + hh; y++) for (let x = Math.floor(x0); x < x0 + ww; x++) api.blend(x, y, r, g, b, a);
    },
    rrect(x0, y0, ww, hh, rad, r, g, b, a) {
      for (let y = Math.floor(y0); y < y0 + hh; y++) for (let x = Math.floor(x0); x < x0 + ww; x++) {
        const dx = Math.min(x - x0, x0 + ww - x - 1), dy = Math.min(y - y0, y0 + hh - y - 1);
        if (dx < rad && dy < rad) { if (Math.hypot(rad - dx, rad - dy) > rad) continue; }
        api.blend(x, y, r, g, b, a);
      }
    },
    diamond(cx, cy, rad, r, g, b, a) {
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        if (Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cy) <= rad) api.blend(x, y, r, g, b, a);
      }
    },
  };
  draw(api);
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0))]);
}

function makeWav(seconds, noteFn, sampleRate = 8000) {
  const n = Math.floor(sampleRate * seconds);
  const samples = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let v = noteFn(t, i / n);
    v = Math.max(-1, Math.min(1, v));
    samples[i] = Math.round(v * 30000);
  }
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) data.writeInt16LE(samples[i], i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
const note = (freq, t, dur, amp = 0.22) => (t < dur ? Math.sin(2 * Math.PI * freq * t) * amp * Math.exp(-t * 3.2) : 0);

function spriteAssets() {
  const unit = makePng(64, 64, (p) => { p.circle(32, 32, 28, 255, 255, 255, 70); p.circle(32, 32, 22, 255, 255, 255, 235); p.ring(32, 32, 29, 3, 255, 255, 255, 150); });
  const enemy = makePng(56, 56, (p) => { p.rrect(4, 4, 48, 48, 12, 255, 255, 255, 225); p.ring(28, 28, 26, 3, 0, 0, 0, 120); });
  const boss = makePng(96, 96, (p) => { p.rrect(6, 6, 84, 84, 18, 255, 255, 255, 240); p.ring(48, 48, 45, 5, 0, 0, 0, 150); p.diamond(48, 48, 22, 255, 255, 255, 200); });
  const pickup = makePng(48, 48, (p) => { p.diamond(24, 24, 21, 255, 255, 255, 240); p.diamond(24, 24, 10, 255, 255, 255, 120); });
  const popup = makePng(4, 4, () => {});
  return { unit, enemy, boss, pickup, popup };
}

function audioAssets() {
  const seq = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
  const bgm = makeWav(4, (t) => { const i = Math.floor(t / 0.5) % seq.length; const local = t % 0.5; return Math.sin(2 * Math.PI * seq[i] * t) * 0.12 * Math.exp(-local * 1.6) + Math.sin(2 * Math.PI * seq[i] / 2 * t) * 0.06; });
  const hit = makeWav(0.09, (t) => Math.sin(2 * Math.PI * 880 * t) * 0.3 * Math.exp(-t * 40));
  const click = makeWav(0.06, (t) => Math.sin(2 * Math.PI * 1320 * t) * 0.25 * Math.exp(-t * 60));
  const win = makeWav(0.7, (t) => note(523.25, t, 0.25, 0.25) + note(659.25, Math.max(0, t - 0.14), 0.25, 0.25) + note(783.99, Math.max(0, t - 0.28), 0.4, 0.25));
  const lose = makeWav(0.7, (t) => note(392.0, t, 0.3, 0.25) + note(311.13, Math.max(0, t - 0.2), 0.45, 0.22));
  return { bgm, hit, click, win, lose };
}

/* ------------------------------ 场景 / Prefab 构建 ------------------------------ */
class ObjBuilder {
  constructor() { this.list = []; }
  add(o) { this.list.push(o); return this.list.length - 1; }
  node(name, opts = {}) {
    const o = {
      __type__: 'cc.Node', _name: name, _objFlags: 0,
      _parent: opts.parent == null ? null : { __id__: opts.parent },
      _children: [], _active: opts.active !== false, _components: [], _prefab: null,
      _lpos: { __type__: 'cc.Vec3', x: opts.x || 0, y: opts.y || 0, z: 0 },
      _lrot: { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 },
      _lscale: { __type__: 'cc.Vec3', x: 1, y: 1, z: 1 },
      _layer: UI_LAYER,
      _euler: { __type__: 'cc.Vec3', x: 0, y: 0, z: 0 },
      _id: opts.id || '',
    };
    const id = this.add(o);
    if (opts.parent != null) this.list[opts.parent]._children.push({ __id__: id });
    return id;
  }
  comp(type, nodeId, extra = {}) {
    const o = Object.assign({ __type__: type, _name: '', _objFlags: 0, node: { __id__: nodeId }, _enabled: true, __prefab: null, _id: '' }, extra);
    const id = this.add(o);
    this.list[nodeId]._components.push({ __id__: id });
    return id;
  }
  uiTransform(nodeId, w, h, anchor) {
    return this.comp('cc.UITransform', nodeId, {
      _contentSize: { __type__: 'cc.Size', width: w, height: h },
      _anchorPoint: { __type__: 'cc.Vec2', x: anchor == null ? 0.5 : anchor, y: anchor == null ? 0.5 : anchor },
    });
  }
}

function canvasIdOf(scene) { return scene.findIndex((o) => o.__type__ === 'cc.Node' && o._name === 'Canvas'); }

function buildScene({ content, W, H, sceneUuid, gameAppUuid, screens, prefabUuids }) {
  const tpl = readCocosJson('scene.template.json');
  // 模板 0..14 是 SceneAsset/Scene/Canvas/Camera/组件/Globals；15 是桥接脚本占位（原生工程不要）
  const scene = JSON.parse(JSON.stringify(tpl.slice(0, 15)));
  scene[1]._id = sceneUuid;
  scene[2]._lpos.x = W / 2; scene[2]._lpos.y = H / 2;
  scene[5]._contentSize.width = W; scene[5]._contentSize.height = H;
  // Canvas 的组件表里不能留下模板占位脚本（索引 15 已被裁掉），否则运行时报 corrupted
  scene[canvasIdOf(scene)]._components = [{ __id__: 5 }, { __id__: 6 }, { __id__: 7 }];
  // Canvas 下挂 Camera + GameRoot（去掉模板里的桥接脚本组件）
  const b = new ObjBuilder();
  b.list = scene;
  const canvasId = 2;
  const gameRoot = b.node('GameRoot', { parent: canvasId });
  const worldRoot = b.node('WorldRoot', { parent: gameRoot });
  b.uiTransform(worldRoot, W, H);
  const uiRoot = b.node('UIRoot', { parent: gameRoot });
  b.uiTransform(uiRoot, W, H);
  const screenIds = {};
  for (const name of screens) {
    const id = b.node(name, { parent: uiRoot });
    b.uiTransform(id, W, H);
    screenIds[name] = id;
  }
  const gameAppComp = b.comp(compressUuid(gameAppUuid), gameRoot, {
    worldRoot: { __id__: worldRoot },
    uiRoot: { __id__: uiRoot },
    titleScreen: { __id__: screenIds['TitleScreen'] },
    levelsScreen: { __id__: screenIds['LevelsScreen'] },
    playScreen: { __id__: screenIds['PlayScreen'] },
    resultScreen: { __id__: screenIds['ResultScreen'] },
    pauseScreen: { __id__: screenIds['PauseScreen'] },
    settingsScreen: { __id__: screenIds['SettingsScreen'] },
    endingScreen: { __id__: screenIds['EndingScreen'] },
    unitPrefab: { __uuid__: prefabUuids.unit },
    enemyPrefab: { __uuid__: prefabUuids.enemy },
    pickupPrefab: { __uuid__: prefabUuids.pickup },
    popupPrefab: { __uuid__: prefabUuids.popup },
    timeScale: 1,
    spawnSeed: 0,
    showDebugHints: false,
    accentColor: { __type__: 'cc.Color', r: 255, g: 207, b: 92, a: 255 },
  });
  // ObjBuilder.node 已经把 GameRoot 挂到 Canvas._children；这里不再重复 push
  scene[1]._children = scene[1]._children || [];
  if (!scene[1]._children.some((c) => c.__id__ === canvasId)) scene[1]._children.push({ __id__: canvasId });
  return { scene, ids: { canvasId, gameRoot, worldRoot, uiRoot, screenIds, gameAppComp } };
}

/** 生成一个 prefab：root + 可选子节点与组件（Sprite / Graphics / Label / UIOpacity） */
function buildPrefab({ name, rootSize, sprite, label }) {
  const b = new ObjBuilder();
  const prefabInfoId = 0; // 占位，稍后重排
  const prefabId = b.add({ __type__: 'cc.Prefab', _name: name, _objFlags: 0, _native: '', data: { __id__: 1 }, optimizationPolicy: 0, asyncLoadAssets: false, persistent: false });
  const root = b.add({
    __type__: 'cc.Node', _name: name, _objFlags: 0, _parent: null, _children: [], _active: true, _components: [], _prefab: null,
    _lpos: { __type__: 'cc.Vec3', x: 0, y: 0, z: 0 },
    _lrot: { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 },
    _lscale: { __type__: 'cc.Vec3', x: 1, y: 1, z: 1 },
    _layer: UI_LAYER, _euler: { __type__: 'cc.Vec3', x: 0, y: 0, z: 0 }, _id: '',
  });
  const compInfo = (compObjId) => {
    const ci = b.add({ __type__: 'cc.CompPrefabInfo', fileId: 'f' + String(compObjId).padStart(4, '0') + 'N' + name.slice(0, 6) });
    b.list[compObjId].__prefab = { __id__: ci };
  };
  const tf = b.comp('cc.UITransform', root, {
    _contentSize: { __type__: 'cc.Size', width: rootSize[0], height: rootSize[1] },
    _anchorPoint: { __type__: 'cc.Vec2', x: 0.5, y: 0.5 },
  });
  compInfo(tf);
  if (sprite) {
    const sp = b.comp('cc.Sprite', root, {
      _visFlags: 0, _customMaterial: null, _srcBlendFactor: 2, _dstBlendFactor: 4,
      _color: { __type__: 'cc.Color', r: 255, g: 255, b: 255, a: 255 },
      _sharedMaterial: null, _spriteFrame: null, _type: 0, _fillType: 0, _sizeMode: 0,
      _fillCenter: { __type__: 'cc.Vec2', x: 0, y: 0 }, _fillStart: 0, _fillRange: 0,
      _isTrimmedMode: true, _useGrayscale: false, _atlas: null,
    });
    compInfo(sp);
  }
  if (label) {
    const child = b.node(label.name || 'Label', { parent: root });
    const ctf = b.comp('cc.UITransform', child, {
      _contentSize: { __type__: 'cc.Size', width: rootSize[0], height: rootSize[1] },
      _anchorPoint: { __type__: 'cc.Vec2', x: 0.5, y: 0.5 },
    });
    compInfo(ctf);
    // b.node 已把 child 挂到 root._children，不要重复 push
    const lb = b.comp('cc.Label', child, {
      _visFlags: 0, _customMaterial: null, _srcBlendFactor: 2, _dstBlendFactor: 4,
      _color: { __type__: 'cc.Color', r: 255, g: 255, b: 255, a: 255 },
      _string: label.text || '', _horizontalAlign: 1, _verticalAlign: 1,
      _actualFontSize: label.size || 20, _fontSize: label.size || 20, _fontFamily: 'Arial',
      _lineHeight: Math.round((label.size || 20) * 1.2), _overflow: 1, _enableWrapText: false,
      _font: null, _isSystemFontUsed: true, _isItalic: false, _isBold: true, _isUnderline: false,
      _underlineHeight: 2, _cacheMode: 0, _enableOutline: false, _outlineColor: { __type__: 'cc.Color', r: 0, g: 0, b: 0, a: 255 },
      _enableShadow: false, _shadowColor: { __type__: 'cc.Color', r: 0, g: 0, b: 0, a: 255 }, _shadowOffset: { __type__: 'cc.Vec2', x: 0, y: 0 },
      _shadowBlur: 0, _horizontalTextAlignment: 1,
    });
    compInfo(lb);
  }
  const pinfo = b.add({ __type__: 'cc.PrefabInfo', root: { __id__: root }, asset: { __id__: prefabId }, fileId: 'root' + name });
  b.list[root]._prefab = { __id__: pinfo };
  return b.list;
}

/* ------------------------------ 工程写出 ------------------------------ */
function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function writeText(file, text) { write(file, Buffer.from(text, 'utf8')); }
function meta(file, obj) { writeText(file + '.meta', JSON.stringify(obj, null, 2)); }
function dirMeta(dir, uuid) { meta(dir, { ver: '1.2.0', importer: 'directory', imported: true, uuid, files: [], subMetas: {}, userData: {} }); }
function scriptMeta(file, uuid) { meta(file, { ver: '4.0.24', importer: 'typescript', imported: true, uuid, files: [], subMetas: {}, userData: {} }); }

export function writeNativeProject({ dir, content: provided, plan, ruleId, spec = null }) {
  const content = provided || buildNativeContent({ plan, spec, genre: ruleId });
  const W = content.designResolution.width;
  const H = content.designResolution.height;
  const slug = content.slug || content.gameId || 'native-game';
  const projUuid = stableUuid(slug + ':native:project');
  const sceneUuid = stableUuid(slug + ':native:scene');
  const gameAppUuid = stableUuid(slug + ':native:GameApp');
  const scriptUuids = {
    GameApp: gameAppUuid,
    RuleBridge: stableUuid(slug + ':native:RuleBridge'),
    SaveStore: stableUuid(slug + ':native:SaveStore'),
    AudioManager: stableUuid(slug + ':native:AudioManager'),
    UI: stableUuid(slug + ':native:UI'),
    Rng: stableUuid(slug + ':native:Rng'),
    MergeView: stableUuid(slug + ':native:MergeView'),
    HookView: stableUuid(slug + ':native:HookView'),
    mergeRule: stableUuid(slug + ':native:rule:merge'),
    hookRule: stableUuid(slug + ':native:rule:hook'),
  };
  const prefabUuids = {
    unit: stableUuid(slug + ':native:prefab:unit'),
    enemy: stableUuid(slug + ':native:prefab:enemy'),
    pickup: stableUuid(slug + ':native:prefab:pickup'),
    popup: stableUuid(slug + ':native:prefab:popup'),
  };

  /* ---- 工程配置 ---- */
  writeText(path.join(dir, 'package.json'), JSON.stringify({
    name: slug, creator: { version: '3.8.8' }, uuid: projUuid, version: '1.0.0',
    description: content.title + ' · 原生 Cocos Creator 3.8 工程（游戏工坊生成）',
    scripts: { 'build:web': 'bash tools/build-web.sh', smoke: 'node tools/cocos-smoke.mjs --project .' },
  }, null, 2) + '\n');
  writeText(path.join(dir, 'tsconfig.json'), read(path.join(ENGINE, 'cocos', 'tsconfig.json')));
  writeText(path.join(dir, '.gitignore'), 'library/\ntemp/\nbuild/\nlocal/\nprofiles/\nnode_modules/\n.DS_Store\ndelivery/\n');
  const settings = ['builder.json', 'device.json', 'engine.json', 'information.json', 'program.json'];
  for (const f of settings) writeText(path.join(dir, 'settings/v2/packages', f), JSON.stringify(readCocosJson('settings/v2/packages/' + f), null, 2) + '\n');
  const proj = readCocosJson('settings/v2/packages/project.json');
  proj.general.designResolution = { width: W, height: H, fitWidth: true, fitHeight: true };
  writeText(path.join(dir, 'settings/v2/packages/project.json'), JSON.stringify(proj, null, 2) + '\n');

  /* ---- 脚本 ---- */
  const scripts = path.join(dir, 'assets/scripts');
  const copyScript = (rel, destRel, uuid) => {
    writeText(path.join(scripts, destRel), readNative(path.join('scripts', rel)));
    if (uuid) scriptMeta(path.join(scripts, destRel), uuid);
  };
  copyScript('app/GameApp.ts', 'app/GameApp.ts', scriptUuids.GameApp);
  copyScript('app/RuleBridge.ts', 'app/RuleBridge.ts', scriptUuids.RuleBridge);
  copyScript('app/SaveStore.ts', 'app/SaveStore.ts', scriptUuids.SaveStore);
  copyScript('app/AudioManager.ts', 'app/AudioManager.ts', scriptUuids.AudioManager);
  copyScript('app/UI.ts', 'app/UI.ts', scriptUuids.UI);
  copyScript('app/Rng.ts', 'app/Rng.ts', scriptUuids.Rng);
  copyScript('app/views/MergeView.ts', 'app/views/MergeView.ts', scriptUuids.MergeView);
  copyScript('app/views/HookView.ts', 'app/views/HookView.ts', scriptUuids.HookView);
  copyScript('rules/merge.ts', 'rules/merge.ts', scriptUuids.mergeRule);
  copyScript('rules/hook.ts', 'rules/hook.ts', scriptUuids.hookRule);
  writeText(path.join(scripts, 'game/content.ts'), '// @ts-nocheck\n/* 全部玩法内容（由游戏工坊从 game-spec.json 生成；可直接手改后重新构建） */\nexport const CONTENT = ' + JSON.stringify(content, null, 2) + ';\n');
  for (const d of ['assets', 'assets/scripts', 'assets/scripts/app', 'assets/scripts/app/views', 'assets/scripts/rules', 'assets/scripts/game', 'assets/scenes', 'assets/prefabs', 'assets/resources', 'assets/resources/sprites', 'assets/resources/audio']) {
    dirMeta(path.join(dir, d), stableUuid(slug + ':dir:' + d));
  }

  /* ---- 资源 ---- */
  const sprites = spriteAssets();
  for (const [name, buf] of Object.entries(sprites)) {
    const file = path.join(dir, 'assets/resources/sprites', name + '.png');
    write(file, buf);
    meta(file, {
      ver: '1.0.27', importer: 'image', imported: true, uuid: stableUuid(slug + ':img:' + name), files: ['.json', '.png'], subMetas: {},
      userData: { type: 'sprite-frame', fixAlphaTransparencyArtifacts: false, hasAlpha: true, redirect: stableUuid(slug + ':img:' + name) + '@f9941' },
    });
  }
  const audio = audioAssets();
  for (const [name, buf] of Object.entries(audio)) {
    const file = path.join(dir, 'assets/resources/audio', name + '.wav');
    write(file, buf);
    meta(file, { ver: '1.0.0', importer: 'audio-clip', imported: true, uuid: stableUuid(slug + ':snd:' + name), files: ['.json', '.wav'], subMetas: {}, userData: { downloadMode: 0 } });
  }

  /* ---- Prefab ---- */
  const prefabs = {
    unit: { name: 'Unit', rootSize: [64, 64], sprite: true, label: { name: 'Tier', text: '1', size: 22 } },
    enemy: { name: 'Enemy', rootSize: [56, 56], sprite: true, label: { name: 'Tag', text: '', size: 12 } },
    pickup: { name: 'Pickup', rootSize: [48, 48], sprite: true, label: { name: 'Value', text: '10', size: 15 } },
    popup: { name: 'PopText', rootSize: [8, 8], sprite: false, label: { name: 'Text', text: '+1', size: 22 } },
  };
  for (const [key, spec2] of Object.entries(prefabs)) {
    const file = path.join(dir, 'assets/prefabs', spec2.name + '.prefab');
    writeText(file, JSON.stringify(buildPrefab(spec2), null, 2));
    meta(file, { ver: '1.1.50', importer: 'prefab', imported: true, uuid: prefabUuids[key], files: ['.json'], subMetas: {}, userData: {} });
  }

  /* ---- 场景 ---- */
  const screens = ['TitleScreen', 'LevelsScreen', 'PlayScreen', 'ResultScreen', 'PauseScreen', 'SettingsScreen', 'EndingScreen'];
  const built = buildScene({ content, W, H, sceneUuid, gameAppUuid, screens, prefabUuids });
  writeText(path.join(dir, 'assets/scenes/Main.scene'), JSON.stringify(built.scene, null, 2));
  meta(path.join(dir, 'assets/scenes/Main.scene'), { ver: '1.1.50', importer: 'scene', imported: true, uuid: sceneUuid, files: ['.json'], subMetas: {}, userData: {} });

  /* ---- 工具链 ---- */
  writeText(path.join(dir, 'tools/build-web.sh'), read(path.join(ENGINE, 'cocos/tools/build-web.sh')));
  fs.chmodSync(path.join(dir, 'tools/build-web.sh'), 0o755);
  writeText(path.join(dir, 'tools/cocos-smoke.mjs'), read(path.join(ENGINE, 'cocos/tools/cocos-smoke.mjs')));

  /* ---- 清单 / 文档 ---- */
  writeText(path.join(dir, 'game.json'), JSON.stringify({
    generator: 'dsh-game-studio', engine: 'cocos', runtime: 'cocos-native', creator: '3.8.8', version: 2,
    slug, gameId: content.gameId || slug, title: content.title, subtitle: content.subtitle, tagline: content.tagline,
    genre: content.genre, theme: content.theme.id, orientation: content.orientation,
    levels: content.levels.length, seed: content.config.seed, brief: plan ? plan.brief : (spec ? spec.brief : ''),
    plan: plan ? plan.reason || null : null, spec: spec ? { gameId: spec.gameId, schemaVersion: spec.schemaVersion } : null,
    designResolution: { width: W, height: H }, scene: 'assets/scenes/Main.scene',
    prefabs: Object.values(prefabs).map((p) => 'assets/prefabs/' + p.name + '.prefab'),
    createdAt: new Date().toISOString(),
  }, null, 2) + '\n');
  writeText(path.join(dir, 'README.md'), renderNativeReadme({ content, W, H, screens }));
  writeText(path.join(dir, 'docs/DESIGN.md'), renderNativeDesign({ content, W, H }));
  fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'delivery'), { recursive: true });
  return { dir, slug, W, H, sceneUuid, scriptUuid: gameAppUuid, prefabUuids, screens };
}

function renderNativeReadme({ content, W, H, screens }) {
  const c = content;
  return `# ${c.title} · 原生 Cocos Creator 3.8 工程

> ${c.tagline}

**${c.subtitle}** · ${c.theme.name} · ${c.levels.length} 关 · ${W}×${H} · 原生 Cocos（场景 / Prefab / 组件 / 序列化属性）

## 打开与构建

1. 用 Cocos Creator 3.8.8 打开本目录（首次导入约 1~2 分钟）。
2. 编辑器里打开 \`assets/scenes/Main.scene\`，选中 GameRoot 可在属性面板改可调字段（timeScale / spawnSeed / accentColor）。
3. 命令行构建 Web Mobile：

\`\`\`bash
bash tools/build-web.sh              # 产物 build/web-mobile/index.html
node tools/cocos-smoke.mjs --project .   # 无头 Chrome 冒烟 + 截图
\`\`\`

## 结构

\`\`\`
assets/scenes/Main.scene          Canvas → Camera / GameRoot → WorldRoot + UIRoot → ${screens.join(' / ')}
assets/prefabs/*.prefab           Unit / Enemy / Pickup / PopText（节点池复用）
assets/scripts/app/GameApp.ts     场景流 / 输入 / HUD / 存档 / 调试接口
assets/scripts/app/RuleBridge.ts  固定步长 1/60 驱动纯逻辑规则层
assets/scripts/app/views/*.ts     MergeView / HookView（Graphics + Prefab 渲染）
assets/scripts/rules/*.ts         纯逻辑规则（无 cc 依赖，Node 可跑逐关仿真）
assets/scripts/game/content.ts    全部关卡/数值/文案（规格生成，可手改）
assets/resources/sprites|audio    生成素材（PNG / WAV，带稳定 uuid 的 meta）
\`\`\`

## 玩法

- 目标：${c.help.goal}
- 操作：${(c.help.controls || []).join('；')}

## 素材替换

同名同尺寸替换 \`assets/resources/sprites/{unit,enemy,boss,pickup,popup}.png\` 即可换皮；
音频同名替换 \`assets/resources/audio/{bgm,hit,click,win,lose}.wav\`。
占位美术为程序生成的几何图形，正式美术替换后无需改代码。
`;
}
function renderNativeDesign({ content, W, H }) {
  const c = content;
  const rows = c.levels.map((l) => `| ${l.id} | ${l.name} | ${l.boss ? 'Boss' : ''} | ${l.waveCount || (l.quota ? '目标 ' + l.quota : '')} |`).join('\n');
  return `# ${c.title} · 设计说明（原生 Cocos 版）

- 主题：${c.theme.name}（${c.theme.mood}）· 主色 ${c.theme.palette.accent} / ${c.theme.palette.accent2}
- 方向：${c.orientation} · 设计分辨率 ${W}×${H} · 固定步长 ${c.config.fixedStep}
- 玩法：${c.genre} · 关卡：${c.levels.length}

## 关卡

| 关 | 名称 | Boss | 规模 |
|---|---|---|---|
${rows}

## 规则层入口

- 合成塔防：\`assets/scripts/rules/merge.ts\`（合成 + 范围成长 + 相邻增益叠加/回收）
- 钩爪打捞：\`assets/scripts/rules/hook.ts\`（摆动/发射/重量回收/体力手势/限时达标）
- 逐关仿真：\`node tools/native-sim.mjs --project .\`（Node 直接跑规则层）
`;
}
