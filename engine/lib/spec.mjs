/* =========================================================================
 * spec.mjs —— 结构化游戏规格：生成 / 校验 / 序列化 / 追溯
 *
 * game-spec.json 是纯数据；生成与验收都从它出发。
 * 本模块不导入任何渲染或规则代码，方便在 Node 里单独测试。
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { THEMES } from './themes.mjs';
import { ORIGINAL_META,checkProgram } from './original.mjs';
import { GENRE_META } from './genres.mjs';
import { parseCsv, extractRequirementTables } from './sources.mjs';

import { fieldsFor, levelSource as readLevels, nativeRules, checkNativeSpec } from './design.mjs';

export const SPEC_SCHEMA = 1;
export const RUNTIMES = ['cocos-native', 'cocos-bridge', 'html', 'godot-gdscript'];
export const PRIORITIES = ['must', 'should', 'could'];
export const STATUSES = ['confirmed', 'pending', 'conflict'];
export const ASSET_STATUSES = ['imported', 'placeholder', 'reference', 'missing'];
export const TEST_KINDS = ['sim', 'browser', 'build', 'spec', 'manual', 'perf'];

export function loadSpec(file) {
  const abs = path.resolve(file);
  const raw = fs.readFileSync(abs, 'utf8');
  const spec = JSON.parse(raw);
  spec.__path = abs;
  spec.__dir = path.dirname(abs);
  return spec;
}

/* ------------------------------ 从需求文本抽取规则值 ------------------------------
 * 资料里的需求是自然语言；这里把能明确解析的数值抽成带类型的规则，
 * 并保留来源需求 ID + 原文定位。抽不到的用引擎默认值并标 origin=engine-default，
 * 在 traceability 里如实区分「资料要求」与「实现默认」。
 */
const RULE_DEFAULTS = {
  merge: {
    'merge.gridCols': 5, 'merge.gridRows': 4, 'merge.maxTier': 6,
    'merge.rangeBonus': 0.12, 'merge.adjacentBuff': 0.08, 'merge.maxBuffStacks': 3,
    'economy.placeCost': 20, 'economy.sellRefund': 0.5, 'combat.leakDamage': 3,
    'combat.baseRange': 230, 'combat.baseAtk': 11, 'combat.atkPerTier': 2.0, 'combat.attackInterval': 0.55,
  },
  hook: {
    'hook.swingLimit': 75, 'hook.weightFactor': 0.35, 'hook.staminaMax': 3, 'hook.staminaRegen': 5,
    'hook.boostCost': 1, 'hook.boostMul': 1.9, 'hook.clawSpeed': 760, 'hook.itemCount': 10,
    'hook.staminaPerBoost': 1,
  },
};
const RULE_SCHEMA = {
  'merge.gridCols': 'number', 'merge.gridRows': 'number', 'merge.maxTier': 'number',
  'merge.rangeBonus': 'number', 'merge.adjacentBuff': 'number', 'merge.maxBuffStacks': 'number',
  'economy.placeCost': 'number', 'economy.sellRefund': 'number', 'combat.leakDamage': 'number',
  'combat.baseRange': 'number', 'combat.baseAtk': 'number', 'combat.atkPerTier': 'number', 'combat.attackInterval': 'number',
  'hook.swingLimit': 'number', 'hook.weightFactor': 'number', 'hook.staminaMax': 'number', 'hook.staminaRegen': 'number',
  'hook.boostCost': 'number', 'hook.boostMul': 'number', 'hook.clawSpeed': 'number', 'hook.itemCount': 'number',
  'hook.staminaPerBoost': 'number',
};

export function extractRuleValues(genre, requirements) {
  const defaults = RULE_DEFAULTS[genre] || {};
  const found = {};
  const findReq = (re) => {
    for (const r of requirements) {
      const m = re.exec(r.text || '');
      if (m) return { m, req: r };
    }
    return null;
  };
  const set = (key, value, hit) => {
    if (value == null || !Number.isFinite(Number(value))) return;
    found[key] = { value: Number(value), source: hit ? { reqId: hit.req.id, srcId: hit.req.source && hit.req.source.srcId, locator: hit.req.source && hit.req.source.locator, excerpt: hit.req.text } : null };
  };
  if (genre === 'merge') {
    let h = findReq(/(\d+)\s*列\s*(\d+)\s*行/); if (h) { set('merge.gridCols', h.m[1], h); set('merge.gridRows', h.m[2], h); }
    h = findReq(/等级上限\s*(\d+)/); if (h) set('merge.maxTier', h.m[1], h);
    h = findReq(/范围[^。；]*?提升\s*(\d+)\s*%/); if (h) set('merge.rangeBonus', Number(h.m[1]) / 100, h);
    h = findReq(/(\d+)\s*%[^。；]*?增益/); if (h) set('merge.adjacentBuff', Number(h.m[1]) / 100, h);
    h = findReq(/最多叠加\s*(\d+)\s*层/); if (h) set('merge.maxBuffStacks', h.m[1], h);
    h = findReq(/放置价格\s*(\d+)/); if (h) set('economy.placeCost', h.m[1], h);
    h = findReq(/返还\s*(\d+)\s*%/); if (h) set('economy.sellRefund', Number(h.m[1]) / 100, h);
  } else if (genre === 'hook') {
    let h = findReq(/-\s*(\d+)\s*°?\s*至\s*(\d+)\s*°/); if (h) set('hook.swingLimit', h.m[2], h);
    h = findReq(/重量\s*[×x*]\s*([\d.]+)/); if (h) set('hook.weightFactor', h.m[1], h);
    h = findReq(/体力上限\s*(\d+)/); if (h) set('hook.staminaMax', h.m[1], h);
    h = findReq(/每\s*(\d+)\s*秒恢复\s*(\d+)/); if (h) { set('hook.staminaRegen', h.m[1], h); set('hook.staminaPerRegen', h.m[2], h); }
    h = findReq(/消耗\s*(\d+)\s*点体力/); if (h) set('hook.boostCost', h.m[1], h);
  }
  const rules = [];
  let n = 0;
  for (const [key, def] of Object.entries(defaults)) {
    const hit = found[key];
    rules.push({
      id: 'RULE-' + String(++n).padStart(3, '0'), key, type: RULE_SCHEMA[key] || 'number',
      value: hit ? hit.value : def,
      origin: hit ? 'source' : 'engine-default',
      source: hit ? hit.source : null,
      requirementId: hit ? hit.source.reqId : null,
    });
  }
  return rules;
}

/* ------------------------------ 由资料生成规格 ------------------------------ */
export function buildSpecFromBrief({ plan, sources, brief }) {
  const gameId = (plan.title || plan.genre).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '') || 'game';
  const theme = plan.theme || THEMES[GENRE_META[plan.genre].defaultTheme];
  const runtime = plan.engine === 'cocos' ? (plan.runtime || 'cocos-native') : (plan.engine === 'godot' ? 'godot-gdscript' : 'html');
  const W = plan.orientation === 'portrait' ? 720 : 1280;
  const H = plan.orientation === 'portrait' ? 1280 : 720;
  const srcItems = (sources && sources.items) || [];
  const sourceRefs = srcItems.map((it) => ({ srcId: it.id, title: it.title, kind: it.kind, path: it.path, sha256: it.sha256, status: it.extraction.status }));
  const reqRows = extractRequirementTables(sources);
  const requirements = [];
  const tests = [];
  const addTest = (reqId, kind, description) => {
    const id = 'T-' + String(tests.length + 1).padStart(3, '0');
    tests.push({ id, requirementId: reqId, kind, description });
    return id;
  };

  const srcFor = (re) => {
    for (const it of srcItems) {
      for (const b of (it.extraction && it.extraction.blocks) || []) {
        if (re.test(b.text || '')) return { srcId: it.id, locator: b.locator, excerpt: String(b.text).slice(0, 80) };
      }
    }
    return null;
  };

  if (reqRows.length) {
    for (const row of reqRows) {
      const H0 = row.header;
      const pick = (re) => { const k = H0.find((h) => re.test(h)); return k ? row.row[k] : ''; };
      const idText = pick(/编号|ID/i) || ('R-' + String(requirements.length + 1).padStart(3, '0'));
      const text = pick(/要求|描述|规则|内容/i);
      if (!text) continue;
      const prioText = pick(/优先级|必须|priority/i).toLowerCase();
      const priority = /必须|must|p0/i.test(prioText) ? 'must' : /应该|should|p1/i.test(prioText) ? 'should' : 'could';
      const kindText = pick(/类型|类别|kind/i).toLowerCase();
      const kind = /内容|关卡/.test(kindText) ? 'content' : /界面|交互|ux/.test(kindText) ? 'ux' : /存档/.test(kindText) ? 'save' : /平台/.test(kindText) ? 'platform' : /美术|素材/.test(kindText) ? 'asset' : 'rule';
      const req = {
        custom:true,
        id: /^R[-_]/.test(idText) ? idText : 'REQ-' + String(requirements.length + 1).padStart(3, '0'),
        priority, kind, text,
        source: { srcId: row.srcId, locator: row.locator },
        status: 'confirmed', testIds: [],
      };
      const testKind = kind === 'rule' || kind === 'content' ? 'sim' : kind === 'platform' ? 'build' : kind === 'perf' ? 'perf' : 'browser';
      req.testIds.push(addTest(req.id, testKind, `验证：${text.slice(0, 60)}`));
      requirements.push(req);
    }
  }

  const self = runtime === 'html';
  for (const it of srcItems) {
    if (['csv','image','json'].includes(it.kind)) continue;
    for (const block of it.extraction?.blocks || []) {
      for (const line of String(block.text).split('\n')) {
        const text = line.trim().replace(/^[-*]\s+/, '');
        if (!text || /^[#|]/.test(text) || requirements.some(r => r.text === text)) continue;
        const id = 'REQ-' + String(requirements.length + 1).padStart(3,'0');
        requirements.push({ id, text, kind:'rule', priority:'must', status:'confirmed',
          source:{srcId:it.id,locator:block.locator}, testIds:[addTest(id,'manual','按原文验收 ' + text.slice(0,60))] });
      }
    }
  }
  const imported = readLevels(srcItems,plan.genre,self,plan.original);
  const levelTable = imported?.table || [];
  const levelSource = imported?.source;
  /* 没有 CSV 时按计划关卡数生成占位关卡行（标记为待确认） */
  if (!levelTable.length) {
    for (let i = 1; i <= plan.levelCount; i++) levelTable.push({ id: i, name: '第 ' + i + ' 关', raw: {}, source: null, pending: true });
  }

  /* 素材表 */
  const assets = [];
  for (const it of srcItems) {
    if (it.kind !== 'image') continue;
    const img = it.extraction.image || {};
    assets.push({
      id: 'AST-' + String(assets.length + 1).padStart(3, '0'),
      path: it.path, srcId: it.id, purpose: '参考图 / 素材候选',
      status: 'reference', width: img.width, height: img.height, format: img.format,
      license: 'unknown（用户提供，需确认授权）',
    });
  }

  /* 基础需求（来自一句话）：至少覆盖玩法、方向、关卡、存档、平台 */
  const baseline = [
    { kind: 'rule', text: `核心玩法：${plan.meta.summary}`, src: srcFor(/./) || null },
    { kind: 'content', text: `共 ${levelTable.length} 关，关卡 id 从 1 连续`, src: levelSource ? { srcId: levelSource.srcId, locator: { kind: 'table', header: levelSource.header } } : null },
    { kind: 'ux', text: `界面方向 ${plan.orientation === 'portrait' ? '竖屏' : '横屏'}（设计分辨率 ${W}×${H}）`, src: srcFor(/竖屏|横屏|portrait|landscape/) },
    { kind: 'save', text: '版本化本地存档：通关进度、最高分、星级、音频设置，刷新后保持', src: null },
    { kind: 'platform', text: self ? '自研单文件离线启动，手机与桌面浏览器交互可用' : '目标平台构建可运行', src: null },
  ];
  for (const b of baseline) {
    const text = b.text;
    if (requirements.some((r) => r.text === text)) continue;
    const req = {
      id: 'REQ-' + String(requirements.length + 1).padStart(3, '0'),
      priority: 'must', kind: b.kind, text,
      source: b.src ? { srcId: b.src.srcId, locator: b.src.locator } : { srcId: srcItems[0]?.id || 'SRC-001', locator: { kind: 'user-input', field: 'brief' } },
      status: b.src || b.kind === 'rule' ? 'confirmed' : 'pending', testIds: [],
    };
    const testKind = b.kind === 'content' || b.kind === 'rule' ? 'sim' : b.kind === 'platform' ? 'build' : b.kind === 'save' ? 'browser' : 'browser';
    req.testIds.push(addTest(req.id, testKind, `验证：${text.slice(0, 60)}`));
    requirements.push(req);
  }

  const spec = {
    schemaVersion: SPEC_SCHEMA,
    gameId: gameId.length < 2 ? 'game-' + gameId : gameId.slice(0,64),
    title: plan.title,
    subtitle: plan.subtitle,
    tagline: plan.tagline,
    runtime,
    engine: plan.engine,
    orientation: plan.orientation,
    designResolution: { width: W, height: H },
    seed: plan.seed,
    platformTargets: ['web-mobile'],
    brief: brief || plan.brief,
    designGaps: plan.reason?.gaps || [],
    sources: sourceRefs,
    requirements,
    gameplay: {
      genre: plan.genre,
      theme: theme.id,
      loop: plan.meta.summary,
      ...(plan.original ? {original:plan.original} : {}),
      rules: plan.original ? [] : self ? nativeRules(plan.genre, requirements) : extractRuleValues(plan.genre, requirements),
      controls: plan.original?[{action:"tap",meaning:plan.original.control}]:defaultControls(plan.genre, plan.orientation),
    },
    levels: {
      source: levelSource || null,
      table: levelTable,
    },
    screens: ['title', 'levels', 'play', 'pause', 'result', 'settings', 'ending'],
    assets,
    save: { version: 1, fields: ['unlocked', 'stars', 'best', 'settings'] },
    tests,
    conflicts: [],
    pending: requirements.filter((r) => r.status === 'pending').map((r) => ({ id: r.id, question: r.text })),
    history: [{ at: new Date().toISOString(), by: 'dsh-game-engine', change: '由资料与一句话生成初版规格' }],
  };
  return spec;
}

function defaultControls(genre, orientation) {
  const base = [{ action: 'tap', meaning: '点击按钮 / 选择与放置' }];
  if (genre === 'merge') return [...base, { action: 'tap-two', meaning: '依次点两个同级单位进行合成' }, { action: 'key-esc', meaning: '暂停/继续' }];
  if (genre === 'hook') return [...base, { action: 'tap-launch', meaning: '点击发射钩爪' }, { action: 'swipe-down', meaning: '下滑加速回收' }, { action: 'key-esc', meaning: '暂停/继续' }];
  return [...base, { action: 'key-esc', meaning: '暂停/继续' }];
}

/* ------------------------------ 校验 ------------------------------ */
export function validateSpec(spec) {
  const errors = [];
  const warnings = [];
  const E = (pathStr, msg) => errors.push({ path: pathStr, message: msg });
  const W = (pathStr, msg) => warnings.push({ path: pathStr, message: msg });
  if (!spec || typeof spec !== 'object') { E('$', '规格不是对象'); return { ok: false, errors, warnings }; }
  for (const key of ['sources','requirements','tests','assets','conflicts','pending']) {
    if (spec[key]!=null && (!Array.isArray(spec[key]) || spec[key].some(v=>!v || typeof v!=='object'))) E(key,'需要对象数组');
  }
  if (spec.gameplay?.rules!=null && (!Array.isArray(spec.gameplay.rules) || spec.gameplay.rules.some(r=>typeof r?.key!=='string'))) E('gameplay.rules','需要带 key 的规则数组');
  if (Array.isArray(spec.levels?.table) && spec.levels.table.some(r=>!r || typeof r!=='object')) E('levels.table','需要关卡对象数组');
  if (errors.length) return {ok:false,errors,warnings};
  if (spec.schemaVersion !== SPEC_SCHEMA) E('schemaVersion', `必须是 ${SPEC_SCHEMA}，实际 ${spec.schemaVersion}`);
  if (!spec.gameId || !/^[a-z0-9\u4e00-\u9fa5][a-z0-9\u4e00-\u9fa5-]{1,63}$/i.test(String(spec.gameId))) E('gameId', '缺失或格式非法（字母/数字/中文/连字符，2~64）');
  if (!spec.title) E('title', '缺失');
  if (!RUNTIMES.includes(spec.runtime)) E('runtime', '必须是 ' + RUNTIMES.join('/') + '，实际 ' + spec.runtime);
  if (!['portrait', 'landscape'].includes(spec.orientation)) E('orientation', '必须是 portrait/landscape');
  const W0 = spec.orientation === 'portrait' ? 720 : 1280;
  const H0 = spec.orientation === 'portrait' ? 1280 : 720;
  if (!spec.designResolution || spec.designResolution.width !== W0 || spec.designResolution.height !== H0) E('designResolution', `应为 ${W0}x${H0}（与 ${spec.orientation} 一致）`);
  if (!Number.isInteger(spec.seed) || spec.seed<0 || spec.seed>0xffffffff) E('seed', '必须是整数');
  if (spec.engine && (spec.runtime==='html' ? 'html' : spec.runtime==='godot-gdscript' ? 'godot' : 'cocos') !== spec.engine) E('engine','与 runtime 冲突');
  if (!Array.isArray(spec.platformTargets) || !spec.platformTargets.length) E('platformTargets', '至少一个平台');
  if (!Array.isArray(spec.sources)) E('sources', '必须是数组');
  const srcIds = new Set((spec.sources || []).map((s) => s.srcId));
  for (const s of spec.sources || []) {
    if (!s.srcId) E('sources[].srcId', '缺失');
    if (!s.sha256) W('sources[].sha256', `来源 ${s.srcId} 没有哈希`);
  }
  if (!Array.isArray(spec.requirements) || !spec.requirements.length) E('requirements', '至少一条需求');
  const reqIds = new Set();
  const mustIds = [];
  (spec.requirements || []).forEach((r, i) => {
    const p = `requirements[${i}]`;
    if (!r.id) E(p + '.id', '缺失');
    else if (reqIds.has(r.id)) E(p + '.id', '重复：' + r.id);
    else reqIds.add(r.id);
    if (!PRIORITIES.includes(r.priority)) E(p + '.priority', '必须是 ' + PRIORITIES.join('/'));
    if (!STATUSES.includes(r.status)) E(p + '.status', '必须是 ' + STATUSES.join('/'));
    if (!r.text) E(p + '.text', '缺失');
    if (!r.source || !r.source.srcId) E(p + '.source', '缺失来源（must 需求必须可追溯）');
    else if (!srcIds.has(r.source.srcId)) E(p + '.source.srcId', '来源不存在：' + r.source.srcId);
    if (!Array.isArray(r.testIds) || !r.testIds.length) E(p + '.testIds', '至少一个测试');
    if (r.priority === 'must') mustIds.push(r.id);
  });
  if (!Array.isArray(spec.tests)) E('tests', '必须是数组');
  const testIds = new Set();
  (spec.tests || []).forEach((t, i) => {
    const p = `tests[${i}]`;
    if (!t.id) E(p + '.id', '缺失');
    else if (testIds.has(t.id)) E(p + '.id', '重复：' + t.id);
    else testIds.add(t.id);
    if (!TEST_KINDS.includes(t.kind)) E(p + '.kind', '必须是 ' + TEST_KINDS.join('/'));
    if (!t.requirementId) E(p + '.requirementId', '缺失');
    else if (!reqIds.has(t.requirementId)) E(p + '.requirementId', '引用了不存在的需求：' + t.requirementId);
  });
  for (const r of spec.requirements || []) {
    for (const t of r.testIds || []) if (!testIds.has(t)) E(`requirements[${r.id}].testIds`, '引用了不存在的测试：' + t);
  }
  for (const id of mustIds) if (!(spec.tests || []).some((t) => t.requirementId === id)) E('tests', 'must 需求缺少测试：' + id);
  if (!spec.levels || !Array.isArray(spec.levels.table)) E('levels.table', '必须是数组');
  else {
    const L = spec.levels.table;
    if (L.length > 60) E('levels.table','至多 60 关');
    if (L.length < (spec.gameplay?.genre==='original'?1:6) || L.length>60) E('levels.table','关卡数超出允许范围 '+L.length);
    const ids = new Set();
    L.forEach((l, i) => {
      if (!Number.isInteger(l.id)) E(`levels.table[${i}].id`, '必须是整数');
      else if (ids.has(l.id)) E(`levels.table[${i}].id`, '重复：' + l.id);
      else ids.add(l.id);
      if (!l.name) E(`levels.table[${i}].name`, '缺失');
      if (l.source && l.source.srcId && !srcIds.has(l.source.srcId)) E(`levels.table[${i}].source`, '来源不存在：' + l.source.srcId);
      const walk = (v, p2) => {
        if (typeof v === 'number' && !Number.isFinite(v)) E(p2, '数值非法（NaN/Infinity）');
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, p2 + '.' + k);
      };
      walk(l, `levels.table[${i}]`);
    });
    const sorted = [...ids].sort((a, b) => a - b);
    if (sorted[0] !== 1) E('levels.table', '关卡 id 必须从 1 开始');
    for (let i = 1; i < sorted.length; i++) if (sorted[i] !== sorted[i - 1] + 1) { E('levels.table', `关卡 id 不连续：${sorted[i - 1]} → ${sorted[i]}`); break; }
  }
  if (!Array.isArray(spec.screens) || !spec.screens.length) E('screens', '至少一个界面');
  if (!Array.isArray(spec.assets)) E('assets', '必须是数组');
  const assetIds = new Set();
  (spec.assets || []).forEach((a, i) => {
    if (!a.id) E(`assets[${i}].id`, '缺失');
    else if (assetIds.has(a.id)) E(`assets[${i}].id`, '重复：' + a.id);
    else assetIds.add(a.id);
    if (!ASSET_STATUSES.includes(a.status)) E(`assets[${i}].status`, '必须是 ' + ASSET_STATUSES.join('/'));
  });
  if (!spec.save || !Number.isInteger(spec.save.version) || spec.save.version < 1) E('save.version', '必须是 ≥1 的整数');
  if (!spec.gameplay || !spec.gameplay.genre) E('gameplay.genre', '缺失');
  else if(spec.gameplay.genre==='original') {
    if(spec.runtime!=='html'||spec.engine!=='html')E('runtime','原创程序只支持自研 JS');
    try{checkProgram(spec.gameplay.original);}catch(e){E('gameplay.original',e.message);}
  } else if (!Object.hasOwn(GENRE_META,spec.gameplay.genre)) E('gameplay.genre', '未知玩法基因：' + spec.gameplay.genre);
  if (spec.gameplay && spec.gameplay.theme && !Object.hasOwn(THEMES,spec.gameplay.theme)) E('gameplay.theme', '未知题材：' + spec.gameplay.theme);
  if (spec.gameplay && Array.isArray(spec.gameplay.rules)) {
    const keys = new Set();
    spec.gameplay.rules.forEach((r, i) => {
      const p = `gameplay.rules[${i}]`;
      if (!r.key) E(p + '.key', '缺失');
      else if (keys.has(r.key)) E(p + '.key', '重复：' + r.key);
      else keys.add(r.key);
      if (!['number', 'string', 'boolean', 'object'].includes(r.type)) E(p + '.type', '非法类型：' + r.type);
      if (r.type === 'number' && !Number.isFinite(r.value)) E(p + '.value', '数值非法');
      if (!['source', 'engine-default', 'user-confirmed'].includes(r.origin)) E(p + '.origin', '必须是 source/engine-default/user-confirmed');
      if (r.origin === 'source' && (!r.source || !srcIds.has(r.source.srcId))) E(p + '.source', '来源缺失或不存在');
    });
  } else W('gameplay.rules', '没有类型化规则（原生生成将使用引擎默认值）');
  if (spec.runtime === 'html' && !errors.length) checkNativeSpec(spec,E,W);
  const conflicts = (spec.conflicts || []).filter((c) => c.status !== 'resolved');
  if (conflicts.length) W('conflicts', `${conflicts.length} 条未解决的资料冲突`);
  const pending = (spec.pending || []).length;
  if (pending) W('pending', `${pending} 条待确认项（不阻塞独立模块）`);
  return {
    ok: errors.length === 0, errors, warnings,
    summary: {
      gameId: spec.gameId, requirements: (spec.requirements || []).length, must: mustIds.length,
      tests: (spec.tests || []).length, levels: spec.levels && spec.levels.table ? spec.levels.table.length : 0,
      assets: (spec.assets || []).length, runtime: spec.runtime, orientation: spec.orientation,
    },
  };
}

/* ------------------------------ 序列化 ------------------------------ */
export function specToMarkdown(spec) {
  const lines = [];
  const v = validateSpec(spec);
  lines.push(`# ${spec.title} · 游戏规格`, '');
  lines.push(`- gameId：\`${spec.gameId}\` · schema v${spec.schemaVersion}`);
  lines.push(`- 运行时：${spec.runtime} · 方向：${spec.orientation}（${spec.designResolution.width}×${spec.designResolution.height}）· 种子：${spec.seed}`);
  lines.push(`- 玩法：${GENRE_META[spec.gameplay.genre] ? GENRE_META[spec.gameplay.genre].name : spec.gameplay.genre} / 题材 ${spec.gameplay.theme}`);
  lines.push(`- 平台：${(spec.platformTargets || []).join('、')} · 关卡：${(spec.levels.table || []).length} · 素材：${(spec.assets || []).length}`);
  lines.push('', `校验：${v.ok ? '✅ 通过' : '❌ ' + v.errors.length + ' 个错误'}${v.warnings.length ? `；${v.warnings.length} 条告警` : ''}`, '');
  if(spec.gameplay.original) {
    const p=spec.gameplay.original;
    lines.push('## 原创玩法','',p.goal,'','- 操作 · '+p.control,'- 关键取舍 · '+p.decision,'- 通关 · '+p.win,'- 失败 · '+p.lose,'');
    for (const r of (Array.isArray(p.design?.requirements)?p.design.requirements:[])) lines.push('- '+r.quote+' → '+r.behavior+' · 验收 '+r.test);
    lines.push('');
  }
  if (v.errors.length) { lines.push('## 校验错误', ''); for (const e of v.errors.slice(0, 40)) lines.push(`- \`${e.path}\` ${e.message}`); lines.push(''); }
  lines.push('## 需求与追溯', '', '| ID | 优先级 | 类型 | 要求 | 来源 | 测试 | 状态 |', '|---|---|---|---|---|---|---|');
  for (const r of spec.requirements || []) {
    const loc = r.source ? `${r.source.srcId}${r.source.locator && r.source.locator.fromLine ? ':L' + r.source.locator.fromLine : ''}` : '—';
    lines.push(`| ${r.id} | ${r.priority} | ${r.kind} | ${String(r.text).replace(/\|/g, '\\|')} | ${loc} | ${(r.testIds || []).join(',')} | ${r.status} |`);
  }
  lines.push('', '## 关卡表', '', '| 关 | 名称 | Boss | 关键参数 | 来源 |', '|---|---|---|---|---|');
  for (const l of spec.levels.table || []) {
    const params = (spec.runtime==='html' ? Object.keys(fieldsFor(spec.gameplay.genre,spec.gameplay.original) || {}) : ['startGold','baseHp','waveCount','timeLimit','quota']).filter((k) => l[k] != null).map((k) => `${k}=${l[k]}`).join(' ');
    lines.push(`| ${l.id} | ${l.name} | ${l.boss ? '是' : ''} | ${params || '—'} | ${l.source ? l.source.srcId : '—'} |`);
  }
  lines.push('', '## 素材', '', '| ID | 路径 | 用途 | 状态 | 授权 |', '|---|---|---|---|---|');
  for (const a of spec.assets || []) lines.push(`| ${a.id} | ${a.path} | ${a.purpose} | ${a.status} | ${a.license} |`);
  if ((spec.sources || []).length) {
    lines.push('', '## 资料索引', '', '| 来源 | 类型 | 文件 | 提取状态 | 哈希 |', '|---|---|---|---|---|');
    for (const s of spec.sources) lines.push(`| ${s.srcId} | ${s.kind} | ${s.path || '(用户输入)'} | ${s.status} | ${String(s.sha256 || '').slice(0, 12)} |`);
  }
  if ((spec.conflicts || []).length) {
    lines.push('', '## 资料冲突', '');
    for (const c of spec.conflicts) lines.push(`- ${c.id}：${c.topic}（${c.status}）\n  - A：${c.a && c.a.value} — ${c.a && c.a.source}\n  - B：${c.b && c.b.value} — ${c.b && c.b.source}`);
  }
  if ((spec.pending || []).length) {
    lines.push('', '## 待确认', '');
    for (const p of spec.pending) lines.push(`- ${p.id}：${p.question}`);
  }
  return lines.join('\n') + '\n';
}

export function buildTraceability(spec, { runId = null, evidence = null, implementation = null } = {}) {
  const impl = implementation || defaultImplementation(spec);
  return {
    schemaVersion: 1, gameId: spec.gameId, generatedAt: new Date().toISOString(), runId,
    rows: (spec.requirements || []).map((r) => {
      const tests = (r.testIds || []).map((tid) => {
        const t = (spec.tests || []).find((x) => x.id === tid) || {};
        const ev = evidence && evidence[tid] ? evidence[tid] : null;
        return { testId: tid, kind: t.kind, description: t.description, evidence: ev };
      });
      return {
        requirementId: r.id, priority: r.priority, kind: r.kind, text: r.text,
        source: r.source, status: r.status,
        implementation: impl[r.kind] || impl.default,
        tests,
      };
    }),
  };
}

function defaultImplementation(spec) {
  const native = spec.runtime === 'cocos-native';
  const isGodot = spec.runtime === 'godot-gdscript' || spec.engine === 'godot';
  if (isGodot) {
    const g = spec.gameplay.genre;
    return {
      rule: ['scripts/rules/' + (g === 'hook' ? 'hook_rule.gd' : 'merge_rule.gd'), 'scripts/app.gd'],
      content: ['content.json', 'main.tscn', 'project.godot'],
      ux: ['scripts/app.gd', 'main.tscn'],
      save: ['scripts/save_store.gd'],
      platform: ['project.godot'],
      asset: ['scripts/views/' + (g === 'hook' ? 'hook_view.gd' : 'merge_view.gd')],
      default: ['scripts/app.gd'],
    };
  }
  const base = native
    ? {
      rule: ['assets/scripts/rules/' + spec.gameplay.genre + '.ts', 'assets/scripts/app/RuleBridge.ts'],
      content: ['assets/scripts/game/content.ts', 'assets/scenes/Main.scene'],
      ux: ['assets/scripts/app/GameApp.ts', 'assets/scenes/Main.scene'],
      save: ['assets/scripts/app/SaveStore.ts'],
      platform: ['settings/v2/packages/project.json'],
      asset: ['assets/prefabs/Unit.prefab'],
      default: ['assets/scripts/app/GameApp.ts'],
    }
    : {
      rule: ['js/rules/' + spec.gameplay.genre + '.js'],
      content: ['js/content.js'],
      ux: ['js/app.js'],
      save: ['js/core.js'],
      platform: ['tools/build-single.mjs'],
      asset: ['js/art.js'],
      default: ['js/app.js'],
    };
  return base;
}

export function writeSpecArtifacts(dir, spec, { alsoSpec = true } = {}) {
  const designDir = path.join(dir, 'design');
  fs.mkdirSync(designDir, { recursive: true });
  const written = [];
  const writeIf = (p, content) => { fs.writeFileSync(p, content); written.push(path.relative(dir, p).split(path.sep).join('/')); };
  if (alsoSpec) {
    writeIf(path.join(designDir, 'game-spec.json'), JSON.stringify(stripPrivate(spec), null, 2) + '\n');
    writeIf(path.join(designDir, 'game-spec.md'), specToMarkdown(spec));
  }
  writeIf(path.join(designDir, 'traceability.json'), JSON.stringify(buildTraceability(spec), null, 2) + '\n');
  return written;
}

export function stripPrivate(spec) {
  const o = { ...spec };
  delete o.__path; delete o.__dir;
  return o;
}

/** 规格 → 生成计划（与 planGame 输出字段兼容） */
export function specToPlan(spec, opts = {}) {
  const genre = opts.genre || spec.gameplay.genre;
  const original=genre==='original'?checkProgram(spec.gameplay.original):null;
  const meta=original?{...ORIGINAL_META,summary:original.goal}:GENRE_META[genre];
  const theme = THEMES[opts.theme || spec.gameplay.theme] || THEMES[meta.defaultTheme] || THEMES.jiangshi;
  const orientation = opts.orientation || spec.orientation;
  const engine = opts.engine || spec.engine || (spec.runtime === 'html' ? 'html' : (String(spec.runtime || '').startsWith('godot') ? 'godot' : 'cocos'));
  const levelCount = (spec.levels && spec.levels.table && spec.levels.table.length) || meta.defaultLevels;
  return {
    brief: spec.brief || (spec.title + ' 资料驱动生成'),
    seed: (opts.seed ?? spec.seed) >>> 0,
    theme, themeName: theme.name,
    genre, meta, original,
    title: opts.title || spec.title,
    subtitle: spec.subtitle || theme.name,
    tagline: spec.tagline || meta.summary,
    levelCount, orientation, portrait: orientation === 'portrait',
    engine,
    runtime: opts.runtime || (opts.engine && opts.engine !== spec.engine ? null : spec.runtime),
    scores: { [theme.id]: 1 },
    reason: { genre, genreReason: 'spec', theme: theme.id, themeReason: 'spec', levels: levelCount, orientation, engine, runtime: spec.runtime },
  };
}

/** 从 CSV 文件的原始数据补充关卡自定义字段（原生玩法用） */
export function levelRowsFromCsv(sources, srcId) {
  const it = (sources.items || []).find((x) => x.id === srcId);
  if (!it || !it.extraction.table) return [];
  const header = it.extraction.table.header;
  return it.extraction.table.rows.map((r, i) => {
    const obj = {};
    header.forEach((h, j) => { obj[h] = r[j]; });
    return { row: i + 2, data: obj };
  });
}

export { parseCsv };
