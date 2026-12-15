# 3D 概念演示《星陨之门》· Starfall Gate

> DSH 插件页「小宝游戏引擎 → 介绍」的 v2.3.1 升级：从「一张 2D 讲解图」升级为 **一场在插件页内实时渲染的 3D 游戏演示 + 六道 3D 游戏制作工序**。
> 代码全在这里：`engine/studio/intro3d/`。**所有像素都由代码生成**——没有预渲染视频、没有外部图片/字体/设计稿/模型文件。

![星陨之门 3D 概念演示主视觉](../docs/preview3d.zh.webp)

## 它是什么（以及不是什么）

- **是**：介绍页的概念视觉 / 互动 Demo。用 Three.js + 自定义 GLSL + 程序化 Canvas 天空 + 后处理，在插件详情页里实时渲染一个「3D 游戏实机预览」；右侧「制作阶段」可切 **白模 Blockout → 线框 Wireframe → 灯光 Lighting → 成片 Final**；下面用六张卡片讲完整 3D 制作流程（概念 → 白模 → 线框 → 灯光 → 成片 → 交付）。
- **不是**：不是引擎新增的 3D 游戏生成能力。**小宝游戏引擎当前仍产出 HTML5 单文件与 Cocos Creator 3.8 游戏**；这个 3D 场景是专门为插件介绍页做的「3D 理念演示」（页面里也明确标注 `3D · CONCEPT SHOWCASE` 与说明文字）。

## 画面里有什么

**《星陨之门 · 永夜回响》**：深空星夜下，一座 14m 的巨石星环立于镜面海上，环心是带日食的紫色星门漩涡；孤塔、碎岛、符文石、暖色灯火、栈道与一位持剑的「星行者」。界面是游戏 HUD：Boss 血条（星陨守卫 · 守望者）、角色状态（星行者 Lv.12）、4 个技能位、主线目标，以及顶栏的品牌 / 实时 FPS / `HDR · PBR · BLOOM` 标识。

| 元素 | 做法（代码） |
|---|---|
| 天空 | 2048×1024 Canvas2D 程序化绘制：夜空渐变、46 团星云、银河尘埃带、极光幕、1100 颗星、20 颗十字亮星、带环行星、螺旋星系、暖色星云、远山剪影、废墟尖塔与两座断拱；再作为 `scene.background` |
| 镜面海 | Three.js `Reflector` + 自定义 `StarfallWater` shader：实时平面反射 + 三层波纹 normal + 菲涅尔 + 星门辉光 / 金色微光 / 雾化 |
| 星门 | `TorusGeometry` 石环 + 16 块雕刻石墩 + 金/青渐变环 + 34 枚符文组成的 `RingGeometry`（Canvas 符文贴图）+ 自定义 `portal` shader（对数极坐标旋涡、fbm 噪声、五层 filaments、金色环、径向光刺、日食圆盘 + 光晕） |
| 3D 资产 | 远处 6 座四棱孤塔（含发光符文条）、11 段漂浮栈道石板、26 块碎岛、前景不规则岩石、芦苇/草叶、`.glb` 无额外模型——全部运行时代码构造 |
| 主角 | 程序化「星行者」角色：披风/躯干/肩甲/兜帽/剑鞘/长剑（程序化剑刃贴图）+ 围巾；自定义 rim shader（冷青 + 暖金轮廓光） |
| 光照/材质 | PBR `MeshStandardMaterial` + 程序化 PMREM 环境反射（`scene.environment`）；Hemisphere + 冷月光 + 暖侧光 + 星门紫/金点光 + 剑光；`FogExp2` 体积雾；雾团平面 |
| 后处理 | `RenderPass → GodRays 径向光 → UnrealBloomPass → OutputPass (ACES Filmic) → GradePass`（对比/饱和、冷暗部暖高光 split tone、色散、暗角、film grain） |
| 动态 | 镜头慢推 + 呼吸偏移 + 鼠标视差；星门旋涡、符文环、行星、碎岛漂浮、灯火、760 粒子上升、14 个闪烁星芒、水面反射实时更新；40 秒周期自然循环 |
| 界面 | 纯 HTML/CSS/SVG HUD（无图片）：标题 lockup、Boss 条、角色条、技能栏、目标、制作阶段面板、实时 FPS；`?lang=en` 时整套 HUD 与阶段描述切换英文 |

## 四道制作阶段（右侧面板可点）

| 阶段 | 渲染方式 | 看到什么 |
|---|---|---|
| `01 白模 Blockout` | 全场景替换素模 `MeshStandardMaterial`（中性灰）、关闭粒子/贴图/后处理、换暗色背景 + 地面网格 | 只留构图、机位、尺度、动线（14m 星环 / 11 段栈道 / 6 孤塔）的灰盒阶段 |
| `02 线框 Wireframe` | 全部 `wireframe: true`（青/金），关闭后处理与贴图 | 环石、碎岛、披风、角色的拓扑与剪影 |
| `03 灯光 Lighting` | 完整 PBR 材质 + HDR 冷暖光 + 体积雾；关闭 Bloom / GodRays / 调色 / HUD | 看材质反应与光影氛围 |
| `04 成片 Final` | 全量后处理 + 粒子 + HUD | 可截图成片的实时画面 |

切换由 `scene.js` 的 `setStage()` 完成；HUD 与阶段面板在 `index.html` 里，`?lang=en` 时中英切换（`XB3D_LANG` / `XB3D_T`）。`?shot=1&stage=...` 为无 HUD 的确定性截图模式，`?still=1` 为带 HUD 的确定性帧。`?t=2.2` 指定起始时间（用于复现截图）。

## 六道制作工序卡片

插件页在实时演示下方用 6 张卡讲完整 3D 制作流程（图片来自同一场景的确定性截帧，120 KB 左右一张）：

| # | 步骤 | 卡片图 | 一句话 |
|---|---|---|---|
| 01 | 概念 · CONCEPT | `stills/step-01-concept.webp` | 把一句话写成世界：永夜回响、沉眠星门、无名剑者 |
| 02 | 白模 · BLOCKOUT | `stills/step-02-blockout.webp` | 14m 星环、11 段栈道、6 座孤塔：先定机位、尺度、动线 |
| 03 | 线框 · WIREFRAME | `stills/step-03-wireframe.webp` | 环石、符文、碎岛、披风与长剑：逐件建出、核对拓扑 |
| 04 | 灯光 · LIGHTING | `stills/step-04-lighting.webp` | 冷月 × 暖金 × 星门紫：PBR、体积雾、Bloom、ACES |
| 05 | 成片 · FINAL | `stills/step-05-final.webp`（en: `step-05-final-en.webp`） | 镜头、鼠标视差、HUD、粒子、水面反射 |
| 06 | 交付 · SHIP | 纯 CSS/SVG 的「24 GATES」表盘 | 9 项自动验收 · 24 道交付门禁 · 独立审计 |

页面底部标注：**3D 场景为介绍用概念视觉**；真实工作流仍是 HTML5 / Cocos Creator 3.8 游戏 + 星夜工作台。

## DSH 接入

1. **详情图**：`locale/*.json` 的 `meta.detail` → `docs/DETAIL.zh.md` / `DETAIL.en.md`（仍只有一行图片）；图片为 `docs/preview3d.zh.webp` / `preview3d.en.webp`（1280×720 3D 封面，中英两版，~114 KB；由 `cover.html` 叠加标题与制作流程制成）。
2. **标题旁徽标**：`client.js` 注册 `plugins.detail.badge`（`Intro3DBadge`）→ 显示「▶ 3D 实机演示」小药丸，点击平滑滚动到下方 3D 区块。
3. **实时演示区块**：`client.js` 注册 `plugins.detail.section`（`Intro3DSection`）→ 自定义 React 区块：`INTERACTIVE · 3D SHOWCASE` 标题、16:9 iframe（`<hub>/intro3d/?lang=zh|en`）、制作阶段提示、六张卡片、交付表盘、脚注。
4. **iframe 页面**：`engine/studio/hub.mjs` 新增本机回环静态路由 `GET /intro3d/*` → `engine/studio/intro3d/{index.html,app.js,stills/*.webp,cover.html}`。不经过任何外网。
5. **`package.json` `dsh.client.inject`** 增加 `@deepseek-ai/dsh-client-ui-plugin-manager`（提供 `plugins.detail.*` 槽位）。
6. **版本**：v2.3.1。DSH 的详情缓存 key 是 `bundleDetailKey(name, version, language)`；改 detail 图片路径或文案后，**必须**同时改版本号（或换图片文件名）才能让插件页读到新内容（见 `bundle-detail.ts` / `detail-store.ts`）。

> `meta.description` 已改为围绕 3D 演示 + 六工序叙述，并明确「3D 为介绍用概念视觉；引擎当前产出 HTML5 / Cocos 3.8 游戏」；同时保留 AI 模型/本机回环/只改所选工程等边界说明。

## 文件

| 路径 | 说明 |
|---|---|
| `engine/studio/intro3d/scene.js` | **3D 源码**（~1080 行）：场景/材质/Shader/粒子/后处理/阶段切换/相机运动 |
| `engine/studio/intro3d/app.js` | esbuild 打包产物（~627 KB，Three.js 0.187 + scene.js） |
| `engine/studio/intro3d/index.html` | 实时演示页：HUD、四阶段按钮、中英 i18n（`?lang=en`）、`?shot` / `?still` 模式 |
| `engine/studio/intro3d/cover.html` | 1280×720 插件详情封面：`stills/step-01-concept.webp` + 标题/流程条（中英两版） |
| `engine/studio/intro3d/stills/*.webp` | 六张卡片图（1280×720；step-05 为中英双语两版） |
| `engine/studio/intro3d/tools/build.sh` | 从 `scene.js` 重建 `app.js`（首次会 `npm install --no-save three@0.187.0 esbuild@0.25.0`） |
| `engine/studio/intro3d/tools/capture.mjs` | CDP 无头 Chrome 截图工具（软件 WebGL）：用于生成 stills / 双覆盖图 / 复验 |
| `engine/studio/intro3d/README.md` | 工程侧说明（构建 / 截帧命令 / 坑） |
| `docs/DETAIL.*.md` | 插件详情一行图片文档（alt 已更新为 3D 内容） |
| `docs/preview3d.*.webp` | 3D 封面（1280×720，~114 KB） |
| `docs/poster/`（已删除） | v2.3.0 的 2D「一图看懂」主视觉与生成器（被本轮 3D 演示取代，已随 v2.3.1 清理） |

## 重建 / 截帧（可复现）

```bash
cd engine/studio/intro3d
tools/build.sh                       # scene.js → app.js（Three.js + esbuild 仅构建时使用）

# 无 HUD 的干净图（卡片 01–04）：
node tools/capture.mjs "file://$PWD/index.html?shot=1&t=2.2&stage=final"     /tmp/clean-final.png 1280 720 5000
node tools/capture.mjs "file://$PWD/index.html?shot=1&t=2.2&stage=blockout"  /tmp/clean-blockout.png 1280 720 5000
node tools/capture.mjs "file://$PWD/index.html?shot=1&t=2.2&stage=wireframe" /tmp/clean-wireframe.png 1280 720 5000
node tools/capture.mjs "file://$PWD/index.html?shot=1&t=2.2&stage=lighting"  /tmp/clean-lighting.png 1280 720 5000

# HUD 成片（卡片 05）：900×506 @2x → 1800×1012
node tools/capture.mjs "file://$PWD/index.html?still=1&t=2.2&lang=zh" /tmp/hud-final-2x.png 900 506 5000 2
node tools/capture.mjs "file://$PWD/index.html?still=1&t=2.2&lang=en" /tmp/hud-final-en-2x.png 900 506 5000 2

# 封面：1280×720 → docs/preview3d.{zh,en}.webp
node tools/capture.mjs "file://$PWD/cover.html?lang=zh" /tmp/cover-zh.png 1280 720 3000
node tools/capture.mjs "file://$PWD/cover.html?lang=en" /tmp/cover-en.png 1280 720 3000
# 用 PIL 把 clean-* / hud-* 缩到 1280×720，再 cwebp -q 88 → stills/*.webp；cwebp -q 90 → docs/preview3d.*.webp
```

> `tools/capture.mjs` 使用 `--enable-unsafe-swiftshader --use-angle=swiftshader`（软件 WebGL），所以一张 1280×720 在无 GPU 的 headless 里约需数十秒；真实 DSH 窗口用硬件 WebGL，实测 **~108–145 FPS**。

## 验证（2026-12-15，v2.3.1）

- DSH 插件页（深色）实拍：`evidence/v2.3/plugin-intro-3d/01-cover-desc-badge.jpg`（v2.3.1、3D 封面、3 行新描述、标题旁「▶ 3D 实机演示」）。
- 实时区块：`02-live-3d-demo.jpg`（16:9 iframe，实时帧率 131 FPS / WebGL 2）；`03-making-of-six-steps.jpg`（六张卡）；`04-blockout-stage.jpg`（在 iframe 右侧点「01 白模」后切到白模 + 描述同步）。
- 交互实测：点击阶段按钮 → iframe 内画面实时切换（blockout 截图）；切回成片。鼠标视差在 iframe 内生效（由 `pointermove` 驱动）。
- 英语/浅色实拍见 `evidence/v2.3/plugin-intro-3d/05..07*.jpg` 与 `evidence/v2.3/README.md`。
- 浏览器 console 只有 Three.js Clock 弃用提示与软件 WebGL 的 framebuffer 提示（SwiftShader 头less 才有）；DSH 里运行 FPS 正常，无阻断错误。

## 已知限制

- 3D 演示是**介绍用概念**，不是引擎真实 3D 能力；描述/脚注已注明。后续若真做 3D 生成，应替换本页的承诺与 `meta.description`。
- `场景` 使用大量实时 PBR/反射/Bloom/GodRays，要求 WebGL2；在无 GPU 环境可能很慢（本机硬件 WebGL 流畅）。`<iframe>` 在插件页滚动到视口外时仍继续渲染（方便演示，但会占少量 GPU）。
- DSH 的 detail doc 缓存按 `(name, version, language)`：以后只改介绍内容时，请 bump patch 版本或换图片文件名（我们这次从 2.3.0 → 2.3.1）。
- 六张卡片图是 1280×720 WebP（每张 37–155 KB），`docs/preview3d.*.webp` 114–118 KB；`package.json.files` 已含 `engine`，无需额外改动。
