# REQUIREMENT_MODEL · 机械需求结构化模型

> 证据等级：**DERIVED**（结构来自第九阶段规则设计；未声明为工程标准）
> 对应实现：`../reusable/requirement_parser.py` · `../schema/requirement_schema.json`

## 1. 目的

把自然语言设备功能需求转换为可机器处理的结构，同时**不编造用户未提供的数据**。
本模型只描述"要做什么功能"，不描述"用哪个机构"——机构选择属于任务 2。

## 2. 顶层结构

| 字段 | 含义 | 必填 |
|---|---|---|
| `requirement_id` | 需求唯一 ID | 是 |
| `raw_text` | 原始用户文本，逐字保留 | 是 |
| `language` | `zh` / `en` / `mixed` | 否 |
| `intent_summary` | 功能标签摘要，仅供人读 | 否 |
| `functions` | 有序功能分解列表 | 是 |
| `parameters` | 13 类需求参数 | 是 |
| `classification` | REQUIRED / PREFERRED / OPTIONAL / UNKNOWN / CONFLICT 五个互斥桶 | 是 |
| `provenance` | 每个字段的 `source` + `evidence_level` | 是 |
| `parse_meta` | 解析器版本、未知数、冲突数、备注 | 是 |

## 3. 功能类别（12 类）

`power_input` · `rotation` · `linear_motion` · `reciprocating` · `intermittent` · `indexing` · `transport` · `locating` · `clamping` · `processing` · `release` · `output_unload`

功能按**文本出现顺序**排列（`sequence`）；顺序不是机械拓扑假设，后续规划器可重排。
解析器只匹配功能词，不匹配机构名。出现 `slider_crank` / `geneva` / `toggle` 等机构名不写入 `functions`。

## 4. 参数与"未知"纪律

13 类参数：`input_type` / `output_type` / `target_stroke_m` / `target_speed` / `motion_direction` / `cycle_time_s` / `dwell_time_s` / `load_requirement_N` / `space_limits_m` / `mounting_orientation` / `motion_range` / `tolerance_m` / `functional_priority`。

- 用户没说 → 值为 `null`（优先序列为 `[]`），`provenance.source = "unknown"`，`evidence_level = "UNVERIFIED"`，并进入 `classification.UNKNOWN`。
- 单位换算（mm→m、rpm、mm/s→m/s）属于 `derived`，必须保留 `matched_text` 原文。
- 项目参数默认值只能是 `source = "default"`，**禁止**伪装成 `user` 或行业定律。
- `target_speed` 用 `{value, unit, basis}` 同时表达数值、单位、旋转/直线基准；不能用位移符号推断速度方向。

## 5. 分类桶

| 桶 | 判定 |
|---|---|
| REQUIRED | 用户明确要求、无软化词 |
| PREFERRED | 出现"优先/尽量/prefer" |
| OPTIONAL | 出现"可选/建议/optional" |
| UNKNOWN | 未提供，值为 null |
| CONFLICT | 检测到冲突；从其余四桶**移除**，保证互斥 |

## 6. 冲突规则（当前 4 条，DERIVED）

1. `dwell_time_s >= cycle_time_s`。
2. `target_stroke_m > max(space_limits_m)`。
3. `tolerance_m >= target_stroke_m`。
4. `target_speed.basis == "linear"` 且 `speed × cycle_time < stroke`。

冲突只报告，不自动修正。修正属于任务 4。

## 7. 证据等级

- `VERIFIED`：有本阶段可复现测试证据（当前解析器结构测试 61/61 PASS，仅证明解析行为）。
- `DERIVED`：由规则推导的分类/换算。
- `APPROXIMATION`：近似单位或启发式关键词匹配。
- `UNVERIFIED`：缺失或未核对。

## 8. 已知边界

- 关键词规则不是通用 NLU；同义表述未覆盖时会落到 UNKNOWN，这是**期望行为**，不得为凑完整性而猜测。
- 不支持自然语言中的隐式时序推断（"然后/之后"只记录文本顺序，不生成依赖图）。
- 不解析动力学参数（功率、效率、惯量、接触力）——需要时作为 UNKNOWN 上报。
- 不把"行程/速度可行"等同于工程可行（材料、强度、制造、寿命未覆盖）。
