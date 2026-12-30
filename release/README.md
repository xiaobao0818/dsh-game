# 小宝游戏引擎 v4.0.0

[下载 ZIP](dsh-xiaobao-game-engine-4.0.0-offline.zip) · [下载 tar.gz](dsh-xiaobao-game-engine-4.0.0-offline.tar.gz) · [SHA-256](SHA256SUMS.txt) · [验收报告](../evidence/v4/README.md)

## 试玩

下载 HTML 后直接用浏览器打开，游玩时不需要安装插件或连接模型。

- [潮汐渡口](tide.html) · 9 关。根据潮位选择水道，接旅客去灯塔。
- [弧光信使](orbit.html) · 7 关。轻触发射和变轨，收集信号，避开碎片。
- [星港急送](port.html) · 6 关。根据剩余步数安排工序，按时交付。
- [夜航折光](night-prism.html) · v3 示例。旋转镜片点亮信号。

## 安装和创作

1. 解压任一安装包到固定目录。两种包各 196 个文件，约 26 MB。
2. 打开 DeepSeek Harness 的“插件 → 添加插件”，粘贴包含 `package.json` 与 `INSTALL.md` 的 `dsh-xiaobao-game-engine/` 绝对路径。启用并刷新。保留这个目录。
3. 在对话里描述游戏或提供资料，要求“用小宝引擎按资料独立设计并开发，玩法不受已有列表限制”。自由描述自动创作需要可用的模型。命令行可以显式使用 `--ai` 和配置的模型服务。

[原创开发指南](../docs/ORIGINAL-GAMES.md) · [详细安装手册](../docs/INSTALL-OFFLINE.md)

## 复核和重建

在本目录执行 `shasum -a 256 -c SHA256SUMS.txt` 核对两份压缩包。若只下载一个包，可计算单个包的 SHA-256 后与对应行比较。

维护者暂存源码和文档后在仓库根目录运行 `python3 scripts/pack-offline.py`。脚本按 Git 暂存区的文件构建两种格式，逐项核对内容和权限。原创程序使用内嵌 QuickJS，插件用户无需安装 npm 依赖。
