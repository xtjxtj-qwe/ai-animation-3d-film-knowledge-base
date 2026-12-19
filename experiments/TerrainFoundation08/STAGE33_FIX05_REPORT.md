# STAGE33-FIX05-FINAL 报告：整数字段 JS/Python 数值边界一致性收尾

> 任务：`TASK-STAGE33-03-FIX-05-FINAL`
> 基线：FIX-04-final `2317cf3a061439742110799794c3115ba2158268`
> 分支：`learning/terrain-foundation-08-v12-m6-fix05-final`
> 真实性：**P2_TEACHING_APPROXIMATION**（未升级、未标定、未做真实冰川数据验证）
> 状态：开发完成，停止等待独立审核；**未归档 Stage33、未启动 Stage34**

## 1. FIX-04 独立审核发现的问题与根因

| 编号 | 审核发现 | 根因 | 处理 |
|---|---|---|---|
| G1 | Python `_check_int()` 缺少有限数值范围检查，可能接受 JS JSON 数值体系无法有限表示的整数，造成双端对同一载荷判断不一致 | JSON.parse 将超出 JS Number 表示范围的整数（如 400 位）解析为 `Infinity`，`Number.isInteger(Infinity)` 为 `false`；而 Python `int` 为任意精度，`_check_int()` 原仅做 `_is_int()` + 下限比较，会接受同一载荷 | `_check_int()` 增加 `_finite(value)` 约束：拒 bool、拒低于下限、拒无法表示为有限 JS Number 的整数；`float(value)` 的 OverflowError 由 `_finite()` 既有 `try/except` 捕获，不抛未处理异常 |

定位说明：本轮修复**仅为整数类型边界**，`_finite()` 职责不变（仍负责 number 字段的有限性），未通过放宽 `_finite()` 修复整数问题；未引入 2^53 安全整数限制，普通大于 2^53 但仍为有限 JS Number 的整数仍可通过。

## 2. 代码修改

| 文件 | 修改 |
|---|---|
| `visualization/blender/import_glacier.py` | `_check_int()` 增加 `_finite(value)` 有限 JS Number 约束，并重整 BOOL/下限/超限三类拒绝路径；注释明确与 JS `Number.isInteger()` 对齐语义。覆盖字段：`grid_definition.n`、`animation_time.frame_count`、`frames[].frame_index`、`frames[].source_step`（`grid_definition.dimension` 仍按整数 1 精确匹配，超大整数本就被拒绝） |
| `tests/generate_m6_fixtures.mjs` | 新增 `writeOversizedIntegers()` 多标记写入器；从真实载荷复制生成 4 类整数字段超大值样本，超大值以真实 JSON 数字字面量写入（非字符串哨兵） |
| `tests/m6_dual_validation.mjs` | FIXTURES 组登记 4 类新样本；新增 `M6-DUAL-FIX05-INTEGER` 套件（15 项），逐样本 JS/Python 独立执行、双端拒绝、无 `PYTHON_ENTRY` 异常、错误类别符合预期 |

未改 M1–M5 求解器核心方程与 V12 数值结果；M6 载荷 SHA-256 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。

## 3. 新增共享负向样本（4 类）

| 样本 | 定点修改 | 双端预期 |
|---|---|---|
| `oversized_source_step.json` | 首帧 `source_step` = 400 位整数，后续帧保持原严格递增序列 | JS/Python 均拒绝，类别 `TIME_MAPPING` |
| `oversized_source_step_sequence.json` | 三帧 `source_step` 均为递增超大整数（400/401/401 位） | JS/Python 均拒绝，类别 `TIME_MAPPING` |
| `oversized_frame_index.json` | `frames[1].frame_index` = 400 位整数 | JS/Python 均拒绝，类别 `STRUCTURE` |
| `oversized_grid_n.json` | `grid_definition.n` = 400 位整数 | JS/Python 均拒绝，类别 `STRUCTURE` |

样本全部来自真实 `m6_demo_visualization.json` 的复制 + 定点修改，不伪造物理模拟结果。

## 4. 整数边界测试明细（`M6-DUAL-FIX05-INTEGER`，15 项 PASS）

| 组 | 覆盖 |
|---|---|
| 内存用例（10 项） | 普通整数通过（frame_count=3）；普通浮点数在 number 字段通过（dt_ero_s=100.5）；bool 在整数字段拒绝（frame_index=true）；bool 在 number 字段拒绝（dt_ice_s=true）；NaN 拒绝；正/负 Infinity 拒绝；字符串数值拒绝；负数整数拒绝（grid.n=-3）；低于下限整数拒绝（grid.n=2） |
| 文件用例（5 项） | number 字段超大整数、source_step 超大整数、递增超大整数序列、frame_index 超大整数、grid.n 超大整数；均双端拒绝且 Python 无 `PYTHON_ENTRY` |

`node tests/m6_dual_validation.mjs` 实际结果（FIX-01～FIX-04 全部历史测试保留）：

| 套件 | 状态 | 检查数 |
|---|---|---|
| M6-DUAL-FIXTURES | PASS | 35（原 31 + 新增 4，双端判断一致） |
| M6-DUAL-NEGATIVE | PASS | 21 |
| M6-DUAL-POSITIVE | PASS | 3 |
| M6-DUAL-FIX03-ROBUSTNESS | PASS | 32 |
| M6-PY-INPUT-ERROR | PASS | 2 |
| M6-DUAL-FIX04-NUMERIC | PASS | 9 |
| M6-DUAL-FIX04-LAYOUT-SOURCE | PASS | 7 |
| **M6-DUAL-FIX05-INTEGER** | **PASS** | **15** |

合法样本两端均通过；非法样本两端均拒绝；错误类别可对应；无 Python 未处理异常；无一端通过另一端拒绝。

## 5. 防回退核验（G4）

- `CHANNEL_IDENTITY.json` 仍为 13 通道身份、逐通道来源策略与 cell/face/scalar/categories 布局的唯一事实源（identity_version `stage33-m6-channels-v1`）。
- Python/JS 均未重新引入 `CELL_CHANNELS`/`FACE_CHANNELS`/`SCALAR_CHANNELS` 硬编码分类（扫描为空）。
- `V_ice` 仍为 Schema 独立字段，位于 `extra_channels`，不并入 13 通道身份表。
- M1–M5 求解器核心方程与 V12-BUELER-1D 数值结果未改。

## 6. 全量回归

- `node tests/m6_visualization.mjs`：9 组 PASS。
- `node tests/blender_static.mjs`：2 组 PASS + `BLENDER-IMPORT` NOT_RUN。
- `node tests/m6_dual_validation.mjs`：8 组 PASS（见上表）。
- `node tests/m6_viewer_smoke.mjs`：20/20 PASS；帧步进 MP4 生成成功（retries=0）。MP4 非实时录屏、非正式成片。
- `node tests/run_all.mjs`：`64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN`，时间 `2026-12-19T07:37:56.449Z`。

## 7. NOT_RUN 与保护范围

- V12-BUELER-1D：PASS（32 项），不改变原始 V12 的整体状态。
- V12-CISM：NOT_RUN（未安装/未运行 CISM/Glimmer）。
- 原始 V12 占位：NOT_RUN。
- Blender 实际导入/Cycles 渲染：NOT_RUN（Blender 本体未安装）；本轮仅做静态检查与纯 Python 数据校验。
- main（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage26–32 归档成果（Stage32 `b4a9de7d637454105a6c7318a226e4d0f45a3625`）未修改；Stage28 原始文档未修改；历史 GAP 未关闭/合并/重编号；真实性仍为 P2_TEACHING_APPROXIMATION；未进行空间清理。

## 8. 审核边界

本轮修复的是**整数字段的 JS/Python 数值边界一致性**，不宣称物理验证能力升级，也不声称“所有验证器缺口彻底消失”。共享 fixture 与边界测试覆盖的是契约层类型/数值规则，不等同于真实冰川数据验证、Blender 实际导入或成片质量验收。最终结论以独立审核与 `outputs/test_log.json`、`outputs/m6_dual_validation_log.json` 的真实执行记录为准。
