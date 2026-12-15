/* =========================================================================
 * content.js —— 全部玩法内容数据（由「游戏工坊」生成，可直接手改）
 * 主题：樱夜和风 · 基因：stack3d · 关卡：10
 * 改完运行：node tools/build-single.mjs && node tools/check.mjs
 * ========================================================================= */

export const CONTENT = {
  "slug": "stack3d-115sujs",
  "genre": "stack3d",
  "dimension": "3d",
  "renderer": "webgl",
  "title": "樱夜叠高",
  "subtitle": "樱夜和风 · 浪人的冒险",
  "tagline": "在 3D 高塔上叠方块：等移动的方块和塔顶对齐时放下，越准越稳；完美对齐不缩边，叠到目标层数通关。",
  "orientation": "landscape",
  "config": {
    "seed": 2246992552,
    "maxLevel": 10,
    "orientation": "landscape"
  },
  "theme": {
    "id": "sakura",
    "name": "樱夜和风",
    "mood": "night",
    "keywords": [
      "樱花",
      "和风",
      "日式",
      "鸟居",
      "樱",
      "祭典",
      "和服",
      "sakura",
      "japan",
      "花见"
    ],
    "palette": {
      "sky": [
        "#1a0f24",
        "#3a1a3a"
      ],
      "ground": "#2c2238",
      "groundDark": "#160f20",
      "accent": "#ff8fb1",
      "accent2": "#ffd166",
      "hero": "#ffd7e6",
      "hero2": "#9a4a6e",
      "enemy": "#7a4ab0",
      "enemy2": "#3a1f5a",
      "gold": "#ffd166",
      "danger": "#ff5d7a",
      "ok": "#7be0a8",
      "ui": "rgba(22,12,28,.88)",
      "ui2": "rgba(255,143,177,.16)",
      "ink": "#10091a",
      "text": "#ffffff"
    },
    "music": {
      "root": -5,
      "scale": [
        0,
        2,
        5,
        7,
        9
      ],
      "tempo": 86
    },
    "vocab": {
      "hero": [
        "巫女",
        "武士",
        "忍者",
        "阴阳师",
        "浪人",
        "花匠"
      ],
      "enemy": [
        "鬼火",
        "妖狐",
        "河童",
        "夜叉",
        "纸灯",
        "怨灵"
      ],
      "boss": [
        "八岐大蛇",
        "鬼王",
        "夜叉王",
        "妖狐姬"
      ],
      "building": [
        "鸟居",
        "祭台",
        "温泉",
        "茶屋",
        "花见台",
        "神社"
      ],
      "item": [
        "樱瓣",
        "御守",
        "风铃",
        "团扇",
        "铃铛",
        "卷轴",
        "和菓子",
        "灯笼"
      ],
      "place": [
        "樱见坂",
        "神社",
        "夜樱林",
        "祭典街",
        "古桥",
        "天守阁"
      ],
      "power": [
        "花吹雪",
        "狐火",
        "居合",
        "纸鹤",
        "雷符",
        "樱雨"
      ],
      "currency": "花札"
    }
  },
  "chapters": [
    {
      "name": "樱见坂",
      "levels": [
        1,
        2,
        3,
        4
      ]
    },
    {
      "name": "神社",
      "levels": [
        5,
        6,
        7
      ]
    },
    {
      "name": "夜樱林",
      "levels": [
        8,
        9,
        10
      ]
    }
  ],
  "levels": [
    {
      "id": 1,
      "name": "樱见坂 · 之塔",
      "chapter": 1,
      "boss": false,
      "target": 7,
      "baseWidth": 2.55,
      "amplitude": 1.9,
      "speed": 1.22,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 100
    },
    {
      "id": 2,
      "name": "神社 · 平衡台",
      "chapter": 1,
      "boss": false,
      "target": 8,
      "baseWidth": 2.5,
      "amplitude": 1.96,
      "speed": 1.35,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 197
    },
    {
      "id": 3,
      "name": "夜樱林 · 叠云塔",
      "chapter": 1,
      "boss": false,
      "target": 9,
      "baseWidth": 2.45,
      "amplitude": 2.02,
      "speed": 1.48,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 294
    },
    {
      "id": 4,
      "name": "祭典街 · 天梯",
      "chapter": 1,
      "boss": false,
      "target": 10,
      "baseWidth": 2.4,
      "amplitude": 2.08,
      "speed": 1.61,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 391
    },
    {
      "id": 5,
      "name": "古桥 · 云端塔",
      "chapter": 2,
      "boss": false,
      "target": 11,
      "baseWidth": 2.35,
      "amplitude": 2.14,
      "speed": 1.74,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 488
    },
    {
      "id": 6,
      "name": "天守阁 · 之塔",
      "chapter": 2,
      "boss": false,
      "target": 11,
      "baseWidth": 2.3,
      "amplitude": 2.21,
      "speed": 1.88,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 585
    },
    {
      "id": 7,
      "name": "樱见坂 · 平衡台",
      "chapter": 2,
      "boss": false,
      "target": 12,
      "baseWidth": 2.25,
      "amplitude": 2.27,
      "speed": 2.01,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 682
    },
    {
      "id": 8,
      "name": "神社 · 叠云塔",
      "chapter": 2,
      "boss": false,
      "target": 13,
      "baseWidth": 2.2,
      "amplitude": 2.33,
      "speed": 2.14,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 779
    },
    {
      "id": 9,
      "name": "夜樱林 · 天梯",
      "chapter": 3,
      "boss": false,
      "target": 14,
      "baseWidth": 2.15,
      "amplitude": 2.39,
      "speed": 2.27,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 876
    },
    {
      "id": 10,
      "name": "终章 · 云端塔",
      "chapter": 3,
      "boss": true,
      "target": 15,
      "baseWidth": 2.1,
      "amplitude": 2.45,
      "speed": 2.4,
      "perfect": 0.22,
      "minOverlap": 0.16,
      "seed": 973
    }
  ],
  "defs": {
    "blockH": 0.56,
    "blockD": 2,
    "perfectWindow": 0.22,
    "minOverlap": 0.16
  },
  "help": {
    "goal": "等移动的方块和塔顶对齐时放下。叠到目标层数（15 层）通关；放歪太多或方块完全错开就会失败。",
    "controls": [
      "点击屏幕 / 点「放下」：放下正在摆动的那块方块",
      "空格 / 回车：同样可以放下（手快也能玩）",
      "几乎对齐会触发「完美」：不缩边、连击加分；越准越稳",
      "Esc / P 暂停"
    ],
    "tips": [
      "看方块经过塔顶正中的瞬间按下，别等太久",
      "前几层宽，放心对齐；后面越窄越要抓准时机",
      "「完美」会保留宽度并加分，连续完美最高分"
    ]
  },
  "resultKillLabel": "完美对齐",
  "saveDefaults": {}
};
