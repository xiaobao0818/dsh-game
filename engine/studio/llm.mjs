/* =========================================================================
 * engine/studio/llm.mjs —— 在 Host 插件里使用 DSH 的大模型能力
 *
 * 统一封装：路由解析（当前会话模型 → 默认模型 → 任意在线 Agent）、流式取文本、
 * 多模态图片支持探测（inputModalities 含 image 才附图）、宽松 JSON 解析。
 * 不依赖任何 @deepseek-ai 包：全部通过 ctx.get(...) 拿运行中的服务。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';

/** 解析可用模型路由：优先当前会话模型，其次默认模型，最后任意在线 Agent。 */
export function resolveRoute(ctx, agent) {
  try {
    const sel = agent && agent.model && typeof agent.model.current === 'function' ? agent.model.current() : null;
    if (sel && sel.provider && sel.model) return { provider: sel.provider, model: sel.model, ...(sel.reasoningEffort ? { reasoningEffort: sel.reasoningEffort } : {}), source: 'session' };
  } catch (e) { /* ignore */ }
  try {
    const svc = ctx.get && ctx.get('agentDefaultModel');
    const sel = svc && typeof svc.currentSelection === 'function' ? svc.currentSelection() : null;
    if (sel && sel.provider && sel.model) return { provider: sel.provider, model: sel.model, ...(sel.reasoningEffort ? { reasoningEffort: sel.reasoningEffort } : {}), source: 'default' };
  } catch (e) { /* ignore */ }
  try {
    const agents = ctx.get && ctx.get('agents');
    for (const a of (agents && typeof agents.list === 'function' ? agents.list() : [])) {
      const sel = a && a.model && typeof a.model.current === 'function' ? a.model.current() : null;
      if (sel && sel.provider && sel.model) return { provider: sel.provider, model: sel.model, ...(sel.reasoningEffort ? { reasoningEffort: sel.reasoningEffort } : {}), source: 'agent' };
    }
  } catch (e) { /* ignore */ }
  return null;
}

export function routeLabel(route) {
  if (!route) return '未配置模型';
  return `${route.provider}/${route.model}${route.reasoningEffort ? ' · ' + route.reasoningEffort : ''}`;
}

export function llmAvailable(ctx) {
  try {
    const llm = ctx.get && ctx.get('llm');
    return !!(llm && typeof llm.prepareCall === 'function' && typeof llm.stream === 'function');
  } catch (e) { return false; }
}

/**
 * 发一次文本/多模态对话。返回 { ok, text, model, canImage, error, finish }。
 * 永远不抛异常（调用方做降级）。
 */
export async function studioChat(ctx, { route, system, userText, images = [], maxTokens = 1200, temperature, signal, effortMode = 'fast' } = {}) {
  const started = Date.now();
  const out = { ok: false, text: '', model: null, canImage: false, error: null, finish: null, ms: 0 };
  try {
    if (!route || !route.provider || !route.model) throw new Error('没有可用的模型路由（会话未选择模型）');
    const llm = ctx.get('llm');
    if (!llm || typeof llm.prepareCall !== 'function') throw new Error('LLM 服务不可用');
    const prepareOpts = { provider: route.provider, model: route.model, ...(maxTokens ? { maxTokens } : {}), ...(temperature != null ? { temperature } : {}) };
    const call = await llm.prepareCall(prepareOpts, signal, (controls, model) => {
      let effort;
      if (effortMode === 'fast') {
        const efforts = (model && model.reasoning && model.reasoning.efforts) || [];
        effort = efforts.length ? efforts[0].id : route.reasoningEffort;
      } else {
        effort = route.reasoningEffort;
      }
      return { ...controls, ...(effort ? { reasoningEffort: effort } : {}) };
    });
    const mods = call.inputModalities || (call.config && call.config.inputModalities) || [];
    out.canImage = Array.isArray(mods) && mods.includes('image');
    const content = [{ type: 'text', text: String(userText || '') }];
    if (out.canImage && Array.isArray(images) && images.length) {
      for (const img of images) {
        const ref = img && img.attachment ? img.attachment : img;
        if (ref && ref.attachmentId) content.push({ type: 'image', attachment: ref });
      }
    }
    const messages = [{ role: 'user', content }];
    const stream = call.stream({ ...call.config, messages, ...(system ? { system } : {}), ...(signal ? { signal } : {}) });
    let deltas = '';
    const blocks = [];
    let finish = null;
    for await (const ch of stream) {
      if (!ch || typeof ch !== 'object') continue;
      if (ch.type === 'text-delta') deltas += ch.text || '';
      else if (ch.type === 'block-end' && ch.block && ch.block.type === 'text') blocks.push(ch.block.text || '');
      else if (ch.type === 'finish') finish = ch.reason || null;
    }
    out.finish = finish;
    if (finish && finish.kind === 'error') throw new Error('模型调用失败：' + ((finish.failure && finish.failure.message) || 'unknown error'));
    if (finish && finish.kind === 'aborted') throw new Error('模型调用被取消');
    out.text = (deltas || blocks.join('\n')).trim();
    if (!out.text) throw new Error('模型返回空文本');
    out.ok = true;
    out.model = `${route.provider}/${route.model}`;
  } catch (e) {
    out.error = String((e && e.message) || e);
  }
  out.ms = Date.now() - started;
  return out;
}

/** 从模型自由文本中尽量稳健地抠出 JSON 对象/数组。 */
export function parseJsonLoose(text) {
  if (text == null) throw new Error('空文本');
  let s = String(text).trim();
  s = s.replace(/^```(?:json|JSON)?\s*/m, '').replace(/\s*```\s*$/m, '').trim();
  // 去掉可能的前缀说明：从第一个 { 或 [ 开始，括号配对找到结尾
  const start = (() => {
    const a = s.indexOf('{'); const b = s.indexOf('[');
    if (a < 0) return b; if (b < 0) return a; return Math.min(a, b);
  })();
  if (start < 0) throw new Error('文本中没有 JSON');
  const open = s[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) throw new Error('JSON 括号不匹配');
  let body = s.slice(start, end + 1);
  try { return JSON.parse(body); } catch (e) { /* try repair */ }
  // 常见修复：尾逗号、注释、单引号不处理（风险大）
  body = body.replace(/,\s*([}\]])/g, '$1').replace(/\/\/[^\n]*/g, '');
  try { return JSON.parse(body); } catch (e) {
    throw new Error('JSON 解析失败：' + String(e.message || e).slice(0, 160));
  }
}

/** 发一次对话并要求 JSON；解析失败/被截断时自动加预算并重试一次。 */
export async function studioJson(ctx, opts, { retry = true } = {}) {
  const first = await studioChat(ctx, opts);
  let firstErr = null;
  if (first.ok) {
    try { return { ...first, json: parseJsonLoose(first.text) }; } catch (e) { firstErr = e.message; }
  } else {
    firstErr = first.error;
  }
  const truncated = !!(first.finish && first.finish.kind === 'max-tokens');
  if (!retry) return { ...first, ok: false, error: firstErr || 'JSON 解析失败', json: null };
  const baseBudget = Number(opts.maxTokens) || 1200;
  const bigger = Math.min(9000, Math.max(Math.round(baseBudget * 1.8), baseBudget + 900));
  const second = await studioChat(ctx, {
    ...opts,
    system: (opts.system || '') + '\n\n上一条回复' + (truncated ? '因为输出过长被截断' : '不是合法 JSON') + '。这次只输出一个合法 JSON 对象（不要 Markdown 代码块、不要解释），并适当精简文字，确保 JSON 完整闭合。',
    userText: (opts.userText || '') + '\n\n【重要】只输出一个完整闭合的 JSON 对象；文字精炼，优先保证 JSON 完整。',
    maxTokens: bigger,
  });
  if (!second.ok) return { ...second, json: null };
  try { return { ...second, json: parseJsonLoose(second.text) }; } catch (e2) {
    // 仍失败：保留更完整的原始文本供诊断
    return { ...second, ok: false, error: (truncated ? '输出被截断：' : '') + e2.message, rawText: second.text, json: null };
  }
}

/** 当前路由的模型是否支持图片输入（inputModalities 含 image）。失败按不支持处理。 */
export async function modelCanImage(ctx, route) {
  if (!route || !route.provider || !route.model) return false;
  try {
    const llm = ctx.get && ctx.get('llm');
    if (!llm || typeof llm.resolveModelInfo !== 'function') return false;
    const info = await llm.resolveModelInfo(route.provider, route.model);
    return !!(info && Array.isArray(info.inputModalities) && info.inputModalities.includes('image'));
  } catch (e) { return false; }
}

/** 把本地图片保存为 DSH 附件（供多模态消息/用户消息使用）。返回 ImageAttachmentRef 或 null。 */
export async function saveImageAttachment(ctx, filePath) {
  try {
    const att = ctx.get('attachments');
    if (!att || typeof att.saveImage !== 'function') return null;
    const buf = fs.readFileSync(filePath);
    const limits = att.imageLimits || {};
    if (limits.maxImageBytes && buf.length > limits.maxImageBytes) return null;
    const mediaType = /\.jpe?g$/i.test(filePath) ? 'image/jpeg' : /\.webp$/i.test(filePath) ? 'image/webp' : /\.gif$/i.test(filePath) ? 'image/gif' : 'image/png';
    const ref = await att.saveImage({ data: new Uint8Array(buf), mediaType, name: path.basename(filePath) });
    return ref || null;
  } catch (e) { return null; }
}

/** 把 data URL（data:image/png;base64,...）写入文件。 */
export function writeDataUrl(filePath, dataUrl) {
  const m = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('不是合法的 PNG/JPEG dataURL');
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const buf = Buffer.from(m[2], 'base64');
  fs.writeFileSync(filePath, buf);
  return { bytes: buf.length, mediaType: m[1] === 'jpg' ? 'image/jpeg' : 'image/' + m[1] };
}

/** 简短截断（给 prompt 用）。 */
export function clip(s, n = 4000) {
  const t = String(s == null ? '' : s);
  return t.length <= n ? t : t.slice(0, n) + `\n…（已截断，共 ${t.length} 字符）`;
}
