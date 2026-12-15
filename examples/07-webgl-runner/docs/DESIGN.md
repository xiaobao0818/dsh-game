# 星轨快跑 · 设计说明

## 主题

- 题材：赛博朋克（night）
- 主色：#00f0ff / #ff2e88
- 货币：信用点

## 核心循环

在能量耗尽前冲过 720 米终点。撞上星柱会掉 1 格能量，能量归零就失败。

## 内容规模

- 关卡：10
- 章节：下城区 / 数据海 / 霓虹街
- 定义表：laneWidth(undefined)、jumpVy(undefined)、gravity(undefined)、barrierClear(undefined)、coinValue(undefined)、obstacles(2)

## 关卡表（前 12 关）

| 关 | 名称 | Boss | 波次 |
|---|---|---|---|
| 1 | 下城区 · 星轨 |  |  |
| 2 | 数据海 · 霓虹道 |  |  |
| 3 | 霓虹街 · 极速弯 |  |  |
| 4 | 黑市 · 云端桥 |  |  |
| 5 | 高塔 · 终章台 |  |  |
| 6 | 废弃工厂 · 星轨 |  |  |
| 7 | 下城区 · 霓虹道 |  |  |
| 8 | 数据海 · 极速弯 |  |  |
| 9 | 霓虹街 · 云端桥 |  |  |
| 10 | 主脑 · 终点 | Boss |  |

## 调参入口

- 数值/关卡：`js/content.js`
- 玩法规则：`js/rules/runner3d.js`
- 主题配色：`js/content.js` 的 `theme.palette`
