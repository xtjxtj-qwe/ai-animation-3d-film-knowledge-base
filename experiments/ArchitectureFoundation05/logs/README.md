# ARCH-17 日志口径

本目录保留真实执行记录（含失败与修复过程）。`final_run_ARCH17.log` 是最终一轮测试/检查/资产链重跑与审计的权威日志；渲染类长任务另有独立日志，二者时间戳不同属正常，模型哈希一致。

## 最终权威日志

| 文件 | 覆盖范围 | 说明 |
|---|---|---|
| `final_run_ARCH17.log` | 面板 typecheck/build → 模型检查 250/250 → Node 56/56 → 负向 38/38 → 哈希 9/9 → 浏览器 QA 29/29 → 截图/关键帧 23/23 → 导出 JSON → Blender 28/28 → 图纸 → Remotion 元数据 → 视频检查 6/6 → 渲染清单 → 最终审计 27/27 | 最终轮次重跑；含一次 Blender 参数写法错误的真实失败与更正记录 |
| `browser_qa_full.log` | B01–B17（29 个断言）逐项 PASS 输出 | 与 `validation/browser_qa_report.json` 对应 |
| `remotion_render.log` | Remotion 4 `FoundationLesson` 渲染输出（360 帧合成） | 视频 `renders/ARCH17_foundation_lesson.mp4` 的实际渲染日志 |
| `render_plates.log` | 360 帧 Three.js 底片渲染（两轮：51.5 s / 49.2 s） | 与 `validation/plate_render_report.json` 对应 |
| `blender_checks.log` | Blender 4.5 headless 构建五场景资产与 28 项几何检查 | 与 `validation/blender_geometry_report.json` 对应 |

## 分项日志

`model_checks.log`、`node_tests.log`、`negative_tests.log`、`hash_tests.log`、`browser_qa.log`、`capture_scene.log`、`plate_render.log`、`video_check.log`：由各脚本追加写入的历史与最终记录，包含早期失败/部分通过行（如负向 32/38 → 37/38 → 38/38、哈希 2/9 → 4/9 → 5/9 → 9/9、浏览器 2/3 → 27/29 → 29/29、视频 SHA 从前一轮 `4028f658…` 更新为最终 `b61a2b90…`）。这些行反映真实演进，不作为最终结果；最终结果以 `validation/*.json` 与 `final_run_ARCH17.log` 为准。

`.chrome-cdp-profile/` 为浏览器自动化临时 profile，不入库。