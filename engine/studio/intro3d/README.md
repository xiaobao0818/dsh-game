# intro3d · 星陨之门 3D 介绍演示

DSH 插件详情页（小宝游戏引擎 → 介绍）内嵌的 3D 概念演示：**Three.js 0.187 + 自定义 GLSL + 程序化 Canvas 天空 + EffectComposer**，
可切 4 个制作阶段（白模 / 线框 / 灯光 / 成片），是 `docs/3D-SHOWCASE.md` 的源码目录。

| 文件 | 作用 |
|---|---|
| `scene.js` | 场景源码（约 1080 行）：天空贴图、镜面海 Reflector、星门 portal shader、碑塔/栈道/碎岛/主角、粒子、GodRays、Bloom、Grade、setStage()、镜头运动、`window.__XB3D` |
| `app.js` | esbuild 打包（~627 KB，已含 Three.js；无外网请求） |
| `index.html` | 实时演示页面：HUD、制作阶段面板、中英 i18n（`?lang=en`）；`?shot=1`（无 HUD 静帧）、`?still=1`（带 HUD 确定性帧）、`?t=2.2` |
| `cover.html` | 1280×720 详情封面（`stills/step-01-concept.webp` + 标题/流程条）；`?lang=en` 英文版 |
| `stills/` | 六道工序卡片图（1280×720 WebP；step-05-final 中/英各一份） |
| `tools/build.sh` | `scene.js → app.js`（首次自动 npm install --no-save three@0.187.0 esbuild@0.25.0） |
| `tools/capture.mjs` | CDP 无头 Chrome 截图（SwiftShader 软件 WebGL；1280×720 一张较慢，DSH 硬件 WebGL 实测 100+ FPS） |

## URL 约定

- 正常（DSH iframe）：`/intro3d/?lang=zh` 或 `?lang=en`（`hub.mjs` 的 `/intro3d/*` 静态路由 → 本目录）
- 截图：`?shot=1&t=2.2&stage=final|lighting|wireframe|blockout`（无 HUD；用于 01–04 卡片）
- HUD：`?still=1&t=2.2&lang=zh|en`（900×506 @2x → 1800×1012，用于 05 卡片）
- 封面：`cover.html?lang=zh|en` @1280×720

## 重新生成

见 `docs/3D-SHOWCASE.md` 的「重建 / 截帧」一节；或：

```bash
cd engine/studio/intro3d
tools/build.sh
node tools/capture.mjs "file://$PWD/index.html?shot=1&t=2.2&stage=blockout" /tmp/blockout.png 1280 720 5000
```

截图后用 PIL 缩到 1280×720 + `cwebp -q 88` 写进 `stills/`；封面用 `cwebp -q 90` 写入 `docs/preview3d.{zh,en}.webp`。

## 注意

- 这是**介绍页概念视觉**，不是引擎能力声明；`docs/3D-SHOWCASE.md` 与正文有说明。
- DSH 详情缓存 key 是 `(name, version, language)`；只改介绍内容也要 bump 版本或换图片文件名，否则插件页仍读旧缓存（本页 v2.3.1 就是因此从 2.3.0 bump 到 2.3.1 的）。
- `hub.mjs` 的 `/intro3d` 静态路由只服务本机回环；不要放敏感文件。
- DSH console 在 SwiftShader/部分 headless 下会提示 `GL_INVALID_FRAMEBUFFER_OPERATION`（首帧尺寸未定），不影响 DSH 中运行；若要清理可在 `resize()` 里对 w/h < 2 提前返回。
