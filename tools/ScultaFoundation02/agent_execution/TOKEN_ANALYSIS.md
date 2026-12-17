# Token 与效率分析（TASK-SCULTA-02-AGENT-EXEC-01）

- 分析日期：2026-12-18
- 输入 manifest：`evidence/pilot_runs_manifest.json`（12 条计划运行，全部 `BLOCKED`）
- 机器可读输出：`evidence/pilot_token_analysis.json`
- 分析脚本：`scripts/analyze_pilot_tokens.mjs`
- **结论：`INSUFFICIENT_DATA_ALL_UNAVAILABLE`——没有任何 A 类平台真实 Token 数据，正式 Token 比较已按要求停止。**

## 1. 数据来源分类与本次判定

| 类别 | 定义 | 本次是否存在 | 是否可用于正式对照 |
|---|---|---|---:|
| A 平台真实提供 | 平台 usage/会话记录直接给出的 input/output/total tokens（含模型/会话 ID/记录定位符） | 否（0 条） | 唯一允许 |
| B Agent 自行估算 | Agent 自己估计的 token 数 | 否（未采用） | 否，仅辅助诊断 |
| C 本地 tokenizer 估算 | 本地对文本分词统计 | 否（未采用） | 否，仅辅助诊断 |
| D 无法取得 | 平台不提供且无法追溯 | 是（全部 Token 字段） | 否，写 `UNAVAILABLE` |

依据 `evidence/environment_probe/agent_runtime/runtime_observations.json`：当前会话本地 trajectory 共 169 条消息，消息键仅含 `role/content/tool_calls/tool_call_id`，顶层 `usage`/`model`/`session_id` 字段均为 0 条；平台工具集无 usage/会话导出工具。WorkBuddy CLI 无头探测因 `Authentication required` 未产生会话或 usage 输出（`evidence/environment_probe/workbuddy_cli/`）。因此没有可填入任何 Token 字段的整数。

## 2. 要求的 Token 指标（全部 UNAVAILABLE）

| 指标 | 值 | 原因 |
|---|---|---|
| Sculta Cold Start 平均 Token | UNAVAILABLE | 0 条完成运行，0 条 A 类数据 |
| Sculta Skill Prepared 平均 Token | UNAVAILABLE | 同上 |
| Blender Cold Start 平均 Token | UNAVAILABLE | 同上 |
| Blender Skill Prepared 平均 Token | UNAVAILABLE | 同上 |
| 同模式下 Sculta vs Blender Token 差异 | UNAVAILABLE | 无真实数据 |
| Skill 对 Sculta Token 的影响 | UNAVAILABLE | 无真实数据，不作结论 |
| Skill 对 Blender Token 的影响 | UNAVAILABLE | 无真实数据，不作结论 |
| 失败与修复造成的额外消耗 | UNAVAILABLE | 无真实数据（且修复记录/重试次数亦 UNAVAILABLE） |
| 建模质量与 Token 消耗关系 | UNAVAILABLE | 无输出模型、无质量结果、无 Token |
| 完整工作流成本归因（Agent 建模 / 工具与环境配置 / Skill 准备） | UNAVAILABLE | 无平台真实 usage；不把估算混入正式值 |
| Token 节省率（Blender 为基准） | UNAVAILABLE | 无真实数据 |

本报告不填写任何估算数字、不计算任何均值/差值/百分比，也不基于单次简单几何操作宣称整个工作流节省 Token。

## 3. 后续正式分析口径（待真实数据具备后启用）

只有 `token_source.classification="A_PLATFORM_REAL"` 且提供原始平台 usage 记录定位符（`platform_record_ref`）的 `COMPLETED` 运行才计入正式分析；`B/C` 类仅记录在单独诊断字段，不参与正式表：

- 每组平均：`mean(total_tokens)`，按 engine×mode 分组（本试运行每组对象各 1 次，可先报逐 run 明细与组内描述统计，不把 12 次小样本当稳定统计结论）。
- 引擎差异：同模式下 `Sculta avg - Blender avg`（及相对百分比，注明样本量与离散度）。
- Skill 影响：同引擎 `Skill Prepared avg - Cold Start avg`。
- 失败/修复附加消耗：按 `retries`、失败 run 的 tokens 与最终通过 run 对比；保留全部失败样本。
- 质量-成本关系：逐 run 关联独立几何验证 pass/fail、缺陷数与 `total_tokens`。
- 成本分层：Agent 建模任务 Token、工具调用与环境配置成本、Skill 准备成本、完整工作流总成本分开列示；不能把环境配置成本忽略后再宣称工作流节省。
- 节省率公式（以 Blender 为基准）：`(Blender total_tokens - Sculta total_tokens) / Blender total_tokens × 100%`，仅在双方均有 A 类真实数据时计算。

以上口径已写入 `EXPERIMENT_PROTOCOL.md` 与 `scripts/analyze_pilot_tokens.mjs`；当前脚本执行输出为 `INSUFFICIENT_DATA_ALL_UNAVAILABLE`，所有结果键值均为 `UNAVAILABLE`。