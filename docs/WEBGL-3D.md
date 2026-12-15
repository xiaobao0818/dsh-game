# WebGL 3D 直接开发（v2.5）

> 目标：让「用代码直接写游戏」也能做出真 3D 画面——不引 Three.js、不打包模型/贴图、不加外部请求，单个 HTML 双击即玩。
> 本引擎 v2.5 新增 **零依赖 WebGL2 渲染器** + **3D 游戏壳层** + **3 个 3D 玩法基因**，并保持原有的自检/机器人/门禁/工作台/选区修改/视频审片全链路。

## 1. 一览

| 能力 | 实现 | 文件 |
|---|---|---|
| 零依赖 WebGL2 渲染器 | 透视相机、平行光 + 环境光 + 雾、1024² 阴影贴图（4-tap PCF + 半影）、渐变天空 + 太阳辉光、加色点粒子（星尘/光晕/拖尾）、程序化几何 | `engine/base/js/gl3d.js` |
| 3D 游戏壳层 | `GLApp extends App`：用独立 WebGL 画布渲染 3D，再 `drawImage` 到主 Canvas2D，叠标题 / HUD / 暂停 / 结算；沿用 App 的存档、输入、音频、按钮命中、`window.__game` 调试 API | `engine/base/js/glapp.js` |
| 3D 基因（3 个） | `runner3d` 星轨跑酷、`ring3d` 星环飞行、`stack3d` 叠叠高 | `engine/lib/genre-*3d.mjs`、`engine/rules/*3d.js` |
| 2D 新基因 | `brick` 弹球打砖块（竖屏 15 关） | `engine/lib/genre-brick.mjs`、`engine/rules/brick.js` |
| 新题材（4 套） | 水墨山河 `ink`、樱夜和风 `sakura`、蒸汽朋克 `steampunk`、极光雪原 `aurora`（共 14 套） | `engine/lib/themes.mjs` |
| 自检支持 | 无头 Chrome 开启 `--enable-unsafe-swiftshader`，3D 页面在 SwiftShader 下也能跑 60fps；无头环境自动用 0.5× 3D 内部分辨率 | `engine/tools/headless.mjs`、`glapp.js` |
| 引擎边界 | 3D 基因仅 HTML5 / WebGL2；Godot/Cocos 原生 3D 在路线图中（非 html 引擎会返回 `E_ENGINE_GENRE`） | `engine/lib/forge.mjs` |

## 2. 架构：3D 画面 + 2D UI 分层

```
index.html → js/main.js
   │  CONTENT.dimension === '3d' / renderer === 'webgl' ?
   ├─ 否 → App（Canvas2D 原样，2D 基因不受影响）
   └─ 是 → GLApp extends App
            ├─ 离屏 WebGL2 画布（默认 0.82× 设计分辨率；无头环境 0.5×）
            │    └─ 规则层 rule.draw3D(gl, app) / 模块 title3D(gl, app, t)
            │         └─ gl.frame({cam, sky, light, fog, shadow}, () => { gl.draw(mesh, model); gl.point(...) })
            ├─ drawImage(glCanvas → 主 2D 画布) → 之后叠 2D 标题 / HUD / 暂停 / 结算
            └─ App 的存档、输入、音频、按钮命中、fastForward、debug 全部复用
```

- **为什么用离屏 WebGL 画布**：`App` 的 2D 壳层（标题、选关、设置、暂停、结算、toast、按钮命中、`window.__game` 诊断）已经非常稳定，而且所有自检/机器人流程都依赖它。3D 只负责「世界」，2D 负责「界面」，两边零冲突。
- **单文件构建**：`tools/build-single.mjs` 会把 `gl3d.js`、`glapp.js` 与规则内联；无外部脚本/贴图/字体，仍满足 `singlefile` 零外链检查。
- **性能自适应**：`navigator.webdriver`（无头自动化）或小视口时 3D 内部 0.5×，真实浏览器 0.82×；3D 画布尺寸与 2D 设计分辨率解耦，HUD 仍按 dpr 清晰绘制。阴影 1024²、4-tap PCF、远处物体按距离裁剪、静态世界合并成 1 个 draw call。

## 3. GL3D 渲染器 API（`engine/base/js/gl3d.js`）

```js
import { MeshBuilder, M4, parseColor, mixColor, shade } from '../gl3d.js';

// 1) 建网格（所有顶点合并进一个 buffer → 一次 draw call）
const mb = new MeshBuilder();
mb.box(0, 0.5, 0, 1.2, 1, 1.2, '#ffd76a');            // 中心 + 尺寸
mb.cylinder(0, 0, 0, 0.4, 0.2, 3, 8, '#5ce1ff');       // 底半径/顶半径/高/段数
mb.cone(x, y, z, r, h, 6, color);                      // 圆锥
mb.sphere(x, y, z, r, color, { seg: 12, rings: 8, sy: 1 });
mb.torus(x, y, z, R, r, color, { seg: 32, tube: 8, rotX: 0 });  // 默认 XY 平面、轴 Z（穿环）
mb.octa(x, y, z, r, color, { sy: 1.6 });               // 八面体：水晶/金币/星核
mb.quad(p0, p1, p2, p3, color) / mb.tri(p0, p1, p2, color);
// 颜色可传 #rgb / #rrggbb / rgb()/rgba() / [r,g,b]；o.em 是自发光 0..1
const mesh = gl.upload(mb);

// 2) 画一帧（阴影 pass → 天空 → 主几何 → 点粒子，回调会调用两次：0=阴影 1=主）
gl.frame({
  cam: { eye: [0, 3.4, 7], target: [0, 1, -12], fov: 62, near: 0.2, far: 230 },
  sky: { top: '#071024', bottom: '#16243c', glow: '#5ce1ff', sunColor: '#ffe9a8', sunPos: [0.72, 0.64] },
  light: { dir: [0.35, 0.86, 0.46], color: [1.28, 1.18, 1.05], ambient: [0.56, 0.6, 0.74] },
  fog: { color: '#0b1020', density: 0.0105 },
  shadow: { focus: [0, 0, -20], range: 20 },       // 或 false 关闭
}, () => {
  gl.draw(worldMesh);                               // 静态世界：1 次 draw
  gl.draw(playerMesh, M4.mulAll(M4.translate(x, y, z), M4.rotZ(lean)));
  gl.point(x, y, z, '#ffd76a', 18, 0.7);            // 加色点粒子：发光/星尘/拖尾
});
```

要点：
- **阴影**：`shadow.focus` 附近的 `range` 正交盒（1024² 深度贴图），光方向 = `light.dir`；`gl.frame` 会自动先跑一遍深度 pass（同一回调在 shadow 模式只写深度），无需二次编写绘制。`shadow:false` 可关。
- **雾**：`fog.density`（指数平方）；远处山体/建筑自然淡出。
- **点粒子**：`gl.point(x,y,z,color,size,alpha)`，在 `end` 自动按 `uScale = (h/720)*7.5` 做距离衰减，使用 additive blending；适合光晕、星尘、速度线、拖尾。
- **矩阵**（`M4`）：`translate / scale / rotX / rotY / rotZ / mul / mulAll / lookAt / perspective / ortho`；默认右手系、前方 `-Z`。
- **主题配色**：3D 规则内用 `palOf(theme)` 把 `theme.palette` 混成 3D 可读的 `sky/road/ground/accent/hero/...`（3D 需要比 2D 更亮一点的材质和更强的环境光；各基因自行做同色系调整）。

## 4. 壳层 `GLApp` 与规则契约

规则（`engine/rules/<genre>.js`）在 3D 档需导出：
- `createRule(svc)`：与 2D 规则完全同接口（`init/update/pointer/bot/result/debug/status`），外加：
  - `rule.draw3D(gl, app)`：绘制当前关卡世界。内部调用 `gl.frame(...)`；`gl` 是共享的 `GL3D` 实例，`app` 可取 `content/theme/W/H/save/sceneT/...`。
  - `rule.drawHUD(ctx, t)`：2D HUD（可选）。
- `title3D(gl, app, t)`：标题页 3D 场景（可选；`main.js` 把它作为 `opts.title3D` 传给 `GLApp`，规则模块里 `export function title3D`）。
- `GLApp` 提供：`drawTitle3D(ctx)`（标题 + 按钮，沿用 App 的 `mkButton`）、`drawPlay3D(ctx)`（开场横幅 + `rule.drawHUD` + 暂停按钮）。暂停/结算/选关/设置/玩法页复用 `App` 的 2D 实现；`drawResult` 通过 `drawBg` no-op 让 3D 画面保留在背后。
- 仍然暴露 `window.__game`：`scene / levelId / status / fps / buttons / rule.debug() / fastForward() / onDown() / onUp() / setAuto()` 全部可被 `game_check`、`game_preview`、`game_video`、选区补丁复用。

## 5. 三个 3D 基因

### 5.1 `runner3d` · 3D 星轨跑酷（横屏 1280×720 · 默认 10 关）
- **玩法**：三车道自动前进；随机「矮路障（可跳）」与「星柱（只能躲）」；能量 3–4 格，撞到掉 1 格并短暂减速；收集金币；在能量耗尽前冲过终点距离。
- **操作**：`←/→` 或 `A/D` 变道，`↑/空格` 跳跃；触屏点左/右 1/3 变道，点中间跳跃。
- **关卡**：`goalDistance` 250→720m，`baseSpeed` 12.6→20，`spawnGap` 21→13.8，`hp`、金币价值递进；生成器按 `content.slug + level.id` 确定性生成轨道（跨机器/仿真一致）。
- **3D 场景**：霓虹/主题色公路、车道虚线、路肩发光条、路缘小灯、拱门、灯柱、远山/水晶、终点光环门；玩家小艇带引擎光、拖尾、速度线；金币旋转 + 发光点；碰撞粒子；屏幕震动；**实时阴影**。标题页为环绕镜头的 3D 展示（玩家 + 金币 + 路障 + 拱门）。
- **bot**：提前看 0.9×速度+4.5m；对 block 选「当前到威胁后 2.4m 内无 block」的安全车道（优先干净/有金币/少 barrier），计划锁避免抖；对 barrier 在合适窗口起跳；无威胁时低频吃金币。**10/10 关通关（实跑 0–2 次碰撞）**，不操作 0 通关。
- 关键文件：`engine/lib/genre-runner3d.mjs`、`engine/rules/runner3d.js`；样例 `examples/07-webgl-runner`（《星轨快跑》· 赛博朋克）。
- `defs`：`laneWidth 2.15 / jumpVy 7.15 / gravity 17.5 / barrierClear 0.82`；关卡参数 `goalDistance/baseSpeed/spawnGap/hp/coinValue`。

### 5.2 `ring3d` · 3D 星环飞行（横屏 · 默认 10 关）
- **玩法**：星梭自动向前，拖动/方向键操控；穿环心得分并叠连击，环外算 miss；时限内穿过 **need** 个环（`ringCount = need + 2` 多给 2 次机会）；清完所有环/时间到则结算。
- **操作**：鼠标/手指拖动（或按下）→ 星梭飞向指尖位置；`←/→/↑/↓`、`WASD` 微调；`Esc/P` 暂停。
- **关卡**：`need` 6→13，`spacing` 15.5→18.7，`speed` 13.6→17.4，`timeLimit` 自动随环数/速度计算；`radius` 1.95→1.61；环位由 `content.slug + level.id + level.seed` 确定性生成。
- **3D 场景**：渐层星空 + 大行星 + 行星环、云海/星原、浮空水晶与石峰、起点引路柱；**torus 星环**（主环 + 外圈 + 4 个菱形标记 + 边缘发光点），穿过后变色（成功绿 / miss 红），穿环粒子；星梭 + 尾迹 + 引擎光；加色星尘。
- **bot**：目标 = 下一个未处理环心 (x,y)；`tx/ty` 平滑跟随，5.4/s 收敛；10/10 关通关，miss 0 → 3 星。
- 关键文件：`engine/lib/genre-ring3d.mjs`、`engine/rules/ring3d.js`；样例 `examples/08-webgl-ring`（《极光穿环》· 极光雪原）。

### 5.3 `stack3d` · 3D 叠叠高（横屏 · 默认 10 关）
- **玩法**：塔顶方块左右摆动，对齐时放下。偏移 `< 0.22` = **完美**（不缩边、连击加分）；否则新宽度 = 旧宽 − |偏移|；偏移过大导致宽度 `< 0.16` 就掉落失败；叠满 `target` 层通关（7→15）。
- **操作**：点击屏幕 / 空格 / 回车 放下；`Esc/P` 暂停。
- **关卡**：`target` 7→15、`baseWidth` 2.55→2.1、`amplitude` 1.9→2.45、`speed` 1.22→2.4 rad/s、`perfect` 0.22、`minOverlap` 0.16。
- **3D 场景**：圆形基座 + 双环金边、灯柱、远山、月球/行星环；**彩色方块塔**（8 色循环、每块有投影）；移动方块 + 顶光；完美瞬间金色光环与粒子；掉落方块旋转坠落；塔越高镜头越拉远（`dist = 6.2 + towerH*0.32`）。
- **bot**：等移动方块进入中心 ±0.135 时落下方块（`blockT<0.08` 时不抢）；绝大多数完美；10/10 关通关、3 星。
- 关键文件：`engine/lib/genre-stack3d.mjs`、`engine/rules/stack3d.js`；样例 `examples/09-webgl-stack`（《樱夜叠高》· 樱夜和风）。

## 6. 另一个 2D 新基因：`brick` 弹球打砖块
- 竖屏 720×1280，15 关；挡板拖动/键盘；点击/空格发球；3 条命；砖块从 3 行涨到 7 行，第 5 关起出现 2 血金砖；球速 385→540，挡板 138→100。
- 细节：挡板碰撞按落点改反弹角（最大 ±1.02 rad），并强制至少 0.24×速度的横向分量（防「垂直死球」）；7 秒没碰砖会轻微改角防卡死；边缘/顶墙反弹；砖块 AABB 碰撞按较浅轴反弹；粒子/轨迹/震动/连击/首屏提示；bot 以挡板偏侧接球主动打斜线，15/15 通关（最长单关 222.5s，在 600s 自检上限内）。
- 文件：`engine/lib/genre-brick.mjs`、`engine/rules/brick.js`；样例 `examples/10-steam-brick`（《齿轮砖阵》· 蒸汽朋克）。

## 7. 4 套新题材 + 3D 主题适配
| id | 名称 | 气质 | 适合 |
|---|---|---|---|
| `ink` | 水墨山河 | 宣纸底色、朱砂印、石青 | 国风/仙侠的 merge、runner3d、stack3d |
| `sakura` | 樱夜和风 | 夜幕粉樱 + 暖金 | ring3d、stack3d、hook |
| `steampunk` | 蒸汽朋克 | 黄铜 + 铜锈 + 齿轮 | brick、horde、merge |
| `aurora` | 极光雪原 | 深蓝极光青 + 紫罗兰 | ring3d、runner3d、survivor |

主题由 `engine/lib/themes.mjs` 的 14 套统一提供 `palette + music + vocab`；`parseBrief` 仍按关键词匹配。3D 基因的 `palOf(theme)` 会以主题色为基底混出 sky/road/ground/stone/neon；不写死题材。

## 8. 复现 / 验证

```bash
# 生成 3D 样例（已入库 examples/07..09；brick 在 10）
node engine/forge.mjs plan --brief "做一个3D跑酷游戏，10关横屏，赛博朋克"
node engine/forge.mjs forge --brief "做一个3D跑酷游戏，10关横屏，赛博朋克" \
  --dir examples/07-webgl-runner --genre runner3d --theme cyber --levels 10 --orientation landscape --title 星轨快跑 --check
node engine/forge.mjs check --dir examples/07-webgl-runner
node engine/forge.mjs genres   # 10 个基因，含 dimension/renderer/htmlOnly
```

**已实测（本机 macOS · 2026-12-15）**：
- `runner3d` 样例 10 关：data/sim/singlefile/browser 全 pass；`wins 10/10`、`idle 0/10`；单文件 140.7 KB；无头 Chrome fps 60（shadows on）。
- `ring3d` 样例 10 关：pass；bot 10/10、idle 0；单文件约 130 KB；fps 60。
- `stack3d` 样例 10 关：pass；bot 10/10、idle 0；fps 60。
- `brick` 样例 15 关：pass；bot 15/15、idle 0；最长单关 222.5s；浏览器 fps 60。
- 标题截图、自动演示截图、工作台「AI 引导 2.0」实拍与完整验收记录见 [`evidence/v2.5/README.md`](../evidence/v2.5/README.md)。
- 回归：`examples/07` 的 `game_check` 重跑通过；原有 6 个 2D 基因文件未改规则逻辑、App 仅在 `uiInventory` 增加 `render/dimension` 字段；`game_plan` 对旧 6 基因仍返回 `engineOptions`/`engineGenreSupport`（见 `CHANGELOG v2.5.0`）。

## 9. 边界（如实记录）
- **仅 HTML5**：3D 基因目前只支持 `engine=html`（WebGL2）。`engine=cocos|godot` 会返回 `E_ENGINE_GENRE` 并说明边界；Godot/Cocos 原生 3D 运行时尚未实现（路线图）。
- 需要 **WebGL2**（Chrome/Edge/Safari 15+/Firefox 支持）；无 WebGL2 时 `GLApp` 显示 2D 兜底提示而不是崩溃。无头 Chrome 需 `--enable-unsafe-swiftshader`（`headless.mjs` 已默认加；不要同时加 `--use-angle=swiftshader`，会把 2D 也拖到 ~12fps）。
- 3D 无外部模型/贴图/字体依赖：全部程序化几何 + 顶点色 + 光照/emissive；没有 PBR 贴图、骨骼动画、后处理 Bloom（发光靠自发光 + 加色粒子视觉近似），这是「保持单文件零外链 + 低门槛」的取舍。
- 阴影仅一盏平行光 + 1024² 正交阴影；3D 内部分辨率 0.82×（无头 0.5×）；真机 iOS/Android 未实测（以桌面 Chrome/无头 Chrome 为准）。
- 3D 标题/结算界面沿用 2D 设计（不随 3D 镜头缩放）；横屏 1280×720 为默认；`runner3d/ring3d/stack3d` 未适配竖屏（可在 `--orientation portrait` 下运行，但镜头构图未针对竖屏调）。
- `game_check` 的 HTML 检查只截「开始时」一张图；动起来的手感请看 `game_video` 录屏 / `evidence/v2.5/shots/*-play.png`（自动演示）。

## 10. 自己加一个 3D 基因（最少 4 步）
1. 写内容生成器 `engine/lib/genre-<id>.mjs`：导出 `meta`（含 `dimension:'3d', renderer:'webgl'`）与 `buildContent({theme,title,...,levelCount,seed})`（→ levels + help + defs）；在 `engine/lib/genres.mjs` 的 `GENRE_META` 加一条（`htmlOnly:true`）。
2. 写规则 `engine/rules/<id>.js`：`createRule(svc)` 实现 `init/update/pointer/bot/result/debug`；加 `draw3D(gl, app)`（`gl.frame + gl.draw + gl.point`）与 `drawHUD(ctx,t)`；加 `export function title3D(gl, app, t)`。
3. `node engine/forge.mjs forge --brief "...<id>..." --genre <id> --theme <theme> --dir /tmp/try --check`：先跑 sim 确认 bot 全通关 + 摆烂 0，再看浏览器截图与 fps。
4. 证据：`shots/*.png` + `check-report.json`；按需更新 `docs/WEBGL-3D.md` 与 `evidence/`。

参考实现：`runner3d`（3 车道 + 跳 + 碰撞）、`ring3d`（自由移动 + 穿环）、`stack3d`（精度叠放）覆盖了三种常见的 3D 玩法结构；把 `gl.frame` 的 `cam/sky/light/fog/shadow` 换成你的镜头与配色即可复用整套壳层与自检链。
