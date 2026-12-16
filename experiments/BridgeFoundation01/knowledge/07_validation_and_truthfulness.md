# 桥梁模型常见错误、验证方法与真实性边界

## 1. 常见错误清单

| 错误类型 | 例子 | 检测机制 |
|----------|------|----------|
| 缺构件 | 缺支座、缺中墩、缺湿接缝、缺横向联系 | 数量检查 + 引用完整性 `OV02` / 场景检查 |
| 错位/悬空 | 梁体上移、支座悬空、墩身偏位 | 标高接触 `BEAM02`、坐标对齐 `LAYOUT06`、`C03` |
| 断开 | 桥面板长度不足、连续底板中墩截断、腹拱脱脚 | `BEAM01`、`C02`、`P03`、`ARCH04` |
| 方向/几何错误 | 拱段退化为无旋转 box、拱轴样本扭曲 | `OV03`、`ARCH01`、`ARCH03` |
| 构件分类错误 | 非结构护栏参与支承、structural 属性矛盾 | `LAYOUT05`、`BEAM05`、`OV04` |
| 截面族冒充 | 空心板标记为 T 族、实腹式混入立柱 | `BEAM04`、`H04`、`AS01`、`P01` |
| 越界/穿模 | 实腹填充穿入桥面板、拱上构件穿桥面 | `AS02`、`ARCH07`、`P04` |
| 命名/引用错误 | 构件 ID 重复、关系引用缺失 | `OV02` |

## 2. 验证体系（真实执行）

| 证据 | 脚本 | 结果文件 | 规模 |
|------|------|----------|------|
| 模型结构检查 | `tests/run_model_checks.mjs` | `validation/model_structure_checks.json` | 5 场景 × 2 变体 × 48 项 = 480 项；PASS 266、FAIL 0、NA 214 |
| Node 功能测试 | `tests/node_tests.mjs` | `validation/node_test_results.json` | 39/39 PASS |
| 负向测试 | `tests/negative_tests.mjs` | `validation/negative_test_results.json` | 22/22 PASS |
| 哈希测试 | `tests/hash_tests.mjs` | `validation/hash_test_results.json` | 21/21 PASS |
| 参数变体测试 | `tests/variant_tests.mjs` | `validation/variant_test_results.json` | 64/64 PASS |
| SVG 参数对应 | `tests/check_drawings.mjs` | `validation/svg_parameter_report.json` | 78/78 PASS（21 张 SVG） |
| Blender 几何检查 | `tests/blender_build_check.py` | `validation/blender_geometry_report.json` | 5 场景 262 对象全部 PASS |
| 浏览器 QA | `tests/capture_scene.mjs` | `validation/browser_qa_report.json` | 28/28 PASS；6 张截图 |
| 视频检查 | `tests/check_video.mjs` | `validation/video_render_report.json` | 10/10 PASS；360 帧/12 s/30 fps，无冻结，S/C/P 各 119/119 帧对对象几何变化 |

注意：`NOT_APPLICABLE` 不计入 PASS；例如梁桥场景的拱桥检查为 NA，拱桥场景的梁桥检查为 NA。报告同时给出总项、适用项、PASS、FAIL、NA。

## 3. 负向测试为何必要

仅测试“正确模型通过”不足以证明检查有效。`negative_tests.mjs` 对每个正确模型做单点破坏（删支座、移梁、断底板、改轴线、删支承关系等），要求至少一个预期检查 ID 真实 FAIL。只有真实触发预期 FAIL 才记 PASS。22 个负向案例全部被检测到。

## 4. 真实性等级与升级证据

- 当前等级：`STRUCTURE_VALIDATED`（开发完成 / 待独立审核）。
- 下级证据：几何/空间/关系/参数变体/负向/哈希/SVG/Blender/浏览器/动画全部可复跑；关系网络表达上部—支座—下部—基础与拱脚—拱上构件路径。
- 未达到、也不宣称：`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`。
- 不验证：承载力、抗震、抗风、疲劳、稳定、预应力、钢索应力、材料本构、施工安全、规范符合性。

## 5. 证据使用规则

1. 模型数值以 `assets/model_dump.json` 与 `validation/*.json` 为准；文档中的汇总数如与 JSON 冲突，以 JSON 为准并提修正。
2. 浏览器截图/视频只能证明画面与真实构件状态变化（固定相机对象几何变化），不能替代结构计算或规范审查。
3. 任何升级、归档、关闭 GAP 都必须另行审核，本阶段不自行标记正式通过。
4. 修改模型后必须重跑全部验证脚本并同步日志；不得手工改 JSON 伪造成绩。