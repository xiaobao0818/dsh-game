# 齿轮砖阵

> 滑动挡板把弹球打回去，清空满屏彩砖：角度、落点与反弹都要算准，别让球掉出底部。

**蒸汽朋克 · 发明家的冒险** · 蒸汽朋克 · 15 关 · 竖屏

## 一句话

做一个打砖块游戏，竖屏15关，蒸汽朋克

## 直接玩

- 单文件离线版：`dist/齿轮砖阵.html`（双击打开，零外部请求）
- 工程版：`node tools/serve.mjs 8080` → http://127.0.0.1:8080

## 操作

- 鼠标 / 手指左右滑动：移动挡板
- ← → 或 A D：也可移动挡板；点击 / 空格：发球
- 弹到挡板不同位置会改变反弹角度；边缘可以打出斜球
- 红色 / 金色砖块需要打两下；Esc / P 暂停

## 目标

把弹球打回上方，清空本关全部砖块。球掉出底部会失去 1 条命，3 条命用完就失败。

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
js/rules/brick.js 玩法规则（可手改）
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

生成信息：基因 `brick`、主题 `steampunk`、种子 `3929165684`、工程 `brick-1szbnn8`。
