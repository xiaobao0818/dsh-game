/* =========================================================================
 * content.js —— 全部玩法内容数据（由「游戏工坊」生成，可直接手改）
 * 主题：蒸汽朋克 · 基因：brick · 关卡：15
 * 改完运行：node tools/build-single.mjs && node tools/check.mjs
 * ========================================================================= */

export const CONTENT = {
  "slug": "brick-1szbnn8",
  "genre": "brick",
  "dimension": "2d",
  "title": "齿轮砖阵",
  "subtitle": "蒸汽朋克 · 发明家的冒险",
  "tagline": "滑动挡板把弹球打回去，清空满屏彩砖：角度、落点与反弹都要算准，别让球掉出底部。",
  "orientation": "portrait",
  "config": {
    "seed": 3929165684,
    "maxLevel": 15,
    "orientation": "portrait"
  },
  "theme": {
    "id": "steampunk",
    "name": "蒸汽朋克",
    "mood": "dusk",
    "keywords": [
      "蒸汽",
      "朋克",
      "齿轮",
      "飞艇",
      "维多利亚",
      "steampunk",
      "gear",
      "airship",
      "clockwork",
      "机械"
    ],
    "palette": {
      "sky": [
        "#1a1410",
        "#3b2a1e"
      ],
      "ground": "#3a2e22",
      "groundDark": "#1e1710",
      "accent": "#e8b04a",
      "accent2": "#c45a2a",
      "hero": "#e6d2a8",
      "hero2": "#8a6a3e",
      "enemy": "#a85432",
      "enemy2": "#5a2818",
      "gold": "#ffcf6a",
      "danger": "#d64535",
      "ok": "#9fbf6a",
      "ui": "rgba(28,20,14,.88)",
      "ui2": "rgba(232,176,74,.16)",
      "ink": "#140f0a",
      "text": "#ffffff"
    },
    "music": {
      "root": -9,
      "scale": [
        0,
        3,
        5,
        7,
        10
      ],
      "tempo": 96
    },
    "vocab": {
      "hero": [
        "机械师",
        "飞艇长",
        "发明家",
        "齿轮师",
        "领航员",
        "锅炉工"
      ],
      "enemy": [
        "发条兵",
        "蒸汽傀儡",
        "黄铜蜘蛛",
        "压路机",
        "热气球兵",
        "齿轮犬"
      ],
      "boss": [
        "大蒸汽机",
        "齿轮泰坦",
        "铁公爵",
        "飞艇母舰"
      ],
      "building": [
        "锅炉房",
        "齿轮塔",
        "飞艇坞",
        "电报局",
        "蒸汽机",
        "钟楼"
      ],
      "item": [
        "齿轮",
        "压力阀",
        "煤块",
        "铜管",
        "发条",
        "齿轮油",
        "蓝图",
        "电报机"
      ],
      "place": [
        "雾都",
        "齿轮街",
        "高架桥",
        "飞艇港",
        "钟楼区",
        "锅炉底"
      ],
      "power": [
        "蒸汽喷",
        "齿轮雨",
        "电磁炮",
        "过热",
        "铜墙",
        "锅炉爆"
      ],
      "currency": "铜币"
    }
  },
  "chapters": [
    {
      "name": "雾都",
      "levels": [
        1,
        2,
        3,
        4,
        5
      ]
    },
    {
      "name": "齿轮街",
      "levels": [
        6,
        7,
        8,
        9,
        10
      ]
    },
    {
      "name": "高架桥",
      "levels": [
        11,
        12,
        13,
        14,
        15
      ]
    }
  ],
  "levels": [
    {
      "id": 1,
      "name": "雾都 · 砖阵",
      "chapter": 1,
      "boss": false,
      "rows": 3,
      "cols": 7,
      "tough": 0,
      "ballSpeed": 385,
      "paddleW": 138,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 78
    },
    {
      "id": 2,
      "name": "齿轮街 · 回音壁",
      "chapter": 1,
      "boss": false,
      "rows": 3,
      "cols": 7,
      "tough": 0,
      "ballSpeed": 396,
      "paddleW": 135,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 151
    },
    {
      "id": 3,
      "name": "高架桥 · 碎星台",
      "chapter": 1,
      "boss": false,
      "rows": 3,
      "cols": 7,
      "tough": 0,
      "ballSpeed": 407,
      "paddleW": 133,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 224
    },
    {
      "id": 4,
      "name": "飞艇港 · 弹球廊",
      "chapter": 1,
      "boss": false,
      "rows": 3,
      "cols": 7,
      "tough": 0,
      "ballSpeed": 418,
      "paddleW": 130,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 297
    },
    {
      "id": 5,
      "name": "钟楼区 · 终章砖门",
      "chapter": 1,
      "boss": false,
      "rows": 4,
      "cols": 7,
      "tough": 1,
      "ballSpeed": 429,
      "paddleW": 127,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 370
    },
    {
      "id": 6,
      "name": "锅炉底 · 砖阵",
      "chapter": 2,
      "boss": false,
      "rows": 4,
      "cols": 7,
      "tough": 1,
      "ballSpeed": 440,
      "paddleW": 124,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 443
    },
    {
      "id": 7,
      "name": "雾都 · 回音壁",
      "chapter": 2,
      "boss": false,
      "rows": 4,
      "cols": 7,
      "tough": 2,
      "ballSpeed": 451,
      "paddleW": 122,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 516
    },
    {
      "id": 8,
      "name": "齿轮街 · 碎星台",
      "chapter": 2,
      "boss": false,
      "rows": 5,
      "cols": 7,
      "tough": 2,
      "ballSpeed": 463,
      "paddleW": 119,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 589
    },
    {
      "id": 9,
      "name": "高架桥 · 弹球廊",
      "chapter": 2,
      "boss": false,
      "rows": 5,
      "cols": 7,
      "tough": 2,
      "ballSpeed": 474,
      "paddleW": 116,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 662
    },
    {
      "id": 10,
      "name": "飞艇港 · 终章砖门",
      "chapter": 2,
      "boss": false,
      "rows": 5,
      "cols": 7,
      "tough": 2,
      "ballSpeed": 485,
      "paddleW": 114,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 735
    },
    {
      "id": 11,
      "name": "钟楼区 · 砖阵",
      "chapter": 3,
      "boss": false,
      "rows": 6,
      "cols": 7,
      "tough": 2,
      "ballSpeed": 496,
      "paddleW": 111,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 808
    },
    {
      "id": 12,
      "name": "锅炉底 · 回音壁",
      "chapter": 3,
      "boss": false,
      "rows": 6,
      "cols": 7,
      "tough": 2,
      "ballSpeed": 507,
      "paddleW": 108,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 881
    },
    {
      "id": 13,
      "name": "雾都 · 碎星台",
      "chapter": 3,
      "boss": false,
      "rows": 6,
      "cols": 7,
      "tough": 3,
      "ballSpeed": 518,
      "paddleW": 105,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 954
    },
    {
      "id": 14,
      "name": "齿轮街 · 弹球廊",
      "chapter": 3,
      "boss": false,
      "rows": 6,
      "cols": 7,
      "tough": 3,
      "ballSpeed": 529,
      "paddleW": 103,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 1027
    },
    {
      "id": 15,
      "name": "终章 · 终章砖门",
      "chapter": 3,
      "boss": true,
      "rows": 7,
      "cols": 7,
      "tough": 3,
      "ballSpeed": 540,
      "paddleW": 100,
      "brickH": 30,
      "gap": 7,
      "lives": 3,
      "seed": 1100
    }
  ],
  "defs": {
    "ballRadius": 11,
    "paddleH": 18,
    "paddleY": 110,
    "maxBounceAngle": 1.05,
    "boardSide": 26,
    "boardTop": 196
  },
  "help": {
    "goal": "把弹球打回上方，清空本关全部砖块。球掉出底部会失去 1 条命，3 条命用完就失败。",
    "controls": [
      "鼠标 / 手指左右滑动：移动挡板",
      "← → 或 A D：也可移动挡板；点击 / 空格：发球",
      "弹到挡板不同位置会改变反弹角度；边缘可以打出斜球",
      "红色 / 金色砖块需要打两下；Esc / P 暂停"
    ],
    "tips": [
      "用挡板边缘接球可以改变角度，找到能连续撞砖的斜线",
      "先清空最下面一排，球更容易穿透到上方",
      "别追着球跑到底——站在球落点稍内侧更稳"
    ]
  },
  "resultKillLabel": "打碎砖块",
  "saveDefaults": {}
};
