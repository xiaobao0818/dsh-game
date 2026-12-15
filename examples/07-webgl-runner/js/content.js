/* =========================================================================
 * content.js —— 全部玩法内容数据（由「游戏工坊」生成，可直接手改）
 * 主题：赛博朋克 · 基因：runner3d · 关卡：10
 * 改完运行：node tools/build-single.mjs && node tools/check.mjs
 * ========================================================================= */

export const CONTENT = {
  "slug": "runner3d-180z44q",
  "genre": "runner3d",
  "dimension": "3d",
  "renderer": "webgl",
  "title": "星轨快跑",
  "subtitle": "赛博朋克 · 无人机的冒险",
  "tagline": "三条星轨高速冲刺：左右变道、跳过路障、躲开晶柱、沿路吃金币，能量耗尽前冲过终点。",
  "orientation": "landscape",
  "config": {
    "seed": 2662150058,
    "maxLevel": 10,
    "orientation": "landscape"
  },
  "theme": {
    "id": "cyber",
    "name": "赛博朋克",
    "mood": "night",
    "keywords": [
      "赛博",
      "朋克",
      "黑客",
      "霓虹",
      "数字",
      "程序",
      "机器人",
      "电子",
      "cyber",
      "punk",
      "hacker",
      "neon",
      "digital"
    ],
    "palette": {
      "sky": [
        "#0a0618",
        "#2a0a3a"
      ],
      "ground": "#1a1030",
      "groundDark": "#0a0618",
      "accent": "#00f0ff",
      "accent2": "#ff2e88",
      "hero": "#a0f0ff",
      "hero2": "#3a6a9a",
      "enemy": "#ff2e88",
      "enemy2": "#6a0a3a",
      "gold": "#faff00",
      "danger": "#ff4d6d",
      "ok": "#00ffa3",
      "ui": "rgba(10,6,24,.88)",
      "ui2": "rgba(0,240,255,.16)",
      "ink": "#0a0618",
      "text": "#ffffff"
    },
    "music": {
      "root": -12,
      "scale": [
        0,
        3,
        5,
        7,
        10
      ],
      "tempo": 118
    },
    "vocab": {
      "hero": [
        "黑客",
        "义体兵",
        "无人机",
        "数据僧",
        "赛博医生",
        "街头武士"
      ],
      "enemy": [
        "病毒体",
        "巡逻机",
        "义体暴徒",
        "数据幽灵",
        "机械犬",
        "企业保安"
      ],
      "boss": [
        "主脑",
        "企业执行官",
        "幽灵 AI",
        "机械教父"
      ],
      "building": [
        "服务器",
        "义体店",
        "数据塔",
        "黑市",
        "充电站",
        "安全屋"
      ],
      "item": [
        "数据碎片",
        "芯片",
        "义体零件",
        "信用点",
        "密钥",
        "电池",
        "代号",
        "广告屏"
      ],
      "place": [
        "下城区",
        "数据海",
        "霓虹街",
        "黑市",
        "高塔",
        "废弃工厂"
      ],
      "power": [
        "过载",
        "数据洪流",
        "电磁脉冲",
        "隐身",
        "防火墙",
        "病毒注入"
      ],
      "currency": "信用点"
    }
  },
  "chapters": [
    {
      "name": "下城区",
      "levels": [
        1,
        2,
        3,
        4
      ]
    },
    {
      "name": "数据海",
      "levels": [
        5,
        6,
        7
      ]
    },
    {
      "name": "霓虹街",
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
      "name": "下城区 · 星轨",
      "chapter": 1,
      "boss": false,
      "goalDistance": 250,
      "baseSpeed": 12.6,
      "spawnGap": 21,
      "density": 0.55,
      "coinValue": 10,
      "hp": 4
    },
    {
      "id": 2,
      "name": "数据海 · 霓虹道",
      "chapter": 1,
      "boss": false,
      "goalDistance": 320,
      "baseSpeed": 13.42,
      "spawnGap": 20.2,
      "density": 0.59,
      "coinValue": 10,
      "hp": 4
    },
    {
      "id": 3,
      "name": "霓虹街 · 极速弯",
      "chapter": 1,
      "boss": false,
      "goalDistance": 390,
      "baseSpeed": 14.24,
      "spawnGap": 19.4,
      "density": 0.63,
      "coinValue": 11,
      "hp": 3
    },
    {
      "id": 4,
      "name": "黑市 · 云端桥",
      "chapter": 1,
      "boss": false,
      "goalDistance": 407,
      "baseSpeed": 15.07,
      "spawnGap": 18.6,
      "density": 0.67,
      "coinValue": 12,
      "hp": 3
    },
    {
      "id": 5,
      "name": "高塔 · 终章台",
      "chapter": 2,
      "boss": false,
      "goalDistance": 477,
      "baseSpeed": 15.89,
      "spawnGap": 17.8,
      "density": 0.71,
      "coinValue": 13,
      "hp": 3
    },
    {
      "id": 6,
      "name": "废弃工厂 · 星轨",
      "chapter": 2,
      "boss": false,
      "goalDistance": 547,
      "baseSpeed": 16.71,
      "spawnGap": 17,
      "density": 0.74,
      "coinValue": 14,
      "hp": 3
    },
    {
      "id": 7,
      "name": "下城区 · 霓虹道",
      "chapter": 2,
      "boss": false,
      "goalDistance": 563,
      "baseSpeed": 17.53,
      "spawnGap": 16.2,
      "density": 0.78,
      "coinValue": 15,
      "hp": 3
    },
    {
      "id": 8,
      "name": "数据海 · 极速弯",
      "chapter": 2,
      "boss": false,
      "goalDistance": 634,
      "baseSpeed": 18.36,
      "spawnGap": 15.4,
      "density": 0.82,
      "coinValue": 16,
      "hp": 3
    },
    {
      "id": 9,
      "name": "霓虹街 · 云端桥",
      "chapter": 3,
      "boss": false,
      "goalDistance": 704,
      "baseSpeed": 19.18,
      "spawnGap": 14.6,
      "density": 0.86,
      "coinValue": 17,
      "hp": 3
    },
    {
      "id": 10,
      "name": "主脑 · 终点",
      "chapter": 3,
      "boss": true,
      "goalDistance": 720,
      "baseSpeed": 20,
      "spawnGap": 13.8,
      "density": 0.9,
      "coinValue": 18,
      "hp": 3
    }
  ],
  "defs": {
    "laneWidth": 2.15,
    "jumpVy": 7.15,
    "gravity": 17.5,
    "barrierClear": 0.82,
    "coinValue": 12,
    "obstacles": [
      {
        "id": "barrier",
        "name": "矮路障",
        "hint": "按空格 / 点击屏幕中央跳过去"
      },
      {
        "id": "block",
        "name": "星柱",
        "hint": "太高跳不过去，左右变道躲开"
      }
    ]
  },
  "help": {
    "goal": "在能量耗尽前冲过 720 米终点。撞上星柱会掉 1 格能量，能量归零就失败。",
    "controls": [
      "← → 或 A D：左右变道；点屏幕左 / 右侧也可变道",
      "↑ / 空格 / 点屏幕中央：起跳（越过矮路障）",
      "沿路吃金币加分；撞到障碍会掉能量并短暂减速",
      "Esc / P 暂停"
    ],
    "tips": [
      "病毒体会挡在星轨上：看远处前摇，提前变道",
      "矮路障可以跳，星柱只能绕；别贪金币撞柱",
      "连续无碰撞通关可拿 3 星，能量越足分越高"
    ]
  },
  "resultKillLabel": "金币",
  "saveDefaults": {}
};
