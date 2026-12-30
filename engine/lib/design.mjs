/** One schema drives the planner, source import, validation and the native compiler.
 * [Chinese header, minimum, maximum, fractional values allowed?, aliases] */
const defense = {
  startGold: ['初始金币', 0, 100000, false, ['金币']],
  baseHp: ['基地生命', 1, 100000, false, ['生命']],
  waveCount: ['波次', 1, 30, false, ['waves', '波数']],
};
const target = ['目标', 1, 100000000, false, ['quota', '目标分数', '目标收益']];
const seconds = ['时限秒', 1, 600, true, ['timeLimit', '时限', '限时', '时间']];
const speed = ['速度', 0.1, 100, true];
export const FIELDS = {
  horde: defense,
  merge: { ...defense, summonCost: ['召唤费用', 1, 10000, false, ['召唤消耗', '召唤成本']] },
  hook: { sec: seconds, target, items: ['物品数', 1, 60], valueScale: ['价值倍率', 0.1, 10, true] },
  sort: { window: ['窗口', 3, 5], par: ['标准步数', 1, 999] },
  survivor: { duration: seconds, bossAt: ['首领出场', 1, 599, true], bossHp: ['首领生命', 1, 1000000] },
  idle: { days: ['天数', 1, 365], ap: ['行动点', 1, 12], startCoins: ['初始金币', 0, 100000, false, ['startGold', '启动资金']], target, fanTarget: ['粉丝目标', 0, 1000000], econMul: ['收益倍率', 0.1, 10, true] },
  brick: { lives: ['生命', 1, 30, false, ['生命数']], ballSpeed: ['球速', 80, 1200, true], paddleW: ['挡板宽度', 40, 300] },
  runner3d: { hp: ['生命', 1, 30], goalDistance: ['距离', 10, 3000, false, ['目标距离', '目标']], baseSpeed: speed, spawnGap: ['障碍间隔', 5, 100, true] },
  ring3d: { need: ['目标环数', 1, 100, false, ['目标']], ringCount: ['环数', 1, 120], timeLimit: seconds, speed, radius: ['半径', 0.5, 6, true] },
  stack3d: { target: ['目标层数', 1, 100, false, ['目标','quota']], speed, perfect: ['完美容差', 0.01, 1, true] },
  prism: { slack: ['额外步数', 0, 20] },
};
const DECISIONS = {
  horde: ['存钱铺产能还是立即补前线', '第一波先造兵营，观察交战线后再放法术', '首波破门时间'],
  merge: ['扩大火力覆盖还是合成高阶单位', '召唤两次，拖动同级单位完成第一次合成', '首次合成前漏怪数'],
  hook: ['先抓轻物还是押注远处重宝', '观察摆幅，抓一次近处小物，再比较回收用时', '达标时剩余秒数'],
  sort: ['先占空位还是为同色连消留出口', '找出第一组同色，留一个空位再试错', '堵塞时剩余可动项'],
  survivor: ['贴近收集经验还是拉开距离避伤', '绕行第一群，收集经验，选择第一次强化', '首次升级时间'],
  idle: ['投入长期收益还是保留现金应对期限', '经营一天，对比招人与升级后的净收入', '达标时剩余天数'],
  brick: ['稳住落点还是用侧角打穿砖层', '把球接在挡板中心，再用边缘改变方向', '首条生命清砖比例'],
  runner3d: ['换道拿币还是保留安全路线', '先变道，再练跳跃，最后串联两者', '第一次碰撞距离'],
  ring3d: ['直取环心还是提前对准下一环', '微调高度后穿过近环，再试连续转向', '漏环位置'],
  stack3d: ['立刻落块还是多等一次回摆', '瞄准顶层，比较居中和偏移落块后的宽度', '首次丢失一半面积的层数'],
  prism: ['从光源正推还是从终点倒推', '旋转一块镜面，观察光束终点变化，再接通接收器', '实际步数与最短解之差'],
};

export function fieldsFor(genre,program) {
  if(genre!=='original')return FIELDS[genre];
  return Object.fromEntries((program?.tuning || []).map(t=>[t.key,[t.label,t.min,t.max,t.decimal===true]]));
}

export function designFor(genre, n, program) {
  const [decision, firstPlay, playtestMetric] = genre==='original'?[program?.decision || '从操作和反馈设计策略',program?.control || '设计第一次有效输入',program?.win || '验证胜负与重试']:DECISIONS[genre];
  const a = Math.max(1, Math.floor(n * .2)), b = Math.max(a,Math.floor(n * .7));
  return { decision, firstPlay, playtestMetric,
    tuning: Object.entries(fieldsFor(genre,program)).map(([key,[label,min,max,decimal]]) => ({key,label,min,max,integer:!decimal})),
    beats: [
      { from: 1, to: a, goal: '熟悉操作', review: firstPlay },
      { from: a+1, to: b, goal: '比较策略', review: decision },
      { from: b+1, to: n, goal: '综合考验', review: '复盘失败原因，检查重试能否改善「' + playtestMetric + '」' },
    ].filter(b=>b.from<=b.to) };
}

function matchField(genre, key, program) {
  return Object.entries(fieldsFor(genre,program) || {}).find(([k, [label,,,,aliases=[]]]) =>
    [k,label,...aliases].some(a => a.toLowerCase() === key.toLowerCase()))?.[0];
}

export function levelSource(items, genre, native, program) {
  const tables = [];
  for (const { id: srcId, path, extraction: x } of items) {
    let rows, prefix;
    if (x.table) {
      const header = x.table.header.map(h => String(h).trim());
      if (!header.some(h => /^(id|关卡|关|level)$/i.test(h))) continue;
      if (header.some(h=>!h) || new Set(header).size!==header.length) throw new Error('关卡表包含空列或重复列');
      if (x.table.rows.some(row=>row.length>header.length)) throw new Error('关卡表数据比表头列数多');
      rows = x.table.rows.map(row => Object.fromEntries(header.map((h,i) => [h,String(row[i] ?? '').trim()])));
    } else if (x.data) {
      prefix = Array.isArray(x.data) ? '' : '/levels';
      rows = prefix ? x.data.levels : x.data;
      if (!Array.isArray(rows) || (!prefix && !rows.some(r => r?.id != null))) continue;
    } else continue;
    if (!rows.length || rows.some(r => !r || typeof r !== 'object' || Array.isArray(r))) throw new Error('无效的关卡表 ' + path);
    const header = [...new Set(rows.flatMap(Object.keys))];
    const idKey = header.find(h => /^(id|关卡|关|level)$/i.test(h));
    const extra = new Set();
    const table = rows.map((raw,i) => {
      const locator = x.table ? {kind:'row',row:i+(x.table.firstRow || 2)} : {kind:'json-pointer',pointer:prefix+'/'+i};
      const row = { id:Number(raw[idKey]), name:raw.名称 || raw.名字 || raw.name || '第' + raw[idKey] + '关', raw, source:{srcId, locator} };
      for (const [key, val] of Object.entries(raw)) {
        if ([idKey,'名称','名字','name'].includes(key) || val == null || val === '') continue;
        if (/^boss$/i.test(key)) {
          if (!/^(1|0|true|false|yes|no|是|否)$/i.test(val)) throw new Error('无法识别 Boss 值 ' + val);
          row.boss = /^(1|true|yes|是)$/i.test(val);
          continue;
        }
        const field = native ? matchField(genre,key,program) : matchField('merge',key) ||
          (/^(时限秒|timeLimit)$/.test(key) ? 'timeLimit' : /^(目标|quota)$/.test(key) ? 'quota' : null);
        if (!field) { extra.add(key); continue; }
        if (Object.hasOwn(row, field)) throw new Error('同一关卡字段重复 ' + field);
        if (!['number','string'].includes(typeof val) || !Number.isFinite(Number(val))) throw new Error('关卡 ' + row.id + ' 的 ' + key + ' 必须是数字');
        row[field] = Number(val);
      }
      return row;
    });
    tables.push({ table:table.sort((a,b) => a.id-b.id), source:{srcId,path,header,unmapped:[...extra]} });
  }
  if (tables.length > 1) throw new Error('发现多张关卡表，请合并为一张或指定唯一关卡表');
  return tables[0];
}

// Only globally scoped numbers become defaults. Individual table rows always take precedence.
export function nativeRules(genre, requirements) {
  const rules = new Map();
  for (const req of requirements) {
    if (!req.source || !['rule','content'].includes(req.kind)) continue;
    for (const [field,[label,,,,aliases=[]]] of Object.entries(FIELDS[genre])) {
      const terms = [label, ...aliases.filter(a => a.length >= 2 && /[\u4e00-\u9fa5]/.test(a))];
      const pattern = new RegExp('(?:^|[，,。；;、\\s]|每关|全局)(' + terms.join('|') + ')\\s*(?:为|设为|[:：=])?\\s*(-?\\d+(?:\\.\\d+)?)', 'g');
      for (const match of req.text.matchAll(pattern)) {
        if (/第\s*\d+\s*关/.test(req.text.slice(0,match.index).split(/[。；\n]/).pop())) continue;
        const key = 'level.' + field, value = Number(match[2]);
        if (rules.has(key) && rules.get(key).value !== value) throw new Error('全局参数冲突 ' + field + '，请使用关卡表逐关指定');
        rules.set(key,{key,value,type:'number',origin:'source',requirementId:req.id,source:req.source});
      }
    }
  }
  return [...rules.values()];
}

export function checkNativeSpec(spec, error, warn) {
  const genre = spec.gameplay?.genre;
  const schema = fieldsFor(genre,spec.gameplay?.original);
  if (!schema || !Array.isArray(spec.levels?.table)) return;
  const validate = (key, v, p) => {
    const [,min,max,decimal] = schema[key];
    if (!Number.isFinite(v) || v < min || v > max || (!decimal && !Number.isInteger(v))) error(p,'需要 ' + min + ' 至 ' + max + (decimal ? ' 的数值' : ' 的整数'));
  };
  for (const [i, rule] of (spec.gameplay.rules || []).entries()) {
    const k = rule.key?.replace(/^level\./,'');
    if (rule.key?.startsWith('level.') && Object.hasOwn(schema,k)) validate(k,rule.value,'gameplay.rules[' + i + ']');
    else if (rule.origin !== 'engine-default') warn('gameplay.rules['+i+']','需定制实现 ' + rule.key);
  }
  for (const [i,l] of spec.levels.table.entries()) {
    if (typeof l.name !== 'string') error('levels.table['+i+'].name','关卡名需为文本');
    for (const k of Object.keys(schema)) if (l[k] != null) validate(k,l[k],'levels.table['+i+'].'+k);
  }
  for (const key of spec.levels.source?.unmapped || []) warn('levels.source','需定制实现 ' + key);
}

function resizeWaves(waves, count) {
  const last = waves.at(-1);
  const base = last.boss && waves.length > 1 ? waves.slice(0,-1) : waves;
  const step = Math.max(2, (last.at - waves[0].at) / Math.max(1, waves.length - 1));
  return Array.from({length:count}, (_,i) => {
    const wave = i === count-1 && last.boss ? last : base[i % base.length];
    return {...wave, at:waves[i]?.at ?? Math.round(last.at + (i+1-waves.length)*step)};
  });
}

export function compileLevels(content, spec) {
  const schema = fieldsFor(content.genre,content.original), defaults = {};
  const unmapped = new Set(spec.levels.source?.unmapped || []);
  const applied = [];
  for (const r of spec.gameplay.rules || []) {
    const key = r.key.replace(/^level\./,'');
    if (r.key.startsWith('level.') && Object.hasOwn(schema,key)) defaults[key] = r.value;
    else if (r.origin !== 'engine-default') unmapped.add(r.key);
  }
  if (content.levels.length !== spec.levels.table.length) throw new Error('生成关卡数与规格不一致');
  for (const row of spec.levels.table) {
    const level = content.levels[row.id-1];
    if (row.pending && /^第\s*\d+\s*关$/.test(row.name)) row.name = level.name;
    level.name = row.name;
    if (typeof row.boss === 'boolean') level.boss = row.boss;
    const values = {...defaults};
    for (const [key,v] of Object.entries(row)) {
      if (v == null || ['id','name','raw','source','pending','boss'].includes(key)) continue;
      const field = matchField(content.genre,key,content.original);
      if (field) values[field] = v;
      else unmapped.add(key);
    }
    for (const [k,v] of Object.entries(values)) {
      const [,min,max,decimal] = schema[k];
      if (!Number.isFinite(v) || v < min || v > max || (!decimal && !Number.isInteger(v))) throw new Error('第 ' + row.id + ' 关参数非法 ' + k);
      if (k === 'waveCount') level.waves = resizeWaves(level.waves,v);
      else level[k] = v;
    }
    if (content.genre === 'hook' && values.target != null) {
      level.star2 = Math.ceil(level.target * 1.3);
      level.star3 = Math.ceil(level.target * 1.6);
    }
    if (content.genre === 'survivor') {
      if (values.duration && !values.bossAt) level.bossAt = Math.max(.5,Math.floor(level.duration * .7));
      if (level.bossAt >= level.duration) throw new Error('第 ' + row.id + ' 关首领出场时间需早于结束时间');
    }
    if (content.genre === 'ring3d' && level.need > level.ringCount) throw new Error('第 ' + row.id + ' 关目标环数超过总环数');
    if (Object.keys(values).length) applied.push({id:row.id, values});
  }
  return { applied, unmapped:[...unmapped] };
}

export function patchValue(level,key) {
  return key==='waveCount' ? level.waves.length : level[key];
}

// Editor exports only changed fields. Never evaluate scripts in the project to
// inspect values, and reject stale edits before generating any project files.
export function applyLevelPatch(spec,content,patch,baseline) {
  const fail = message => {throw Object.assign(new Error(message),{code:'E_LEVEL_PATCH'});};
  if (!content || patch.slug!==content.slug || patch.genre!==content.genre || !Array.isArray(patch.rows) || !patch.rows.length) fail('改动文件与当前工程不匹配');
  const ids = new Set();
  for (const {id,changes,before} of patch.rows) {
    const row = spec.levels.table.find(l=>l.id===id);
    const current = content.levels.find(l=>l.id===id);
    const base = baseline?.levels?.find(l=>l.id===id);
    if (!row || !current || !base || ids.has(id) || !changes || !before) fail('关卡缺失或重复 '+id);
    ids.add(id);
    for (const [key,value] of Object.entries(changes)) {
      if (key!=='name' && !Object.hasOwn(fieldsFor(content.genre,content.original),key)) fail('未知关卡字段 '+key);
      if (before[key]!==patchValue(current,key) || before[key]!==patchValue(base,key)) fail('第 '+id+' 关 '+key+' 已有其他改动，请重新载入');
      if (key==='name' && (typeof value!=='string'||!value.trim())) fail('名称为空');
      if (key!=='name' && !Number.isFinite(value)) fail('参数无效 '+key);
      row[key]=value;
      if (key==='name') row.pending=false;
    }
  }
  return spec;
}
