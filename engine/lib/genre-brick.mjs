/* =========================================================================
 * genre-brick.mjs —— 基因 brick（2D 弹球打砖块）内容生成器
 * ========================================================================= */
export const meta = {
  id: 'brick', name: '弹球打砖块', orientation: 'portrait', defaultLevels: 15,
  keywords: ['打砖块', '弹球', '砖块', '打砖', '挡板', '弹珠', 'brick', 'breakout', 'paddle', 'ball'],
  summary: '滑动挡板把弹球打回去，清空满屏彩砖：角度、落点与反弹都要算准，别让球掉出底部。',
  briefHints: ['打砖块', '弹球', '打砖', '挡板', '弹珠', '砖块'],
  titleSuffixes: ['砖阵', '弹球台', '彩砖大作战', '碎砖', '回音台'],
  dimension: '2d',
};
const SUF = ['砖阵', '回音壁', '碎星台', '弹球廊', '终章砖门'];
function levelName(theme, id, count) {
  const place = theme.vocab.place[(id - 1) % theme.vocab.place.length];
  return id === count ? '终章 · ' + SUF[(id - 1) % SUF.length] : place + ' · ' + SUF[(id - 1) % SUF.length];
}

export function buildContent({ theme, title, subtitle, tagline, levelCount = 15, seed = 1, brief = '' }) {
  const count = Math.max(6, Math.min(30, Number(levelCount) || 15));
  const v = theme.vocab;
  const levels = [];
  for (let id = 1; id <= count; id++) {
    const t = (id - 1) / Math.max(1, count - 1);
    const rows = Math.min(7, 3 + Math.floor(t * 4.2));
    const cols = 7;
    const tough = id >= 5 ? Math.min(rows - 1, 1 + Math.floor(t * 2.4)) : 0;
    levels.push({
      id, name: levelName(theme, id, count), chapter: Math.min(3, Math.ceil(id / Math.ceil(count / 3))),
      boss: id === count,
      rows, cols, tough,
      ballSpeed: Math.round(385 + t * 155),
      paddleW: Math.round(138 - t * 38),
      brickH: 30, gap: 7, lives: 3,
      seed: id * 73 + 5,
    });
  }
  const chapters = [
    { name: v.place[0] || '第一章', levels: levels.slice(0, Math.ceil(count / 3)).map((l) => l.id) },
    { name: v.place[1] || '第二章', levels: levels.slice(Math.ceil(count / 3), Math.ceil(count * 2 / 3)).map((l) => l.id) },
    { name: v.place[2] || '第三章', levels: levels.slice(Math.ceil(count * 2 / 3)).map((l) => l.id) },
  ].filter((c) => c.levels.length);
  return {
    slug: 'brick-' + (seed >>> 0).toString(36),
    genre: meta.id, dimension: '2d',
    title: title || `${v.place[0]}${meta.titleSuffixes[0]}`,
    subtitle: subtitle || `${v.place[0]} · ${v.hero[0]}的弹球台`,
    tagline: tagline || '把弹球打回去，把每一块彩砖都敲碎。',
    orientation: meta.orientation,
    config: { seed, maxLevel: count },
    theme, chapters, levels,
    defs: { ballRadius: 11, paddleH: 18, paddleY: 110, maxBounceAngle: 1.05, boardSide: 26, boardTop: 196 },
    help: {
      goal: `把弹球打回上方，清空本关全部砖块。球掉出底部会失去 1 条命，3 条命用完就失败。`,
      controls: [
        '鼠标 / 手指左右滑动：移动挡板',
        '← → 或 A D：也可移动挡板；点击 / 空格：发球',
        '弹到挡板不同位置会改变反弹角度；边缘可以打出斜球',
        '红色 / 金色砖块需要打两下；Esc / P 暂停',
      ],
      tips: [`用挡板边缘接球可以改变角度，找到能连续撞砖的斜线`, '先清空最下面一排，球更容易穿透到上方', '别追着球跑到底——站在球落点稍内侧更稳'],
    },
    resultKillLabel: '打碎砖块',
    saveDefaults: {},
  };
}
