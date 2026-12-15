# Stage19 日志口径（FIX-10）

本目录保留全部真实执行记录，包括失败与中间版本。**不得把历史日志拼接或冒充最终测试通过报告。**

## 最终权威日志（唯一）

| 文件 | 轮次 | 覆盖范围 | full hash |
|------|------|----------|-----------|
| `final_run_STAGE19-FINAL-FIX.log` | STAGE19-FINAL-FIX（本轮） | Node 37 / FIX 22 / hash 5 / Browser 23（B01–B23）/ 性能 12·100·500 / 关键帧 8 / 视图 6 / 视频编码 / 清单正向 + 负向 5 | `915f7ac2`（stage19-full-v2） |
| `final_run_STAGE19-FIX.log` | 上一轮 STAGE19-FIX | 同源 Node 37 / FIX 22 / Browser 23（B01–B23） | `c6b77f95`（旧算法，已被本轮取代） |

README、`STAGE19_REPORT.md`、`00_Overview/INDEX.md` 只引用上表第一行作为**本阶段最终完整运行证据**；第二行仅作上一轮历史记录。

## 历史 / 中间日志（保留，不作为最终证据）

- `browser_qa.final.log`、`browser_qa.final2.log`、`browser_qa.final3.log`：早期源码版本，只记录到 **B14**，不含 B15–B23；不得描述为 23/23。
- `browser_qa.01.log`：含真实失败（B02 模型身份、B03 检查数），保留作失败学习记录。
- `browser_qa.visualfix.01.log`：视觉层序修复轮次，B01–B16。
- `node_tests.01.log`：含真实失败（关系数、等级缺失）；`node_tests.02/03/final*/final5.log` 为中间复测。
- `checks_baseline_fail.01.log`：基线失败时的真实输出（出入口接路、广场压楼）。
- `capture_keyframes.*.log`、`capture_frames.visualfix.01.log`、`encode_video.final.log`、`write_render_manifest.final.log`、`manifest_negative.final.log`：早期渲染链单步日志，对应旧模型 hash。

历史日志的时间戳与检查口径反映当时源码，不随本轮更新；这是可追溯性要求，不是数据错误。
