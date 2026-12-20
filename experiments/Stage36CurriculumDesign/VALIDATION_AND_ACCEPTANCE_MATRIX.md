# Stage36 验证与验收矩阵（VALIDATION_AND_ACCEPTANCE_MATRIX）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-08）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 依据：`Stage36Preflight/VALIDATION_MATRIX.md`（TV-01～TV-13 定义）、`Stage36PipelineValidation/STAGE36_PIPELINE_VALIDATION_REPORT.md`（工具链验证证据）、`FINAL_PROJECT_SPEC.md`（最终作品标准）
- 性质：**验收标准设计文档，不是 Stage36 正式开发，也不是 Stage36 验收结果**。当前 Stage36 全部 13 项 TV 的真实状态均为 `NOT_RUN`（Stage36 未启动）；本文件只定义"将来如何判通过"。
- 总原则：**未执行 = NOT_RUN，永不预填 PASS**；"好看 ≠ 工程正确"；"能动 ≠ 运动学正确"；"两引擎画面一致 ≠ 物理正确"。

---

## 1. 五级真实性等级定义与 Stage36 适用性

| 等级 | 定义 | 证明什么 | 不能证明什么 | Stage36 适用性 | 当前状态 |
|---|---|---|---|---|---|
| **STRUCTURE_VALIDATED** | 模型/场景的几何、层级、命名、单位、坐标、关系与契约/源数据子集一致，可复现重建 | 结构组织与几何数据一致 | 受力合理、可施工、符合规范 | **适用**（契约层 + Blender 对象/几何/包围盒 + GLB 传递） | NOT_RUN |
| **KINEMATICS_VALIDATED** | 声明范围内的相机运动与构件状态随时间变化连续、确定、可复现，且与时间轴契约一致 | 运动学（位置/姿态随时间）在声明范围内正确 | 动力学、受力、真实施工过程 | **适用但限定范围**：仅相机插值与程序化装配/施工阶段演示（CONB 简化，标注"非真实仿真"） | NOT_RUN |
| **VISUAL_VALIDATED** | 渲染/成片达到规定视觉标准并通过人工 6 项评分（0 阻断） | 画面质量、构图、可读性、包装 | 物理/工程正确性 | **适用**（材质/灯光/Cycles 静帧/成片/字幕/包装） | NOT_RUN |
| **PHYSICS_VALIDATED** | 基于标定数据与物理求解/实测对照，验证物理模型正确性 | 物理量（荷载、应力、挠度、索力、流体等）正确 | — | **不适用**：Stage36 不做任何物理求解，不标定，不验证；**永远不得标为 PASS** | NOT_RUN（OUT_OF_SCOPE） |
| **ENGINEERING_VALIDATED** | 依据规范/工程计算/审图/实测验证工程合规性 | 工程安全、规范符合性、可施工性 | — | **不适用**：无规范验算、无施工图、无工程计算；**永远不得标为 PASS** | NOT_RUN（OUT_OF_SCOPE） |

**附加声明（不属于五级，但必须单独写明）**：`CROSS_ENGINE_CONSISTENCY`（表现层跨引擎一致性）——仅证明 Blender / Three.js / Remotion 在同一契约与 GLB 下的几何、变换、材质、相机数值一致（阈值见 §4），**不提升到任何物理/工程等级**。

### 1.1 等级升级规则（硬约束）

1. 每一级只能在其全部通过条件 + 证据齐备 + 人工/独立审核确认后才可声明；缺少任一项则保持 `NOT_RUN` 或 `FAIL`。
2. `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 在 Stage36 中**不可达**；任何文档、字幕、图形包装、代码注释、报告出现这两个词的"已验证/通过"声称即为验收 FAIL（TV-11/门 I）。
3. 上一级不自动推导下一级：`STRUCTURE_VALIDATED` ≠ `KINEMATICS_VALIDATED`；`KINEMATICS_VALIDATED` ≠ `PHYSICS_VALIDATED`；`VISUAL_VALIDATED` 与其余等级相互独立。
4. 降级/部分覆盖必须写"目标覆盖 vs 实际覆盖"与未覆盖区间；降级不降低等级定义，只降低可声明的范围。
5. Stage35 归档、Stage36PipelineValidation 工具链证据、Stage36Preflight smoke **均不能**作为 Stage36 任何 TV 的通过证据。

---

## 2. 五级等级通过条件与证据要求

### 2.1 STRUCTURE_VALIDATED

| 项 | 通过条件（全部满足） | 证据要求 |
|---|---|---|
| 契约 | `bridge-visualization-v1` schema 可执行；契约测试 ≥20 项正/负向全 PASS；源数据子集与 Stage25 dump 逐项一致 | schema 文件 + 测试日志/JSON + 源 SHA-256 台账 + `derived_from` |
| Blender 场景 | 对象数/名称/层级 = 清单；几何失败 0；重名 0；包围盒最大误差 ≤1 mm；`.blend` 可被 Blender 4.5.10 重开 | Blender 退出码 + `geometry_check.json` + 重开前后 SHA |
| 单位/坐标 | 契约与引擎统一 m；mm→m 仅契约构建一处；Z-up→Y-up 映射固定 | 契约测试（负向改单位/坐标 FAIL）+ 数值对照 |
| 传递 | GLB 导出对象数/名称/层级/变换与契约一致；未匹配项 0；位置/AABB ≤1 mm、旋转 ≤1e-4 rad、材质数值 ≤1e-5 | TV-09 对照 JSON + 负向删对象/改坐标检出 |
| 可编辑性 | 交付 `.blend` 保留 collection/对象/材质/灯光/相机，不是只交烘焙网格 | 重开报告 + 对象统计 |
| 禁止 | 不得用 `test_scene.blend` / 归档模型直接充当 Stage36 结构 | 交付清单 + `derived_from` 审查 |

### 2.2 KINEMATICS_VALIDATED（声明范围）

| 项 | 通过条件（全部满足） | 证据要求 |
|---|---|---|
| 范围声明 | 明确写"仅相机运动 + 程序化装配/施工阶段演示（CONB 简化，非真实仿真）" | 报告/字幕/文档中的范围声明 |
| 相机 | 4 类机位可加载；位置/朝向/焦距与契约误差在阈值内（位置 ≤1e-3 m、角度 ≤1e-3 rad 或契约定义值）；采样点连续无跳变；无穿模 | TV-05 相机采样 JSON + 抽帧 |
| 分轨 | 相机插值（`cameras[].keyframes`）与构件状态插值（`timeline`）独立采样、独立校验 | 时间轴数据 + 校验报告 |
| 确定性 | 固定 seed；无 `Math.random()`/`Date.now()` 影响；重复渲染 SSIM ≥0.99 min / ≥0.995 mean（视觉等价，非 bit-exact） | 重复渲染日志 + SSIM |
| 禁止 | 不得把插值/补帧状态称为"真实模拟"；不得由此推导受力/施工结论 | 全库检索 + 人工审查 |

### 2.3 VISUAL_VALIDATED

| 项 | 通过条件（全部满足） | 证据要求 |
|---|---|---|
| Cycles | 静帧 ≥3（≥1280×720、32–48 samples、OIDN、非空/非纯色/含材质灯光阴影）；短序列 ≥36 **实际** Cycles 帧（1280×720/12 fps/≥3 s）或完整降级披露 | TV-02/TV-03 日志（设备/版本/采样/降噪/每帧耗时/帧数）+ PNG 哈希 |
| Three.js 离线帧 | ≥150 有效帧，非空比例 100%，记录分辨率/帧率/数量 | TV-04/05 报告 + 帧清单 |
| 成片 | 45–60 s、1920×1080、30 fps、H.264、帧数=时长×30、完整解码退出码 0 且 stderr 为空、≥6 章节、≥18 镜、抽检 ≥8 时间点非空 | TV-06/TV-07/TV-13 + `ffprobe` JSON + 完整解码日志 |
| 字幕/包装 | 字幕 ≥12 条、每章 ≥1 条、单行 ≤18 字、单屏 ≥1.5 s、1080p 可读不遮主体；字体有开源许可记录；示意图标注"非力学计算" | 字幕稿 + 抽帧 + 字体台账 + 禁止词扫描 |
| 镜头来源 | 每个镜头标注来源（ThreeCanvas / 离线帧 / Cycles 静帧 / Cycles 序列 / 2D）；禁止冒充 Cycles | `SHOT_SOURCE_TABLE.md` + 自动覆盖率扫描 |
| 人工验收 | 6 项 0–5 分，**0 阻断项**；审核人/日期/成片 SHA/截图路径齐全；审核人不得由制作人替代 | `docs/VISUAL_ACCEPTANCE.md`（TV-11） |
| 禁止 | 不得以"画面漂亮/两引擎相似/抽帧正常"替代数值对照与完整解码；不得把 Eevee/Three.js 截图/Remotion 补帧冒充 Cycles 实际渲染 | 证据链审查 |

### 2.4 PHYSICS_VALIDATED（不适用，永不 PASS）

| 项 | 说明 |
|---|---|
| Stage36 状态 | `NOT_RUN`（`OUT_OF_SCOPE`），不设通过条件，不提供证据路径 |
| 禁止内容 | 受力、荷载、索力、找形、应力、挠度、抗震、抗风、疲劳、水动力、规范验算等任何数值或结论 |
| 允许内容 | 仅定性结构关系示意（如"荷载传递路径示意"），必须标注"非力学计算、非工程依据" |
| 违反处理 | 出现任一物理/工程声称 → 验收 FAIL，删除并重跑全库禁止词扫描 |

### 2.5 ENGINEERING_VALIDATED（不适用，永不 PASS）

| 项 | 说明 |
|---|---|
| Stage36 状态 | `NOT_RUN`（`OUT_OF_SCOPE`） |
| 禁止内容 | 规范符合性、施工图/审图、IFC/BIM 交付、可施工性、安全结论、造价/工程量结论 |
| 违反处理 | 同 §2.4 |

---

## 3. TV-01～TV-13 验收项矩阵（Stage36 正式开发时逐项判定）

> 状态图例：`NOT_RUN`（未执行）/ `PASS` / `FAIL` / `BLOCKED` / `N/A`（仅 TV 明确允许时）。**当前列全部为 NOT_RUN（Stage36 未启动）**。每一项的完整通过条件与失败处理见 `Stage36Preflight/VALIDATION_MATRIX.md`，本表补充 Stage36 的等级归属、对应课程与证据落点。

| TV | 验收项 | 真实性等级贡献 | 对应课程 | 证据落点（建议） | 当前状态 |
|---|---|---|---|---|---|
| TV-01 | Blender 静态场景与结构契约检查 | STRUCTURE_VALIDATED | L01–L03 | `reports/geometry_check.json`、`reports/contract_test.json` | **NOT_RUN** |
| TV-02 | Cycles 静帧渲染（≥3） | VISUAL_VALIDATED | L07 | `outputs/cycles/still_*.png`、`reports/cycles_still.json` | **NOT_RUN** |
| TV-03 | Cycles 短序列（≥36 实际帧或降级披露） | VISUAL_VALIDATED（KINEMATICS 限定） | L07 | `outputs/cycles/sequence/`、`reports/cycles_sequence.json` | **NOT_RUN** |
| TV-04 | Three.js 加载与运行时契约回读（QA ≥30） | 表现层一致性 | L06 | `reports/three_qa.json`、`reports/readback.json` | **NOT_RUN** |
| TV-05 | 相机运动验证（4 类机位、分轨） | KINEMATICS_VALIDATED | L04、L06 | `contract/cameras.json`、`reports/camera_motion.json` | **NOT_RUN** |
| TV-06 | Remotion 视频输出（45–60 s / 1080p30 / 6 章节） | VISUAL_VALIDATED | L08–L10 | `outputs/stage36_bridge_film.mp4`、`reports/remotion_render.json` | **NOT_RUN** |
| TV-07 | 输出视频完整解码与规格核验 | VISUAL_VALIDATED | L10 | `reports/video_integrity.json`、`ffprobe.json` | **NOT_RUN** |
| TV-08 | 三向一致性（≥3 机位/时间点 × ≥60 构件） | 表现层一致性 | L05、L06、L10 | `reports/consistency_three_way.json`、`reports/negative_tests.json` | **NOT_RUN** |
| TV-09 | Blender→Three.js 资产传递 | STRUCTURE_VALIDATED | L05 | `reports/transfer_compare.json` | **NOT_RUN** |
| TV-10 | Blender/Cycles→Remotion 交付链 | VISUAL_VALIDATED | L08、L10 | `reports/shot_source_table.json`、中间片段哈希 | **NOT_RUN** |
| TV-11 | 人工视觉验收（6 项 0–5 分、0 阻断） | VISUAL_VALIDATED | L10 | `docs/VISUAL_ACCEPTANCE.md` | **NOT_RUN** |
| TV-12 | 契约/负向/回归自动化测试（≥20 项） | STRUCTURE_VALIDATED | L01、L10 | `tests/`、`reports/contract_test.json` | **NOT_RUN** |
| TV-13 | 静态图像抽检（≥8 时间点，辅助） | VISUAL_VALIDATED（辅助） | L10 | `outputs/frames_check/`、抽帧清单 | **NOT_RUN** |

**计数规则**：Stage36 验收报告必须给出 `13 项 = PASS x / FAIL y / NOT_RUN z / BLOCKED w` 的精确计数，且 `x+y+z+w=13`；不得用"基本通过""大部分通过"等模糊表述；`N/A` 不得计入 PASS。

---

## 4. 关键量化阈值（与 Pipeline Validation 一致，不得放宽）

| 项 | 阈值 | 来源 |
|---|---|---|
| 位置/AABB 对照误差（Blender↔GLB↔Three.js） | ≤ **1 mm**（1e-3 m）；Pipeline 实测 AABB 8.97e-08 m、位置 0 m | Pipeline Validation `cross_software_comparison.json` |
| 旋转误差 | ≤ **1e-4 rad**；实测 2.98e-08 rad | 同上 |
| 材质数值（颜色/粗糙度/金属度） | ≤ **1e-5** | Pipeline `threejs_transfer.json` |
| 相机 FOV/参数误差 | ≤ **1e-5**（换算函数单元测试 + 实测） | `TECHNICAL_ARCHITECTURE.md` §4.2 |
| 契约测试 | ≥ **20 项** 正/负向全 PASS，负向必须真实触发 FAIL | TV-12 |
| Three.js QA | ≥ **30 项** PASS 或明示 N/A；控制台错误 0 | TV-04 |
| Three.js 回读误差 | ≤ **1 mm** | TV-04 |
| 离线帧 | ≥ **150** 帧，非空比例 100% | TV-04/TV-05 |
| 成片 | 45–60 s；1920×1080；30 fps；H.264；帧数 = 时长×30 | TV-06/TV-07 |
| 重复渲染 | SSIM min ≥ 0.99，mean ≥ 0.995（视觉等价，非 bit-exact）；Pipeline 实测 min 0.998611 / mean 0.999192 | TV-06 |
| 三向一致性样本 | ≥ **3 机位/时间点** × ≥ **60** 关键构件（或全部在镜构件）；未匹配项 0 | TV-08 |
| 负向篡改 | 100% 检出（单位/坐标/删对象/改相机/帧率/材质） | TV-08、TV-12 |
| 人工视觉 | 6 项 0–5 分；**0 阻断**；建议每项 ≥3 分 | TV-11 |
| 抽检 | ≥ **8** 时间点，覆盖 6 章节 | TV-13 |

**阈值纪律**：阈值在正式开发开始前写入契约/测试常量并冻结；FAIL 时只能修复问题或记 GAP，**禁止修改阈值/删减负向用例过关**。

---

## 5. 验收门 A–J（阶段收口，与 FINAL_PROJECT_SPEC §7 对应）

| 门 | 名称 | 通过条件（全部满足） | 证据 | 当前状态 |
|---|---|---|---|---|
| A | 基线与保护 | 新分支基于批准基线；`git diff` 仅新增交付目录；`main` / Stage24 / Stage25 / Stage35 归档 / 历史课程 / GAP 修改 = 0 | 保护检查报告 + 远程 SHA 比对 | 设计阶段：本任务 PASS（未改历史）；正式开发：NOT_RUN |
| B | 契约与同源 | schema 可执行；契约测试 ≥20 项 PASS；构件数/ID/关系与源子集一致；哈希在册 | 契约测试 JSON + 哈希台账 | NOT_RUN |
| C | Blender | 脚本可复现；对象数=清单；几何失败 0；包围盒 ≤1 mm；≥5 材质；≥3 灯光；`.blend` 可重开 | 检查 JSON + 重开报告 | NOT_RUN |
| D | Cycles | 静帧 ≥3；短序列 ≥36 实际帧或完整降级披露；日志完整；源 `.blend` 哈希不变 | Cycles 日志 + PNG 哈希 | NOT_RUN |
| E | Three.js | 同源加载；QA ≥30 PASS；页面异常 0；回读 ≤1 mm；离线帧 ≥150、非空 100% | QA/回读/帧清单 | NOT_RUN |
| F | Remotion | 45–60 s、1920×1080、30 fps、H.264；帧数精确；抽检 ≥8 非空；≥6 章节；无占位/黑帧；SHA 记录 | 渲染日志 + `ffprobe` + 抽帧 | NOT_RUN |
| G | 跨引擎一致性 | ≥3 机位/时间点 × ≥60 构件三向对照；误差 ≤1 mm；负向 100% 检出；相机换算有文档与实测 | 三向对照 JSON + 负向报告 | NOT_RUN |
| H | 人工视觉验收 | 6 项 0–5 分且 0 阻断；审核人/日期/成片哈希/截图齐全 | `VISUAL_ACCEPTANCE.md` | NOT_RUN |
| I | 真实性 | 全库检索无 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 声称；定性图有"非力学计算"标注；插值状态不称真实模拟 | 禁止词扫描报告 + 人工审查 | NOT_RUN |
| J | 文档与停止 | 报告/GAP/清单/Manifest 完整；新 GAP 初始 OPEN；完成后停止等待独立审核，不自动进入 Stage37 | 交付清单 + `manifest --verify` PASS | NOT_RUN |

---

## 6. 证据分级与可审计性

| 级别 | 证据类型 | 可支撑的结论 | 不可单独支撑 |
|---|---|---|---|
| **E1 机器可执行断言** | 脚本退出码 + JSON 断言（契约测试、几何检查、传递对照、QA、一致性、负向、解码） | STRUCTURE / 表现层一致性 / 规格项 | 视觉质量、教学有效性 |
| **E2 真实产物 + 哈希** | `.blend`、GLB、PNG、MP4 + SHA-256 + 日志 | 产物存在性与可追溯 | 未验证的等级 |
| **E3 人工审查记录** | `VISUAL_ACCEPTANCE.md`、分镜评审、教学验收 | VISUAL_VALIDATED、教学有效性 | 数值一致性（需 E1） |
| **E4 独立审核意见** | 外部/独立审核结论 | 阶段验收/归档资格 | 不能替代 E1–E3 |
| **E5 文档声明** | 报告、README、字幕中的文字 | 仅说明意图/范围 | **任何等级结论（单独无效）** |

**规则**：每个 PASS 至少需要对应 E1 或 E2 + E3；E5 永远不能单独构成 PASS；E2 产物没有 E1 数值对照不能声称一致性；E3 没有 E1/E2 不能声称结构/运动学正确。

---

## 7. 当前状态快照（设计阶段结束时）

| 项 | 状态 | 说明 |
|---|---|---|
| Stage36 TV-01～TV-13 | **13/13 NOT_RUN** | Stage36 未启动，无 Stage36 契约/场景/成片 |
| Stage36 五级真实性 | 全部 **NOT_RUN** | 无可声明等级；`PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 永久 OUT_OF_SCOPE |
| 工具链验证（Stage36PipelineValidation） | PASS（工具链层） | 仅证明 Blender 4.5.10 / GLB / Three.js r160 / Remotion 4.0.550 / FFmpeg 9.1 链路可用；**不是 Stage36 验收结果** |
| 门 A（保护） | 本设计任务 PASS | 未修改 `main`、Stage24/25/35 归档、历史 GAP；仅新增 `experiments/Stage36CurriculumDesign/` |
| 阶段归档 | 未执行 | 本任务不归档、不启动 Stage36 |

---

## 8. 结论

- 五级等级中 Stage36 只可达 `STRUCTURE_VALIDATED` / 声明范围的 `KINEMATICS_VALIDATED` / `VISUAL_VALIDATED` + 表现层跨引擎一致性；`PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 明确不适用、永不 PASS。
- TV-01～TV-13 与门 A–J 均给出可执行通过条件、量化阈值与证据落点；未执行项保持 `NOT_RUN`，计数守恒。
- 验收以 E1/E2/E3 证据为核心，E5 文档声明单独无效；阈值冻结，禁止放宽。
- 本文件是标准设计，不代表 Stage36 已启动或已通过任何验收。
