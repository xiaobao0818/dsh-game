# 插件介绍主视觉 ·「一图看懂」代码生成

> DSH 插件详情页（插件 → 小宝游戏引擎）的「介绍」不再是一篇长文，而是 **一张 640×300 的功能讲解主视觉**（2× 输出 1280×600 WebP）+ 3 行精简描述。
> 画面完全由代码生成：`generate.mjs` 里是 HTML + CSS + 内联 SVG + 一份极短的中英文案表；Chrome headless 截图 → cwebp 输出。没有外部图片、字体文件、设计稿或手工 cutout。

![中文主视觉（2×）](../preview.zh.webp)

## 交付物

| 文件 | 用途 | 规格 |
|---|---|---|
| `docs/DETAIL.zh.md` / `docs/DETAIL.en.md` | DSH `meta.detail` 指向的介绍文档；**只有一行图片**（符合 DSH「一个 bundle 一张 feature image」的详情规范） | 1 行 Markdown + 有意义 alt |
| `docs/preview.zh.webp` / `docs/preview.en.webp` | 插件详情页实际显示的图 | 1280×600（设计稿 640×300 的 2×），~96 KB |
| `docs/poster/preview.zh.large.webp` / `.en.large.webp` | README / 文档展示用大图 | 1920×900（3×），~160 KB |
| `docs/poster/generate.mjs` | **唯一的画面源码**：构图/样式/文案/图标/棋盘/星点 + 渲染与压缩流程 | 无依赖（Node 22+ / Chrome / cwebp） |
| `docs/poster/build/`（生成时临时） | 中间 HTML / PNG / Chrome profile；`--keep` 才保留，默认自动清理 | 已在 `.gitignore` |

`locale/zh.json` / `locale/en.json` 的 `meta.detail` 分别指向 `docs/DETAIL.zh.md` / `docs/DETAIL.en.md`；`meta.description` 只保留 3 行内的能力 + 用法 + 边界（AI 会调用已配置模型、预览走本机回环、改动只落所选工程）。

## 一张图讲了什么

画面分三层，全部是短标签，没有段落：

1. **顶栏**：`BrandMark` + 小宝游戏引擎 + `顶栏「游戏」→ 星夜工作台 · 一句话，造出一个完整游戏`；右侧三枚状态药丸：`自动验收 9/9` / `DSH PLUGIN` / `v2.3`。
2. **中央「星夜工作台」实景（代码绘制的渲染）**：
   - 左：**一句话 / 一份资料**玻璃气泡（`做一个塔防，30 关，手机横屏` + MD/CSV/XLSX/PDF/IMG 文件 chip）→ 流光箭头；
   - 中：**实时预览**屏（5×3 合成棋盘、青/紫/金三级单位、金色合成弧光、暗盘与金「开始游戏」按钮、`Cocos 3.8 · 第 5 关 · 60 FPS`）；**选区准星**框住齿轮按钮 + `选区 → AI 直接改` 金色标签；
   - 右：**AI 开发引导**浮卡（5 个角色头像 `关/数/玩/美/QA` + 制作人、3 条带排名/首选的方案、实时绿点）；
   - 左下：**演示视频**胶片带（3 帧 + `AI 审片 38`）；屏幕与引导卡之间有三枚金色信号点。
3. **底部 6 格功能图例（示意图）**，每格 = 渐变图标 + 标题 + 7 字以内副标：
   `一句话生成`（或资料 · 双运行时） · `实时预览选区`（点选 · 框选 · 命中） · `AI 直接改`（改源码 · 验收 · 回滚） · `AI 开发引导`（5 角色 · 可执行方案） · `视频审片`（录制 · 评分 · 建议） · `24 道门禁`（HTML5 · Cocos 3.8）。

设计语言与 v2.3「星夜工作台」一致：深空靛蓝底 + 紫/蓝/金极光、星点与四角星芒、透视网格地板、玻璃卡片、1px 渐变描边、`sf pro / pingfang` 字体、等宽数字。深色画面在深/浅两种插件页主题下都清晰（`evidence/v2.3/plugin-intro/plugin-detail-light.jpg` 为浅色页面实拍）。

## 重新生成

```bash
# 需要：macOS + Google Chrome + cwebp（已安装则直接跑）
node docs/poster/generate.mjs            # → docs/preview.{zh,en}.webp
node docs/poster/generate.mjs --large    # 同时 → docs/poster/preview.{zh,en}.large.webp
node docs/poster/generate.mjs --keep     # 保留 docs/poster/build/ 的 HTML/PNG 方便调试图
```

- 改文案：`COPY.zh` / `COPY.en`（结构对应；`feats` 6 项 = `[标题, 副标, 图标]`）。
- 改画面：`CSS`（tokens/布局）、`boardSvg()`（棋盘与单位）、`starsSvg()`（星点）、`buildHtml()`（结构）。
- Chrome 路径可用 `CHROME=/.../chrome` 覆盖；`cwebp` 缺失时会退回 PNG。
- 生成器强制 1280×600 / 1920×900（`.stage{transform:scale(2|3)}`），所有坐标都按 640×300 设计稿写，便于对齐。

### 为什么是 640×300 而不是一张长图

DSH 插件详情的 `.document` 是 `max-height: min(560px, 60vh)` 的滚动区，且规范要求「zero or one feature image per bundle / one image line」。因此把介绍做成 **一张可一眼看完的 640×300 主视觉**（实测在插件页显示宽度约 900px，1280×600 的 2× 图正好清晰；页面内不出现第二张图/图库）。完整操作手册仍在 [`docs/PREVIEW.md`](../PREVIEW.md)，但不再出现在插件介绍页里。

## 验证（2026-12-15）

- `plugin_manager set_plugin` 重载 bundle → DSH 插件页「小宝游戏引擎」详情：**旧长文（PREVIEW.md）已消失**；显示 3 行描述 + 主视觉；无元数据诊断/回退。
- 深色 / 浅色主题各实拍一张：`evidence/v2.3/plugin-intro/plugin-detail-dark.jpg`、`plugin-detail-light.jpg`；画面在两种页面主题下都清晰，无横向溢出。
- **英文 UI 实测**：在 DSH 设置 → 通用设置 → 语言切换为 English 后，插件详情页加载 `DETAIL.en.md` + `preview.en.webp`，英文 Description 与英文主视觉均正确（`evidence/v2.3/plugin-intro/plugin-detail-en.jpg`）；随后已切回中文。
- 文件体量：`docs/preview.zh.webp` 98 KB、`docs/preview.en.webp` 95 KB（预算 ≤1 MiB 推荐，远低于 5 MiB 上限）。
- `meta.detail` 路径存在、`DETAIL.*.md` 均只有一行图片、alt 为完整中文/英文说明（accessibility）。
- `package.json.files` 含 `docs` → 两个文档、两张图与生成器都会被打包（`npm pack` 可见）。

## 备注

- 本目录图片全部由 `generate.mjs` 生成，勿手改 WebP；要改请改生成器并重跑（审查 diff 也只需看生成器与输出）。
- 画面里的「自动验收 9/9」「AI 审片 38」「5 角色」「24 道门禁」「合成塔防·山门阵」均来自 v2.3 真机验证（`evidence/v2.3/` 有完整记录）；`AI 审片 38` 是那次 8s 第 5 关录制的真实 AI 审片分数。
- 想延伸到新版本：改 `COPY` 的 `v2.3` 并更新 `locale` 描述；若调整主视觉的 6 个能力，请同步 `docs/UI-GUIDE.md` 的功能地图表。
