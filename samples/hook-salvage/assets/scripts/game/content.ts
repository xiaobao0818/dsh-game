// @ts-nocheck
/* 全部玩法内容（由游戏工坊从 game-spec.json 生成；可直接手改后重新构建） */
export const CONTENT = {
  "slug": "hook-jo3it3",
  "gameId": "深海钩爪-打捞队",
  "genre": "hook",
  "engine": "cocos",
  "runtime": "cocos-native",
  "title": "深海钩爪·打捞队",
  "subtitle": "海底打捞 · 水手的冒险",
  "tagline": "摆钩抓宝，越重越慢；限时达标，升级钩爪。",
  "orientation": "portrait",
  "designResolution": {
    "width": 720,
    "height": 1280
  },
  "config": {
    "seed": 1189332471,
    "maxLevel": 6,
    "fixedStep": 0.016666666666666666
  },
  "rules": {
    "hook.swingLimit": 75,
    "hook.weightFactor": 0.35,
    "hook.staminaMax": 3,
    "hook.staminaRegen": 5,
    "hook.boostCost": 1,
    "hook.boostMul": 1.9,
    "hook.clawSpeed": 760,
    "hook.itemCount": 10,
    "hook.staminaPerBoost": 1
  },
  "theme": {
    "id": "ocean",
    "name": "海底打捞",
    "mood": "underwater",
    "palette": {
      "sky": [
        "#062a3a",
        "#0c5a6e"
      ],
      "ground": "#0a3a4a",
      "groundDark": "#04202b",
      "accent": "#5ce1e6",
      "accent2": "#ffd166",
      "hero": "#bff3ff",
      "hero2": "#3f8fa8",
      "enemy": "#ff8a6a",
      "enemy2": "#7a3040",
      "gold": "#ffe066",
      "danger": "#ff5d5d",
      "ok": "#6ff0c0",
      "ui": "rgba(6,30,42,.86)",
      "ui2": "rgba(140,240,255,.14)",
      "ink": "#041a22",
      "text": "#ffffff"
    },
    "music": {
      "root": -10,
      "scale": [
        0,
        3,
        5,
        7,
        10
      ],
      "tempo": 72
    },
    "vocab": {
      "hero": [
        "潜水员",
        "渔夫",
        "船长",
        "水手",
        "深海机师",
        "打捞员"
      ],
      "enemy": [
        "电鳗",
        "鲨鱼",
        "章鱼",
        "水母群",
        "螃蟹怪",
        "海盗"
      ],
      "boss": [
        "巨型章鱼",
        "幽灵船主",
        "深海巨鲨",
        "海妖"
      ],
      "building": [
        "木筏",
        "渔网",
        "氧气站",
        "打捞机",
        "灯塔",
        "船坞"
      ],
      "item": [
        "珍珠",
        "珊瑚",
        "金锭",
        "旧瓶",
        "海星",
        "破罐",
        "宝石",
        "鱼干"
      ],
      "place": [
        "浅滩",
        "珊瑚海",
        "沉船区",
        "深海沟",
        "漩涡",
        "幽灵湾"
      ],
      "power": [
        "声呐",
        "渔网",
        "氧气补给",
        "探照灯",
        "鱼群",
        "深海炸弹"
      ],
      "currency": "金币"
    }
  },
  "levels": [
    {
      "id": 1,
      "name": "浅滩试钩",
      "boss": false,
      "timeLimit": 60,
      "quota": 210,
      "swingSpeed": 55,
      "swingLimit": 75,
      "clawSpeed": 760,
      "weightFactor": 0.35,
      "boostMul": 1.9,
      "staminaMax": 3,
      "staminaRegen": 5,
      "boostCost": 1,
      "refreshInterval": 2,
      "itemCount": 10,
      "itemMix": [
        {
          "name": "贝壳",
          "weight": 0.5,
          "value": 6
        },
        {
          "name": "铜箱",
          "weight": 1,
          "value": 12
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 26
        }
      ],
      "itemDefs": [
        {
          "name": "贝壳",
          "weight": 0.5,
          "value": 6
        },
        {
          "name": "铜箱",
          "weight": 1,
          "value": 12
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 26
        }
      ],
      "anchor": {
        "x": 360,
        "y": 228
      },
      "maxLen": 900,
      "field": {
        "x": 40,
        "y": 360,
        "w": 640,
        "h": 810
      },
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 2
        }
      },
      "note": "教学关：只刷贝壳与铜箱，先熟悉点击时机",
      "chapter": 1
    },
    {
      "id": 2,
      "name": "港口练习",
      "boss": false,
      "timeLimit": 60,
      "quota": 240,
      "swingSpeed": 58,
      "swingLimit": 75,
      "clawSpeed": 760,
      "weightFactor": 0.35,
      "boostMul": 1.9,
      "staminaMax": 3,
      "staminaRegen": 5,
      "boostCost": 1,
      "refreshInterval": 1.8,
      "itemCount": 10,
      "itemMix": [
        {
          "name": "贝壳",
          "weight": 0.5,
          "value": 7
        },
        {
          "name": "铜箱",
          "weight": 1,
          "value": 13
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 28
        }
      ],
      "itemDefs": [
        {
          "name": "贝壳",
          "weight": 0.5,
          "value": 7
        },
        {
          "name": "铜箱",
          "weight": 1,
          "value": 13
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 28
        }
      ],
      "anchor": {
        "x": 360,
        "y": 228
      },
      "maxLen": 900,
      "field": {
        "x": 40,
        "y": 360,
        "w": 640,
        "h": 810
      },
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 3
        }
      },
      "note": "教学关：加入铁箱与下滑加速",
      "chapter": 1
    },
    {
      "id": 3,
      "name": "残骸初见",
      "boss": false,
      "timeLimit": 60,
      "quota": 450,
      "swingSpeed": 62,
      "swingLimit": 75,
      "clawSpeed": 760,
      "weightFactor": 0.35,
      "boostMul": 1.9,
      "staminaMax": 3,
      "staminaRegen": 5,
      "boostCost": 1,
      "refreshInterval": 1.6,
      "itemCount": 10,
      "itemMix": [
        {
          "name": "贝壳",
          "weight": 0.5,
          "value": 8
        },
        {
          "name": "铜箱",
          "weight": 1,
          "value": 15
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 32
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 70
        }
      ],
      "itemDefs": [
        {
          "name": "贝壳",
          "weight": 0.5,
          "value": 8
        },
        {
          "name": "铜箱",
          "weight": 1,
          "value": 15
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 32
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 70
        }
      ],
      "anchor": {
        "x": 360,
        "y": 228
      },
      "maxLen": 900,
      "field": {
        "x": 40,
        "y": 360,
        "w": 640,
        "h": 810
      },
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 4
        }
      },
      "note": "常规关：金像首次出现，目标抬高",
      "chapter": 2
    },
    {
      "id": 4,
      "name": "旧船腹地",
      "boss": false,
      "timeLimit": 55,
      "quota": 700,
      "swingSpeed": 66,
      "swingLimit": 75,
      "clawSpeed": 760,
      "weightFactor": 0.35,
      "boostMul": 1.9,
      "staminaMax": 3,
      "staminaRegen": 5,
      "boostCost": 1,
      "refreshInterval": 1.5,
      "itemCount": 10,
      "itemMix": [
        {
          "name": "铜箱",
          "weight": 1,
          "value": 16
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 36
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 78
        }
      ],
      "itemDefs": [
        {
          "name": "铜箱",
          "weight": 1,
          "value": 16
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 36
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 78
        }
      ],
      "anchor": {
        "x": 360,
        "y": 228
      },
      "maxLen": 900,
      "field": {
        "x": 40,
        "y": 360,
        "w": 640,
        "h": 810
      },
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 5
        }
      },
      "note": "常规关：贝壳退场，重物比例上升",
      "chapter": 2
    },
    {
      "id": 5,
      "name": "暗流深处",
      "boss": false,
      "timeLimit": 50,
      "quota": 720,
      "swingSpeed": 70,
      "swingLimit": 75,
      "clawSpeed": 760,
      "weightFactor": 0.35,
      "boostMul": 1.9,
      "staminaMax": 3,
      "staminaRegen": 5,
      "boostCost": 1,
      "refreshInterval": 1.3,
      "itemCount": 10,
      "itemMix": [
        {
          "name": "铜箱",
          "weight": 1,
          "value": 18
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 40
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 84
        }
      ],
      "itemDefs": [
        {
          "name": "铜箱",
          "weight": 1,
          "value": 18
        },
        {
          "name": "铁箱",
          "weight": 3,
          "value": 40
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 84
        }
      ],
      "anchor": {
        "x": 360,
        "y": 228
      },
      "maxLen": 900,
      "field": {
        "x": 40,
        "y": 360,
        "w": 640,
        "h": 810
      },
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 6
        }
      },
      "note": "挑战关：时限收紧，以重物为主",
      "chapter": 3
    },
    {
      "id": 6,
      "name": "沉船之底",
      "boss": false,
      "timeLimit": 45,
      "quota": 1300,
      "swingSpeed": 74,
      "swingLimit": 75,
      "clawSpeed": 760,
      "weightFactor": 0.35,
      "boostMul": 1.9,
      "staminaMax": 3,
      "staminaRegen": 5,
      "boostCost": 1,
      "refreshInterval": 1.2,
      "itemCount": 10,
      "itemMix": [
        {
          "name": "铁箱",
          "weight": 3,
          "value": 44
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 92
        },
        {
          "name": "青铜鼎",
          "weight": 9,
          "value": 140
        }
      ],
      "itemDefs": [
        {
          "name": "铁箱",
          "weight": 3,
          "value": 44
        },
        {
          "name": "金像",
          "weight": 6,
          "value": 92
        },
        {
          "name": "青铜鼎",
          "weight": 9,
          "value": 140
        }
      ],
      "anchor": {
        "x": 360,
        "y": 228
      },
      "maxLen": 900,
      "field": {
        "x": 40,
        "y": 360,
        "w": 640,
        "h": 810
      },
      "source": {
        "srcId": "SRC-003",
        "locator": {
          "kind": "row",
          "row": 7
        }
      },
      "note": "挑战关：新重物入场，必须靠加速补齐额度",
      "chapter": 3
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
        6
      ]
    }
  ],
  "defs": {
    "economy": {
      "startCoins": 0,
      "winBase": 0,
      "winPerLevel": 0
    },
    "items": [
      {
        "name": "贝壳",
        "weight": 0.5,
        "value": 6,
        "tag": "轻物"
      },
      {
        "name": "铜箱",
        "weight": 1,
        "value": 12,
        "tag": "轻物"
      },
      {
        "name": "铁箱",
        "weight": 3,
        "value": 26,
        "tag": "重物"
      },
      {
        "name": "金像",
        "weight": 6,
        "value": 70,
        "tag": "重物"
      },
      {
        "name": "青铜鼎",
        "weight": 9,
        "value": 140,
        "tag": "重物"
      }
    ],
    "upgrades": [
      {
        "name": "钩爪",
        "base": 760,
        "growth": 1,
        "max": 1,
        "desc": "钩速由关卡表指定，回收速度随重量下降"
      }
    ],
    "gestures": [
      {
        "name": "下滑加速",
        "cost": 1,
        "max": 3,
        "regenSec": 5,
        "mul": 1.9
      }
    ]
  },
  "help": {
    "goal": "在限时内打捞到足够的价值：点击发射钩爪，重物回收更慢，达标即通关。",
    "controls": [
      "点击：发射 / 提前收回钩爪",
      "下滑：加速回收（消耗体力，最多 3 点，每 5 秒回 1 点）",
      "Esc / P：暂停"
    ],
    "tips": [
      "先抓轻而值钱的贝壳与铜箱滚分",
      "重物先攒体力再用加速",
      "时间过半还没达标就优先金像"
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
      "text": "点击画面发射钩爪（再点提前收回）"
    },
    {
      "action": "swipe-down",
      "text": "回收时下滑加速（消耗 1 点体力）"
    },
    {
      "action": "key-esc",
      "text": "Esc / P 暂停"
    }
  ]
};
