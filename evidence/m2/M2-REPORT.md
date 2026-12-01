# M2 · 资料导入 → 结构化规格 → 追溯

## 目标

把「资料」变成可校验、可追溯、可生成的数据（而不是让模型口头总结）。

## 实现

- `engine/lib/sources.mjs`：导入 md/txt/json/csv/图片；原始文件复制到 `design/sources/raw/` + sha256；保留原文定位（Markdown 段落行号、CSV 表头、JSON Pointer、图片尺寸）；DOCX/PDF/XLSX 走 Harness 旁车 `<文件>.extracted.json`（保留段落/页码/单元格）；扫描件 PDF 标 `partial`，提取失败标 `failed`，不伪造。
- `engine/lib/spec.mjs`：`buildSpecFromBrief` / `validateSpec` / `specToMarkdown` / `buildTraceability` / `writeSpecArtifacts`；schemaVersion 1；需求（编号/优先级/类型/要求/验收）、关卡表（CSV 逐行 + raw）、素材、屏幕、存档、测试、冲突、历史。
- **类型化规则抽取**：从需求文本解析「5 列 4 行 / 等级上限 6 / 范围提升 12% / +8% / 最多 3 层 / 放置价格 20 / 返还 50% / -75° 至 75° / 重量 × 0.35 / 体力上限 3 / 每 5 秒恢复 1」→ `gameplay.rules`，标 `origin: source` 且保留需求 ID 与原文；抽不到的用引擎默认值并标 `engine-default`。

## 两个样例的本次结果

| 样例 | 资料 | 需求 | 必须 | 关卡 | 类型化规则（来源/默认） | 追溯 |
|---|---|---|---|---|---|---|
| tower-merge | 8 份（md×2/csv/png/docx/xlsx/pdf/json） | 17 | 13 | 8 | 8 条来源 + 5 条默认 | 17/17 行绑定实现/测试/证据 |
| hook-salvage | 8 份（md×2/csv/png/docx/xlsx/扫描件 pdf/txt） | 15 | 11 | 6 | 5 条来源 + 4 条默认 | 15/15 行绑定实现/测试/证据 |

## 复跑命令

```bash
node engine/forge.mjs import --dir samples/tower-merge --files 简介.md,规则.md,关卡.csv,参考图.png,美术说明.docx,数值表.xlsx,设计稿说明.pdf,素材清单.json
node engine/forge.mjs spec   --dir samples/tower-merge --engine cocos --runtime cocos-native
node engine/forge.mjs validate-spec --spec samples/tower-merge/design/game-spec.json
node engine/tools/regress.mjs --fast     # 含两条 spec 校验 + 规则层仿真
```

## 产物

- `samples/*/design/sources.json`、`design/sources/raw/*`
- `samples/*/design/game-spec.json`、`game-spec.md`
- `samples/*/design/traceability.json`（`check` 时回填本次运行证据）
