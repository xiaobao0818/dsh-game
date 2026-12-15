# 樱夜叠高

> 在 3D 高塔上叠方块：等移动的方块和塔顶对齐时放下，越准越稳；完美对齐不缩边，叠到目标层数通关。

**樱夜和风 · 浪人的冒险** · 樱夜和风 · 10 关 · 横屏

## 一句话

做一个3D叠高堆塔游戏，10关横屏，樱夜和风

## 直接玩

- 单文件离线版：`dist/樱夜叠高.html`（双击打开，零外部请求）
- 工程版：`node tools/serve.mjs 8080` → http://127.0.0.1:8080

## 操作

- 点击屏幕 / 点「放下」：放下正在摆动的那块方块
- 空格 / 回车：同样可以放下（手快也能玩）
- 几乎对齐会触发「完美」：不缩边、连击加分；越准越稳
- Esc / P 暂停

## 目标

等移动的方块和塔顶对齐时放下。叠到目标层数（15 层）通关；放歪太多或方块完全错开就会失败。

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
js/rules/stack3d.js 玩法规则（可手改）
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

生成信息：基因 `stack3d`、主题 `sakura`、种子 `2246992552`、工程 `stack3d-115sujs`。
