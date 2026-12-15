# v2.5.1 新插件图标 · 泰迪狗创作者小宝

> 「我的 icon 小宝是一只泰迪狗，以泰迪狗为形象，再赋予游戏创作的感觉。」
> 一只暖杏色卷毛泰迪狗：双爪握着紫罗兰游戏手柄，耳后别着金色星笔，右上落一颗四角金星与紫/青像素方块。
> **游戏 + 创作** = 小宝。`icon.svg` 与工作台 `BrandMark` 同稿焕新。

![icon showcase](icon-showcase.png)

## 1. 设计

| 元素 | 画法 | 传达 |
|---|---|---|
| 泰迪狗小宝 | 云朵状卷毛头顶 + 波浪耳缘垂耳；暖杏 → 焦糖 4 段毛色；奶白吻部、黑亮圆眼（暖棕虹膜 + 双高光）、深可可纽扣鼻、吐舌笑、腮红、小卷毛线 | 软萌、亲切、一眼记得住 |
| 游戏手柄 | 紫罗兰渐变手柄（浅紫描边 + 高光）、**青色十字键**、**金 / 粉 / 紫三色面键**、**中央星形键**、浅紫侧翼；两只奶油小爪握持；青绿项圈 + 金色「▶」铭牌；深靛蓝卫衣做衬底 | 游戏、玩家、马力全开的创作状态 |
| 创作星笔 | 耳后斜插金色星笔：金杆 + 露木圆锥 + 深石墨笔尖 + 高光 | 不只是玩，还在「做游戏」 |
| 星芒 / 像素 | 右上四角金星（12 点 + 内层白芯）+ 柔光；紫 / 青像素方块拖着星屑；四散的小星点 | 「星夜工作台」、AI 创作魔法、像素游戏 |
| 背景 | **透明**（DSH Plugin Manager 自绘深色圆角底板）；预览图才用深空星夜展示板 | 遵循 DSH `artwork.md`：不画 tile、不放文字 |

关键色（都写进 SVG 本地渐变）：
- 毛：`#FFE1AD → #FFC47C → #E0924C → #B96432`
- 手柄：`#9282FF → #6657F2 → #33249E`；十字键 `#D9FDFF → #7CECFF → #2EB4DD`
- 金：`#FFF8CA → #FFDC6D → #FFB637 → #F28B25`；粉 `#FFC2E5 → #FF86C8 → #E750AB`；青 `#A6F7FF → #59D9F4 → #2E9FDD`
- 轮廓：深棕 `#5A2D1C` / 深靛 `#170D3A` / 深紫 `#33249E`

## 2. 文件

| 文件 | 内容 |
|---|---|
| [`icon.svg`](../../../icon.svg) | **正式插件图标**：36×36 viewBox、透明底、18.8 KB；纯本地渐变 + 图形（97 个形状、15 个渐变）；无 `<text>` / `<script>` / `<style>` / `<image>` / `foreignObject` / 外链；渐变 id 全部 `a-` 前缀、无重复 |
| `client.js` `BRAND_ICON_SVG` / `BRAND_ICON_URI` / `BrandMark` | 工作台 BrandMark 同稿：同一 SVG → `data:image/svg+xml` → `<img>`，装进深空靛蓝小底板（`.xb-brandmark`：`#3e3c92→#25255f→#111233`）；面板 appbar / 加载空态 / 功能地图 / 顶栏入口全部同步 |
| [`docs/icon-showcase.png`](../../../docs/icon-showcase.png) | 1600×1120 设计展示板（大图 + 3 点设计解读 + DSH 深/浅底 × 80/56/40/30/24/20px 实际尺寸 + 无底板 104px） |
| [`docs/icon-1024.png`](../../../docs/icon-1024.png) | 1024×1024 透明 PNG 导出（Chrome 无头渲染，RGBA 透明） |
| `icon-showcase.png` | 本目录副本 |
| `icon-1024.png` | 本目录副本 |
| `dsh-plugin-detail.png` + `dsh-plugin-detail-icon.png` | **DSH 插件详情页实拍**（v2.5.1 顶部）：新图标 + 新描述；旁边为 300×300 放大裁剪 |
| `dsh-plugin-list.png` + `dsh-plugin-row-crop.png` | **DSH 已安装插件列表实拍**：30px 行内图标可辨；裁剪放大版 |
| `dsh-workbench-brandmark.png` + `dsh-workbench-header-crop.png` | **工作台实拍**：`游戏预览` / `AI 开发引导` 两个面板头 + 顶栏入口的泰迪 BrandMark（工程：星轨快跑） |
| `dsh-workbench-loading.png` | 工作台加载态实拍：中央 BrandMark 发光环里的泰迪狗（新 BrandMark 的另一种出现形态） |

## 3. DSH 验收（CUA 实拍，2026-12-16）

1. 写完 `icon.svg` → `plugin_manager set_bundle(enabled:false→true)` 重载；打开「插件」→ 已安装插件里「小宝游戏引擎」行显示新泰迪图标（`dsh-plugin-list.png` / `dsh-plugin-row-crop.png`，约 30px；「已安装插件」行）。
2. 点「查看 小宝游戏引擎」→ 插件详情顶部：**泰迪狗图标 + v2.5.1 + 3D 实机演示徽章**；描述变为 `v2.5.1 新图标「泰迪狗创作者小宝」+ v2.5：…`（`dsh-plugin-detail.png` / `dsh-plugin-detail-icon.png`，约 48px 带 DSH 自绘深色圆角底板）。
3. `Cmd+R` 重载后打开工作台：`游戏预览` / `AI 开发引导` 两个面板头、顶栏入口、加载态均显示泰迪 BrandMark（`dsh-workbench-brandmark.png` / `dsh-workbench-header-crop.png` / `dsh-workbench-loading.png`）。
4. 多尺寸可辨度：`docs/icon-showcase.png` 的深/浅底 × 80/56/40/30/24/20px；20px 能认出狗脸 + 耳朵 + 星芒，56px+ 能看清星笔、手柄按钮。
5. 版本：`package.json` / `client.js` / `hub.mjs` = **2.5.1**；hub `/api/health` = 2.5.1；DSH 插件详情显示 v2.5.1。

## 4. 复盘 / 设计迭代
- 先做 128 viewBox 带圆角底板 + 大白手柄的 v2.3 旧图标（`evidence/v2.3/screenshots/16-plugin-icon.jpg`）。v2.5.1 按 DSH 最新 `artwork.md` 改为 **36×36 透明底、无 tile、无文字**，由 Plugin Manager 自绘底板。
- 手稿 A：长垂耳 + 紫手柄 + 金星（大而完整）→ B：压暗卫衣、提亮手柄 + 浅紫描边，手柄轮廓更清晰 → C/D：加耳后金色星笔（初稿带星尖像魔杖，改为**露木笔尖 + 深石墨**的铅笔造型）→ E（定稿）：耳缘改成云朵波浪卷毛、补耳内卷毛线、额头卷毛。
- 淘汰元素：星笔尖的星（改露木/石墨，避免误读魔杖）；多余的纵向金色像素条（太抢眼）；旧白色手柄 BrandMark（与狗同稿后移除）。
- 尺寸策略：36×36 viewBox 内容占 x≈2.75–33.7、y≈1.2–35.3；DSH 自绘底板自带内边距；BrandMark 用 90% 贴合小底板。

## 5. 边界
- 纯矢量：16–20px 下细节（笔尖、按钮）会自然简化，主要靠轮廓（卷毛耳 + 狗脸 + 金星的暖色）识别；无位图/滤镜/外链字体。
- 颜色以深色 DSH 主题为第一目标，浅底在展示板中做了预览（图标有深棕/深靛描边，浅底仍可辨）；真机只实拍深色主题。
- DSH 插件列表实际显示尺寸由 Plugin Manager 决定（本次实拍约 30px 行内 / 约 48px 详情）；`icons may be SVG/PNG/JPEG/WebP ≤256KiB`，本文件 18.8KB SVG。
- BrandMark 的 data URI 里内嵌同一份 SVG → client.js 体积 +~25KB（未压缩）：这是保证「同稿」且不引入网络请求的取舍。
