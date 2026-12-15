# 星轨快跑

> 三条星轨高速冲刺：左右变道、跳过路障、躲开晶柱、沿路吃金币，能量耗尽前冲过终点。

**赛博朋克 · 无人机的冒险** · 赛博朋克 · 10 关 · 横屏

## 一句话

做一个3D跑酷游戏，10关横屏，赛博朋克

## 直接玩

- 单文件离线版：`dist/星轨快跑.html`（双击打开，零外部请求）
- 工程版：`node tools/serve.mjs 8080` → http://127.0.0.1:8080

## 操作

- ← → 或 A D：左右变道；点屏幕左 / 右侧也可变道
- ↑ / 空格 / 点屏幕中央：起跳（越过矮路障）
- 沿路吃金币加分；撞到障碍会掉能量并短暂减速
- Esc / P 暂停

## 目标

在能量耗尽前冲过 720 米终点。撞上星柱会掉 1 格能量，能量归零就失败。

## 工程结构

```
index.html            入口
css/style.css         基础样式
js/core.js            纯逻辑：数学/随机/存档（可在 Node 跑）
js/platform.js        布局/WebAudio/粒子/输入
js/render.js          绘制工具
js/art.js             程序化美术（主题调色板）
js/app.js             外壳：场景/主循环/存档/暂停
js/content.js         全部内容数据（可手改）
js/rules/runner3d.js 玩法规则（可手改）
tools/                预览/构建/无头仿真/浏览器冒烟/自检
docs/                 设计说明与测试报告
production/           工作室文档包（一页纸/支柱/GDD/关卡/经济/UX/无障碍/测试/发布/GATES）
```

## 自检

```bash
node tools/build-single.mjs   # 单文件构建
node tools/sim.mjs            # 无头仿真（机器人全关通关）
node tools/check.mjs          # 数据+仿真+单文件+浏览器冒烟
```

## 说明

全部美术为 Canvas 程序化绘制，音乐音效为 WebAudio 实时合成，无第三方素材；存档只写本机 localStorage。

生成信息：基因 `runner3d`、主题 `cyber`、种子 `2662150058`、工程 `runner3d-180z44q`。
