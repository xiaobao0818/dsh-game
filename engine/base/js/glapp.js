/* =========================================================================
 * glapp.js —— WebGL 3D 游戏壳层（v2.5）
 *
 * 复用 App 的存档/输入/场景状态/按钮系统；把 3D 画面渲染到独立的 WebGL2 画布，
 * 再 drawImage 到主 Canvas2D，叠上标题/HUD/暂停/结算等 2D UI。
 * 规则层提供：
 *   - draw3D(gl, app)          在战斗中画 3D 世界（内部负责 gl.frame(cam/sky/light/shadow)）
 *   - drawHUD(ctx, t)          2D HUD（可选，父类 App 用不到）
 *   - debug() / result() 等与 2D 规则一致
 * 模块导出 title3D(gl, app, t)：标题页 3D 场景（由 main.js 通过 opts.title3D 传入）
 * ========================================================================= */
import { App } from './app.js';
import { GL3D } from './gl3d.js';
import * as R from './render.js';

export class GLApp extends App {
  constructor(canvas, content, createRule, opts = {}) {
    super(canvas, content, createRule, opts);
    this.renderMode = 'webgl3d';
    this.glCanvas = document.createElement('canvas');
    this.glCanvas.width = this.W;
    this.glCanvas.height = this.H;
    this.gl3d = new GL3D(this.glCanvas);
    // 3D 内部渲染分辨率：默认 0.82 倍（低多边形+抗锯齿，观感足够，SwiftShader 也能跑）；无头自动化用 0.5 倍换取 30fps+。
    const lowPower = (typeof navigator !== 'undefined' && navigator.webdriver) || (typeof window !== 'undefined' && window.innerWidth * (window.devicePixelRatio || 1) < 900);
    this.glScale = lowPower ? 0.5 : 0.82;
    this.gl3d.resize(Math.max(320, Math.round(this.W * this.glScale)), Math.max(180, Math.round(this.H * this.glScale)));
    this.title3D = (opts && opts.title3D) || null;
    this._glWarned = false;
  }

  _blit() {
    try { this.ctx.drawImage(this.glCanvas, 0, 0, this.W, this.H); } catch (e) { /* ignore */ }
  }
  _fallbackBg() {
    const ctx = this.ctx, W = this.W, H = this.H, pal = (this.content.theme && this.content.theme.palette) || {};
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, (pal.sky && pal.sky[0]) || '#0b1020');
    g.addColorStop(1, (pal.groundDark) || '#05070f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    {
      R.text(ctx, 'WebGL2 不可用 · 3D 画面无法渲染', W / 2, H / 2, { size: 20, align: 'center', color: 'rgba(255,255,255,.6)' });
    }
  }

  /** 画当前 3D 场景到 glCanvas 再 blit 到主 canvas */
  _glTitle(dt) {
    if (this.gl3d.ok && this.title3D) {
      try { this.title3D(this.gl3d, this, this.demoT); } catch (e) { this.gl3d.error = String(e && e.message || e); }
    }
    if (this.gl3d.ok && !this.gl3d.error) this._blit(); else this._fallbackBg();
  }
  _glPlay() {
    if (this.gl3d.ok && this.rule && typeof this.rule.draw3D === 'function') {
      try { this.rule.draw3D(this.gl3d, this); } catch (e) { this.gl3d.error = String(e && e.message || e); }
    }
    if (this.gl3d.ok && !this.gl3d.error) this._blit(); else this._fallbackBg();
  }

  /* 比 App.render 多一层 WebGL：title / play / result 用 3D；菜单沿用 2D 页面 */
  render(dt) {
    const ctx = this.ctx, W = this.W, H = this.H;
    this.layout.applyTransform(ctx);
    ctx.clearRect(0, 0, W, H);
    this.buttons = [];
    if (this.scene === 'title') { this._glTitle(dt); this.drawTitle3D(ctx); }
    else if (this.scene === 'play') { this._glPlay(); this.drawPlay3D(ctx); if (this.paused) this.drawPause(ctx); }
    else if (this.scene === 'result') { this._glPlay(); this.drawResult(ctx); }
    else if (this.scene === 'ending') this.drawEnding(ctx);
    else if (this.scene === 'levels') this.drawLevels(ctx);
    else if (this.scene === 'settings') this.drawSettings(ctx);
    else if (this.scene === 'howto') this.drawHowto(ctx);
    this.drawToasts(ctx);
    this.fx.flashDraw(ctx, W, H);
  }

  /* 结算页父类会先画 drawBg（2D 场景）——3D 档不需要（已由 _glPlay 画好） */
  drawBg() { /* no-op for WebGL */ }

  drawTitle3D(ctx) {
    const W = this.W, H = this.H, P = this.portrait;
    // 可读性：顶部与底部各压一层渐变（中间的 3D 主视觉保留）
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(4,6,14,.72)'); g.addColorStop(0.32, 'rgba(4,6,14,.10)'); g.addColorStop(0.68, 'rgba(4,6,14,.18)'); g.addColorStop(1, 'rgba(4,6,14,.84)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const titleSize = Math.min(W * 0.082, 90);
    const ty = P ? H * 0.135 : H * 0.135;
    ctx.save();
    ctx.font = `900 ${titleSize}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = titleSize * 0.13; ctx.strokeStyle = 'rgba(4,6,14,.85)'; ctx.lineJoin = 'round';
    ctx.strokeText(this.content.title, W / 2, ty);
    const tg = ctx.createLinearGradient(0, ty - titleSize / 2, 0, ty + titleSize / 2);
    tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, '#ffe9a8'); tg.addColorStop(1, '#ffc35c');
    ctx.fillStyle = tg; ctx.fillText(this.content.title, W / 2, ty);
    ctx.restore();
    R.text(ctx, this.content.tagline || this.content.subtitle || '', W / 2, ty + titleSize * 0.72, {
      size: Math.min(P ? 19 : 22, W * 0.02), color: 'rgba(255,255,255,.86)', align: 'center', weight: 600, shadow: 'rgba(0,0,0,.7)', shadowBlur: 8,
    });
    if (this.content.dimension === '3d') {
      R.text(ctx, 'WEBGL 3D · 实时渲染', W / 2, ty - titleSize * 0.9, { size: 12, align: 'center', color: 'rgba(160,230,255,.78)', weight: 700 });
    }
    const bw = Math.min(W * (P ? 0.62 : 0.30), 420), bh = Math.min(80, H * 0.115);
    const bx = W / 2 - bw / 2, by = P ? H * 0.54 : H * 0.665;
    const nextId = Math.min(this.save.data.unlocked || 1, (this.content.levels || []).length || 1);
    const label = (this.save.data.totalClears || 0) > 0 ? `继续游戏 · 第${nextId}关` : '开始游戏';
    this.mkButton(ctx, { x: bx, y: by, w: bw, h: bh }, label, () => this.startLevel(nextId), { size: Math.min(28, bh * 0.38) });
    const sw = Math.min(W * (P ? 0.26 : 0.15), 190), sh = Math.min(52, H * 0.078), gap = 14;
    const y2 = by + bh + (P ? 24 : 16);
    const labels = [['关卡', () => this.go('levels')], ['玩法', () => this.go('howto')], ['设置', () => this.go('settings')]];
    const totalW = labels.length * sw + (labels.length - 1) * gap;
    labels.forEach(([lb, fn], i) => {
      const x = W / 2 - totalW / 2 + i * (sw + gap);
      this.mkButton(ctx, { x, y: y2, w: sw, h: sh }, lb, fn, {
        fill1: 'rgba(255,255,255,.20)', fill2: 'rgba(255,255,255,.10)', color: '#fff', stroke: 'rgba(255,255,255,.35)', size: Math.min(20, sh * 0.4),
      });
    });
    R.text(ctx, 'WebGL 2 · 程序化 3D · 本地存档', W / 2, H - (P ? 36 : 16), { size: 12, color: 'rgba(255,255,255,.45)', align: 'center', weight: 500 });
  }

  drawPlay3D(ctx) {
    const W = this.W, H = this.H, rule = this.rule;
    if (!rule) return;
    const intro = Math.max(0, Math.min(1, 1 - this.sceneT / 1.6));
    if (intro > 0) {
      const lv = (this.content.levels || []).find((l) => l.id === this.levelId) || {};
      ctx.globalAlpha = Math.min(1, intro * 1.6);
      R.text(ctx, `第 ${this.levelId} 关`, W / 2, H * 0.14, { size: 20, align: 'center', color: 'rgba(255,255,255,.8)', weight: 700, stroke: 'rgba(0,0,0,.55)' });
      R.text(ctx, lv.name || '', W / 2, H * 0.14 + 32, { size: 32, align: 'center', color: '#fff', stroke: 'rgba(0,0,0,.6)' });
      ctx.globalAlpha = 1;
    }
    if (typeof rule.drawHUD === 'function') rule.drawHUD(ctx, this.demoT);
    // 暂停按钮（最后画，保证可点）
    const pr = { x: W - 74, y: 16, w: 56, h: 56 };
    R.panel(ctx, pr.x, pr.y, pr.w, pr.h, { r: 14, fill: 'rgba(10,14,24,.62)', stroke: 'rgba(255,255,255,.2)' });
    R.icon(ctx, 'pause', pr.x + pr.w / 2, pr.y + pr.h / 2, 22, '#fff');
    this.buttons.push({ r: pr, fn: () => this.setPaused(true), label: '暂停', id: 'pause' });
  }
}
