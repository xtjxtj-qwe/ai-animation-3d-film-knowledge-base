# GEOMETRY_VALIDATION — 几何检查报告

## 状态：NOT_TESTED（无 Agent 生成模型）

本次无真实 Agent 会话、无 GLB，因此无法生成任何几何数值。按任务书第七节要求，**不得用截图或参考模型判断通过**，所有字段标记 `UNAVAILABLE`，不估算。

| 检查项 | 目标 | 实测 | 状态 |
| --- | --- | --- | --- |
| 法兰外径 | 100 mm | UNAVAILABLE | NOT_TESTED |
| 法兰厚度 | 12 mm | UNAVAILABLE | NOT_TESTED |
| 中心贯穿孔 | Ø30 mm | UNAVAILABLE | NOT_TESTED |
| 周向孔数量 | 6 | UNAVAILABLE | NOT_TESTED |
| 周向孔孔径 | Ø10 mm | UNAVAILABLE | NOT_TESTED |
| 分布圆 PCD | 72 mm | UNAVAILABLE | NOT_TESTED |
| 孔角度间隔 | 60° | UNAVAILABLE | NOT_TESTED |
| 倒角（1 mm × 45°，实际边集合） | 记录实际几何 | UNAVAILABLE | NOT_TESTED |
| 网格连通体数量 | 预期封闭单连通体（含孔 genus=7） | UNAVAILABLE | NOT_TESTED |
| 边界边数量 | 0 | UNAVAILABLE | NOT_TESTED |
| 非流形边数量 | 0 | UNAVAILABLE | NOT_TESTED |
| 退化面数量 | 0 | UNAVAILABLE | NOT_TESTED |
| 自相交情况 | 无 | UNAVAILABLE | NOT_TESTED |
| 体积 | > 0 | UNAVAILABLE | NOT_TESTED |
| 封闭实体判定 | 是 | UNAVAILABLE | NOT_TESTED |

## 复核方法（供补跑时使用，未执行）

1. 用 Sculta CLI `eval --scene --json` 取几何统计（watertight / non_manifold_edges / boundary_edges / degenerate_faces / components / size / volume）。
2. 对三个高度截面（z≈0.5、6、11.5）核对孔洞 loop 数与孔径、圆心，验证 PCD72 与 60° 均布。
3. 倒角用截面外轮廓尺寸差（外缘 z=0.5/11.5 处应比 z=6 处每侧缩 1 mm）核对真实几何，而非外观假象。
4. 数值证据写入本文件并同步到 `evidence/geometry/`。
