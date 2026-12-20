# Stage36 正式开发启动申请（STAGE36_LAUNCH_APPLICATION）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-10）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 申请分支：`audit/stage36-curriculum-design-01`（仅含设计交付）
- 性质：**启动申请文档。本任务未启动 Stage36 正式开发**：未创建 `learning/bridge-production-01` 或任何 Stage36 开发分支，未创建 `experiments/BridgeProduction01/`，未制作桥梁模型/课程视频/成片，未修改 `main`、Stage24/25/35 归档或历史 GAP。
- 申请对象：独立审核（ChatGPT）+ 用户授权。

---

## 1. 申请摘要

| 项 | 内容 |
|---|---|
| 申请事项 | 批准 **Stage36 / `BRDG-PROD-01`「桥梁工程三维表现、Cycles 渲染与 Remotion 成片」** 正式开发 |
| 建议分支 | `learning/bridge-production-01`（**候选名，尚未创建**） |
| 建议目录 | `experiments/BridgeProduction01/`（**尚未创建**） |
| 建议基线 | 本申请分支 HEAD（`audit/stage36-curriculum-design-01` 经审核后的提交） |
| 建议范围 | 10 课 / 6 模块 / P0–P8 贯穿项目 / 3 个开发波次 / 45–60 s 成片 |
| 建议结论 | **建议有条件启动（CONDITIONAL GO）**：满足 §7 全部前置条件后，批准 Wave 1；每波结束独立审核，不自动进入下一波 |
| 真实性上限 | `STRUCTURE_VALIDATED` + 声明范围的 `KINEMATICS_VALIDATED` + `VISUAL_VALIDATED` + 表现层跨引擎一致性；**不宣称** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` |

---

## 2. 已完成的前置条件

| # | 前置条件 | 状态 | 证据 |
|---|---|---|---|
| 1 | Stage24 独立审核 + 正式归档 | **完成** | `archive/stage24-bridge-foundation-01` @ `7d619ea0…`；`ACCEPTED_WITH_DISCLOSED_LIMITATIONS` |
| 2 | Stage25 独立审核（两轮）+ 正式归档 | **完成** | `archive/stage25-bridge-foundation-01` @ `0deb0e13…`；审核 02 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` |
| 3 | Stage35 归档（方法参考） | **完成** | `archive/stage35-ero-07` @ `0047d590…`（只读；不作为 Stage36 验证） |
| 4 | Stage36 Preflight（范围/边界/资产/验证矩阵） | **完成** | `experiments/Stage36Preflight/`（TV-01～TV-13 定义、57 条资产台账、归档保护） |
| 5 | Stage36 Pipeline Validation（端到端工具链） | **完成，PASS** | `experiments/Stage36PipelineValidation/` @ `2ac7c296…`：Blender 4.5.10 → GLB → Three.js r160 → `@remotion/three` → Remotion 4.0.550 MP4（12 s/1080p30/360 帧）→ FFmpeg 9.1 完整解码 → 重复渲染 SSIM min 0.998611 / mean 0.999192；坐标/单位对照误差 0 m / 8.97e-08 m；Cycles CPU 静帧/6 帧序列 + CUDA 极小 smoke |
| 6 | 启动资格 G1–G7 | **全部 MET（用于提交申请）** | `STAGE36_PIPELINE_VALIDATION_REPORT.md` §5（G3/G4 重评 MET） |
| 7 | 资产台账 | **完成** | 57 条 = 45 VERIFIED / 9 PENDING / 3 REJECTED + 5 条验证专用资产（独立统计）；Remotion 许可条件已记录（`REM-LIC-001`，带条件 VERIFIED，非无条件许可） |
| 8 | 版本基线锁定 | **完成** | `TECHNICAL_ARCHITECTURE.md` §1：Blender 4.5.10、Cycles CPU 基线、Three.js r160(0.160.0)、Remotion 4.0.550、Node 22.23.2、React 18.3.1、TS 5.6.3、FFmpeg 9.1、Python 3.13.16 |
| 9 | 存储治理与预算 | **完成** | `STORAGE_AND_RESOURCE_BUDGET.md`；G 盘唯一位置；实测项目根 84 MB、G 盘 20 GB 可用；统一预算：预警线 3.2 GB、工作树峰值硬上限 3.5 GB、长期保留 0.3–1.0 GB（硬上限 1.2 GB）、每波次新增入库分级（目标 ≤ 0.4 GB / > 0.4 GB 预警审核 / 硬上限 0.6 GB / > 0.6 GB 暂停申请调整）、G 盘可用 ≥10 GB |
| 10 | 课程设计 / 路线 / 项目规格 / 技术架构 / 教学方法 / 资产计划 / 验收矩阵 / 风险登记 | **完成** | 本交付目录共 **17 个文件**：核心课程设计文档 **11 份**（含 `README.md`）、修正与审核报告 **5 份**（`FIX01_REPORT.md`、`FIX01_CONSISTENCY_SCAN.md`、`FIX02_REPORT.md`、`FIX03_REPORT.md`、`FIX04_REPORT.md`）、`EVIDENCE_MANIFEST.json` **1 份**；Manifest 入表 16 个文件 + 自身 1 个 |
| 11 | 历史保护 | **本任务保持** | `main` @ `2e090561…`、Stage24/25/35 归档 SHA 未变；GAP 未改；无正式开发分支 |

---

## 3. 尚未解决的问题（须在正式开发前或过程中闭环）

| # | 问题 | 影响 | 当前状态 | 计划闭环 |
|---|---|---|---|---|
| 1 | **Remotion 许可主体资格未确认**：`remotion` / `@remotion/cli` / `@remotion/renderer`（4.0.550）为专有 **Remotion License**（非 OSI；`@remotion/three` 4.0.550 为 MIT，但依赖 Remotion 运行时仍受 Remotion License 约束）。4.0.550 LICENSE 原文：Free License 适用个人、≤3 名员工的营利组织、非营利/非营利组织、尚未商业使用的评估者；个人（含商业视频制作）可按 Free License 免费使用，但不得出售/出租/再许可 Remotion 代码或其衍生产品；不符合 Free License 主体资格须购买 Company/Enterprise License。4.0 与未来 5.0 许可条件不可混用（5.0 改变人数统计与遥测条款）。以上为工程记录，非法律意见 | 生产/商业使用合规 | OPEN（`REM-LIC-001` 带条件 VERIFIED） | **正式生产前阻断门（C3）**：由实际使用主体确认 Free License 资格并记录存档（+ 官方许可快照）；不合格先购相应许可或另审方案；保持 4.0.550 不升级 5.x |
| 2 | **依赖安装待批准**：`npm ci` 需联网安装锁定依赖（Remotion 4.0.550 等） | 无法渲染/合成 | 待批准（安全规则要求报告后批准） | 启动前提交包清单/版本/来源/影响并获批准 |
| 3 | **Cycles→Remotion 集成未实测** | 短序列/静帧接入成片方式未验证 | NOT_TESTED | Wave 2 末用最小样例验证；失败则改用离线帧/ThreeCanvas 主路径并披露 |
| 4 | **Cycles GPU 仅极小 smoke**：CUDA 320×180/4 samples；OptiX/HIP/oneAPI 未测 | GPU 不能作为生产能力 | 已披露 | 仅用 CPU 基线；GPU 不作为承诺 |
| 5 | **9 条 PENDING 资产**：7 项 Stage36 正式资产（契约/材质/灯光/相机/`.blend`/成片/验证套件）+ `AUD-000` + `AUD-NEW-001` | 正式资产尚未创建 | PENDING（按规则保持） | 各波次按准入规则创建并验证后转 VERIFIED |
| 6 | **3 条 REJECTED 资产**：外部贴图/HDRI、外部音频、网络参考图 | 无外部素材可用 | 永久 REJECTED | 不使用；程序化材质 + 默认无音频 |
| 7 | **中文字体未选定** | 字幕渲染与许可 | 未选定 | L09 前选定可核验开源许可中文字体并登记许可+SHA |
| 8 | **音频策略**：默认无音频 | 成片无 BGM/SFX | 已定默认无音频 | 如需音频，仅项目原创合成并登记；否则明确声明无音频交付 |
| 9 | **精细节点网格不做** | 构件细节上限 | 已知限制 | 作为 GAP 披露，不夸大细节 |
| 10 | **Stage36 正式目录/分支/基线 SHA 未定稿** | 启动任务书需要 | 待用户确认 | 写入正式任务书 |

---

## 4. 正式开发的建议范围

### 4.1 In Scope（建议）

| 项 | 内容 |
|---|---|
| 课程 | 10 课 / 6 模块（M0–M5），教师指导 28.0 学时（M5 综合验收不单列学时）；每课含目标/先修/知识点/操作/练习/成果/自动化检查/人工验收/常见错误/资料 |
| 贯穿项目 | `BRIDGE-S36`（跨平原河流三跨连续梁桥，母体 Stage25 `CMP` 221 构件/125 关系只读子集），P0–P8 九个渐进阶段，每阶段留存可编辑快照/决策记录 |
| 波次 | Wave 1（L01–L04，契约+Blender 主体+材质+镜头）、Wave 2（L05–L07，传递+Three.js+Cycles）、Wave 3（L08–L10，Remotion+包装+收口） |
| 交付物 | 契约/schema、P1–P4 `.blend`、`bridge_s36.blend/.glb`、5 类程序化材质、灯光+4 类机位+镜头表、Three.js 查看器+QA+回读+离线帧 ≥150、Cycles 静帧 ≥3+短序列 ≥36 实际帧（或降级披露）、Remotion 工程、45–60 s 成片、验证报告、人工验收、GAP、Manifest |
| 技术栈 | Blender 4.5.10（Cycles CPU 基线）、Three.js r160、Remotion 4.0.550、Node 22.23.2、React 18.3.1、TS 5.6.3、FFmpeg 9.1、Python 3.13（Remotion 核心三包 `remotion`/`@remotion/cli`/`@remotion/renderer` 为 Remotion License，`@remotion/three` 为 MIT；许可证清单见 `ASSET_AND_LICENSE_PLAN.md` §5.2） |
| 验证 | TV-01～TV-13 + 门 A–J；五级等级中的三级 + 表现层一致性 |

### 4.2 Out of Scope（明确不做）

- 结构力学/荷载/索力/应力/挠度/抗震/抗风/疲劳/规范验算/施工图/审图/IFC/BIM（`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED` 永不声称）。
- 真实施工仿真（CONB 仅程序化演示并标注"非真实仿真"）。
- 桥梁基础重学（Stage24/25 已归档内容只读复用）。
- 地形/侵蚀/水文求解（Stage35 及上游）。
- 全片 Cycles 渲染、ProRes/透明通道/4K/多语言母版（OPTIONAL，非硬门槛）。
- 外部商业模型/贴图/HDRI/音乐/字体下载、AI 生成素材替代建模/渲染证据。
- 修改 `main`、Stage24/25/35 归档、历史 GAP；自动归档；自动进入 Stage37。

---

## 5. 预计课程规模

| 项 | 规模 |
|---|---|
| 课程数 | **10 课**（L01–L10），**6 模块**（M0–M5） |
| 建议学时 | 教师指导 **28.0 学时**（= 10 课之和，含跟做；Wave 1 11.5 + Wave 2 8.5 + Wave 3 8.0 = 28.0；M5 不单列学时）；学习者总投入约 **36–48 小时** = 指导 28.0 学时 + 独立练习/故障注入/项目整合约 8–20 小时（口径不同，不混淆） |
| 贯穿项目阶段 | **P0–P8** 共 9 个阶段（0 几何规划 → blockout → 下部/上部/桥面系 → 材质 → 灯光相机 → 跨引擎渲染 → 成片） |
| 项目复杂度 | 在镜关键构件 **≥120**（上限 CMP 221）；5 类材质；≥3 灯光；4 类机位；≥18 镜；≥6 章节 |
| 开发工作量（估算） | Wave 1：3–5 个工作日量级；Wave 2：4–6 个工作日量级（Cycles 耗时另计）；Wave 3：4–6 个工作日量级；合计约 **11–17 个工作日量级**（非承诺工期） |
| 验证项 | TV-01～TV-13（13 项）+ 门 A–J（10 门）；当前 13/13 = NOT_RUN |

---

## 6. 最终作品标准（摘要，详见 `FINAL_PROJECT_SPEC.md`）

| 维度 | 标准 |
|---|---|
| 主题 | 《三跨连续梁桥：从构件到空间——桥梁工程三维表现教学片》 |
| 时长/规格 | 45–60 s（目标 54 s = 1620 帧 @30 fps）；1920×1080；30 fps；H.264 MP4 |
| 章节/镜头 | 6 章节（总览/构件空间/装配组织/施工阶段演示/环境镜头/数据与真实性边界）；≥18 镜；≥6 类镜头类型 |
| 模型 | 在镜关键构件 ≥120；几何失败 0；包围盒误差 ≤1 mm；命名 100% 合规；5 类材质；LOD0/1/2 |
| 灯光/渲染 | ≥3 灯光；Cycles 静帧 ≥3（≥1280×720、32–48 samples、OIDN）；短序列 ≥36 实际帧（或完整降级披露）；Three.js 离线帧 ≥150；片尾/文档标注镜头来源 |
| 动画 | 4 类机位；时间曲线连续；程序化施工阶段演示（标注非真实仿真）；相机与状态插值分轨 |
| 音频/字幕 | 默认无音频；字幕 ≥12 条、每章 ≥1 条、单行 ≤18 字、单屏 ≥1.5 s、开源许可字体并登记 |
| 包装 | 章节标题卡、定性结构示意图（标注"非力学计算"）、验证状态卡、片尾真实性边界 |
| 交付 | 成片 + `.blend`/`.glb` + 契约/schema + Remotion 工程 + Cycles 静帧/序列 + 报告/人工验收/GAP/Manifest |
| 禁止 | 用 `pipeline_validation.mp4`/`test_scene` 充当毕业作品；无字幕/无章节/无真实性标注；未授权素材；任何工程/物理结论 |

---

## 7. 风险与资源需求

### 7.1 主要风险（详见 `RISK_REGISTER.md`，20 项中 6 项高）

| 高等级风险 | 缓解要点 |
|---|---|
| R-01 Remotion 许可资格 | 生产前阻断门（C3）：实际使用主体确认 Free License 资格 + 官方许可快照；核心三包（`remotion`/`@remotion/cli`/`@remotion/renderer`）为 Remotion License，`@remotion/three` 为 MIT 但不改变运行时约束；4.0 与 5.0 条款不可混用；不合格先购许可；非法律意见 |
| R-02 Cycles 耗时/资源 | CPU 固定预设 + 时间盒 + 降级披露；不阻塞主线 |
| R-04 跨引擎数值漂移 | 单一换算源 + 三向数值对照 ≤1 mm + 负向 100% 检出 |
| R-05 教学失效（Agent 全包） | 反一键生成、分段脚本、决策记录、故障注入、独立练习 |
| R-07 存储膨胀（G 盘仅 20 GB 可用） | 峰值统计含工作树+`node_modules`+缓存+临时帧+正式交付物；预警线 3.2 GB、硬上限 3.5 GB；长期保留 0.3–1.0 GB（硬上限 1.2 GB）；每波次入库目标 ≤ 0.4 GB / > 0.4 GB 预警审核 / 硬上限 0.6 GB / > 0.6 GB 暂停申请调整；临时指向 `.tasktmp`；先哈希后删除；可用 ≥10 GB；禁止转移其他磁盘 |
| R-09 范围蔓延/真实性夸大 | 波次门禁 + 禁止词扫描 + 13 项 TV 精确计数 + 独立审核 |

### 7.2 资源需求

| 资源 | 需求 | 现状 |
|---|---|---|
| 磁盘 | 仅 G 盘项目根内；峰值统计含工作树+`node_modules`+缓存+临时帧+正式交付物，目标 1.5–2.5 GB、预警线 3.2 GB、硬上限 3.5 GB；长期保留 0.3–1.0 GB（硬上限 1.2 GB）；每波次入库目标 ≤ 0.4 GB / 硬上限 0.6 GB；G 盘可用 ≥10 GB | G 盘 20 GB 可用，满足 |
| 软件 | Blender 4.5.10、Node 22.23.2、FFmpeg 9.1、Python 3.13、Chrome 159 | 已验证可用 |
| 依赖 | `npm ci` 安装锁定依赖（~302 MB `node_modules`，cache 另计） | **待批准** |
| 硬件 | i7-7700 8 核 + GTX 1060 6GB（CPU 基线；GPU 不承诺） | 已验证 |
| 时间 | 3 波次，约 11–17 个工作日量级 + Cycles 实际耗时 | 待启动 |
| 人工 | 每波独立审核；TV-11 人工视觉验收；Remotion 许可主体确认 | 待安排 |

---

## 8. 建议结论：**有条件启动（CONDITIONAL GO）**

**建议正式启动 Stage36 开发，但必须先满足以下全部条件：**

| # | 启动前条件 | 责任方 |
|---|---|---|
| C1 | 独立审核通过本启动申请（或提出修订） | ChatGPT 独立审核 |
| C2 | 用户明确授权正式启动，并在正式任务书中写明：基线 SHA、只读保护范围、开发分支名 `learning/bridge-production-01`、目录 `experiments/BridgeProduction01/`、Wave 1 范围 | 用户 |
| C3 | Remotion 许可主体资格确认：由实际使用主体确认是否属于 4.0.550 Free License 资格范围（个人 / ≤3 名员工营利组织 / 非营利 / 非商业评估；个人商业视频制作按 4.0.550 LICENSE 允许，但不得出售/出租/再许可 Remotion 本身），记录存档并附官方许可快照；不合格则先购 Company/Enterprise License；`REM-LIC-001` 保持带条件状态，不视为无条件许可；非法律意见 | 用户/使用主体 |
| C4 | 批准 `npm ci` 依赖安装（提交包清单/版本/registry/影响） | 用户 |
| C5 | 确认 G 盘可用 ≥10 GB（最低值），所有临时/缓存/日志/渲染指向 `<worktree>\.tasktmp`，不写入其他磁盘 | 开发执行方 |
| C6 | 确认默认无音频策略与中文字体开源许可来源 | 用户/开发执行方 |

**启动后执行节奏**：
1. Wave 1（L01–L04，契约 + Blender 主体 + 材质 + 镜头）→ 提交证据 → **停止等待独立审核**。
2. 审核通过后 Wave 2（L05–L07，传递 + Three.js + Cycles）→ 停止等待审核。
3. 审核通过后 Wave 3（L08–L10，Remotion + 包装 + 收口）→ 提交阶段验收材料 → 停止等待审核；归档另立任务。
4. 任一 TV FAIL 未修复、保护 diff 出现历史修改、出现未授权外部资产、出现 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 声称、Manifest 校验失败 → 立即停止并报告。

**不建议现在自动启动的理由**：Remotion 许可资格、依赖安装批准、正式任务书三项尚未闭环；在未获用户授权前，任何正式开发都违反本任务停止条件与安全规则。

---

## 9. 声明

- 本文件是启动申请，不是启动批准，也不是 Stage36 开发成果。
- 本任务未创建 Stage36 正式开发分支/目录，未制作任何桥梁模型、课程视频、成片或正式资产，未修改 `main`、Stage24/25/35 归档与历史 GAP。
- 所有真实性等级与验收项均未预填 PASS；Stage36 TV-01～TV-13 当前 13/13 = NOT_RUN。
- 阶段历史：Stage36 课程设计材料主体设计已完成（原始分支 `audit/stage36-curriculum-design-01`）；FIX-01 已修正 F-01（学时 28.0）、F-02（存储预算硬上限）、F-03（Remotion 逐包许可）；FIX-02 已修正 F-04（每波次新增入库四级分级预算）；当前材料处于 FIX-03 收尾与独立审核阶段，等待 ChatGPT 独立审核。
- 当前启动申请仍为 **CONDITIONAL GO**。CONDITIONAL GO 只是启动建议，**不是用户授权**；即使 FIX-01 / FIX-02 / FIX-03 审核通过，也不代表 Stage36 获得启动授权。
- Stage36 正式开发仍未启动：不得创建 `learning/bridge-production-01`，不得创建 `experiments/BridgeProduction01/`；未制作正式桥梁模型或视频，未修改 `main`、Stage24/25/35 归档与历史 GAP。
