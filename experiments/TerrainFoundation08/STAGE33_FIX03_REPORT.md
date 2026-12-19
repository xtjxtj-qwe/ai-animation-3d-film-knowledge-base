# STAGE33-FIX03-FINAL 报告：M6 双端验证器最终加固与独立验收准备

> 任务：`TASK-STAGE33-03-FIX-03-FINAL`
> 基线：FIX-02 `c12f065d95d3181ae119a0f3bb7cadff3de89b0f`
> 分支：`learning/terrain-foundation-08-v12-m6-fix03-final`
> 真实性：**P2_TEACHING_APPROXIMATION**（未升级、未标定、未做真实冰川数据验证）
> 状态：开发完成，停止等待独立审核；**未归档 Stage33、未启动 Stage34**

## 1. FIX-02 独立审核发现的问题与根因

| 编号 | 审核发现 | 根因 | 处理 |
|---|---|---|---|
| G1 | Python 对畸形通道身份/末帧可能抛未处理异常 | `data_channels[].name` 未做类型防御即用作 `set`/dict key；末帧非对象时仍 `.get()`；摘要列表对非对象帧直接 `.get()` | `visualization/blender/import_glacier.py` 增加 name 非空字符串检查、末帧/摘要 guard；所有路径结构化返回 `ok=false` |
| G2 | 来源策略只在全局白名单校验，未与通道身份绑定 | FIX-02 用 `solver_only_channels` / `derived_only_channels` / `module_zero_contract` 叠加判断，`z_ELA` 等通道可冒用全局合法但不是本通道的策略 | `CHANNEL_IDENTITY.json` 为 13 通道逐一写入 `allowed_source_policies`；JS/Python/schema validator 均从该文件读取，无第二套策略 |
| G3 | 载荷级时间元数据在 JS/Python 中多为“存在才比较” | 原校验对 `physical_time.*`、`animation_time.*`、`acceleration_ratio` 使用条件判断，缺失时可能被 schema 聚合异常掩盖，Python 端类别也不统一 | 两端独立强制六项元数据存在/类型/有限；统一 `TIME_MAPPING` 类别与 `abs_tol=1e-9`；逐帧索引与布尔类型严格校验 |
| G4 | 新增边界样本双端判断缺少共享证据 | 原 6 fixture + 21 负向未覆盖通道名对象/数组、数值布尔、畸形末帧、时间元数据缺失、逐通道策略错配 | 从真实载荷复制生成 13 类新 fixture；新增 32 类畸形结构/类型边界双端一致性测试 |
| G5 | 文件读取/JSON 解码错误以 traceback 形式暴露 | `read_payload()` 未收敛输入错误 | 文件入口统一抛 `ValueError`；`--validate` CLI 捕获并以结构化 `INPUT_ERROR` 输出，不冒充物理校验通过 |

## 2. 代码修改

| 文件 | 修改 |
|---|---|
| `visualization/schema/CHANNEL_IDENTITY.json` | 13 通道新增 `allowed_source_policies`；保留原身份字段与 `module_zero_contract`，并登记 `source_policy_version=stage33-m6-source-policies-v1` |
| `visualization/schema/channel_identity.mjs` | 导出 `ALLOWED_SOURCE_POLICIES`、`DATA_CHANNELS`、`SOURCE_POLICY_VERSION`；`validateChannelSources()` 改为逐通道合法策略校验；新增 `validateSourcePolicySemantic()`；`getSemanticValidator()` 分发身份与来源两个版本 |
| `visualization/schema/schema_validator.mjs` | 限制 `x-semantic` 仅接受唯一身份文件登记的两个版本，防止第二套语义定义被静默加载 |
| `visualization/schema/VISUALIZATION_SCHEMA.json` | `channel_sources` 增加 `x-semantic: stage33-m6-source-policies-v1` |
| `visualization/exporters/export_visualization.mjs` | `data_channels` 使用身份字段投影 `DATA_CHANNELS`（避免把策略重复写入载荷）；`validatePayloadDetailed()` 强制时间元数据/布尔字段/V_deposit 四类严格校验；末帧非对象不再抛错 |
| `visualization/blender/import_glacier.py` | 异常安全加固、逐通道来源策略、六项时间元数据、bool 排除、V_deposit 四类整体零值契约、输入错误结构化 |

未改 M1–M5 求解器核心方程与 V12 数值结果；M6 载荷 SHA-256 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。

## 3. 新增负向样本与实际结果

`tests/generate_m6_fixtures.mjs` 从 `outputs/visualization/m6_demo_visualization.json` 复制并定点修改，生成 13 类新样本，原 6 类保留：

`channel_name_array`、`channel_name_object`、`channel_name_boolean`、`numeric_string`、`numeric_boolean`、`frame_index_boolean`、`malformed_last_frame`、`missing_physical_time_start`、`missing_physical_time_end`、`invalid_animation_duration`、`invalid_acceleration_ratio`、`wrong_but_allowed_source_policy`、`malformed_channel_sources`。

`node tests/m6_dual_validation.mjs` 实际结果：

| 套件 | 状态 | 检查数 |
|---|---|---|
| M6-DUAL-FIXTURES | PASS | 19（6 原 + 13 新，双端判断一致） |
| M6-DUAL-NEGATIVE | PASS | 21（原负向保留） |
| M6-DUAL-POSITIVE | PASS | 3 |
| M6-DUAL-FIX03-ROBUSTNESS | PASS | 32（畸形结构/类型边界，Python 无未处理异常） |
| M6-PY-INPUT-ERROR | PASS | 2 |

合法样本两端均通过；非法样本两端均拒绝；错误类别可对应；无 Python 崩溃；无一端通过另一端拒绝。

## 4. 全量回归

- `node tests/m6_visualization.mjs`：9 组 PASS。
- `node tests/blender_static.mjs`：2 组 PASS + `BLENDER-IMPORT` NOT_RUN。
- `node tests/m6_dual_validation.mjs`：5 组 PASS（见上表）。
- `node tests/m6_viewer_smoke.mjs`：20/20 PASS；截图、画布证据与帧步进 MP4 已生成。MP4 非实时录屏、非正式成片。
- `node tests/run_all.mjs`：`61 项 = 58 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN`，时间 `2026-12-19T05:50:19.513Z`。

## 5. NOT_RUN 与保护范围

- V12-BUELER-1D：PASS（32 项），不改变原始 V12 的整体状态。
- V12-CISM：NOT_RUN（未安装/未运行 CISM/Glimmer）。
- 原始 V12 占位：NOT_RUN。
- Blender 实际导入/Cycles 渲染：NOT_RUN（Blender 本体未安装）；本轮仅做静态检查与纯 Python 数据校验。
- main 与 Stage26–32 归档成果未修改；Stage28 原始文档未修改；历史 GAP 未关闭/合并/重编号；真实性仍为 P2_TEACHING_APPROXIMATION。

## 6. 审核边界

本轮只封闭上述可复现的校验器缺口；不声称“所有验证器缺口彻底消失”。共享 fixture 与畸形输入测试覆盖的是契约层结构/类型/来源/时间规则，不等同于真实冰川数据验证、Blender 实际导入或成片质量验收。最终结论以独立审核与 `outputs/test_log.json`、`outputs/m6_dual_validation_log.json` 的真实执行记录为准。
