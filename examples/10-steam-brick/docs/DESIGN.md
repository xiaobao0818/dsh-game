# 齿轮砖阵 · 设计说明

## 主题

- 题材：蒸汽朋克（dusk）
- 主色：#e8b04a / #c45a2a
- 货币：铜币

## 核心循环

把弹球打回上方，清空本关全部砖块。球掉出底部会失去 1 条命，3 条命用完就失败。

## 内容规模

- 关卡：15
- 章节：雾都 / 齿轮街 / 高架桥
- 定义表：ballRadius(undefined)、paddleH(undefined)、paddleY(undefined)、maxBounceAngle(undefined)、boardSide(undefined)、boardTop(undefined)

## 关卡表（前 12 关）

| 关 | 名称 | Boss | 波次 |
|---|---|---|---|
| 1 | 雾都 · 砖阵 |  |  |
| 2 | 齿轮街 · 回音壁 |  |  |
| 3 | 高架桥 · 碎星台 |  |  |
| 4 | 飞艇港 · 弹球廊 |  |  |
| 5 | 钟楼区 · 终章砖门 |  |  |
| 6 | 锅炉底 · 砖阵 |  |  |
| 7 | 雾都 · 回音壁 |  |  |
| 8 | 齿轮街 · 碎星台 |  |  |
| 9 | 高架桥 · 弹球廊 |  |  |
| 10 | 飞艇港 · 终章砖门 |  |  |
| 11 | 钟楼区 · 砖阵 |  |  |
| 12 | 锅炉底 · 回音壁 |  |  |

## 调参入口

- 数值/关卡：`js/content.js`
- 玩法规则：`js/rules/brick.js`
- 主题配色：`js/content.js` 的 `theme.palette`
