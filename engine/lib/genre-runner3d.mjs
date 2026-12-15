/* =========================================================================
 * genre-runner3d.mjs —— 基因 runner3d（WebGL 3D 星轨跑酷）内容生成器
 * 纯函数：buildContent({theme,title,subtitle,tagline,levelCount,seed,brief})
 * ========================================================================= */
export const meta = {
  id: 'runner3d', name: '3D 星轨跑酷', orientation: 'landscape', defaultLevels: 10,
  keywords: ['跑酷', '冲刺', '飞驰', '跑酷游戏', '3D跑酷', '极速', '变道', '躲避', '刷分', 'runner', 'parkour', 'dash', 'lane'],
  summary: '三条星轨高速冲刺：左右变道、跳过路障、躲开晶柱、沿路吃金币，能量耗尽前冲过终点。',
  briefHints: ['跑酷', '冲刺', '飞驰', '极速', '变道', '跑酷游戏', '3D跑酷'],
  titleSuffixes: ['飞驰', '冲刺赛', '极速跑', '星轨跑酷', '狂飙'],
  dimension: '3d',
  renderer: 'webgl',
};
const SUFFIX = ['星轨', '霓虹道', '极速弯', '云端桥', '终章台'];

function levelName(theme, id, count) {
  const place = theme.vocab.place[(id - 1) % theme.vocab.place.length];
  return id === count ? (theme.vocab.boss[0] || '终章') + ' · 终点' : place + ' · ' + SUFFIX[(id - 1) % SUFFIX.length];
}

export function buildContent({ theme, title, subtitle, tagline, levelCount = 10, seed = 1, brief = '' }) {
  const count = Math.max(6, Math.min(24, Number(levelCount) || 10));
  const v = theme.vocab;
  const levels = [];
  for (let id = 1; id <= count; id++) {
    const t = (id - 1) / Math.max(1, count - 1);
    const goalDistance = Math.round(250 + t * 470 + ((id - 1) % 3) * 18);
    const baseSpeed = +(12.6 + t * 7.4).toFixed(2);
    const spawnGap = +(21 - t * 7.2).toFixed(2);
    levels.push({
      id, name: levelName(theme, id, count), chapter: Math.min(3, Math.ceil(id / Math.ceil(count / 3))),
      boss: id === count,
      goalDistance, baseSpeed, spawnGap,
      density: +(0.55 + t * 0.35).toFixed(2),
      coinValue: 10 + Math.floor(t * 8),
      hp: id <= 2 ? 4 : 3,
    });
  }
  const chapters = [
    { name: v.place[0] || '起跑线', levels: levels.slice(0, Math.ceil(count / 3)).map((l) => l.id) },
    { name: v.place[1] || '加速带', levels: levels.slice(Math.ceil(count / 3), Math.ceil(count * 2 / 3)).map((l) => l.id) },
    { name: v.place[2] || '终点', levels: levels.slice(Math.ceil(count * 2 / 3)).map((l) => l.id) },
  ].filter((c) => c.levels.length);
  return {
    slug: 'runner3d-' + (seed >>> 0).toString(36),
    genre: meta.id, dimension: '3d', renderer: 'webgl',
    title: title || `${v.place[0]}${meta.titleSuffixes[0]}`,
    subtitle: subtitle || `${v.place[0]} · ${v.hero[0]}的极速挑战`,
    tagline: tagline || '三轨极速，变道、起跳、掠过星柱，冲向终点。',
    orientation: meta.orientation,
    config: { seed, maxLevel: count },
    theme,
    chapters, levels,
    defs: {
      laneWidth: 2.15, jumpVy: 7.15, gravity: 17.5, barrierClear: 0.82, coinValue: 12,
      obstacles: [
        { id: 'barrier', name: '矮路障', hint: '按空格 / 点击屏幕中央跳过去' },
        { id: 'block', name: '星柱', hint: '太高跳不过去，左右变道躲开' },
      ],
    },
    help: {
      goal: `在能量耗尽前冲过 ${levels[levels.length - 1].goalDistance} 米终点。撞上星柱会掉 1 格能量，能量归零就失败。`,
      controls: [
        '← → 或 A D：左右变道；点屏幕左 / 右侧也可变道',
        '↑ / 空格 / 点屏幕中央：起跳（越过矮路障）',
        '沿路吃金币加分；撞到障碍会掉能量并短暂减速',
        'Esc / P 暂停',
      ],
      tips: [`${v.enemy[0]}会挡在星轨上：看远处前摇，提前变道`, '矮路障可以跳，星柱只能绕；别贪金币撞柱', '连续无碰撞通关可拿 3 星，能量越足分越高'],
    },
    resultKillLabel: '金币',
    saveDefaults: {},
  };
}
