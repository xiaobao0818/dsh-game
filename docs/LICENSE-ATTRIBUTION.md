# 第三方方法与许可归属

## v4 原创程序执行环境

使用 quickjs-emscripten-core 与 @jitl/quickjs-singlefile-mjs-release-sync 0.32.0。QuickJS 与 JavaScript 绑定的完整许可文本随 [运行库](../engine/vendor/quickjs.js) 提供，也随原创工程和单文件保留。仅维护者打包时用 esbuild 0.27.2，版本固定在 `scripts/original-vm/package-lock.json`。

小宝游戏引擎的「AI 游戏工作室层」（角色分工、七阶段流程、评审门禁、文档模板结构）改编自以下开源项目与其中文重写版：

## 上游项目

- **名称**：Claude Code Game Studios
- **作者**：Donchitos
- **仓库**：https://github.com/Donchitos/Claude-Code-Game-Studios
- **许可证**：MIT License
- **参考版本**：框架版本 1.2.0（2026-10-19 更新）

中文重写版：工作区外《AI 游戏工作室-交付 2》（49 角色卡 / 10 份流程文档 / 35 份模板）。

## MIT License（上游声明，随附保留）

```
MIT License

Copyright (c) 2026 Donchitos

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 本项目的改动

- 未复制上游模板原文；`engine/lib/studio.mjs` 使用自定义的中文写作模板与自动填表逻辑。
- 角色体系从 49 个裁剪为与 2D 小游戏相关的 13 个；门禁从 20 道改写为可自动判定的版本。
- 工作流档位（minimal / standard / full）与“先最小后升档”的默认策略来自上游实测结论。
- 引擎中的游戏代码、美术、音频、构建与测试工具均为本项目原创（程序化生成，无第三方素材）。
