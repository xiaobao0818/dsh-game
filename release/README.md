# 离线安装包 · 给不能访问 GitHub 的朋友（v2.5.1）

> 对方不需要能访问 GitHub：把本目录里的 zip 或 tar.gz 发过去，按 **4 步**装好。

| 文件 | 大小 | SHA-256 |
|---|---|---|
| [`dsh-xiaobao-game-engine-2.5.1-offline.zip`](dsh-xiaobao-game-engine-2.5.1-offline.zip) | 17 MB | `5c29518f77d950ba5b1562f7c9c827c7e7e9859a2df48b6cd8143ef0c95c4427` | 17 MB | `a9ea3cf84c5264742b596cf6754d6f27a6c4a2c86faf05af2e9c81dcd34f28c5` |
| [`dsh-xiaobao-game-engine-2.5.1-offline.tar.gz`](dsh-xiaobao-game-engine-2.5.1-offline.tar.gz) | 17 MB | `afb3d3e6aacc8d79e37f8b4f4b02398265ecbc5360c17d99777b05200e137a63` | 17 MB | `cea36e31477aa12c0ef80806753e68728055c5c83140c40cf8b6cd915138794f` |
| [`SHA256SUMS.txt`](SHA256SUMS.txt) | — | `shasum -a 256 -c SHA256SUMS.txt` |

## 发给对方的最短说明

1. 解压 zip → 得到文件夹 `dsh-xiaobao-game-engine/`（里面有 `package.json`、`INSTALL.md`）。
2. 打开 DSH → 左栏 **插件** → 右上 **「+ 添加插件」** → 把**该文件夹的绝对路径**粘进去 → **安装**。
3. 在「已安装插件」里打开 **启用 小宝游戏引擎** 开关 → ⌘R / Ctrl+R 刷新（必要时重启 DSH）。
4. 顶栏出现 **「游戏」** 入口；对话里说：`用小宝游戏引擎做一个 3D 星环飞行游戏，10 关横屏，极光雪原`。

完整版（含截图、常见问题、Agent 代装命令）：zip 里的 `INSTALL.md`，或仓库的 [`docs/INSTALL-OFFLINE.md`](../docs/INSTALL-OFFLINE.md)。

## 包里有什么

- 只包含运行插件所需的 `package.json → files`：`index.js` `client.js` `cordis.patch.yml` `icon.svg` `engine/` `skills/` `docs/` `locale/` + 离线版 `README.md` / `INSTALL.md`（共 162 个文件，解压约 21 MB）。
- 不含 `examples/`（样例）、`samples/`、`evidence/`（约 2 GB）——不影响安装和使用。
- **无第三方依赖**（package.json 没有 dependencies；无 `node_modules`；安装不联网）；运行时不访问 GitHub。AI 评审/引导需要 DSH 已配置模型（无模型会走规则引擎降级）。
- 在 **DSH 0.3.0-rc.2 / macOS** 上验证；其他平台/版本未实机验证（插件为纯 ESM + 静态资源，无原生二进制）。
- 3D 基因只走 HTML5 WebGL2；Cocos/Godot 生成器仍可用（Godot 字体已内置）。

## 怎么构建 / 校验

- 从仓库 v2.5.1 工作树按 `package.json → files` 复制到 `dsh-xiaobao-game-engine/`，再加离线版 README/INSTALL，`zip -r -X` 与 `tar -czf`（`COPYFILE_DISABLE=1`）。
- 回读校验：解压后 `diff -rq` 与打包前 staging 完全一致；`node --check index.js` / `client.js` 通过；包内 162 文件 / 21 MB。
- 若在别的机器重打，请用同样的顶层文件夹名 `dsh-xiaobao-game-engine/`；哈希会因时间戳而变，以随包的 `SHA256SUMS.txt` 为准。
- 变更 `icon.svg`、代码或文档后请重新打这两个包。
