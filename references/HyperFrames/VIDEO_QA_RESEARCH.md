# HyperFrames Video QA 研究与机械动画专用 QA 标准

> 证据标记：`[OFFICIAL]` / `[SOURCE]` / `[DERIVED]` / `[PROPOSED]` / `[UNVERIFIED]`。

## 1. 官方 QA 能力

### 1.1 lint（结构与非确定性）
`[OFFICIAL]` `npx hyperframes lint` 查项目结构，`--json` 供 agent 读取，`--verbose` 定位媒体文件。已确认规则：`non_deterministic_code`、`timer_in_composition`、`requestanimationframe_in_composition`、`gsap_infinite_repeat`、`negative_z_index`、`missing_data_no_timeline`；常见修复提示（`Fix:`）随错误输出。`[SOURCE]` 官方还新增 `timer_in_composition` 警告，理由：页面 ready 前设置的 timer 持有墙钟，渲染时回调落在任意帧或永不触发。

### 1.2 check（运行时/布局/动作/媒体/对比度）
`[OFFICIAL]` `npx hyperframes check` 在浏览器中打开工程，查 runtime、layout、motion、media、contrast 问题；`doctor --json` 预检 runtime/browser/FFmpeg/FFprobe。`compositions` 查解析后的时长与 clip 时序。

### 1.3 preview / snapshot（人工与关键帧检查）
`[OFFICIAL]` `npx hyperframes preview --background` 打开浏览器编辑器；`npx hyperframes snapshot --at 0,0.6,2.9` 或 `--review` 取指定帧；影片走 `snapshot --review` + `references/review.md` → `REVIEW.md`。小改动只 snapshot 改动范围，看后再回复。

### 1.4 inspect / render
`[OFFICIAL]` 渲染闭环：`lint` → `check` → `render --output final.mp4`。`info` 收集版本/系统用于 bug 报告；`benchmark` 评估 worker 配置。`[SOURCE]` 提交记录可见 CLI "capture、inspect、render" 等任务族。

### 1.5 时间轴检查
`[OFFICIAL]` `timeline --json` 显示什么在什么时间播放；`compositions` 检查根时长（overrun 截断、early end 保持末帧）；clip 的 `[start, start+duration)` 语义统一。音频必须独立 `<audio>` 且有 `id` 才进混音。

### 1.6 画面检查与资源完整性
`[OFFICIAL]` `check` 找丢失和迟到的文件；建议所有资源本地化、路径明确、注意大小写；预览黑屏但渲染正常时用 `doctor`、`lint --verbose` 排查 codec/proxy。

### 1.7 逐帧验证与自动化回归
`[OFFICIAL]` `frameIndependence.browser.test.ts`：screenshot 捕获模式下，对固定旋转卡片 + 透明度场景，前向/反向/全新页面三次逐像素比对，`framesDifferingFromFresh(...) === []`。官方明确该测试**只覆盖 screenshot 整块栅格保证**，不覆盖 BeginFrame、虚拟时钟、worker、frame adapter、编码。`[SOURCE]` Studio 全套 439 files / 4838 tests；多处提交说明"Regression tests fail without each of the three changes"。

## 2. 官方 QA 的边界

`[DERIVED]`
- 官方 lint 保证的是**框架契约**，不是机械正确性：它不知道槽轮在 dwell 阶段是否应该静止。
- 逐帧独立性测试验证的是**渲染器像素历史无关性**，不是项目自身的机械状态确定性。
- 官方 QA 不涉及机构输入-输出关系、运动方向、静止件状态、装配/空间冲突。
- Motion blur 与懒解析随机 tween 是官方列出的确定性例外，QA 报告必须单独记录。

## 3. 机械动画专用 QA 标准 `[PROPOSED]`

分三层，每层输出机器可读 JSON + Markdown 摘要；失败项保留，不删除、不改 PASS。

### 3.1 机械运动检查

| 检查 | 判定方法 | 阈值 |
|---|---|---|
| 存在真实运动对象 | `moving_parts` 非空，且至少一输入件与一输出件 | 必须 |
| 输入件位移/旋转发生 | 遍历 144 帧，位置或角度极差 > 0 | > 1e-9 |
| 输出件位移/旋转发生 | 同上 | > 1e-9 |
| 输入-输出关系 | 对照机构理论：index 段输出单调且一周期一个分度角；dwell 段输出角恒定 | 误差 < 1e-6 rad |
| 静止件保持静止 | `static_parts` 与 dwell 阶段输出件每帧零位移/零旋转 | 严格为 0（浮点容差 1e-12） |
| 无意外跳变 | 相邻帧输出角差 ≤ 理论最大步进；相位切换处无反向跳变 | 按机构推导 |
| 运动方向正确 | 曲柄正向 → 槽轮按理论符号分度 | 符号一致 |
| 摄像机独立性 | 开/关摄像机时机械字段完全一致 | 逐字段相等 |

### 3.2 时间轴检查

| 检查 | 判定 |
|---|---|
| 总帧数 | 144（6 s × 24 fps），允许显式配置 |
| 帧率 | 24 fps |
| 顺序访问 | 0..143 全部可求值，无异常 |
| 随机访问 | ≥ 20 个乱序帧，结果与顺序样本逐字段一致 |
| 重复访问 | ≥ 10 个帧号各求值 ≥ 2 次，完全一致 |
| 音画时长 | 若使用音频，音轨时长与视频时长一致（±1 帧） |

### 3.3 渲染检查

| 检查 | 判定 |
|---|---|
| 文件存在 | MP4 与关键帧目录非空 |
| 可解码 | ffprobe 能读到流信息 |
| 分辨率 | 1280×720 |
| 帧率 | 24 fps |
| 无空白帧 | 抽样帧非全同色/非近全黑 |
| 无明显渲染失败 | 抽样帧可打开、尺寸正确 |
| 关键帧符合预期 | 至少包含 index 起始/中段/结束、dwell 中段的代表帧 |

### 3.4 输出格式

`qa_report.json` 至少含：`checks[]`（id、category、verdict PASS/FAIL/SKIPPED、detail、evidence）、`summary`（total/pass/fail/skipped）、`artifacts`、`known_gaps`。`QA_SUMMARY.md` 给人阅读，附关键帧联系表路径。

### 3.5 人工观看不可替代

`[OFFICIAL]` 官方也保留 `snapshot --review` + `REVIEW.md` 的人工复核环节。`[PROPOSED]` 本项目必须在报告中写明：自动 QA 通过 ≠ 成片质量通过；关键帧联系表必须交付。

## 4. 本阶段实际执行状态

`[UNVERIFIED]` 因用户选择不安装 HyperFrames，官方 `lint/check/snapshot` 未执行；本阶段只执行自研 `qa/run_qa.py`。官方 QA 项记 `SKIPPED（未安装）`，不得写成 PASS。详见 `experiments/MechanicalAnimationTimeline01/qa/` 与能力评估报告。

## 5. 官方来源

- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/determinism.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/rendering.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/gsap-animation.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/help.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/skills/hyperframes/SKILL.md
