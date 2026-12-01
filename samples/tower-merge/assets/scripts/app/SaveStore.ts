/* SaveStore.ts —— 版本化本地存档：按 gameId 隔离、坏数据回退、可迁移 */
import { sys } from 'cc';

const VERSION = 1;

export class SaveStore {
  constructor(gameId, defaults) {
    this.key = 'dsg_' + gameId + '_v1';
    this.defaults = JSON.parse(JSON.stringify(defaults || {}));
    this.recovered = false;
    this.data = this.load();
  }
  fresh() {
    return Object.assign({
      v: VERSION, unlocked: 1, stars: {}, best: {}, totalClears: 0,
      settings: { music: true, sfx: true, haptic: true, lowfx: false },
      flags: {}, playSec: 0,
    }, JSON.parse(JSON.stringify(this.defaults)));
  }
  load() {
    try {
      const raw = sys.localStorage.getItem(this.key);
      if (!raw) return this.fresh();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') throw new Error('bad save');
      if (Number(parsed.v || 0) > VERSION) {
        // 未来版本：备份后回退，不吞数据
        try { sys.localStorage.setItem(this.key + '_future_' + Date.now(), raw); } catch (e) { /* ignore */ }
        this.recovered = true;
        return this.fresh();
      }
      return this.migrate(parsed);
    } catch (e) {
      try { sys.localStorage.setItem(this.key + '_corrupt_' + Date.now(), String(e && e.message || e)); } catch (err) { /* ignore */ }
      this.recovered = true;
      return this.fresh();
    }
  }
  migrate(old) {
    const out = this.fresh();
    const merge = (base, patch) => {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch === undefined ? base : patch;
      const o = Array.isArray(base) ? base.slice() : Object.assign({}, base);
      for (const k of Object.keys(patch)) {
        const b = base ? base[k] : undefined;
        const p = patch[k];
        o[k] = (p && typeof p === 'object' && !Array.isArray(p) && b && typeof b === 'object' && !Array.isArray(b)) ? merge(b, p) : p;
      }
      return o;
    };
    const merged = merge(out, old || {});
    merged.v = VERSION;
    if (!merged.settings) merged.settings = out.settings;
    return merged;
  }
  flush() { try { sys.localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* 配额不足静默 */ } }
  reset() { this.data = this.fresh(); this.flush(); }
  get settings() { return this.data.settings; }
  setSetting(k, v) { this.data.settings[k] = v; this.flush(); }
  starOf(id) { return this.data.stars[id] || 0; }
  isUnlocked(id) { return id <= (this.data.unlocked || 1); }
  bestOf(id) { return this.data.best[id] || 0; }
  complete(id, stars, score) {
    const d = this.data;
    d.stars[id] = Math.max(d.stars[id] || 0, stars);
    if (!d.best[id] || score > d.best[id]) d.best[id] = score;
    if (id + 1 > d.unlocked) d.unlocked = id + 1;
    d.totalClears = (d.totalClears || 0) + 1;
    this.flush();
  }
  totalStars() { return Object.keys(this.data.stars || {}).reduce((s, k) => s + this.data.stars[k], 0); }
}
