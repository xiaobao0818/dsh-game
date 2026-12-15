/* =========================================================================
 * content.js —— 全部玩法内容数据（由「游戏工坊」生成，可直接手改）
 * 主题：极光雪原 · 基因：ring3d · 关卡：10
 * 改完运行：node tools/build-single.mjs && node tools/check.mjs
 * ========================================================================= */

export const CONTENT = {
  "slug": "ring3d-1di2dng",
  "genre": "ring3d",
  "dimension": "3d",
  "renderer": "webgl",
  "title": "极光穿环",
  "subtitle": "极光雪原 · 极光使者的冒险",
  "tagline": "驾驶星梭穿过一个个悬浮光环：拖动或方向键操控，穿过环心得分，避开环外，在时限内完成目标。",
  "orientation": "landscape",
  "config": {
    "seed": 2993186716,
    "maxLevel": 10,
    "orientation": "landscape"
  },
  "theme": {
    "id": "aurora",
    "name": "极光雪原",
    "mood": "night",
    "keywords": [
      "极光",
      "雪",
      "冰原",
      "北极",
      "冰川",
      "雪原",
      "aurora",
      "arctic",
      "ice",
      "snow",
      "极夜"
    ],
    "palette": {
      "sky": [
        "#061326",
        "#0f3a4a"
      ],
      "ground": "#1c3a48",
      "groundDark": "#0a1e2c",
      "accent": "#5cffd6",
      "accent2": "#9d7bff",
      "hero": "#d9f6ff",
      "hero2": "#4b8ca8",
      "enemy": "#6f7bd6",
      "enemy2": "#2e356e",
      "gold": "#ffe58a",
      "danger": "#ff6b8a",
      "ok": "#7bffb0",
      "ui": "rgba(6,18,30,.88)",
      "ui2": "rgba(92,255,214,.16)",
      "ink": "#04101c",
      "text": "#ffffff"
    },
    "music": {
      "root": -12,
      "scale": [
        0,
        2,
        5,
        7,
        9
      ],
      "tempo": 82
    },
    "vocab": {
      "hero": [
        "雪狐",
        "猎手",
        "雪灵",
        "旅人",
        "极光使者",
        "驯鹿骑士"
      ],
      "enemy": [
        "冰狼",
        "雪怪",
        "寒鸦",
        "冰晶兽",
        "霜妖",
        "冰蟒"
      ],
      "boss": [
        "极光巨兽",
        "永冻王",
        "冰龙",
        "霜之女皇"
      ],
      "building": [
        "冰屋",
        "瞭望塔",
        "极光台",
        "驯鹿棚",
        "温泉",
        "冰桥"
      ],
      "item": [
        "冰晶",
        "雪花",
        "极光石",
        "毛皮",
        "冰灯",
        "琥珀",
        "鱼干",
        "雪莲"
      ],
      "place": [
        "极光谷",
        "雪松林",
        "冰湖",
        "永冻峰",
        "驯鹿坡",
        "星夜原"
      ],
      "power": [
        "极光斩",
        "冰封",
        "极光雨",
        "霜环",
        "雪崩",
        "星辉"
      ],
      "currency": "冰晶"
    }
  },
  "chapters": [
    {
      "name": "极光谷",
      "levels": [
        1,
        2,
        3,
        4
      ]
    },
    {
      "name": "雪松林",
      "levels": [
        5,
        6,
        7
      ]
    },
    {
      "name": "冰湖",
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
      "name": "极光谷 · 星环",
      "chapter": 1,
      "boss": false,
      "need": 6,
      "ringCount": 8,
      "spacing": 15.5,
      "speed": 13.6,
      "timeLimit": 15,
      "radius": 1.95,
      "wobble": 2.1,
      "seed": 138
    },
    {
      "id": 2,
      "name": "雪松林 · 极光带",
      "chapter": 1,
      "boss": false,
      "need": 7,
      "ringCount": 9,
      "spacing": 15.9,
      "speed": 14,
      "timeLimit": 16,
      "radius": 1.91,
      "wobble": 2.18,
      "seed": 269
    },
    {
      "id": 3,
      "name": "冰湖 · 星尘道",
      "chapter": 1,
      "boss": false,
      "need": 8,
      "ringCount": 10,
      "spacing": 16.2,
      "speed": 14.4,
      "timeLimit": 17,
      "radius": 1.87,
      "wobble": 2.26,
      "seed": 400
    },
    {
      "id": 4,
      "name": "永冻峰 · 光环回廊",
      "chapter": 1,
      "boss": false,
      "need": 9,
      "ringCount": 11,
      "spacing": 16.6,
      "speed": 14.9,
      "timeLimit": 18,
      "radius": 1.84,
      "wobble": 2.33,
      "seed": 531
    },
    {
      "id": 5,
      "name": "驯鹿坡 · 天穹之门",
      "chapter": 2,
      "boss": false,
      "need": 10,
      "ringCount": 12,
      "spacing": 16.9,
      "speed": 15.3,
      "timeLimit": 19,
      "radius": 1.8,
      "wobble": 2.41,
      "seed": 662
    },
    {
      "id": 6,
      "name": "星夜原 · 星环",
      "chapter": 2,
      "boss": false,
      "need": 10,
      "ringCount": 12,
      "spacing": 17.3,
      "speed": 15.7,
      "timeLimit": 19,
      "radius": 1.76,
      "wobble": 2.49,
      "seed": 793
    },
    {
      "id": 7,
      "name": "极光谷 · 极光带",
      "chapter": 2,
      "boss": false,
      "need": 11,
      "ringCount": 13,
      "spacing": 17.6,
      "speed": 16.1,
      "timeLimit": 20,
      "radius": 1.72,
      "wobble": 2.57,
      "seed": 924
    },
    {
      "id": 8,
      "name": "雪松林 · 星尘道",
      "chapter": 2,
      "boss": false,
      "need": 12,
      "ringCount": 14,
      "spacing": 18,
      "speed": 16.6,
      "timeLimit": 21,
      "radius": 1.69,
      "wobble": 2.64,
      "seed": 1055
    },
    {
      "id": 9,
      "name": "冰湖 · 光环回廊",
      "chapter": 3,
      "boss": false,
      "need": 13,
      "ringCount": 15,
      "spacing": 18.3,
      "speed": 17,
      "timeLimit": 22,
      "radius": 1.65,
      "wobble": 2.72,
      "seed": 1186
    },
    {
      "id": 10,
      "name": "终章 · 天穹之门",
      "chapter": 3,
      "boss": true,
      "need": 13,
      "ringCount": 15,
      "spacing": 18.7,
      "speed": 17.4,
      "timeLimit": 22,
      "radius": 1.61,
      "wobble": 2.8,
      "seed": 1317
    }
  ],
  "defs": {
    "passFactor": 0.8,
    "comboBonus": 20,
    "startCombo": 0
  },
  "help": {
    "goal": "驾驶雪狐的星梭，在时限内穿过 13 个星环。擦边或漏掉星环不扣血，但会拖慢进度、少拿分。",
    "controls": [
      "鼠标 / 手指在屏幕上拖动：星梭会飞向指尖",
      "方向键 / WASD：微调位置（自动向前飞行）",
      "穿过光环中心得分；连续穿环有连击加成",
      "时间用完前完成目标即可通关；Esc / P 暂停"
    ],
    "tips": [
      "下一枚星环会发光提示方向：提前把星梭挪到环心",
      "不要只看环——前 2 枚环就能看出节奏",
      "连击越多分越高，三星需要几乎不落空"
    ]
  },
  "resultKillLabel": "穿环",
  "saveDefaults": {}
};
