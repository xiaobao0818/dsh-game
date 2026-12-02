# 合成塔防·山门阵 · 原生 Cocos Creator 3.8 工程

> 同级单位两两合成，越合越强；自动攻击来敌，守住底线。

**中式僵尸 · 弩手的冒险** · 中式僵尸 · 8 关 · 1280×720 · 原生 Cocos（场景 / Prefab / 组件 / 序列化属性）

## 打开与构建

1. 用 Cocos Creator 3.8.8 打开本目录（首次导入约 1~2 分钟）。
2. 编辑器里打开 `assets/scenes/Main.scene`，选中 GameRoot 可在属性面板改可调字段（timeScale / spawnSeed / accentColor）。
3. 命令行构建 Web Mobile：

```bash
bash tools/build-web.sh              # 产物 build/web-mobile/index.html
node tools/cocos-smoke.mjs --project .   # 无头 Chrome 冒烟 + 截图
```

## 结构

```
assets/scenes/Main.scene          Canvas → Camera / GameRoot → WorldRoot + UIRoot → TitleScreen / LevelsScreen / PlayScreen / ResultScreen / PauseScreen / SettingsScreen / EndingScreen
assets/prefabs/*.prefab           Unit / Enemy / Pickup / PopText（节点池复用）
assets/scripts/app/GameApp.ts     场景流 / 输入 / HUD / 存档 / 调试接口
assets/scripts/app/RuleBridge.ts  固定步长 1/60 驱动纯逻辑规则层
assets/scripts/app/views/*.ts     MergeView / HookView（Graphics + Prefab 渲染）
assets/scripts/rules/*.ts         纯逻辑规则（无 cc 依赖，Node 可跑逐关仿真）
assets/scripts/game/content.ts    全部关卡/数值/文案（规格生成，可手改）
assets/resources/sprites|audio    生成素材（PNG / WAV，带稳定 uuid 的 meta）
```

## 玩法

- 目标：在网格上放兵，把同级单位两两合成：合成后攻击范围提升，并给相邻单位叠加增益。守住山门，清光所有来敌即通关。
- 操作：点空格：花费金币放兵；依次点两个同级单位：合成（等级 +1，范围 +26）；再点已选中的单位：出售（返还 40%，增益回收）；Esc / P：暂停

## 素材替换

同名同尺寸替换 `assets/resources/sprites/{unit,enemy,boss,pickup,popup}.png` 即可换皮；
音频同名替换 `assets/resources/audio/{bgm,hit,click,win,lose}.wav`。
占位美术为程序生成的几何图形，正式美术替换后无需改代码。
