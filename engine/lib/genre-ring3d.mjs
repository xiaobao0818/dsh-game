/* =========================================================================
 * genre-ring3d.mjs —— 基因 ring3d（WebGL 3D 星环飞行 / 穿环）内容生成器
 * ========================================================================= */
export const meta = {
  id: 'ring3d', name: '3D 星环飞行', orientation: 'landscape', defaultLevels: 10,
  keywords: ['穿环', '飞行', '穿越', '星环', '空中', '滑翔', '穿梭', '光环', '飞行游戏', 'fly', 'flight', 'rings', 'glide'],
  summary: '驾驶星梭穿过一个个悬浮光环：拖动或方向键操控，穿过环心得分，避开环外，在时限内完成目标。',
  briefHints: ['穿环', '星环', '飞行', '飞越', '滑翔', '穿越', '穿梭', '光环'],
  titleSuffixes: ['穿环', '星环航线', '光环之旅', '星际穿梭'],
  dimension: '3d', renderer: 'webgl',
};
const SUF = ['星环', '极光带', '星尘道', '光环回廊', '天穹之门'];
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
    const need = 6 + Math.ceil(t * 7);                 // 目标环数 6 → 13
    const ringCount = need + 2;                         // 多 2 次机会
    const spacing = +(15.5 + t * 3.2).toFixed(1);
    const speed = +(13.6 + t * 3.8).toFixed(1);
    const timeLimit = Math.round(ringCount * spacing / speed + 5.5);
    levels.push({
      id, name: levelName(theme, id, count), chapter: Math.min(3, Math.ceil(id / Math.ceil(count / 3))),
      boss: id === count, need, ringCount, spacing, speed, timeLimit,
      radius: +(1.95 - t * 0.34).toFixed(2),
      wobble: +(2.1 + t * 0.7).toFixed(2),
      seed: id * 131 + 7,
    });
  }
  const chapters = [
    { name: v.place[0] || '起航', levels: levels.slice(0, Math.ceil(count / 3)).map((l) => l.id) },
    { name: v.place[1] || '星环带', levels: levels.slice(Math.ceil(count / 3), Math.ceil(count * 2 / 3)).map((l) => l.id) },
    { name: v.place[2] || '天穹', levels: levels.slice(Math.ceil(count * 2 / 3)).map((l) => l.id) },
  ].filter((c) => c.levels.length);
  return {
    slug: 'ring3d-' + (seed >>> 0).toString(36),
    genre: meta.id, dimension: '3d', renderer: 'webgl',
    title: title || `${v.place[0]}${meta.titleSuffixes[0]}`,
    subtitle: subtitle || `${v.place[0]} · ${v.hero[0]}的光环之旅`,
    tagline: tagline || '拖动星梭穿过光环，别让流光从指缝溜走。',
    orientation: meta.orientation,
    config: { seed, maxLevel: count },
    theme, chapters, levels,
    defs: { passFactor: 0.8, comboBonus: 20, startCombo: 0 },
    help: {
      goal: `驾驶${v.hero[0]}的星梭，在时限内穿过 ${levels[levels.length - 1].need} 个星环。擦边或漏掉星环不扣血，但会拖慢进度、少拿分。`,
      controls: [
        '鼠标 / 手指在屏幕上拖动：星梭会飞向指尖',
        '方向键 / WASD：微调位置（自动向前飞行）',
        '穿过光环中心得分；连续穿环有连击加成',
        '时间用完前完成目标即可通关；Esc / P 暂停',
      ],
      tips: ['下一枚星环会发光提示方向：提前把星梭挪到环心', '不要只看环——前 2 枚环就能看出节奏', '连击越多分越高，三星需要几乎不落空'],
    },
    resultKillLabel: '穿环',
    saveDefaults: {},
  };
}
