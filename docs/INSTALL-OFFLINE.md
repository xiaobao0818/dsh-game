# 小宝游戏引擎 v4.0.0 · 离线安装（不需要 GitHub）

v4 可按资料创作独立玩法。安装不联网，使用自动设计功能需要可调用的模型。详见随包 `docs/ORIGINAL-GAMES.md`。首次使用请打开游戏预览的“更多 → 关卡编辑器”。本次未在实际 DSH 桌面端执行卸载重装。

这个文件夹就是一个完整的 DSH 插件包：**不访问 GitHub、无需 npm 安装运行依赖、无需本机编译**。
解压后约 **26 MB**，里面已经带齐运行所需的 HTML5 / WebGL 3D 引擎、Cocos 3.8 / Godot 4.8 生成器、AI 引导、星夜工作台前端、技能、文档与图标。

> 离线包按 `package.json` 的 `files` 打包，同时包含安装说明和更新记录。仓库里的 `examples/`、`samples/`、`evidence/`（示例工程和验收证据，约 2 GB）没有放进包里，不影响安装与使用；想看完整仓库可访问 https://github.com/xiaobao0818/dsh-game 。

---

## 0. 先确认

| 项 | 要求 |
|---|---|
| DSH | 早期版本在 **DSH 0.3.0-rc.2（macOS）** 实测过。v4 使用模拟宿主和本地工作台服务验证。建议对方装同版本或更新版本的 DSH 桌面版 / Web 版。 |
| 系统 | macOS / Windows / Linux 均可（插件是不带原生二进制的 ESM + 静态资源）；v4 在 macOS 完成自动化验收，未实测 Windows 与 Linux。 |
| 磁盘 | 解压后约 26 MB；再留一些空间放游戏工程（每个约 1–5 MB）。 |
| 浏览器 | 推荐装 Google Chrome：`game_check` 的浏览器自检、截图需要 Chrome（没有 Chrome 时可把 `browser` 设为 `false`，但浏览器验收会缺失）。 |
| 原生引擎（可选） | 只有做 Godot 4.8 / Cocos Creator 3.8 工程才需要装它们；只做 HTML5 游戏不需要。 |
| 模型（可选） | 从自由描述自主创作游戏、AI 评审和引导需要可用模型。内置玩法、已有独立程序和明确的资源转换说明可离线编译。 |

---

## 1. 解压，记住文件夹路径

把 `dsh-xiaobao-game-engine-4.0.0-offline.zip`（或 `.tar.gz`）解压到任意**可写**目录，会得到一个文件夹 `dsh-xiaobao-game-engine/`。

> **要整个文件夹**，不要只复制其中某个文件；文件夹内应能直接看到 `package.json`、`index.js`、`client.js`、`cordis.patch.yml`、`engine/`、`locale/`、`icon.svg` 等。

> ⚠️ **解压到固定位置，装完不要删除、移动或改名这个文件夹。** DSH 安装本地目录时会用 `link:` 链接指向该文件夹（不是复制一份）；原文件夹被移走/删掉，插件就会失效。
> 推荐放在 `~/dsh-plugins/`（macOS/Linux）或 `D:\dsh-plugins\`（Windows）这类不会被清理的位置，而不是临时下载目录。

然后复制这个文件夹的**绝对路径**：

- macOS 示例：`/Users/你的用户名/Downloads/dsh-xiaobao-game-engine`
  - 在 Finder 里右键文件夹 → 按住 ⌥ Option → 拷贝「…」为路径名。
- Windows 示例：`D:\dsh-plugins\dsh-xiaobao-game-engine`
  - 在资源管理器地址栏复制；在 DSH 输入框里写 `D:/dsh-plugins/dsh-xiaobao-game-engine` 也可以。
- Linux 示例：`/home/你的用户名/dsh-xiaobao-game-engine`

如果解压后多套了一层（例如 `.../dsh-xiaobao-game-engine-4.0.0/dsh-xiaobao-game-engine/`），**请用里面真正有 `package.json` 的那一层路径**。

---

## 2. 在 DSH 里安装（推荐 · 全程图形界面）

1. 打开 DSH → 左侧栏 **插件**。
2. 点右上角 **「+ 添加插件」**，会弹出「添加插件」面板（说明文字是「输入插件的包名、GitHub 仓库地址或本地目录路径」）。
3. 在输入框里**粘贴刚才的文件夹绝对路径**（不是 zip 的路径）。
4. 点 **「安装」**。DSH 会在后台调 pnpm 处理本地目录（本机实测几十秒~2 分钟；如果 profile 里还有别的 GitHub 插件，它可能会顺便重新拉取/构建它们，请耐心等完成）。离线包自身没有第三方依赖。
5. 在「已安装插件」里看到 **小宝游戏引擎 v4.0.0**（图标是星核小宝），并把它的**启用开关打开**。
6. 按 **⌘R（macOS）/ Ctrl+R（Windows）** 重载界面；如果「游戏」入口还没出现，**完全退出 DSH 再重开**。
7. 验证成功：
   - 插件详情页显示「小宝游戏引擎 v4.0.0」+ 星核小宝图标；
   - 顶栏出现 **「游戏」** 入口（打开星夜工作台：预览 / 选区修改 / AI 引导 / 视频）；
   - 在对话里发 `/xb-game info`，或让 Agent 调 `game_genres` → 能看到 **10 个玩法基因**（7 个 2D + 3 个 3D）；
   - 说一句：`用小宝游戏引擎做一个 3D 跑酷游戏，10 关横屏，赛博朋克` → 应返回 `ok: true`，生成 `examples/` 外的工程并跑完 `game_check`。

### 也可以让 Agent 代装（需 Full access / 批准）

在对话里直接说：

> 请帮我安装本地插件：`plugin_manager action=install_bundle target=/Users/你的用户名/Downloads/dsh-xiaobao-game-engine`

或给 Agent 这条指令：

```
plugin_manager { action: "install_bundle", target: "<解压后的绝对路径>/dsh-xiaobao-game-engine" }
```

> ⚠️ 本地目录路径必须是 **DSH 所在的那台机器（或远程 DSH 主机）** 能读到的路径；  
> 如果 DSH 跑在远程服务器上，只把插件文件夹放到你本机是不够的。

---

## 3. 第一次使用

- 直接对话：`用小宝游戏引擎做一个 3D 星环飞行游戏，10 关横屏，极光雪原`
- 或 `/xb-game` 命令（`info` / `status` / `review [focus]` / `video [seconds]` / `preview`）
- 顶栏点 **「游戏」** 打开星夜工作台：
  - 实时预览、选区 AI 直接改、AI 开发引导 2.0（7 步路线 / 6 维体检 / 现在最值得做的一件事）、演示视频与 AI 审片
- 生成位置：`game_forge` 默认写到当前工作区下的目录（建议给一个英文/拼音目录，如 `games/my-game`）。

---

## 4. 包里有什么 / 没什么

**有（即可运行所需）**：

```
dsh-xiaobao-game-engine/
  INSTALL.md            ← 你正在看的文件
  README.md             ← 仓库说明，部分示例和证据链接需联网访问 GitHub
  CHANGELOG.md          ← 版本记录
  package.json          ← 插件清单（version 4.0.0，无 dependencies）
  index.js              ← Host 入口（11 个模型工具 + /xb-game）
  client.js             ← DSH 客户端插件：星夜工作台（游戏预览 / AI 引导 / 视频 / 选区修改）
  cordis.patch.yml      ← DSH bundle patch
  icon.svg              ← 品牌图标：星核小宝（卷毛星云 × 灵感星 × 星环 × 星核 × 条纹毛衣）
  engine/               ← 引擎全部：base(HTML5/WebGL2) · rules · lib(原创程序、11 个内置玩法、14 套题材) · studio(AI 引导/工作台) · godot fonts · tools …
  skills/               ← xiaobao-game-engine skill（Agent 用）
  docs/                 ← 使用与设计文档（WEBGL-3D / AI-GUIDE-2 / PREVIEW / GATES…）
  locale/               ← 中英文标题/描述
```

**没有**：`examples/`（10 个样例工程）、`samples/`（Cocos/Godot 样例）、`evidence/`（验收截图/记录）——这些只是仓库里的样例与证据，不影响安装；全部在 GitHub 仓库里。也没有 `node_modules`（运行时依赖已随包提供，由 DSH 的插件安装器直接链接/安装这个本地目录）。

**不会联系 GitHub**：插件运行时没有 GitHub 访问；自动创作会向 Harness 配置的模型提交提取的资料。命令行仅在使用 --ai 时调用指定的模型服务。

---

## 5. 常见问题

| 现象 | 处理 |
|---|---|
| 输入路径后安装失败/找不到包 | 路径要到**含 `package.json` 的那层**；用绝对路径；Windows 把 `\` 写成 `/` 或复制地址栏路径；确认文件夹不是只读。 |
| 提示 `already-installed`（已安装） | 之前装过同名包。先到「已安装插件」卸载旧的「小宝游戏引擎」（或插件页里的卸载按钮），再按本节重新安装新文件夹；不要同时装两份。 |
| 安装后过一阵又失效/找不到模块 | 你把解压出来的 `dsh-xiaobao-game-engine/` 文件夹删除/移动/改名了。DSH 是链接到该文件夹的：放回原位，或卸载后重新解压到固定位置再安装。 |
| 安装成功但界面没有「游戏」入口 | 去「插件 → 已安装插件」确认「启用 小宝游戏引擎」开关是开的，按 ⌘R / Ctrl+R；还不行就完全退出 DSH 重开。 |
| 界面版本显示旧版 | 如果之前装过想升级：先卸载旧「小宝游戏引擎」，再用新文件夹安装；或覆盖旧文件夹后重装。不要把两个同名包同时启用。 |
| `game_check` 浏览器自检失败 | 安装 Google Chrome；或先 `game_check({dir, browser:false})`（会少浏览器/截图验收）。 |
| AI 引导 / AI 审片没反应 | 确认 DSH 已配置模型；没有模型时 `game_director` 会用规则引擎降级出完整 7 步引导，仍可用。 |
| Godot/Cocos 构建失败 | 需要另装 Godot 4.8 / Cocos Creator 3.8（及 Godot export templates）；只用 HTML5 的话不需要。 |
| 想校验下载的压缩包 | 对照发布目录的 `SHA256SUMS.txt`：macOS/Linux `shasum -a 256 -c SHA256SUMS.txt`（在同目录下，Windows 可用 `certutil -hashfile <文件> SHA256`）。 |

---

## 6. 给发送方：怎么把包发给别人

1. 从 `release/` 取 `dsh-xiaobao-game-engine-4.0.0-offline.zip`（推荐，Windows/macOS 双击即可解），或 `.tar.gz`。
2. 通过微信 / 飞书 / 企业微信 / 邮件 / 网盘 / U 盘发送 zip（约 21 MB）。
3. 附一句话：**「解压 → DSH 插件 → 添加插件 → 粘贴解压出来的 dsh-xiaobao-game-engine 文件夹路径 → 安装 → 启用 → 刷新」**；更详细的把本 `INSTALL.md` 一起发过去（已在压缩包里）。
4. 对方没有 DSH？先让对方安装 DeepSeek Harness 桌面版（0.3.0-rc.2 或更新）；命令行模式可直接用 Node 运行，参见 [自研开发手册](https://github.com/xiaobao0818/dsh-game/blob/main/docs/NATIVE-V3.md)。

---

## 实测记录（2026-12-16）

- **v2.5.1 离线包（历史实测）**：把 zip 解压到 `/tmp/xb-offline-test/dsh-xiaobao-game-engine` → 在 DSH 的插件安装流程里用本地目录路径安装（等价于图形界面「添加插件」粘贴路径）→ `application: "applied"`、`version: "2.5.1"`、`enabled: true`；profile 的 `node_modules/dsh-xiaobao-game-engine` 指向解压目录；hub `/api/health` 返回 `version: "2.5.1"`；`xiaobao-game-engine` skill 目录重新出现。测完已恢复回原仓库目录（`link:/Volumes/张小宝/202612/dsh-game`）。
- **v2.6.0 品牌更新实测**：重新打包 zip / tar.gz（19 MB；166 个文件；解压约 23 MB）；解压后与打包前 staging `diff -rq` 完全一致；`node --check` / `index.js` / `client.js` 通过；DSH 0.3.0-rc.2 / macOS 通过 repo link `⌘R` 重载后验证 v2.6.0 + 星核小宝 icon（插件详情 / 插件列表行 / 工作台 BrandMark 均实拍，见 `evidence/v2.6-brand/`），hub `/api/health` 返回 `version: "2.6.0"`。
- **没有再次执行**「卸载 → 从 v2.6.0 zip 解压目录安装」这一整套换装流程：v2.6.0 与 v2.5.1 的 `package.json` / files 结构一致（只换品牌资源、文档与版本），安装机制已由 v2.5.1 离线包实测；如遇安装问题仍以本文件第 5 节 FAQ 为准。
- 说明：安装验证是通过 `plugin_manager install_bundle`（和界面等价的本地目录安装）完成的；图形界面「添加插件 → 粘贴本地路径」的弹窗提示与入口已截图核对，但未再点一次造成重复安装。

---

## English quick steps

1. Unzip → you get a folder `dsh-xiaobao-game-engine/` (contains `package.json`).
2. Open DSH → **Plugins** → **Add plugin** → paste the **absolute path to that folder** → **Install**.
3. Make sure **Enable** is on → press ⌘R / Ctrl+R (or restart DSH).
4. Verify: plugin v4.0.0 with the **Star-Core Xiaobao** icon; a **Game** entry appears; try `/xb-game info` or `game_genres` (11 genres).
5. Earlier builds were tested on DSH desktop 0.3.0-rc.2. Version 4 was checked with a mock host and a local preview server. Use Chrome for browser checks. Installation works offline.
