/* RuleBridge.ts —— Cocos 组件与纯逻辑规则层之间的桥：固定步长、种子、逐关仿真 */
import { createRule as createMerge } from '../rules/merge';
import { createRule as createHook } from '../rules/hook';
import { Rng } from './Rng';
import { CONTENT } from '../game/content';

const STEP = 1 / 60;

export class RuleBridge {
  constructor() {
    this.content = CONTENT;
    this.rule = null;
    this.level = null;
    this.acc = 0;
    this.timeScale = 1;
    this.steps = 0;
    this.genre = CONTENT.genre;
  }
  levelById(id) {
    const list = this.content.levels || [];
    return list.find((l) => l.id === id) || list[0] || null;
  }
  makeRule(level, seedOffset) {
    const factory = this.genre === 'hook' ? createHook : createMerge;
    const seed = ((this.content.config && this.content.config.seed) >>> 0) + level.id * 7919 + (seedOffset || 0);
    const svc = {
      content: this.content, level, levelId: level.id, seed,
      rng: new Rng(seed),
      W: this.content.designResolution.width,
      H: this.content.designResolution.height,
      portrait: this.content.orientation === 'portrait',
      save: { settings: {}, data: {} },
      sfx() {},
      toast() {},
    };
    const rule = factory(svc);
    rule.init();
    return rule;
  }
  start(levelId, seedOffset) {
    this.level = this.levelById(levelId);
    if (!this.level) throw new Error('没有关卡：' + levelId);
    this.rule = this.makeRule(this.level, seedOffset);
    this.acc = 0;
    this.steps = 0;
    return this.rule;
  }
  update(dt) {
    if (!this.rule) return;
    const scaled = Math.max(0, Math.min(0.25, dt)) * this.timeScale;
    this.acc += scaled;
    let guard = 0;
    while (this.acc >= STEP && guard < 8) {
      this.rule.update(STEP);
      this.acc -= STEP;
      guard++;
      this.steps++;
    }
    if (guard >= 8) this.acc = 0;
  }
  /** 同步逐关仿真（不渲染、不影响当前存档/当前局） */
  simulate(level, opts) {
    const o = opts || {};
    const bot = o.bot !== false;
    const maxSeconds = o.maxSeconds || 300;
    const rule = this.makeRule(level, o.seedOffset || 0);
    let frames = 0;
    const cap = Math.round(maxSeconds * 60);
    while (rule.status === 'playing' && frames < cap) {
      if (bot && rule.bot) rule.bot(STEP);
      rule.update(STEP);
      frames++;
    }
    return {
      id: level.id, status: rule.status, seconds: +(frames / 60).toFixed(1),
      debug: rule.debug ? rule.debug() : {}, result: rule.result ? rule.result() : null,
    };
  }
  simulateAll(opts) {
    const list = this.content.levels || [];
    const rows = [];
    for (const lv of list) rows.push(this.simulate(lv, opts));
    return rows;
  }
}
