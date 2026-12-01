/* 引擎侧 shim：让 engine/rules/*.js 能在 Node 里直接跑（规则里 import '../render.js'） */
export * from './base/js/render.js';
