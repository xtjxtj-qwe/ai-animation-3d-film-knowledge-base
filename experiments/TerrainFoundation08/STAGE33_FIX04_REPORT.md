# STAGE33-FIX04-FINAL 报告：M6 Python / JS Schema 契约一致性收尾

> 任务：`TASK-STAGE33-03-FIX-04-FINAL`
> 基线：FIX-03-final `569e25e420280a3c14376956db069eaedf9acd87`
> 分支：`learning/terrain-foundation-08-v12-m6-fix04-final`
> 真实性：**P2_TEACHING_APPROXIMATION**（未升级、未标定、未做真实冰川数据验证）
> 状态：开发完成，停止等待独立审核；**未归档 Stage33、未启动 Stage34**

## 1. FIX-03 独立审核发现的三个问题与根因

| 编号 | 审核发现 | 根因 | 处理 |
|---|---|---|---|
| G1 | Python 与 JSON Schema 必需字段/类型/范围/额外字段规则不一致 | FIX-03 的 `validate_payload()` 只重点校验通道、来源与时间映射；`physical_time.dt_ice_s/dt_ero_s`、`time_scale.interpretation`、`vertical_exaggeration` 及各对象的 `additionalProperties`、最小/最大约束未逐条对齐 Schema | Python 逐项覆盖 `VISUALIZATION_SCHEMA.json` 实际使用的全部规则（必需字段/类型/下限/额外字段/数组长度）；新增 6 类 metadata 结构 fixture |
| G2 | Python 超大整数 `math.isfinite()` 抛 OverflowError | `math.isfinite(10**400)` 在 int→float 转换时抛 OverflowError；原 `_finite()` 未捕获，畸形 JSON 数值可致未处理异常 | `_finite()` 增加 `try/except (OverflowError, TypeError, ValueError)`；int/float 严格判型并排除 bool；嵌套数组超大整数经完整载荷路径返回结构化错误 |
| G3 | Python/JS 仍有通道布局重复硬编码 | Python 维护 `CELL_CHANNELS/FACE_CHANNELS/SCALAR_CHANNELS/DEPOSIT_KEYS`，JS exporter 另写 cell/face/scalar 分类，与 `CHANNEL_IDENTITY.json` 的 `layout` 存在漂移风险 | `CHANNEL_IDENTITY.json` 新增 `layout_contract`（cell=n/face=n+1/scalar/categories）与逐通道 `layout`、`minimum`；两端改为从身份文件派生布局；`V_ice` 保持 Schema 独立字段，不并入 13 通道身份表 |

## 2. 代码修改

| 文件 | 修改 |
|---|---|
| `visualization/schema/CHANNEL_IDENTITY.json` | 新增 `layout_contract_version=stage33-m6-channel-layout-v1`、`layout_contract`、`extra_channels.V_ice`；H/V_transit/V_export 增加 `minimum=0`；保留 FIX-03 来源策略 |
| `visualization/schema/channel_identity.mjs` | 导出 `LAYOUT_CONTRACT`、`validateChannelLayouts`、`getLayoutContract()`；`getSemanticValidator()` 分发布局语义版本 |
| `visualization/schema/schema_validator.mjs` | `SEMANTIC_VERSIONS` 纳入布局契约版本；`x-semantic` 分发布局校验 |
| `visualization/schema/VISUALIZATION_SCHEMA.json` | `channels` 改为由布局语义驱动；`V_ice` 独立字段保留 |
| `visualization/exporters/export_visualization.mjs` | 移除 cell/face/scalar 硬编码分类，改用 `validateChannelLayouts()`；补齐 physical_time/time_scale/额外字段校验 |
| `visualization/blender/import_glacier.py` | 重写数值与结构校验：`_finite()` 异常安全；逐项对齐 Schema；布局从身份文件派生；bool 严格排除；额外字段拒绝 |

未改 M1–M5 求解器核心方程与 V12 数值结果；M6 载荷 SHA-256 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。

## 3. 新增共享负向样本与双端结果

`tests/generate_m6_fixtures.mjs` 从真实载荷复制并定点修改，新增 11 类 + 1 项嵌套超大整数样本：

`missing_dt_ice`、`missing_dt_ero`、`invalid_dt_ice`、`invalid_dt_ero`、`missing_time_interpretation`、`invalid_vertical_exaggeration`、`extra_top_level_field`、`extra_frame_field`、`extra_channel_value_field`、`oversized_integer`、`oversized_integer_nested`、`layout_contract_mismatch`。

`node tests/m6_dual_validation.mjs` 实际结果（FIX-01～FIX-03 全部历史测试保留）：

| 套件 | 状态 | 检查数 |
|---|---|---|
| M6-DUAL-FIXTURES | PASS | 31（原 19 + 新增 12，双端判断一致） |
| M6-DUAL-NEGATIVE | PASS | 21 |
| M6-DUAL-POSITIVE | PASS | 3 |
| M6-DUAL-FIX03-ROBUSTNESS | PASS | 32 |
| M6-PY-INPUT-ERROR | PASS | 2 |
| M6-DUAL-FIX04-NUMERIC | PASS | 9（整数/浮点/bool/非有限/超大整数双端一致） |
| M6-DUAL-FIX04-LAYOUT-SOURCE | PASS | 7（布局来源与结构边界，身份文件驱动） |

合法样本两端均通过；非法样本两端均拒绝；错误类别可对应；无 Python 未处理异常；无一端通过另一端拒绝。

## 4. 全量回归

- `node tests/m6_visualization.mjs`：9 组 PASS。
- `node tests/blender_static.mjs`：2 组 PASS + `BLENDER-IMPORT` NOT_RUN。
- `node tests/m6_dual_validation.mjs`：7 组 PASS（见上表）。
- `node tests/m6_viewer_smoke.mjs`：20/20 PASS。截图、画布证据与帧步进 MP4 已生成。帧步进 MP4 曾出现一次偶发 ffmpeg 空输出，根因为截图刚落盘即被读取的文件竞争；为烟测证据脚本增加一次等待重试（断言阈值与检查项不变）后连续多次 20/20 PASS。MP4 非实时录屏、非正式成片。
- `node tests/run_all.mjs`：`63 项 = 60 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN`，时间 `2026-12-19T06:49:25.641Z`。

## 5. NOT_RUN 与保护范围

- V12-BUELER-1D：PASS（32 项），不改变原始 V12 的整体状态。
- V12-CISM：NOT_RUN（未安装/未运行 CISM/Glimmer）。
- 原始 V12 占位：NOT_RUN。
- Blender 实际导入/Cycles 渲染：NOT_RUN（Blender 本体未安装）；本轮仅做静态检查与纯 Python 数据校验。
- main（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage26–32 归档成果（Stage32 `b4a9de7d637454105a6c7318a226e4d0f45a3625`）未修改；Stage28 原始文档未修改；历史 GAP 未关闭/合并/重编号；真实性仍为 P2_TEACHING_APPROXIMATION。

## 6. 审核边界

本轮只封闭上述三个可复现的契约一致性问题；不声称“所有验证器缺口彻底消失”。共享 fixture 与边界测试覆盖的是契约层结构/类型/布局/来源/时间规则，不等同于真实冰川数据验证、Blender 实际导入或成片质量验收。最终结论以独立审核与 `outputs/test_log.json`、`outputs/m6_dual_validation_log.json` 的真实执行记录为准。
