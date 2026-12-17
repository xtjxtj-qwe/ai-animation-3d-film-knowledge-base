# USAGE_CAPTURE：真实平台 usage 采集验证

## 当前状态

**USAGE_UNAVAILABLE（D 类）— 尚未取得任何真实平台 usage。**

当前仍未授权，仍没有真实 A 类 usage；尚未验证独立会话；尚未执行法兰建模。官方 CLI 尚未在隔离 profile 中完成用户授权，未产生真实会话或 JSON 结果。`evidence/usage/usage_capture_status.json` 中所有 Token 字段均为 `UNAVAILABLE`，没有用估算值填充。合成测试数据只用于验证解析器逻辑，不生成真实 usage 记录，也不计入 Token 实验样本。

## A / B / C / D 分类规则

| 类别 | 含义 | 是否可进入正式对照 |
| --- | --- | --- |
| A 类 | 官方运行器平台记录或 API 返回的真实 Token（含来源定位与原始 SHA256） | **可以** |
| B 类 | Agent 自行估算/自报的 Token | 否，仅辅助诊断 |
| C 类 | 本地 tokenizer 对文本的估算 | 否，仅辅助诊断 |
| D 类 | 平台不提供或未取得，记为 `UNAVAILABLE` | 否 |

本任务只允许 A 类作为正式统计依据；在授权前不得输出 B/C 类数字冒充真实消耗。

## 采集字段规范

| 字段 | 要求 |
| --- | --- |
| `run_id` | 唯一运行编号 |
| `session_id` | 平台真实会话 ID；无则 `UNAVAILABLE` |
| `model` | 实际模型名称/版本；无则 `UNAVAILABLE` |
| `input_tokens` | 平台真实输入 Token；A 类数字或 `UNAVAILABLE` |
| `output_tokens` | 平台真实输出 Token；A 类数字或 `UNAVAILABLE` |
| `total_tokens` | 平台真实总 Token；仅当总量一致或可按公式归一化时输出数字，否则 `UNAVAILABLE` |
| `total_tokens_source` | `platform_field` 或 `normalized_sum_of_platform_input_output`；无则 `UNAVAILABLE` |
| `total_tokens_is_platform_raw` / `total_tokens_is_normalized_computed` | 明确区分平台原始 total 字段与按公式计算的归一化 total |
| `total_tokens_consistency` | `MATCH` / `MISMATCH` / `COMPUTED_FROM_INPUT_OUTPUT` / `UNAVAILABLE` |
| `platform_input_tokens` / `platform_output_tokens` / `platform_total_tokens` / `computed_total_tokens` | 保留观察到的平台原始字段与计算值，便于诊断；不替代正式字段 |
| `usage_source` | 官方来源定位（如 `official_runner_json_usage` + 原始文件路径与 SHA256） |
| `tool_calls` | 平台字段或工具调用记录计数；无法确定则 `UNAVAILABLE` |
| `retries` | 实际重试/修复次数；无法确定则 `UNAVAILABLE` |
| `timestamps` | 开始与结束时间（含时区） |
| `extra_usage_fields` | 缓存 Token、推理 Token、credits 等独立字段，原样保留，不合并、不重复计费 |

## 官方运行器预期输出（待授权后实测确认）

依据官方文档：
- `--output-format json` 返回含 metadata（session ID、usage 等）的 JSON；结构化输出位于 `structured_output`。
- `--output-format stream-json` 以 `init` 系统消息开始，以 `result` 系统消息结束；`result.usage` 是会话累计 Token；`usage_update` 事件是每轮进度，**不要**与终结 `result.usage` 重复相加。
- 文档提示 `total_cost_usd` 不包含 credits；若平台提供 credits、cache、reasoning 等字段，应单独归档。

在授权完成后，先保存原始 JSON 并检查实际字段名，再决定是否需要调整归一化映射；不得凭文档假设伪造数字。

## 采集脚本

`scripts/capture_usage.mjs`：

```powershell
node scripts/capture_usage.mjs <raw_result.json> <run_id> <out_record.json>
```

行为与退出码：
1. 读取原始 JSON，计算 SHA256；
2. 从顶层或 `result` 中提取平台 `usage`（支持 `input_tokens`/`output_tokens`/`total_tokens` 以及 `prompt_tokens`/`completion_tokens` 映射）；
3. **total 字段存在性判定（FIX-02）**：先检查原始 `usage` 对象是否自有 `total_tokens` 或 `totalTokens` 字段，**不得仅凭解析后的 `null` 判断平台是否提供 total**；
   - 字段真正缺失：进入归一化路径；
   - 字段存在但不是非负整数（字符串数字、负数、小数、`null`、`NaN`/`Infinity` 等）：`evidence_status: USAGE_TOTAL_INVALID`，`usage_class: D_CLASS`，`total_tokens_consistency: INVALID`，标准 `total_tokens` 为 `UNAVAILABLE`，保留原始值到 `platform_total_tokens_raw`、原因到 `invalid_total_tokens_reason`，返回退出码 6，拒绝 A 类；不得当成“平台未提供 total”而做归一化；
4. **总量一致性（FIX-01）**：若 total 字段存在且为有效非负整数，同时 `input_tokens`、`output_tokens` 有效，检查 `total_tokens === input_tokens + output_tokens`；
   - 一致：`evidence_status: CAPTURED_A_CLASS`，`total_tokens_source: platform_field`，`total_tokens_consistency: MATCH`，退出码 0；
   - 不一致：`evidence_status: USAGE_TOTAL_MISMATCH`，`usage_class: D_CLASS`，标准 `total_tokens` 字段为 `UNAVAILABLE`，保留原始观察值到 `platform_*` / `computed_total_tokens` 并返回退出码 5，**不得标记为 A 类**；
5. 若 total 字段真正缺失但 input/output 均为真实非负整数：按两者之和计算 `total_tokens`，设置 `total_tokens_source: normalized_sum_of_platform_input_output`、`total_tokens_is_platform_raw: false`、`total_tokens_is_normalized_computed: true`、`total_tokens_consistency: COMPUTED_FROM_INPUT_OUTPUT`，明确这是归一化计算值而非平台原始字段；退出码 0；
6. 若缺少 `input_tokens` 或 `output_tokens`（或 usage 完全缺失）：`evidence_status: USAGE_UNAVAILABLE`，标准 Token 字段均为 `UNAVAILABLE`，不得用估算填补，退出码 3；
7. 非法 JSON 或无法读取输入：退出码 4，不写出 usage 记录；
8. 保留原始 JSON SHA256 与 `extra_usage_fields`（cache、reasoning、credits 等独立字段，原样保留，不合并、不重复计费）；
9. 统计 JSON 中的 `tool_use` / `function_call` 块作为辅助工具调用计数（若平台提供明确字段则优先平台字段）。

采集脚本已通过合成解析器测试（12/12 PASS，见下节与 `logs/capture_usage_tests.log`），但尚未对真实授权结果运行，因此真实 A 类 usage 采集仍为 **未验证**。

## 采集脚本合成测试（FIX-02）

测试脚本：`scripts/test_capture_usage.mjs`
测试日志：`logs/capture_usage_tests.log`

全部测试数据只写入操作系统临时目录并在测试后删除，不写入 `evidence/usage/`，不计入真实 Token 实验样本；测试只验证解析器逻辑。

| 用例 | 验证点 | 实际结果 |
| --- | --- | --- |
| `01_consistent_input_output_total` | input/output/total 完全一致，保留额外字段与 SHA256 | PASS：exit 0，`CAPTURED_A_CLASS`，total=165，`platform_field`，`MATCH` |
| `02_platform_total_mismatch` | 平台 total 与 input+output 不一致 | PASS：exit 5，`USAGE_TOTAL_MISMATCH`，`D_CLASS`，`MISMATCH`，total=UNAVAILABLE |
| `03_missing_input_tokens` | 缺少 input | PASS：exit 3，`USAGE_UNAVAILABLE`，`input_tokens=UNAVAILABLE` |
| `04_missing_output_tokens` | 缺少 output | PASS：exit 3，`USAGE_UNAVAILABLE`，`output_tokens=UNAVAILABLE` |
| `05_platform_omits_total_computes_normalized` | 平台无 total，按公式归一化 | PASS：exit 0，`CAPTURED_A_CLASS`，total=165，`normalized_sum_of_platform_input_output`，`platform_raw=false` |
| `06_invalid_json` | 非法 JSON | PASS：exit 4，不生成输出文件，stderr 包含 `Invalid JSON` |
| `07_usage_missing` | usage 完全缺失 | PASS：exit 3，`USAGE_UNAVAILABLE`，所有 Token 字段 `UNAVAILABLE` |
| `08_total_string_rejected` | total 为字符串 `"165"`（非法字段） | PASS：exit 6，`USAGE_TOTAL_INVALID`，`D_CLASS`，`INVALID`，raw=`"165"` |
| `09_total_negative_rejected` | total 为负数 | PASS：exit 6，`USAGE_TOTAL_INVALID`，`D_CLASS`，`INVALID`，raw=-1 |
| `10_total_decimal_rejected` | total 为小数 | PASS：exit 6，`USAGE_TOTAL_INVALID`，`D_CLASS`，`INVALID`，raw=165.5 |
| `11_total_null_rejected_not_omitted` | total 为 `null`，不得按缺失归一化 | PASS：exit 6，`USAGE_TOTAL_INVALID`，raw=null，未生成归一化 total |
| `12_total_non_finite_rejected` | total 解析为非有限数 Infinity（`1e400`） | PASS：exit 6，`USAGE_TOTAL_INVALID`，raw=Infinity，`INVALID` |

汇总：`total=12 passed=12 failed=0`。其中 `05` 证明 total 字段真正缺失时仍可归一化，`11` 证明 `total: null` 不会被误判为缺失。

## 当前阻塞证据

- `evidence/auth/auth_status.json`
- `logs/auth_probe.log`
- `evidence/usage/usage_capture_status.json`（仍为 `USAGE_UNAVAILABLE`，无 A 类记录）
- `logs/capture_usage_tests.log`（仅合成解析器测试结果，不是真实 usage）

## 后续验证（授权后）

1. 采集一次最小非交互调用的原始 JSON；
2. 运行 `capture_usage.mjs` 生成归一化记录；
3. 校验 `total_tokens = input_tokens + output_tokens`，并记录任何额外字段；
4. 将原始结果、归一化记录、SHA256 与来源定位写入 `evidence/usage/`；
5. 未通过前，不进行正式的 Sculta/Blender Token 比较。