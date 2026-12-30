# 小宝游戏引擎 v3.0.0 离线发行包

[下载 ZIP](dsh-xiaobao-game-engine-3.0.0-offline.zip) · [下载 tar.gz](dsh-xiaobao-game-engine-3.0.0-offline.tar.gz) · [SHA-256](SHA256SUMS.txt) · [下载《夜航折光》单文件](night-prism.html)

**只想试玩**，请下载 `night-prism.html` 后用浏览器打开。点击镜片切换反射方向，让光束到达接收器。单文件含 18 关，无需安装插件。

**通过 DeepSeek Harness 开发游戏**，下载任意一种压缩包即可。两者各包含相同的 177 个文件，解压约 24 MB。

1. 解压到固定位置，找到内含 `package.json` 和 `INSTALL.md` 的 `dsh-xiaobao-game-engine/` 文件夹。
2. 在 DSH 的“插件 → 添加插件”里填入这个文件夹的绝对路径，安装并启用小宝游戏引擎。安装后保留该目录。
3. 刷新后打开“游戏”，输入“做一个转动镜片反射光束的竖屏游戏，18 关”。打开游戏预览的“更多 → 关卡编辑器”。

**用命令行开发**，在解压后的文件夹里按[自研开发手册](../docs/NATIVE-V3.md)运行。自研 JS 使用 Canvas 2D 或 WebGL 2，完整触控检查需要 Chrome。Godot 和 Cocos 编辑器需自行安装。

## 校验与打包

如已下载两个压缩包和校验文件，在它们所在的目录运行 `shasum -a 256 -c SHA256SUMS.txt`。若只下载一个包，可用 `shasum -a 256 文件名` 和校验文件中的对应行比较。

仓库维护者可在暂存源码与文档后运行 `python3 scripts/pack-offline.py`。脚本从 Git 暂存区读取 `package.json` 声明的文件、安装说明和更新记录，回读检查内容与权限，重建两种压缩包和校验文件。运行插件无需安装 Python。示例工程、完整回归数据和本页的试玩文件独立提供。

[完整安装指南](../docs/INSTALL-OFFLINE.md) · [版本验收和已知限制](../evidence/v3/README.md) · [更新记录](../CHANGELOG.md)
