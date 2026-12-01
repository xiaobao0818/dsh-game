// @ts-nocheck
/* 全部玩法内容（由游戏工坊从 game-spec.json 生成；可直接手改后重新构建） */
export const CONTENT = {
  "slug": "merge-atdtf2",
  "gameId": "合成塔防-山门阵",
  "genre": "merge",
  "engine": "cocos",
  "runtime": "cocos-native",
  "title": "合成塔防·山门阵",
  "subtitle": "中式僵尸 · 法师的冒险",
  "tagline": "同级单位两两合成，越合越强；自动攻击来敌，守住底线。",
  "orientation": "landscape",
  "designResolution": {
    "width": 1280,
    "height": 720
  },
  "config": {
    "seed": 654015278,
    "maxLevel": 8,
    "fixedStep": 0.016666666666666666
  },
  "rules": {
    "merge.gridCols": 5,
    "merge.gridRows": 4,
    "merge.maxTier": 6,
    "merge.rangeBonus": 0.12,
    "merge.adjacentBuff": 0.08,
    "merge.maxBuffStacks": 3,
    "economy.placeCost": 20,
    "economy.sellRefund": 0.5,
    "combat.leakDamage": 3,
    "combat.baseRange": 230,
    "combat.baseAtk": 20,
    "combat.atkPerTier": 1.6,
    "combat.attackInterval": 0.55
  },
  "theme": {
    "id": "jiangshi",
    "name": "中式僵尸",
    "mood": "night",
    "palette": {
      "sky": [
        "#0d1024",
        "#2a1633"
      ],
      "ground": "#3b2b3f",
      "groundDark": "#211827",
      "accent": "#ffcf5c",
      "accent2": "#ff7a59",
      "hero": "#8fd3ff",
      "hero2": "#3f7ea8",
      "enemy": "#c85a6a",
      "enemy2": "#6f2436",
      "gold": "#ffd76a",
      "danger": "#ff5d5d",
      "ok": "#62d68f",
      "ui": "rgba(14,18,32,.86)",
      "ui2": "rgba(255,255,255,.12)",
      "ink": "#0d1024",
      "text": "#ffffff"
    },
    "music": {
      "root": -9,
      "scale": [
        0,
        2,
        4,
        7,
        9
      ],
      "tempo": 78
    },
    "vocab": {
      "hero": [
        "道童",
        "弩手",
        "法师",
        "医师",
        "剑客",
        "符师"
      ],
      "enemy": [
        "游尸",
        "跳尸",
        "铁尸",
        "巫尸",
        "尸傀",
        "飞僵"
      ],
      "boss": [
        "跳尸王",
        "血尸",
        "铜甲尸将",
        "飞僵将军",
        "尸母",
        "旱魃"
      ],
      "building": [
        "草庐",
        "箭楼",
        "法阵",
        "医庐",
        "符箓堂",
        "天师殿"
      ],
      "item": [
        "铜钱",
        "符纸",
        "纸人",
        "糯米",
        "桃木剑",
        "铃铛",
        "灯笼",
        "罗盘"
      ],
      "place": [
        "荒村",
        "山门",
        "乱葬岗",
        "鬼市",
        "尸王殿",
        "后山"
      ],
      "power": [
        "天雷",
        "五雷正法",
        "三昧真火",
        "冰封",
        "回春",
        "符阵"
      ],
      "currency": "铜钱"
    }
  },
  "levels": [
    {
      "id": 1,
      "name": "新兵试阵",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 120,
      "baseHp": 20,
      "baseHpMax": 20,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 6,
          "count": 2,
          "hp": 60,
          "speed": 22,
          "reward": 6,
          "boss": false
        },
        {
          "at": 18,
          "count": 3,
          "hp": 90,
          "speed": 24,
          "reward": 7,
          "boss": false
        },
        {
          "at": 34,
          "count": 4,
          "hp": 120,
          "speed": 26,
          "reward": 8,
          "boss": false
        }
      ],
      "waveCount": 3,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 2
        }
      },
      "note": "教学关：单路小怪，教放置与首次合成",
      "chapter": 1
    },
    {
      "id": 2,
      "name": "增益初识",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 140,
      "baseHp": 20,
      "baseHpMax": 20,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 6,
          "count": 3,
          "hp": 75,
          "speed": 22,
          "reward": 6,
          "boss": false
        },
        {
          "at": 20,
          "count": 4,
          "hp": 105,
          "speed": 25,
          "reward": 7,
          "boss": false
        },
        {
          "at": 38,
          "count": 5,
          "hp": 140,
          "speed": 27,
          "reward": 8,
          "boss": false
        }
      ],
      "waveCount": 3,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 3
        }
      },
      "note": "教学关：引入相邻增益，教摆位吃增益",
      "chapter": 1
    },
    {
      "id": 3,
      "name": "双路来袭",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 160,
      "baseHp": 18,
      "baseHpMax": 18,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 6,
          "count": 3,
          "hp": 90,
          "speed": 24,
          "reward": 7,
          "boss": false
        },
        {
          "at": 18,
          "count": 4,
          "hp": 120,
          "speed": 26,
          "reward": 8,
          "boss": false
        },
        {
          "at": 32,
          "count": 5,
          "hp": 150,
          "speed": 28,
          "reward": 9,
          "boss": false
        },
        {
          "at": 48,
          "count": 6,
          "hp": 185,
          "speed": 30,
          "reward": 10,
          "boss": false
        }
      ],
      "waveCount": 4,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 4
        }
      },
      "note": "常规关：双路来敌，血量抬升",
      "chapter": 2
    },
    {
      "id": 4,
      "name": "石阶硬仗",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 180,
      "baseHp": 18,
      "baseHpMax": 18,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 5,
          "count": 4,
          "hp": 110,
          "speed": 26,
          "reward": 8,
          "boss": false
        },
        {
          "at": 16,
          "count": 5,
          "hp": 145,
          "speed": 28,
          "reward": 9,
          "boss": false
        },
        {
          "at": 30,
          "count": 6,
          "hp": 180,
          "speed": 30,
          "reward": 10,
          "boss": false
        },
        {
          "at": 46,
          "count": 7,
          "hp": 220,
          "speed": 32,
          "reward": 11,
          "boss": false
        }
      ],
      "waveCount": 4,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 5
        }
      },
      "note": "常规关：双路混编，需要升级兵种",
      "chapter": 2
    },
    {
      "id": 5,
      "name": "三路混战",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 200,
      "baseHp": 16,
      "baseHpMax": 16,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 5,
          "count": 4,
          "hp": 135,
          "speed": 28,
          "reward": 9,
          "boss": false
        },
        {
          "at": 15,
          "count": 5,
          "hp": 170,
          "speed": 30,
          "reward": 10,
          "boss": false
        },
        {
          "at": 28,
          "count": 6,
          "hp": 210,
          "speed": 32,
          "reward": 11,
          "boss": false
        },
        {
          "at": 42,
          "count": 7,
          "hp": 255,
          "speed": 34,
          "reward": 12,
          "boss": false
        },
        {
          "at": 58,
          "count": 8,
          "hp": 300,
          "speed": 36,
          "reward": 13,
          "boss": false
        }
      ],
      "waveCount": 5,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 6
        }
      },
      "note": "挑战关：三路混编，金币吃紧",
      "chapter": 3
    },
    {
      "id": 6,
      "name": "关隘死守",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 220,
      "baseHp": 16,
      "baseHpMax": 16,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 5,
          "count": 5,
          "hp": 160,
          "speed": 30,
          "reward": 10,
          "boss": false
        },
        {
          "at": 14,
          "count": 6,
          "hp": 200,
          "speed": 32,
          "reward": 11,
          "boss": false
        },
        {
          "at": 26,
          "count": 7,
          "hp": 245,
          "speed": 34,
          "reward": 12,
          "boss": false
        },
        {
          "at": 40,
          "count": 8,
          "hp": 295,
          "speed": 36,
          "reward": 13,
          "boss": false
        },
        {
          "at": 56,
          "count": 9,
          "hp": 350,
          "speed": 38,
          "reward": 14,
          "boss": false
        }
      ],
      "waveCount": 5,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 7
        }
      },
      "note": "挑战关：高速敌人穿插，考验摆位",
      "chapter": 3
    },
    {
      "id": 7,
      "name": "断崖决战",
      "boss": false,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 240,
      "baseHp": 14,
      "baseHpMax": 14,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 4,
          "count": 5,
          "hp": 190,
          "speed": 32,
          "reward": 11,
          "boss": false
        },
        {
          "at": 12,
          "count": 6,
          "hp": 235,
          "speed": 34,
          "reward": 12,
          "boss": false
        },
        {
          "at": 24,
          "count": 7,
          "hp": 285,
          "speed": 36,
          "reward": 13,
          "boss": false
        },
        {
          "at": 38,
          "count": 8,
          "hp": 340,
          "speed": 38,
          "reward": 14,
          "boss": false
        },
        {
          "at": 54,
          "count": 9,
          "hp": 400,
          "speed": 40,
          "reward": 15,
          "boss": false
        },
        {
          "at": 70,
          "count": 10,
          "hp": 465,
          "speed": 42,
          "reward": 16,
          "boss": false
        }
      ],
      "waveCount": 6,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 8
        }
      },
      "note": "挑战关：高血量压制，靠三层增益堆伤害",
      "chapter": 4
    },
    {
      "id": 8,
      "name": "山门终局",
      "boss": true,
      "grid": {
        "x": 120,
        "y": 250,
        "cell": 100,
        "cols": 5,
        "rows": 4
      },
      "path": [
        {
          "x": 1360,
          "y": 150
        },
        {
          "x": -40,
          "y": 150
        }
      ],
      "startGold": 260,
      "baseHp": 14,
      "baseHpMax": 14,
      "placeCost": 20,
      "summonCost": 20,
      "baseRange": 230,
      "rangeBonus": 0.12,
      "rangePerTier": null,
      "adjacentBuff": 0.08,
      "maxBuffStacks": 3,
      "maxTier": 6,
      "sellRefund": 0.5,
      "leakDamage": 3,
      "attackInterval": 0.55,
      "baseAtk": 20,
      "atkPerTier": 1.6,
      "enemyRadius": 16,
      "designWidth": 1280,
      "waves": [
        {
          "at": 4,
          "count": 6,
          "hp": 220,
          "speed": 34,
          "reward": 12,
          "boss": false
        },
        {
          "at": 12,
          "count": 7,
          "hp": 270,
          "speed": 36,
          "reward": 13,
          "boss": false
        },
        {
          "at": 24,
          "count": 8,
          "hp": 325,
          "speed": 38,
          "reward": 14,
          "boss": false
        },
        {
          "at": 38,
          "count": 9,
          "hp": 385,
          "speed": 40,
          "reward": 15,
          "boss": false
        },
        {
          "at": 54,
          "count": 10,
          "hp": 450,
          "speed": 42,
          "reward": 16,
          "boss": false
        },
        {
          "at": 72,
          "count": 1,
          "hp": 1440,
          "speed": 20,
          "reward": 60,
          "boss": true
        }
      ],
      "waveCount": 6,
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 9
        }
      },
      "note": "山门终局：末波 Boss 出场，清场通关",
      "chapter": 4
    }
  ],
  "chapters": [
    {
      "name": "起势",
      "levels": [
        1,
        2,
        3,
        4
      ]
    },
    {
      "name": "交锋",
      "levels": [
        5,
        6,
        7,
        8
      ]
    }
  ],
  "defs": {
    "board": {
      "summonCost": 20,
      "sellRefund": 0.5,
      "leakDamage": 3
    },
    "tiers": [
      {
        "tier": 1,
        "name": "守军 Lv.1",
        "atk": 20,
        "range": 230,
        "sell": 10
      },
      {
        "tier": 2,
        "name": "守军 Lv.2",
        "atk": 32,
        "range": 258,
        "sell": 20
      },
      {
        "tier": 3,
        "name": "守军 Lv.3",
        "atk": 51.2,
        "range": 289,
        "sell": 30
      },
      {
        "tier": 4,
        "name": "守军 Lv.4",
        "atk": 81.9,
        "range": 323,
        "sell": 40
      },
      {
        "tier": 5,
        "name": "守军 Lv.5",
        "atk": 131.1,
        "range": 362,
        "sell": 50
      },
      {
        "tier": 6,
        "name": "守军 Lv.6",
        "atk": 209.7,
        "range": 405,
        "sell": 60
      }
    ],
    "enemies": [
      {
        "name": "来敌·档 1",
        "gold": 6,
        "hp": 60
      },
      {
        "name": "来敌·档 2",
        "gold": 7,
        "hp": 75
      },
      {
        "name": "来敌·档 3",
        "gold": 8,
        "hp": 90
      },
      {
        "name": "来敌·档 4",
        "gold": 9,
        "hp": 110
      },
      {
        "name": "来敌·档 5",
        "gold": 10,
        "hp": 135
      },
      {
        "name": "来敌·档 6",
        "gold": 11,
        "hp": 160
      },
      {
        "name": "来敌·档 7",
        "gold": 12,
        "hp": 190
      },
      {
        "name": "来敌·档 8",
        "gold": 13,
        "hp": 220
      },
      {
        "name": "来敌·档 9",
        "gold": 14,
        "hp": 50
      },
      {
        "name": "来敌·档 10",
        "gold": 15,
        "hp": 50
      },
      {
        "name": "来敌·档 11",
        "gold": 16,
        "hp": 50
      },
      {
        "name": "来敌·档 12",
        "gold": 60,
        "hp": 50
      }
    ],
    "modifiers": [
      {
        "name": "合成范围成长",
        "perTier": "12%",
        "formula": "range = base × (1 + 0.12)^(tier-1)"
      },
      {
        "name": "相邻增益",
        "perStack": "8%",
        "maxStacks": 3,
        "scope": "上下左右相邻格"
      }
    ]
  },
  "help": {
    "goal": "在网格上放兵，把同级单位两两合成：合成后攻击范围提升，并给相邻单位叠加增益。守住山门，清光所有来敌即通关。",
    "controls": [
      "点空格：花费金币放兵",
      "依次点两个同级单位：合成（等级 +1，范围 +26）",
      "再点已选中的单位：出售（返还 40%，增益回收）",
      "Esc / P：暂停"
    ],
    "tips": [
      "把兵放在靠路径的一排，范围才够得到",
      "合成会消耗一个单位，但换来范围与邻域增益",
      "相邻增益最多叠 3 层，卖掉源单位会立刻回收",
      "第 8 关有 Boss，提前攒高等级单位"
    ]
  },
  "saveDefaults": {
    "v": 1,
    "seenIntro": false
  },
  "assets": {
    "sprites": [
      "unit",
      "enemy",
      "boss",
      "pickup",
      "popup"
    ],
    "audio": [
      "bgm",
      "hit",
      "win",
      "lose",
      "click"
    ],
    "fonts": []
  },
  "controls": [
    {
      "action": "tap",
      "text": "点空格放兵；点两个同级单位合成"
    },
    {
      "action": "tap-selected",
      "text": "再点已选中的单位出售（返还 40%）"
    },
    {
      "action": "key-esc",
      "text": "Esc / P 暂停"
    }
  ]
};
