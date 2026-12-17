# Token 使用数据审计（TASK-DOUBAO-WORK-02）

## 1. 审计目标与分类口径

| 分类 | 定义 | 是否可用于正式 Token 对照实验 |
|---|---|---|
| **A 类** | 平台原始 usage 数据：`input_tokens` / `output_tokens` / `total_tokens` 均为非负整数、字段口径明确，且 `total == input + output` | **是（唯一准入）** |
| **B 类** | 平台官方可验证的间接统计：例如平台仅返回合法 input/output 原始值、total 缺失时按官方口径推导的 total；推导结果只标记 B 类 | 否（不作为 A 类原始值） |
| **C 类** | 估算值（按字符、长度、经验比例等） | 否；不得用于节省率计算，本次未生成任何 C 类值 |
| **D 类** | UNAVAILABLE：平台未返回 usage 对象、字段缺失、字段非法或单位/口径不明确 | 否 |

实现脚本：`scripts/token_usage_audit.mjs`；结果文件：`evidence/usage/token_usage_audit.json`；日志：`logs/token_usage_audit.log`。

## 2. 非法与缺失字段处理规则

- 区分“字段缺失”与“字段非法”：
  - `usage` 对象缺失或为 `null` → D 类 `USAGE_UNAVAILABLE`（退出码 4）。
  - `input_tokens`/`output_tokens` 合法，但 `total_tokens` 字段缺失 → 可规范化为 B 类 `USAGE_TOTAL_MISSING_DERIVED`（退出码 0，仅 B 类）。
  - `total_tokens` 值为字符串（如 `"165"`）、负数、小数、`null`、`NaN`、`Infinity` 或 input/output 类型非法 → D 类 `USAGE_FIELD_INVALID`（退出码 5），**不自动修正成有效数字**。
  - `total != input + output` → D 类 `USAGE_TOTAL_MISMATCH`（退出码 6），不自动重算覆盖原始 total。
  - `usage` 为空对象或单位/字段口径不明确 → D 类 `USAGE_UNIT_AMBIGUOUS`（退出码 7）。
- 不静默四舍五入，不把字符串数字强制转换，不用估算补齐缺失字段。

## 3. 合成边界测试结果

执行 `node scripts/token_usage_audit.mjs`，退出码 0；**14/14 合成用例 PASS，0 FAIL**：

| 用例 | 预期分类/结果 | 实际 |
|---|---|---|
| 合法整数且 total 匹配 | A / `USAGE_A_VALID` / exit 0 | PASS |
| total 缺失但 input/output 合法 | B / `USAGE_TOTAL_MISSING_DERIVED` / exit 0 | PASS |
| total 为字符串 `"165"` | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| total 为负数 | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| total 为小数 | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| total 为 `null` | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| total 为 `NaN` | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| total 为 `Infinity` | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| total 不等于 input+output | D / `USAGE_TOTAL_MISMATCH` / exit 6 | PASS |
| input 为字符串 | D / `USAGE_FIELD_INVALID` / exit 5 | PASS |
| usage 字段缺失 | D / `USAGE_UNAVAILABLE` / exit 4 | PASS |
| usage 为空对象 | D / `USAGE_UNIT_AMBIGUOUS` / exit 7 | PASS |
| usage 单位未知 | D / `USAGE_UNIT_AMBIGUOUS` / exit 7 | PASS |
| usage 为 `null` | D / `USAGE_UNAVAILABLE` / exit 4 | PASS |

## 4. 真实运行审计

| 真实记录 | 来源 | 结果 | 字段情况 |
|---|---|---|---|
| 最小非交互调用 | `evidence/usage/minimal_noninteractive.stdout.json` | D 类 `USAGE_UNAVAILABLE` | 无 usage/input/output/total token 字段 |
| 法兰 Agent 干跑 | `evidence/agent/flange_agent.stream.jsonl`（94 行逐条解析） | D 类 `USAGE_UNAVAILABLE` | 无 usage/input/output/total token 字段 |
| 会话导出 | `evidence/usage/session_export_38460946894407682.json` | D 类 `USAGE_UNAVAILABLE` | 仅 `query`/`response`，无 usage/model 字段 |

汇总：**A=0，B=0，C=0，D=3**；真实运行 Token usage 结论为 **`D_UNAVAILABLE`**。

补充探测：官方 CLI 的 stderr 运行日志、隔离 profile 下本地会话轨迹及本机 CLI native 日志检索均未发现 `input_tokens`、`output_tokens`、`total_tokens`、`prompt_tokens`、`completion_tokens` 或 `model_id` 字段；JSON 输出与 stream-json 的 result 事件也均未回显 usage/model。

## 5. 结论

- **F. Token usage：D 类 `UNAVAILABLE`**（无平台原始 usage 数据）。
- 不估算 Token；当前不具备进入正式 Token 对照实验的条件。保留 `DWF02-GAP-05`（OPEN），需官方提供可核验的 A 类 usage 输出后再进入正式实验。