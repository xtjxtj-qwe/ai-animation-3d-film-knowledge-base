# Stage33 · TASK-STAGE33-03-FIX-01 修复报告

> 分支：`learning/terrain-foundation-08-v12-m6-fix01`
> 审核基线：`9591f0604ea81089883387b13ad6b96d80e731b0`
> 工作目录：`experiments/TerrainFoundation08/`
> 真实性等级：**P2_TEACHING_APPROXIMATION**（未升级，未标 `PHYSICS_VALIDATED`）

## 1. 结论

FIX-01 完成。M6 数据接口的契约冲突、静默补零、验证覆盖不足和 Blender 网格更新问题已修复；全量回归 55 项中 52 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN。3 项 NOT_RUN 分别为原始 V12 占位、`V12-CISM`、Blender 实际导入，均未计入 PASS。

M1–M5 求解器核心与 V12 数值结果未改。Stage33 仍为开发完成、等待独立审核；未归档、未启动 Stage34。

## 2. 审核问题与根因

| 编号 | 审核问题 | 根因 |
|---|---|---|
| FIX-A | Schema `layout` 只允许 `cell/face`，实际契约使用 `scalar/categories`；无真实验证器 | Schema 与导出器分离演进；旧测试只做字符串/字段存在性判断 |
| FIX-B | `diag()` 缺字段时静默生成全零数组 | 为兼容模块关闭场景采用默认零值，未区分“真实零值/契约零值/缺失/结构错误” |
| FIX-C | 负向覆盖不足 | 旧测试只覆盖 5 类坏数据，未覆盖 Schema、来源、时间序列与标记组合 |
| FIX-D | Blender 只更新基底前排；元数据只保留末帧场景属性 | 原脚本按单层带状面设计，未把 2 排基底/4 排冰体视为独立可动画顶点集 |
| FIX-E | INDEX 中“Stage33 尚未启动”与 §53“开发中”冲突 | 历史阶段条目未随 §53 新增后同步状态措辞 |

## 3. 修改文件与代码位置

| 文件 | 修改内容 |
|---|---|
| `visualization/schema/VISUALIZATION_SCHEMA.json` | `layout` 枚举补 `scalar/categories`；`truth` 补 `DERIVED`；顶层/网格/帧/通道/时间/单位/`truth_label` 严格化；新增 `initial_bed_elevation_m`、`source_step`、`channel_sources`；`additionalProperties:false` |
| `visualization/schema/schema_validator.mjs` | 新增本地锁定验证器 `stage33-jsonschema-lite-v1`；解释执行 `$ref/type/const/enum/required/properties/items/minItems/maxItems/minimum` 等；未支持关键字直接拒绝 |
| `visualization/exporters/export_visualization.mjs` | 移除 `diag()` 静默补零；`MODULE_ZERO_CONTRACT` 显式契约；`resolveArray/resolveScalar` 区分来源；逐帧 `source_step/channel_sources`；`validatePayload` 先跑真实 Schema 再跑跨字段语义校验 |
| `tests/m6_visualization.mjs` | 保留原 5 组测试；新增 `M6-SCHEMA-VALIDATOR`、`M6-EXPORT-STRICT`、`M6-TIME-STRICT`；新增单独运行入口与 `outputs/m6_test_log.json` |
| `tests/blender_static.mjs` | 新增 Blender 静态检查、纯 Python 数据校验、Blender 未安装时 `BLENDER-IMPORT=NOT_RUN`；输出 `outputs/blender_static_log.json` |
| `tests/run_all.mjs` | 注册新增 M6/Blender 测试 |
| `visualization/blender/import_glacier.py` | 基底 2 排/冰体 4 排逐帧同步；拓扑/顶点数检查；1 BU=1 m；逐帧元数据文本块与场景属性；显式 FPS/fps_base；概念账本声明；`--validate` 无 bpy 数据校验入口 |
| `configs/example_m6_demo.json` | 未改 |
| `scripts/run_m6_demo.mjs` | 未改；重新运行后载荷 SHA 更新 |
| 文档 | `00_Overview/INDEX.md`、`AGENT_USAGE.md`、`CHANGELOG.md`、`README.md`、`STAGE33_M6_VISUALIZATION.md`、`STAGE33_VISUALIZATION_DATA_CONTRACT.md`、`STAGE33_TEST_REPORT.md`、`STAGE33_GAP.md` 同步 |

## 4. 新增测试与实际结果

| 测试 | 结果 | 检查数 | 关键覆盖 |
|---|---|---|---|
| `M6-SCHEMA-VALIDATOR` | PASS | 5 | 实际载荷通过；非法布局/缺字段/非法 truth/坏帧/负沉积拒绝；scalar/categories 通过；未支持关键字拒绝 |
| `M6-EXPORT-STRICT` | PASS | 3 | 缺 q_def/q_slide/SMB、错长度、NaN 全拒绝；模块关闭时 `contract-zero:smb_disabled` 合法零值且来源可查；求解器输入未被改写 |
| `M6-TIME-STRICT` | PASS | 2 | 重复/倒退时间、错映射、多末帧、缺末帧、插值标记错误、冰面失配、负沉积共 8 类拒绝；显式插值标记不误拒 |
| `BLENDER-STATIC` | PASS | 8 | 两排基底/四排冰体逐帧更新、拓扑检查、1 BU=1 m、逐帧元数据、FPS 映射、概念账本声明 |
| `BLENDER-DATA-CHECK` | PASS | 4 | Python 编译通过；合法载荷 ok=true；多末帧拒绝；不依赖 bpy |
| `BLENDER-IMPORT` | NOT_RUN | 0 | Blender 未安装；如实记录，不伪造 PASS |

命令与结果：

- `node tests/run_all.mjs` → **55 项 = 52 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。
- `node tests/m6_visualization.mjs` → 8 组全 PASS；日志 `outputs/m6_test_log.json`。
- `node tests/blender_static.mjs` → 2 组 PASS + 1 组 NOT_RUN；日志 `outputs/blender_static_log.json`。
- `node tests/m6_viewer_smoke.mjs` → **20/20 PASS**；截图、画布证据与 30 帧帧步进 MP4 已重生成。

## 5. 修复前后差异

| 项 | 修复前 | 修复后 |
|---|---|---|
| Schema 验证 | 仅查 `schema_version`/字段存在 | 本地锁定验证器按 schema 解释执行；正负向用例 |
| 缺失诊断 | `diag()` 返回全零数组 | 开启模块拒绝；关闭模块按显式契约零值并标记来源 |
| 逐帧来源 | 无 | `source_step` + 13 通道 `channel_sources` |
| 基底初始基准 | 隐含 `history[0]` | 显式 `grid.initial_bed_elevation_m` |
| delta_z_b 语义 | 文档写 `z_b - z_b[0]` | 改为 `z_b - initial_bed_elevation_m` |
| 时间/标记 | 部分检查 | 严格递增、唯一末帧、动画映射、frame_index 连续、插值来源一致 |
| Blender 基底 | 只更新前排 n 个顶点 | 前后两排 2n 个顶点逐帧更新 |
| Blender 冰体 | 4 排更新但无底部一致性断言 | 4n 顶点逐帧更新，校验 `s-H=z_b` |
| Blender 元数据 | 仅末帧场景属性 | 逐帧场景属性 + `stage33_frame_metadata` 文本块 |
| Blender 时间 | 依赖默认 FPS | `fps=30`、`fps_base=30×frame_duration_s` 显式写入 |
| M6 载荷 SHA | `7ce9270c…` | `dd1a32a9…`（新增来源/初始基底字段，物理场未变） |

## 6. 未运行项目及原因

- `V12-CISM`：CISM/Glimmer 未安装、未运行；官方 2D 径向解析测试非本 1D 直接对照。保持 NOT_RUN。
- 原始 V12 占位：按原始定义仍需完整 Bueler/Glimmer 对照；Bueler 子项 PASS 不代表整体 PASS。保持 NOT_RUN。
- Blender 实际导入：Blender 未安装，未生成 `.blend`，未做关键帧播放或渲染。保持 NOT_RUN；已完成 Python 静态编译与纯数据校验。
- 未做真实冰川数据标定、CISM 独立模型对照、影视级成片 QC。

## 7. 是否改变既有结果

- M1–M5 求解器核心方程、参数、算法、账本：**未改**。
- V12-BUELER-1D 数值结果：**未改**，仍 32/32 PASS。
- V12-CISM：**未运行**，状态不变。
- M6 物理帧数值：**未改**；60 帧仍来自同一求解器快照。SHA 变化仅来自新增来源/初始基底字段。
- 账本残差：冰 `-2.328e-10 m³`，碎屑 `-1.066e-14 m³`，与修复前一致。

## 8. 保护范围核对

- `main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改。
- Stage26–32 归档成果与 Stage28 原始文档未修改。
- 所有历史 GAP 保持原编号和 OPEN；未关闭/合并/重编号。
- 未把 `V12-CISM` 或原始 V12 写成 PASS。
- 未将真实性升级为 `PHYSICS_VALIDATED`。
- 未归档 Stage33，未启动 Stage34。
- Three.js MP4 仍明确为真实帧步进合成，非实时录屏、非正式成片。

## 9. 停止条件

已提交并推送本分支后：**立即停止，等待独立审核。**
