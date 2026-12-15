/* =========================================================================
 * genre-stack3d.mjs —— 基因 stack3d（WebGL 3D 叠叠高）内容生成器
 * ========================================================================= */
export const meta = {
  id: 'stack3d', name: '3D 叠叠高', orientation: 'landscape', defaultLevels: 10,
  keywords: ['叠高', '叠叠', '堆叠', '叠方块', '堆塔', '叠塔', '叠叠乐', '平衡', 'stack', 'tower', 'stacking'],
  summary: '在 3D 高塔上叠方块：等移动的方块和塔顶对齐时放下，越准越稳；完美对齐不缩边，叠到目标层数通关。',
  briefHints: ['叠高', '叠叠', '堆叠', '叠方块', '堆塔', '叠塔', '叠叠乐', '平衡'],
  titleSuffixes: ['叠高', '叠塔', '平衡塔', '云端之塔', '叠叠高'],
  dimension: '3d', renderer: 'webgl',
};
const SUF = ['之塔', '平衡台', '叠云塔', '天梯', '云端塔'];
function levelName(theme, id, count) {
  const place = theme.vocab.place[(id - 1) % theme.vocab.place.length];
  return id === count ? '终章 · ' + SUF[(id - 1) % SUF.length] : place + ' · ' + SUF[(id - 1) % SUF.length];
}

export function buildContent({ theme, title, subtitle, tagline, levelCount = 10, seed = 1, brief = '' }) {
  const count = Math.max(6, Math.min(24, Number(levelCount) || 10));
  const v = theme.vocab;
  const levels = [];
  for (let id = 1; id <= count; id++) {
    const t = (id - 1) / Math.max(1, count - 1);
    levels.push({
      id, name: levelName(theme, id, count), chapter: Math.min(3, Math.ceil(id / Math.ceil(count / 3))),
      boss: id === count,
      target: 7 + Math.round(t * 8),                 // 需要叠的方块数 7 → 15
      baseWidth: +(2.55 - t * 0.45).toFixed(2),
      amplitude: +(1.9 + t * 0.55).toFixed(2),
      speed: +(1.22 + t * 1.18).toFixed(2),           // 摆动角速度 rad/s
      perfect: 0.22,
      minOverlap: 0.16,
      seed: id * 97 + 3,
    });
  }
  const chapters = [
    { name: v.place[0] || '地基', levels: levels.slice(0, Math.ceil(count / 3)).map((l) => l.id) },
    { name: v.place[1] || '高台', levels: levels.slice(Math.ceil(count / 3), Math.ceil(count * 2 / 3)).map((l) => l.id) },
    { name: v.place[2] || '云端', levels: levels.slice(Math.ceil(count * 2 / 3)).map((l) => l.id) },
  ].filter((c) => c.levels.length);
  return {
    slug: 'stack3d-' + (seed >>> 0).toString(36),
    genre: meta.id, dimension: '3d', renderer: 'webgl',
    title: title || `${v.place[0]}${meta.titleSuffixes[0]}`,
    subtitle: subtitle || `${v.place[0]} · ${v.hero[0]}的平衡挑战`,
    tagline: tagline || '等方块摆到正中再放下，稳稳叠起你的 3D 高塔。',
    orientation: meta.orientation,
    config: { seed, maxLevel: count },
    theme, chapters, levels,
    defs: { blockH: 0.56, blockD: 2.0, perfectWindow: 0.22, minOverlap: 0.16 },
    help: {
      goal: `等移动的方块和塔顶对齐时放下。叠到目标层数（${levels[levels.length - 1].target} 层）通关；放歪太多或方块完全错开就会失败。`,
      controls: [
        '点击屏幕 / 点「放下」：放下正在摆动的那块方块',
        '空格 / 回车：同样可以放下（手快也能玩）',
        '几乎对齐会触发「完美」：不缩边、连击加分；越准越稳',
        'Esc / P 暂停',
      ],
      tips: [`看方块经过塔顶正中的瞬间按下，别等太久`, '前几层宽，放心对齐；后面越窄越要抓准时机', '「完美」会保留宽度并加分，连续完美最高分'],
    },
    resultKillLabel: '完美对齐',
    saveDefaults: {},
  };
}
