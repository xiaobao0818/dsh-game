# 深海钩爪·打捞队 · 原生 Cocos Creator 3.8 工程

> 摆钩抓宝，越重越慢；限时达标，升级钩爪。

**海底打捞 · 水手的冒险** · 海底打捞 · 6 关 · 720×1280 · 原生 Cocos（场景 / Prefab / 组件 / 序列化属性）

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

- 目标：在限时内打捞到足够的价值：点击发射钩爪，重物回收更慢，达标即通关。
- 操作：点击：发射 / 提前收回钩爪；下滑：加速回收（消耗体力，最多 3 点，每 5 秒回 1 点）；Esc / P：暂停

## 素材替换

同名同尺寸替换 `assets/resources/sprites/{unit,enemy,boss,pickup,popup}.png` 即可换皮；
音频同名替换 `assets/resources/audio/{bgm,hit,click,win,lose}.wav`。
占位美术为程序生成的几何图形，正式美术替换后无需改代码。
