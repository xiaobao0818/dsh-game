/* =========================================================================
 * gl3d.js —— 零依赖 WebGL2 3D 渲染器（v2.5）
 *
 * 目标：为「直接写代码」的 WebGL 3D 游戏提供漂亮、可控、可离线的 3D 画面：
 *   - 透视相机 / 平行光 + 环境光 + 雾 / 实时阴影贴图（PCF 3×3）
 *   - 程序化几何：box / cylinder / cone / sphere / torus / octahedron / 平面
 *   - 顶点色 + 自发光通道 / 渐变天空 + 太阳辉光 / 加色混合点粒子（星尘、光晕、拖尾）
 *   - 所有顶点一次合并（按材质/对象），draw call 很少
 *
 * 约定：右手系；默认「前方 = -Z」。颜色参数可以是 #rgb/#rrggbb/rgb()/rgba() 字符串
 * 或 [r,g,b]（0..1）。无任何外部依赖，可被 build-single.mjs 内联为单文件。
 * ========================================================================= */

/* ------------------------------ 颜色 ------------------------------ */
export function parseColor(c, fallback = [1, 1, 1]) {
  if (Array.isArray(c)) return [+c[0] || 0, +c[1] || 0, +c[2] || 0];
  if (typeof c !== 'string') return fallback;
  const s = c.trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    if (h.length === 4) h = h.split('').map((x) => x + x).join('');
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length >= 3) return [Math.min(255, p[0]) / 255, Math.min(255, p[1]) / 255, Math.min(255, p[2]) / 255];
  }
  return fallback;
}
export function mixColor(a, b, t) {
  const A = parseColor(a), B = parseColor(b);
  return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
}
export function shade(c, k) { const a = parseColor(c); return [Math.min(1, a[0] * k), Math.min(1, a[1] * k), Math.min(1, a[2] * k)]; }
export function cl(r, g, b) {
  if (Array.isArray(r)) return r;
  return [r, g, b];
}
function col4(c, emissive = 0) { const a = parseColor(c); return [a[0], a[1], a[2], emissive]; }
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
export function mix3(a, b, t) { const A = parseColor(a), B = parseColor(b); return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]; }

/* ------------------------------ 矩阵/向量 ------------------------------ */
export const M4 = {
  identity() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
    }
    return o;
  },
  mulAll(...ms) { let r = ms[0] || M4.identity(); for (let i = 1; i < ms.length; i++) r = M4.mul(r, ms[i]); return r; },
  perspective(fovDeg, aspect, near, far) {
    const f = 1 / Math.tan(fovDeg * Math.PI / 360);
    const nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  },
  ortho(l, r, b, t, n, f) {
    return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
  },
  lookAt(eye, target, up = [0, 1, 0]) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1]);
  },
  translate(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
  scale(x, y, z) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  xf(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) { return M4.mulAll(M4.translate(x, y, z), M4.rotY(ry), M4.scale(sx, sy, sz)); },
};

/* ------------------------------ 几何构造器 ------------------------------ */
/** 把所有顶点/索引累积到一个 buffer（一个网格 = 一次 draw call）。 */
export class MeshBuilder {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.count = 0; }
  get empty() { return this.count === 0; }
  v(x, y, z, nx, ny, nz, c, em = 0) {
    this.pos.push(x, y, z); this.nrm.push(nx, ny, nz);
    const cc = Array.isArray(c) ? c : parseColor(c);
    this.col.push(cc[0], cc[1], cc[2], em);
    return this.count++;
  }
  /** 四点 quad（逆时针）= 两三角。n 可省略（按点计算） */
  quad(p0, p1, p2, p3, c, em = 0) {
    let nx = 0, ny = 0, nz = 0;
    if (!c || true) {
      const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
      const bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
      nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    }
    const i = this.count;
    for (const p of [p0, p1, p2, p3]) this.v(p[0], p[1], p[2], nx, ny, nz, c, em);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }
  tri(p0, p1, p2, c, em = 0) {
    let nx = 0, ny = 0, nz = 0;
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.count;
    for (const p of [p0, p1, p2]) this.v(p[0], p[1], p[2], nx, ny, nz, c, em);
    this.idx.push(i, i + 1, i + 2);
    return this;
  }
  /** 轴对齐盒（中心 + 尺寸），可选绕 Y 旋转 */
  box(cx, cy, cz, sx, sy, sz, c, o = {}) {
    const ry = o.ry || 0, cs = Math.cos(ry), sn = Math.sin(ry);
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const R = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const top = o.top || c, em = o.em || 0;
    const f = (a, b, d, e) => this.quad(R(...a), R(...b), R(...d), R(...e), c, em);
    // +Z 前
    f([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]);
    // -Z 后
    f([hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]);
    // +X
    f([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]);
    // -X
    f([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]);
    // +Y
    f([-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]);
    // -Y
    f([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]);
    return this;
  }
  /** 圆柱/圆台/圆锥（底部 y 起，向上 h） */
  cylinder(cx, cy, cz, rb, rt, h, seg, c, o = {}) {
    const em = o.em || 0, cs = Math.cos(o.ry || 0), sn = Math.sin(o.ry || 0);
    const P = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0 = P(c0 * rb, 0, s0 * rb), p1 = P(c1 * rb, 0, s1 * rb), p2 = P(c1 * rt, h, s1 * rt), p3 = P(c0 * rt, h, s0 * rt);
      const nx0 = c0, nz0 = s0, nx1 = c1, nz1 = s1;
      const i0 = this.count;
      this.v(p0[0], p0[1], p0[2], nx0, 0.25, nz0, c, em);
      this.v(p1[0], p1[1], p1[2], nx1, 0.25, nz1, c, em);
      this.v(p2[0], p2[1], p2[2], nx1, 0.25, nz1, c, em);
      this.v(p3[0], p3[1], p3[2], nx0, 0.25, nz0, c, em);
      this.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
    if (o.cap !== false && rt > 0) {
      const i0 = this.count; this.v(cx, cy + h, cz, 0, 1, 0, o.top || c, em);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const p = P(Math.cos(a) * rt, h, Math.sin(a) * rt);
        this.v(p[0], p[1], p[2], 0, 1, 0, o.top || c, em);
      }
      for (let i = 0; i < seg; i++) this.idx.push(i0, i0 + 1 + i, i0 + 1 + ((i + 1) % seg));
    }
    return this;
  }
  cone(cx, cy, cz, r, h, seg, c, o = {}) { return this.cylinder(cx, cy, cz, r, 0, h, seg, c, o); }
  /** 低多边形球（可压扁/拉伸） */
  sphere(cx, cy, cz, r, c, o = {}) {
    const seg = o.seg || 12, rings = o.rings || 8, sy = o.sy || 1, em = o.em || 0;
    const i0 = this.count;
    for (let y = 0; y <= rings; y++) {
      const v = y / rings, phi = v * Math.PI;
      for (let x = 0; x <= seg; x++) {
        const u = x / seg, th = u * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(th), ny = Math.cos(phi), nz = Math.sin(phi) * Math.sin(th);
        this.v(cx + nx * r, cy + ny * r * sy, cz + nz * r, nx, ny, nz, c, em);
      }
    }
    const row = seg + 1;
    for (let y = 0; y < rings; y++) for (let x = 0; x < seg; x++) {
      const a = i0 + y * row + x, b = a + 1, d = a + row, e = d + 1;
      this.idx.push(a, d, b, b, d, e);
    }
    return this;
  }
  /** 圆环（默认在 XY 平面，轴 = Z；用于穿环/日食环） */
  torus(cx, cy, cz, R, r, c, o = {}) {
    const seg = o.seg || 28, tube = o.tube || 8, em = o.em || 0, rotX = o.rotX || 0, ry = o.ry || 0, sz = o.scaleZ || 1;
    const cr = Math.cos(rotX), sr = Math.sin(rotX), cyr = Math.cos(ry), syr = Math.sin(ry);
    const i0 = this.count;
    const rot = (x, y, z) => {
      let y2 = y * cr - z * sr, z2 = y * sr + z * cr;
      return [cx + x * cyr + z2 * syr, cy + y2, cz - x * syr + z2 * cyr];
    };
    for (let i = 0; i <= seg; i++) {
      const u = (i / seg) * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= tube; j++) {
        const v = (j / tube) * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        const px = (R + r * cv) * cu, py = (R + r * cv) * su, pz = r * sv * sz;
        const p = rot(px, py, pz);
        this.v(p[0], p[1], p[2], cu * cv, su * cv, sv, c, em);
      }
    }
    const row = tube + 1;
    for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
      const a = i0 + i * row + j, b = i0 + (i + 1) * row + j, d = a + 1, e = b + 1;
      this.idx.push(a, b, d, b, e, d);
    }
    return this;
  }
  /** 八面体（水晶/金币/星核） */
  octa(cx, cy, cz, r, c, o = {}) {
    const sy = o.sy || 1, em = o.em || 0;
    const top = [cx, cy + r * sy, cz], bot = [cx, cy - r * sy, cz];
    const ring = [[cx + r, cy, cz], [cx, cy, cz + r], [cx - r, cy, cz], [cx, cy, cz - r]];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      this.tri(a, top, b, c, em);
      this.tri(b, bot, a, c, em);
    }
    return this;
  }
}

/* ------------------------------ GL 渲染器 ------------------------------ */
const VS_MESH = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 aCol;
uniform mat4 uModel, uViewProj, uLightVP;
out vec3 vN; out vec3 vW; out vec4 vC; out vec4 vS;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz; vN = mat3(uModel) * aNrm; vC = aCol;
  vS = uLightVP * w;
  gl_Position = uViewProj * w;
}`;
const FS_MESH = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in vec4 vC; in vec4 vS;
uniform vec3 uLightDir, uLightColor, uAmbient, uFogColor, uCamPos;
uniform float uFogDensity, uShadowOn;
uniform sampler2D uShadowMap;
out vec4 outColor;
float shadowF(vec4 p) {
  if (uShadowOn < 0.5) return 1.0;
  vec3 q = p.xyz / p.w * 0.5 + 0.5;
  if (q.z > 1.0 || q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0;
  float bias = 0.0028; float s = 0.0; float tx = 0.9/1024.0;
  s += (q.z - bias > texture(uShadowMap, q.xy + vec2(-tx, -tx)).r) ? 0.0 : 1.0;
  s += (q.z - bias > texture(uShadowMap, q.xy + vec2(tx, -tx)).r) ? 0.0 : 1.0;
  s += (q.z - bias > texture(uShadowMap, q.xy + vec2(-tx, tx)).r) ? 0.0 : 1.0;
  s += (q.z - bias > texture(uShadowMap, q.xy + vec2(tx, tx)).r) ? 0.0 : 1.0;
  return s / 4.0;
}
void main() {
  vec3 n = normalize(vN);
  float ndl = max(dot(n, uLightDir), 0.0);
  float sh = 0.55 + 0.45 * shadowF(vS);
  vec3 lit = vC.rgb * (uAmbient + uLightColor * ndl * (0.25 + 0.75 * sh));
  vec3 V = normalize(uCamPos - vW);
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  lit += vC.rgb * rim * 0.34;
  lit = mix(lit, vC.rgb, clamp(vC.a, 0.0, 1.0));
  float d = length(vW - uCamPos);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
  vec3 col = mix(lit, uFogColor, clamp(fog, 0.0, 0.88));
  outColor = vec4(col, 1.0);
}`;
const VS_DEPTH = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uModel, uLightVP;
void main() { gl_Position = uLightVP * uModel * vec4(aPos, 1.0); }`;
const FS_DEPTH = `#version 300 es
precision highp float;
void main() {}`;
const VS_SKY = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uTop, uBottom, uGlow, uSunColor;
uniform vec2 uSunPos;
out vec4 outColor;
void main() {
  vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
  float d = length((vUv - uSunPos) * vec2(1.0, 1.3));
  col += uSunColor * pow(max(0.0, 1.0 - d), 7.0) * 0.62;
  col += uGlow * pow(max(0.0, 1.0 - d * 2.4), 3.0) * 0.24;
  outColor = vec4(col, 1.0);
}`;
const VS_POINT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aCol;
layout(location=2) in float aSize;
uniform mat4 uViewProj;
uniform float uScale;
out vec4 vC;
void main() {
  vec4 p = uViewProj * vec4(aPos, 1.0);
  gl_Position = p;
  gl_PointSize = clamp(aSize * uScale / max(0.6, p.w), 1.0, 120.0);
  vC = aCol;
}`;
const FS_POINT = `#version 300 es
precision highp float;
in vec4 vC;
out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q) * 2.0;
  float a = smoothstep(1.0, 0.0, d);
  outColor = vec4(vC.rgb * vC.a * a, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('GL shader: ' + log);
  }
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('GL link: ' + gl.getProgramInfoLog(p));
  return p;
}

export class GL3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null; this.ok = false; this.error = null;
    this._meshes = new WeakMap();
    this._pointBuf = null; this._points = [];
    this._mode = 'main'; this._unit = M4.identity();
    this._shadow = null; this._shadowOk = false;
    try {
      this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
    } catch (e) { this.error = String(e && e.message || e); }
    if (!this.gl) { this.error = this.error || 'WebGL2 unavailable'; return; }
    try { this._init(); this.ok = true; } catch (e) { this.error = String(e && e.message || e); this.ok = false; }
  }

  _init() {
    const gl = this.gl;
    this.pMesh = program(gl, VS_MESH, FS_MESH);
    this.pDepth = program(gl, VS_DEPTH, FS_DEPTH);
    this.pSky = program(gl, VS_SKY, FS_SKY);
    this.pPoint = program(gl, VS_POINT, FS_POINT);
    this.u = {
      mesh: this._uniforms(this.pMesh, ['uModel', 'uViewProj', 'uLightVP', 'uLightDir', 'uLightColor', 'uAmbient', 'uFogColor', 'uFogDensity', 'uCamPos', 'uShadowOn', 'uShadowMap']),
      depth: this._uniforms(this.pDepth, ['uModel', 'uLightVP']),
      sky: this._uniforms(this.pSky, ['uTop', 'uBottom', 'uGlow', 'uSunColor', 'uSunPos']),
      point: this._uniforms(this.pPoint, ['uViewProj', 'uScale']),
    };
    this._skyVao = gl.createVertexArray();
    gl.bindVertexArray(this._skyVao);
    const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this._pointVao = gl.createVertexArray();
    this._pointBuf = gl.createBuffer();
    gl.bindVertexArray(this._pointVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._pointBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 28);
    gl.bindVertexArray(null);
    // shadow map (1024² depth texture)
    this._shadow = { tex: gl.createTexture(), fbo: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, this._shadow.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1024, 1024, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._shadow.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this._shadow.tex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this._shadowOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  _uniforms(prog, names) {
    const o = {}; const gl = this.gl;
    for (const n of names) o[n] = gl.getUniformLocation(prog, n);
    return o;
  }
  resize(w, h) {
    this.canvas.width = Math.round(w); this.canvas.height = Math.round(h);
    if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }
  upload(mb) {
    if (!this.ok || !mb || mb.count === 0) return null;
    const gl = this.gl;
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const data = new Float32Array(mb.count * 10);
    for (let i = 0; i < mb.count; i++) {
      const o = i * 10, p = i * 3, c = i * 4;
      data[o] = mb.pos[p]; data[o + 1] = mb.pos[p + 1]; data[o + 2] = mb.pos[p + 2];
      data[o + 3] = mb.nrm[p]; data[o + 4] = mb.nrm[p + 1]; data[o + 5] = mb.nrm[p + 2];
      data[o + 6] = mb.col[c]; data[o + 7] = mb.col[c + 1]; data[o + 8] = mb.col[c + 2]; data[o + 9] = mb.col[c + 3];
    }
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
    const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mb.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const mesh = { vao, vbo, ibo, count: mb.idx.length, verts: mb.count };
    this._meshes.set(mb, mesh);
    return mesh;
  }
  mesh(mb) { return this._meshes.get(mb) || this.upload(mb); }

  /**
   * 一帧：阴影 pass（可选）→ 天空 → 主几何 → 点粒子。
   * drawCb 会在两个 pass 中被调用，内部只需照常调用 gl.draw(mesh, model)。
   * opts: { cam:{eye,target,fov,near,far}, sky:{top,bottom,glow,sunColor,sunPos},
   *   light:{dir,color,ambient}, fog:{color,density}, shadow:{focus,range}|false }
   */
  frame(opts, drawCb) {
    if (!this.ok) return false;
    try {
      this.error = null;
      const gl = this.gl;
      const w = this.canvas.width, h = this.canvas.height;
      const cam = opts.cam || { eye: [0, 3, 8], target: [0, 1, 0], fov: 60, near: 0.1, far: 400 };
      this.cam = cam;
      this.view = M4.lookAt(cam.eye, cam.target, cam.up || [0, 1, 0]);
      this.proj = M4.perspective(cam.fov || 60, w / Math.max(1, h), cam.near || 0.1, cam.far || 400);
      this.viewProj = M4.mul(this.proj, this.view);
      const light = opts.light || {};
      let ld = light.dir || [0.45, 0.85, 0.35];
      const ll = Math.hypot(ld[0], ld[1], ld[2]) || 1;
      this.lightDir = [ld[0] / ll, ld[1] / ll, ld[2] / ll];
      this.lightColor = parseColor(light.color || [1.05, 0.98, 0.9]);
      this.ambient = parseColor(light.ambient || [0.36, 0.4, 0.5]);
      this.fogColor = parseColor((opts.fog && opts.fog.color) || '#05070f');
      this.fogDensity = opts.fog && opts.fog.density != null ? opts.fog.density : 0.009;
      const sh = opts.shadow === false ? null : (opts.shadow || {});
      this.shadowOn = !!sh && this._shadowOk;
      this.lightVP = M4.identity();
      if (this.shadowOn) {
        const f = sh.focus || [0, 0, -10], R = sh.range || 24;
        const ldir = this.lightDir;
        const eyeL = [f[0] + ldir[0] * R * 1.7, (f[1] || 0) + ldir[1] * R * 1.7, f[2] + ldir[2] * R * 1.7];
        this.lightVP = M4.mul(M4.ortho(-R, R, -R, R, 1, R * 4.5), M4.lookAt(eyeL, f, [0, 1, 0]));
        gl.bindFramebuffer(gl.FRAMEBUFFER, this._shadow.fbo);
        gl.viewport(0, 0, 1024, 1024);
        gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(this.pDepth);
        gl.uniformMatrix4fv(this.u.depth.uLightVP, false, this.lightVP);
        this._mode = 'shadow';
        if (drawCb) drawCb(0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      // main pass
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.depthMask(false);
      // sky
      const sky = opts.sky || {};
      const cTop = parseColor(sky.top || this.fogColor), cBot = parseColor(sky.bottom || cTop);
      gl.useProgram(this.pSky);
      gl.uniform3f(this.u.sky.uTop, cTop[0], cTop[1], cTop[2]);
      gl.uniform3f(this.u.sky.uBottom, cBot[0], cBot[1], cBot[2]);
      const glow = parseColor(sky.glow || '#ffffff');
      gl.uniform3f(this.u.sky.uGlow, glow[0], glow[1], glow[2]);
      const sc = parseColor(sky.sunColor || '#ffe3a0');
      gl.uniform3f(this.u.sky.uSunColor, sc[0], sc[1], sc[2]);
      const sp = sky.sunPos || [0.72, 0.7];
      gl.uniform2f(this.u.sky.uSunPos, sp[0], sp[1]);
      gl.bindVertexArray(this._skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
      // mesh
      gl.useProgram(this.pMesh);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.uniformMatrix4fv(this.u.mesh.uViewProj, false, this.viewProj);
      gl.uniformMatrix4fv(this.u.mesh.uLightVP, false, this.lightVP);
      gl.uniform3f(this.u.mesh.uLightDir, this.lightDir[0], this.lightDir[1], this.lightDir[2]);
      gl.uniform3f(this.u.mesh.uLightColor, this.lightColor[0], this.lightColor[1], this.lightColor[2]);
      gl.uniform3f(this.u.mesh.uAmbient, this.ambient[0], this.ambient[1], this.ambient[2]);
      gl.uniform3f(this.u.mesh.uFogColor, this.fogColor[0], this.fogColor[1], this.fogColor[2]);
      gl.uniform1f(this.u.mesh.uFogDensity, this.fogDensity);
      gl.uniform3f(this.u.mesh.uCamPos, cam.eye[0], cam.eye[1], cam.eye[2]);
      gl.uniform1f(this.u.mesh.uShadowOn, this.shadowOn ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this._shadow.tex);
      gl.uniform1i(this.u.mesh.uShadowMap, 0);
      this._points.length = 0;
      this._mode = 'main';
      if (drawCb) drawCb(1);
      // points
      if (this._points.length) {
        const arr = new Float32Array(this._points);
        gl.useProgram(this.pPoint);
        gl.uniformMatrix4fv(this.u.point.uViewProj, false, this.viewProj);
        gl.uniform1f(this.u.point.uScale, (h / 720) * 7.5);
        gl.bindVertexArray(this._pointVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._pointBuf);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
        gl.drawArrays(gl.POINTS, 0, this._points.length / 8);
        gl.depthMask(true); gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      }
      return true;
    } catch (e) {
      this.error = String(e && e.message || e);
      try { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); } catch (e2) { /* ignore */ }
      return false;
    }
  }
  draw(mesh, model) {
    if (!this.ok || !mesh) return;
    const gl = this.gl;
    if (this._mode === 'shadow') {
      gl.uniformMatrix4fv(this.u.depth.uModel, false, model || this._unit);
    } else {
      gl.uniformMatrix4fv(this.u.mesh.uModel, false, model || this._unit);
    }
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }
  point(x, y, z, color, size = 8, alpha = 1) {
    if (this._mode !== 'main') return;
    const c = parseColor(color);
    this._points.push(x, y, z, c[0], c[1], c[2], alpha, size);
  }
}
