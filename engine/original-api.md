# 原创游戏接口 v1

先按材料指出玩家的操作、关键取舍、可见反馈、逐关变化和可能失败的原因。直接编写原创二维游戏，形式可以是空间、物理、时间、关系、经济、叙事、棋盘或它们的组合。没有玩法枚举。把玩家读得懂的目标、反馈、资源与下一步选择画进游戏。使用中文短文案，按题材自创视觉设计。不要用改名、换皮或点击即过关来代替核心机制。

## 输入

一个 JSON 对象，字段如下。可以用 `game_forge` 的 `program` 文件路径、CLI 的 `--program` 或 `--files` 导入。生成后权威版本保存在 `design/game-spec.json` 的 `gameplay.original`。修改后先 `update --preview`，再 `update`。`docs/original-source.txt` 是只读副本。

- `kind` 固定为 `xiaobao.original.v1`。`title` 为 1–32 字标题。`count` 为关卡数 1–60。`orientation` 取 `portrait` 或 `landscape`。
- `goal` 为一句目标，`control` 为操作，`decision` 为核心取舍，`win` 和 `lose` 描述胜负条件。每项都是简短文本。
- `tuning` 为 0–20 个可调数值字段，每项如 `{"key":"depth","label":"深度","min":1,"max":8,"base":2,"step":1}`。每关取 base + (id−1) × step 并限幅，表格的 key 或中文列优先。key 以小写字母开头，只用英文数字下划线。默认整数，小数需 decimal=true。id、name、chapter、boss、par、seed 为保留名。
- `gaps` 为尚未实现的资料要求数组。无缺口才填空数组。不要虚构联网、模型资产或未实现的系统。
- 模型创作必须给出至少一条 `probes`，手写程序可选。格式如 `[{"requirement":0,"level":1,"taps":[[120,310]],"expect":{"gate":true}}]`。requirement 是设计中 requirements 的从零开始的索引。新建初始状态，连续点击（不推进时间）后比较状态对象 s 的指定字段。至少一个被检查的字段必须改变。测试不会进入玩家单文件。
- `source` 为完整的纯 JavaScript 源码字符串，必须包含下述函数。`loss` 为首关一条确实会失败的点击坐标数组，如 `[[200,400],[200,400]]`，最后一次点击后可以等待计时失败。

## 规则与画面

可用全局常量 W、H（竖屏 720×1280，横屏 1280×720），以及 L（当前关卡，含 id、seed、自定义数值）。首关 id=1。保留右上角 90×90 暂停区域。函数在同一作用域，允许自行编写任意辅助函数，纯同步，无模块导入、网络、文件、DOM、系统 API、异步或第三方库。使用内置有种子的 rand()，禁止根据实际时间或运行环境改变规则。把所有游戏状态放在可序列化对象 s 内，禁止循环引用。

- `function init(L)` 返回新状态对象，初始必须正在游玩。
- `function tap(s,x,y,L)` 点按时原地修改 s。玩家和机器人走相同路径。可另写 `function input(s,kind,x,y,key,L)` 处理 move、up、key。
- 可选 `function tick(s,dt,L)` 每 1/60 秒调用，dt 为秒。回合制无需写。
- `function outcome(s,L)` 只读，严格返回字符串 playing、won 或 lost。可在 s.score 记录数值分数。失败和重玩要有意义。
- 可选 `function cover(g)` 独立绘制标题背景和主题图标。标题与菜单由引擎叠加，主图中心在竖屏 (360,470) 或横屏 (640,355)，建议高度不超过 220。
- `function draw(s,g,L,t)` 拿到只读状态副本，t 是动画秒数。每帧重画背景、场景、HUD、点击提示。只能用以下图元，颜色用十六进制字符串。不要调用 Canvas API。每帧最多 900 个图元。
  - `g.box(x,y,w,h,color,radius=0)`，左上角定位
  - `g.circle(x,y,r,color)`，`g.ring(x,y,r,color,width)`
  - `g.line(x1,y1,x2,y2,color,width)`，`g.poly([x1,y1,x2,y2,x3,y3,...],color)`
  - `g.text(text,x,y,fontSize,color,align="center")`，垂直居中，水平可用 left、center、right
- `function bot(s,L)` 只读状态副本，返回下一次合法点击 [x,y]，需要等待才返回 null。首帧要有有效点击，之后每 0.2 秒调用。不要改状态或使用专属通关入口。所有关卡都要在 120 秒模拟时间内可达。设计确定性的求解策略。触摸会取整，请点按目标中心。

运行时用 QuickJS 执行规则，限制内存与执行时间。自动验证会新建实例逐关重放操作、不操作对照，并实际走首关失败路径。字段检查和仿真不能证明资料全部实现，交付前请逐项核对原文与画面。
