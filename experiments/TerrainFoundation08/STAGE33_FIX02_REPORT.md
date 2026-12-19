# STAGE33 FIX-02 修复报告：M6 双端数据校验闭环与通道来源契约锁定

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**
> 分支：`learning/terrain-foundation-08-v12-m6-fix02`
> 审核基线：`c57909f9afbdaeff5ed60100037b257bd7f6dd14`（分支 `learning/terrain-foundation-08-v12-m6-fix01`）
> 本轮不修改 M1–M5 求解器核心、不改变 V12 数值结果、不重做 Three.js 场景、不关闭任何 GAP。

## 1. 审核问题与根因

| 编号 | 审核问题 | 根因 | 修复 |
|---|---|---|---|
| A | Python 端只检查长度和少量标量，NaN/Infinity/字符串/布尔值可能漏过 | `validate_payload()` 直接比较与 `len()`，无统一有限数值辅助；异常类型未归一 | 新增 `_finite/_check_number/_check_array/_check_channel_identity/_check_sources`，全部错误带类别、不崩溃 |
| B | Python 端未校验动画时间映射、来源标签、零值契约、插值来源完整性 | FIX-01 只做结构/末帧检查；来源契约只在 JS 端实现 | Python 独立执行 JS 同口径校验；不假设 JS 已先校验 |
| C | JS 端通道身份散落在 exporter 常量与 schema enum，无法保证唯一与一致 | 普通 `enum` 不能保证对象数组内部字段唯一；两处定义可能漂移 | 抽出唯一事实源 `visualization/schema/CHANNEL_IDENTITY.json`；Schema 增加 `uniqueItemProperties` 与 `x-semantic` 语义校验 |
| D | 双端没有同一组合法/非法样本的交叉验证 | 两端各自测试，无法发现判定分歧 | 新增 6 类共享 fixture + 21 类逐项变异 + 3 组正向；错误类别必须可对应 |
| E | 非有限 JSON 样本无法用标准 JSON 字面量表达 | JSON 无 NaN/Infinity 字面量 | 样本用 `null` 或字符串哨兵表示被禁止值；JS 内存测试用真实 `NaN/Infinity`；双端均拒绝 |

## 2. 修改位置

| 文件 | 修改 |
|---|---|
| `visualization/schema/CHANNEL_IDENTITY.json` | **新增**：13 通道唯一身份、零值契约白名单、来源枚举、solver/derived-only 列表 |
| `visualization/schema/channel_identity.mjs` | **新增**：身份加载、`validateChannelIdentity`、`validateChannelSources`、`x-semantic` 分发 |
| `visualization/schema/VISUALIZATION_SCHEMA.json` | `data_channels` 增加 `uniqueItemProperties:["name"]` 与 `x-semantic:"stage33-m6-channels-v1"` |
| `visualization/schema/schema_validator.mjs` | 支持并解释执行上述两个新关键字；未支持关键字仍直接报错 |
| `visualization/exporters/export_visualization.mjs` | CHANNELS / MODULE_ZERO_CONTRACT 改为从唯一身份源导入；新增 `validatePayloadDetailed()`，错误带类别；通道身份与来源语义显式进入结果 |
| `visualization/blender/import_glacier.py` | 重写 `validate_payload()`：全通道有限数值、身份、来源、时间、零值契约、插值、账本；逐帧元数据增加 `channel_sources`；场景记录 identity version |
| `tests/generate_m6_fixtures.mjs` | **新增**：从真实载荷复制生成 6 类共享样本，不伪造物理结果 |
| `tests/fixtures/m6_validation/*.json` | **新增**：6 类样本（1 合法 / 5 非法） |
| `tests/m6_dual_validation.mjs` | **新增**：双端一致性、21 类负向、3 组正向测试 |
| `tests/m6_visualization.mjs` | 原 8 组保留；新增 3 项身份唯一源一致性检查 |
| `tests/blender_static.mjs` | 保留原测试与 NOT_RUN 语义，适配新摘要字段 |
| `tests/run_all.mjs` | 注册 `registerM6Dual` |

## 3. 新增测试与实际结果

| 命令 | 结果 |
|---|---|
| `node tests/m6_visualization.mjs` | **8 组全 PASS**；42 项检查（M6-SCHEMA 9 项） |
| `node tests/blender_static.mjs` | **2 组 PASS + 1 组 NOT_RUN**；12 项检查；`BLENDER-IMPORT` 因 Blender 未安装 NOT_RUN |
| `node tests/m6_dual_validation.mjs` | **3 组全 PASS**；30 项检查：6 fixture + 21 负向 + 3 正向 |
| `node tests/m6_viewer_smoke.mjs` | **20/20 PASS**；截图、画布证据与 30 帧帧步进 MP4 重新生成 |
| `node tests/run_all.mjs` | **58 项 = 55 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**（时间 `2026-12-19T05:33:04.545Z`） |

三项 NOT_RUN 保持：原始 V12 占位、`V12-CISM`、Blender 实际导入。未删除旧测试，未降低任何阈值。

### 3.1 双端负向覆盖（两端均拒绝）

q_def NaN、q_slide Infinity、SMB NaN、erosion_rate Infinity、delta_z_b NaN、V_transit NaN、V_export Infinity、V_ice NaN、V_deposit 类别 NaN、来源缺通道、来源加未知通道、非法来源标签、几何通道冒用 contract-zero、通道名重复、通道遗漏、单位错误、布局错误、animation_time_s 错误、source_step 倒退、插值帧来源不完整、非插值帧误标 display-only。共 21/21 双端一致拒绝。

### 3.2 正向覆盖（两端均通过）

真实 60 帧原始载荷；模块关闭时 `contract-zero:smb_disabled` 合法零值；插值显示帧全部 `interpolated:display-only` 的结构测试副本（非物理证据）。

## 4. 未运行项目

- **Blender 实际导入**：NOT_RUN。环境无 Blender/`bpy`；仅执行 Python 静态编译、数据校验与转换逻辑检查，不宣称导入通过。
- **CISM/Glimmer 独立模型**：NOT_RUN。见 `STAGE33_V12_CISM_RESEARCH.md`。
- **真实冰川数据标定 / `PHYSICS_VALIDATED`**：未执行、不允许声称。

## 5. 不变项核验

- M1–M5 求解器核心与方程**未修改**；示例确定性沿用 FIX-01 结果（M1 `8b4a22ac…`、full `60d0b00f…`）。
- V12-BUELER-1D 仍 **32/32 PASS**，数值结果未改。
- M6 载荷 SHA 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`，与 FIX-01 一致；物理场未变。
- Three.js 浏览器入口与 P2 声明未改；MP4 仍为帧步进合成，非实时录屏、非成片。
- 所有历史 GAP 保持原编号与 OPEN；未关闭/合并/重编号。
- `main`、Stage26–32 归档成果、Stage28 原始文档未修改。

## 6. 保护范围与最终真实性

- 未归档 Stage33，未启动 Stage34，不自行派发下一任务。
- V12 三状态继续分离：`V12-BUELER-1D` PASS；`V12-CISM` NOT_RUN；原始 V12 占位 NOT_RUN。
- 最终真实性等级：**P2_TEACHING_APPROXIMATION**。本轮是数据接口一致性修复，不是物理验证或真实性升级。

## 7. 关联

`STAGE33_FIX01_REPORT.md`｜`STAGE33_VISUALIZATION_DATA_CONTRACT.md`｜`STAGE33_M6_VISUALIZATION.md`｜`STAGE33_TEST_REPORT.md`｜`STAGE33_GAP.md`｜`outputs/test_log.json`｜`outputs/m6_dual_validation_log.json`｜`outputs/m6_viewer_smoke.json`
