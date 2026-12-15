# 极光穿环

> 驾驶星梭穿过一个个悬浮光环：拖动或方向键操控，穿过环心得分，避开环外，在时限内完成目标。

**极光雪原 · 极光使者的冒险** · 极光雪原 · 10 关 · 横屏

## 一句话

做一个3D穿环飞行游戏，10关横屏，极光雪原

## 直接玩

- 单文件离线版：`dist/极光穿环.html`（双击打开，零外部请求）
- 工程版：`node tools/serve.mjs 8080` → http://127.0.0.1:8080

## 操作

- 鼠标 / 手指在屏幕上拖动：星梭会飞向指尖
- 方向键 / WASD：微调位置（自动向前飞行）
- 穿过光环中心得分；连续穿环有连击加成
- 时间用完前完成目标即可通关；Esc / P 暂停

## 目标

驾驶雪狐的星梭，在时限内穿过 13 个星环。擦边或漏掉星环不扣血，但会拖慢进度、少拿分。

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
js/rules/ring3d.js 玩法规则（可手改）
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

生成信息：基因 `ring3d`、主题 `aurora`、种子 `2993186716`、工程 `ring3d-1di2dng`。
