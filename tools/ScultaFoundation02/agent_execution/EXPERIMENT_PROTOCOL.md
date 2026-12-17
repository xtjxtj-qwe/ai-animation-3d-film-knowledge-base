# Agent 实验记录协议（TASK-SCULTA-02-AGENT-EXEC-01）

- 协议版本：`sculta02-agent-exec-pilot-protocol-v1`
- 基线：分支 `tools/sculta-foundation-02-agent-exec-01`，从已验收提交 `11331f4fc3b4d24da90a79ec71294d97a04def6c` 创建
- 新增范围：仅 `tools/ScultaFoundation02/agent_execution/`；不修改原始参考运行、验证报告、第一阶段与 Stage26～32 / main
- 当前执行状态：**协议已建立；环境调查未通过，12 次试运行全部 `BLOCKED`（0 完成 / 0 失败 / 12 阻塞）**

## 1. 目标与边界

本协议用于“每个组合 1 次重复”的 12 次初步 Agent 试运行（2 引擎 × 2 模式 × 3 对象 × 1 重复）的数据采集与复核。它不替代原 36 次完整矩阵，也不会把 12 次初步试验冒充 36 次完整实验；不启动 Stage33，不归档 TASK-SCULTA-02，不启动 TASK-SCULTA-03。

硬性前提（全部满足才可执行正式试运行）：
1. 能启动每次独立、可追溯的 Agent 会话，并保存原始会话记录；
2. 能从平台取得 A 类真实 Token 数据（输入/输出/总 Token），并记录模型与会话标识；
3. 同一实验组合的 Agent 模型/版本、规格、验收标准一致；不提供最终模型或参考脚本；不人工替 Agent 建模。

当前审计结论见 `ENVIRONMENT_AUDIT.md`：前提 1、2 不满足，因此不启动试运行；Token 对照试验按任务要求停止。

## 2. 12 次试运行矩阵

| 引擎 | 模式 | 对象 | 次数 |
|---|---|---|---:|
| Sculta | Cold Start | Flange / Gearshaft / Bearing Housing | 各 1 |
| Sculta | Skill Prepared | Flange / Gearshaft / Bearing Housing | 各 1 |
| Blender | Cold Start | Flange / Gearshaft / Bearing Housing | 各 1 |
| Blender | Skill Prepared | Flange / Gearshaft / Bearing Housing | 各 1 |

- `run_id` 规则：`ENGINE-MODE-OBJECT-01`，如 `SCULTA-COLD-FLANGE-01`、`BLENDER-SKILL-HOUSING-01`。
- 12 条计划记录见 `evidence/pilot_runs_manifest.json`；当前全部 `completion_status=BLOCKED`、`blocker_code=ENV_AUDIT_NOT_PASSED_NO_AGENT_SESSION_OR_TOKEN_DATA`，所有不可得字段为字符串 `UNAVAILABLE`。
- 每条运行未来使用独立目录 `evidence/pilot_runs/<RUN_ID>/`；当前为空，不存在任何伪造输出。

## 3. 复用已冻结的模型规格

直接引用 `../MODEL_SPECIFICATIONS.md`（`sculta02-model-spec-v1`），统一公差：主要尺寸/孔位 ≤0.1 mm，角度 ≤0.1°，齿形/多边形离散近似单独报告；不得降低要求：

- **带孔法兰**：外径 Ø100 mm、厚 12 mm、中心通孔 Ø30 mm 贯穿、6×Ø10 mm 贯穿孔、PCD 72 mm、60° 均布首孔 0°、外圆柱上下边缘 1 mm×45° 倒角（探针 z=5.5 mm 外半径约 49.5 mm）、统一材质 Steel 示意。
- **齿轮轴组件**：3 个独立部件 `shaft`/`gear`/`ring`；轴总长 120 mm，左/右轴颈 Ø15（各 15 mm 长），主轴 Ø20，中间 Ø24 长 12；齿轮模数 2、30 齿、压力角 20°、齿宽 12 mm（X∈[6,18]）、分度圆 Ø60、齿顶 Ø64、齿根 Ø55、中心孔 Ø20，必须真实渐开线齿形；挡圈外径 Ø30、内径 Ø15、厚 4 mm（X∈[56,60]），三部件不得布尔合并。
- **轴承座**：底座 100×60×12 mm（底面 Z=0），总高 65 mm；圆柱凸台 Ø54×40 沿 X 轴、中心 (0,0,38)；中央支撑体 40×44×38 中心 (0,0,29)；2 条加强筋位于 Y=±26（X=31），与底座/凸台真实连通合并为单一实体；轴承外圆安装孔 Ø42 沿 X 轴贯通；底座 4×Ø10 孔位于 (±38,±18) 沿 Z 贯穿；底座四条外竖直棱 1 mm 倒角；水密且无拓扑缺陷。

## 4. 两种模式

### A. Cold Start
- 只提供统一任务书 + 对象规格 + 验收标准；**不提供** Sculta/Blender 专用 Skill、预写建模脚本或对象解法。
- 允许 Agent 使用正常可用的帮助/文档发现机制（如 `sculta --help`、`sculta spec`、Blender API 帮助）；所有查阅与探索消耗必须计入日志/成本（若取得真实 Token）。
- 若无法创建全新隔离上下文，不得把带着本任务历史记忆的同一会话标成 Cold Start。

### B. Skill Prepared
- Sculta：提供第一阶段冻结 Skill Draft `tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md`（版本 `phase1-SCULTA_AGENT_SKILL_DRAFT`，SHA256 `303c23f561be453737b184746cd66cc1600f0aa51deeb715277999bf00be135f`，只读引用）。
- Blender：提供冻结 Skill `tools/ScultaFoundation02/skills/BLENDER_AGENT_SKILL_DRAFT.md`（版本 `sculta02-blender-skill-draft-v1`，SHA256 `5c19720d3be478e8ef3f283b89ca04f3f6f7230384f73907f0de947755da032a`）。
- 仅在隔离实验工作区提供副本/只读引用；**不得安装到生产 Agent**或修改生产配置；不同运行不得临时改 Skill 内容；若 Skill 文件变化，必须重算 SHA256 并另起批次，不能混统计。

## 5. 公平性与可执行约束

- 两引擎使用同一模型/版本（若平台限制导致不同，必须逐 run 记录差异并在分析时分层，不得宣称同模型对照）。
- 同组合使用同一任务书、同一规格、同一质量验收脚本与阈值；Sculta 与 Blender 难度不得人为倾斜。
- 禁止提前提供最终模型/参考脚本；禁止把 `tools/ScultaFoundation02/models/` 或 `evidence/raw/reference_engine_runs/` 参考脚本作为 Agent 输出；禁止人工修模后记作 Agent 成果。
- 每次运行独立工作目录；失败/重试/修复全部保留，不删失败样本；修复上限 5 轮，超出判 `FAILED`。
- 环境配置成本（PATH/CLI 路径、目录初始化、Skill 拷贝等）与 Skill 准备成本单独记录，不混入 Agent 建模 Token 后忽略。

## 6. 每次运行必须记录的字段

Schema 见 `EXPERIMENT_SCHEMA.json`（draft 2020-12）。字段与说明：

| 字段 | 说明 / 取值 |
|---|---|
| `run_id` | 唯一编号 `SCULTA-COLD-FLANGE-01` 等 |
| `engine` | `Sculta` / `Blender` |
| `mode` | `Cold Start` / `Skill Prepared` |
| `object` | `Flange` / `Gearshaft` / `Bearing Housing` |
| `repeat` | 本试运行固定 `1` |
| `agent_id` | 平台/运行器提供的 Agent 标识；无法取得写 `UNAVAILABLE` |
| `session_id` | 真实可追溯会话 ID；无法取得写 `UNAVAILABLE` |
| `model` | 实际模型名称/版本；无法取得写 `UNAVAILABLE` |
| `started_at` / `completed_at` | ISO 8601 起止时间；未执行写 `UNAVAILABLE` |
| `input_tokens` / `output_tokens` / `total_tokens` | 平台 A 类真实整数；否则一律 `UNAVAILABLE` |
| `token_source` | `classification` ∈ `A_PLATFORM_REAL` / `B_AGENT_ESTIMATE` / `C_LOCAL_TOKENIZER_ESTIMATE` / `D_UNAVAILABLE`；含 `platform_record_ref`（A 类必填原始 usage 记录定位符）与 `notes` |
| `tool_calls` | 平台/会话可核对的工具调用次数；不可得写 `UNAVAILABLE` |
| `retries` | 修复与重试次数；不可得写 `UNAVAILABLE` |
| `completion_status` | `COMPLETED` / `FAILED` / `BLOCKED` |
| `blocker_code` | 阻塞原因码（可为 `null`） |
| `output_files` / `output_hashes` | 最终输出相对路径列表与逐文件 SHA256 |
| `validation_result` | 独立几何/下游验收结果或 `UNAVAILABLE` |
| `evidence` | 原始会话/日志/命令/产物位置列表 |

Token 规则：只有 `token_source.classification=A_PLATFORM_REAL` 且有原始平台 usage 记录定位符时，token 字段才允许写整数；`B`/`C` 类估算只能放辅助诊断字段，不能填入 token 字段或正式比较；若平台不提供，统一写 `UNAVAILABLE` 并记 `D_UNAVAILABLE`。`total_tokens` 应为输入+输出（平台若有缓存/工具 Token 单列，不重复累加）。

## 7. 每次运行的标准工作流与验收

1. 初始化独立运行目录，记录环境版本（Sculta 0.4.7、Blender 4.5.10 LTS、Node、Python、时间、Skill SHA256）。
2. 运行器启动新 Agent 会话并记录 `session_id`/`model`/起止时间/usage；保存原始会话记录（含所有工具调用与重试）。
3. 注入统一任务书与对象规格（Skill Prepared 另提供对应冻结 Skill）；不注入解法。
4. Agent 自行建模→自检→最多 5 轮修复→导出 GLB（Sculta 另导出 STEP/STL；Blender 另导出 STL）。
5. 独立质量验证（复用 `tools/ScultaFoundation02/scripts/geometry_validation/validate_geometry.py`）：外形尺寸、孔径/孔位/孔距、齿轮真实齿形/齿数、轴与挡圈结构、轴承座安装孔与加强筋、倒角、部件数量、边界边=0、非流形边=0、退化面=0、自相交=0、体积、水密性。
6. 下游验证：Blender 重导入 GLB；three.js r160 `GLTFLoader.parse`；WebGL 未实际运行必须标 `webgl_render_tested=false`，不得把解析成功表述为 WebGL 渲染通过。
7. 将 Agent 原始输出与参考模型分开存放于 `evidence/pilot_runs/<RUN_ID>/`，不混入 `models/` 原始参考目录。
8. 记录失败/重试/修复及费用归因（Agent 建模 Token、工具/环境配置成本、Skill 准备成本、完整工作流总成本分别列示）。

## 8. 自动采集与校验脚本（本目录）

- `scripts/build_pilot_manifest.mjs`：生成 12 条计划记录（当前全 `BLOCKED`、Token `UNAVAILABLE`）。
- `scripts/analyze_pilot_tokens.mjs`：仅接受 A 类真实 Token；当前输出 `evidence/pilot_token_analysis.json` 状态 `INSUFFICIENT_DATA_ALL_UNAVAILABLE`，所有均值/差值/节省率 `UNAVAILABLE`。
- `scripts/validate_agent_execution.mjs`：校验交付物、schema、manifest 无伪造、探测证据 SHA256、仓库保护；日志 `logs/agent_execution_validation.log`。
- `scripts/run_environment_probes.ps1`、`scripts/probe_sculta_mcp.mjs`、`scripts/collect_runtime_observations.mjs`：环境能力探测与原始证据采集脚本（可复现；不是试运行建模）。

## 9. 当前停止规则

环境审计未通过（无隔离可追溯 Agent 会话、无 A 类真实 Token），因此本协议第 2 节 12 次运行保持 `BLOCKED`，不执行 Token 对照，不产出平均 Token/节省率结论，不启动 36 次完整实验。待外部提供授权运行器与平台 usage 导出后，先按 `GAP.md` 的 SCULTA-GAP-036/037/039 解决准入，再重跑本协议。