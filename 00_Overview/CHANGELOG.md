# 知识库更新日志

> 按日期倒序。每次新增/修改必须记录以下字段：更新日期、知识来源、新增或修改内容、验证方式、适用技术版本、是否实际项目验证。

格式模板：

```markdown
## YYYY-MM-DD
- 变更类型：新增 / 修改 / 废弃 / 状态升级
- 涉及条目：ID 列表
- 知识来源：链接或资料名
- 变更内容：一句话说明
- 验证方式：来源核验 / 示例可运行 / 视觉检查 / 成片验证
- 适用技术版本：Blender x / Three.js rx / Remotion x
- 实际项目验证：是（项目路径）/ 否
```

---

## 2026-12-20（TASK-STAGE35-ARCHIVE-01 · Stage 35 ERO-07 正式归档）

- 变更类型：状态升级（正式验收通过，正式归档 `ARCHIVED`）；归档结论 **`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**（带披露限制验收，不代表 GAP-215～224 已关闭）。
- 涉及条目：Stage 35 / ERO-07「侵蚀沉积过程的三维表现与综合动画」；归档日期 2026-12-20；归档分支 `archive/stage35-ero-07`（创建自 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`）；开发来源分支 `learning/terrain-foundation-10-fix-01`；原始分支 `learning/terrain-foundation-10` @ `3662f14f965c71dbf03ab6c8f93a76bf3545c94d` 保留；主要技术证据提交 `7a790a7fbefac21e69b12974d786ee2d70935cdd`；`outputs/wp07/verification_report.json` 的 `git.head` = `7a790a7fbefac21e69b12974d786ee2d70935cdd`（验证执行时快照）；实验目录 `experiments/TerrainFoundation10/`。
- 归档提交：`archive(stage35): preserve ERO-07 accepted deliverables`；归档提交 SHA：`db7705d2b52a15cd825e4a313f829c156b3d63fc`；**初始归档最终 HEAD**（TASK-STAGE35-ARCHIVE-01 完成时）：`00c9edb6d15afd0d9f17552e94098a45f26799c1`（SHA 回填提交 `docs(stage35): backfill archive commit SHA`；初始归档最终 HEAD ≠ 归档提交，因为归档提交之后还有 SHA 回填提交）。
- HEAD 元数据：FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`；主要技术证据提交 `7a790a7fbefac21e69b12974d786ee2d70935cdd`；归档提交 `db7705d2b52a15cd825e4a313f829c156b3d63fc`；初始归档最终 HEAD `00c9edb6d15afd0d9f17552e94098a45f26799c1`；本次文档修正基线 `00c9edb6d15afd0d9f17552e94098a45f26799c1`；归档后文档修正提交 `769dd700c2e820dda0cf4c2bfc5ee7883a3ed95e`（TASK-STAGE35-ARCHIVE-02-FIX）；文档修正提交后的当前 HEAD 以最终推送后的远程分支 ref 为准（TASK-STAGE35-ARCHIVE-03-FIX 不预写自身 SHA，精确 SHA 见交付报告与远程分支核验）。
- 知识来源：Stage35 已通过技术验收的 FIX-01 最终成果（保留于 `learning/terrain-foundation-10-fix-01` @ `74f77af`）。
- 变更内容：新增归档报告 `STAGE35_ARCHIVE_REPORT.md`、归档清单 `STAGE35_ARCHIVE_MANIFEST.md`；将 `STAGE35_ARCHIVE_PREPARATION.md`、`evidence/EVIDENCE_INDEX.md` 同步为已归档最终版，修正 `STAGE35_FIX01_DELIVERY_REPORT.md` 的 HEAD 关系；同步 `00_Overview/INDEX.md` 顶部版本与 §55、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` TERR 进度与 V3.9、`00_Overview/GAPS.md`。不重做技术成果、不改技术证据与视频、不改 Stage26～34 历史归档。
- 沿用已核验的最终测试与交付成果（归档任务未重跑技术开发）：WP-01 20/20、WP-02 39/39、WP-03 52/52、WP-04 39/39、Three.js 运行时回读 15/15、Blender 重开 104/104、跨引擎逐元素 127/127（侵蚀/沉积位置篡改负向均检出）、三维源序列 300/300 有效帧、真实三维镜头 10 s / 30 fps（300 帧）、Remotion 正式成片 **45 秒**（1920×1080 / 30 fps / 1350 帧，SHA256 `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191`）、三维源视频 SHA256 `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73`、WP-07 Gate A–E 38/38。
- FIX-A～D：全部完成（FIX-A 数据语义校验 20/20；FIX-B 跨引擎逐元素 127/127 + 位置篡改负向检出；FIX-C 300 帧真实三维镜头接入 Remotion CH9；FIX-D 报告与证据同步）。
- 真实性与限制：真实性等级原样保留——Stage29 `P1_KINEMATIC_MASS_TRANSFER`、Stage30 `R0_RESEARCH`、Stage31 `P2_KINEMATIC_MASS_TRANSFER`、Stage32 `P2_EMPIRICAL_PROCESS`、Stage33 `P2_TEACHING_APPROXIMATION`、Stage34 `P2_EMPIRICAL_PROCESS`（V14 仍 PARTIAL）；Stage32 为未标定合成教学沙丘；Stage35 为只读表现层，不是新侵蚀求解器；Three.js 与 Blender 数值一致 ≠ 物理正确；Cycles 仅完成两张静态渲染；CH9 为离线逐帧 WebGL 渲染，非实时三维录制；Stage29/31/33/34 未完成全量逐帧跨引擎比较；不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- GAP：**GAP-215～224 仍全部 OPEN**，未关闭、未合并、未重编号（FIX-01 仅更新 GAP-222/223 现状说明）。GAP-001～214 的历史状态保持归档前原样，未统一重置或覆盖；其中原已 CLOSED 的条目继续 CLOSED，原 OPEN 的条目继续 OPEN。GAP-215～224 全部 OPEN。本次归档不关闭、不合并、不重编号任何 GAP。（全表核验：CLOSED 7 条为 GAP-001、GAP-002、GAP-003、GAP-004、GAP-005、GAP-017、GAP-063，其余 OPEN。）
- 保护核验：`main` `2e090561…` 未改；`archive/stage34-ero-06` `e7b162d…` 未改；Stage26～34 历史归档与 Stage28 原始课程文件未改；原 Stage35 分支与 FIX-01 分支未改；未启动 Stage36；未执行项目清理；归档后停止，等待独立审核。
- 实际项目验证：部分（沿用已通过技术验收的契约/浏览器/Blender/Cycles/Remotion/跨引擎真实执行证据；归档本身不产生新物理验证）。
## 2026-12-19（TASK-STAGE35-ERO-07-01 · Stage 35 ERO-07 开发完成，等待独立审核）

- 变更类型：新增（阶段开发完成，**未归档**；等待独立审核）。
- 涉及条目：Stage 35 / ERO-07「侵蚀沉积过程的三维表现与综合动画」；分支 `learning/terrain-foundation-10`（基线 `archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`）；实验目录 `experiments/TerrainFoundation10/`。
- 知识来源：Stage29～34 已归档/已验收输出（只读复用）；任务书 `TASK-STAGE35-ERO-07-01`；本阶段验证证据与文档。
- 变更内容：新增只读统一表现层契约 `stage35-visualization-v1`（Schema + 通道身份表 + 可执行验证器 + 契约文档）；六个只读适配器与 6 个 payload；Stage32 真实快照主案例；独立 Three.js viewer；Blender/Cycles 导入与重开校验；Three.js↔Blender↔payload 三向数值对照；Remotion 数据驱动综合动画（1920×1080/30 fps/36.0 s，代理版+正式版）；WP-07 文档、验收矩阵、GAP-215～224、视觉审查、归档准备与证据索引；全局索引 §55、路线图 V3.8、GAPS 追加。
- 验证方式：WP-01 13/13、WP-02 39/39、WP-03 52/52、WP-04 浏览器 QA 39/39（WebGL2，0 控制台错误）、WP-05 重开校验 104/104 + 跨引擎对照 83/83 + Cycles GPU 实际渲染 2 帧、WP-06 代理版/正式版均 RENDERED + 静帧随机访问 8/8 哈希一致、WP-07 Gate A–E 38/38。自动化检查只证明契约/结构/几何投影/跨引擎数值一致，不代表物理验证。
- 适用技术版本：Node v22.23.4；Three.js r160；Blender 4.5.10 LTS（Cycles GPU CUDA，GTX 1060 6GB，48 samples，OIDN）；Remotion 4.0.550 / React 18.3.1；FFmpeg 9.1；Chrome 159.0.8154.108。
- 真实性与边界：Stage29 `P1_KINEMATIC_MASS_TRANSFER`、Stage30 `R0_RESEARCH`、Stage31 `P2_KINEMATIC_MASS_TRANSFER`、Stage32 `P2_EMPIRICAL_PROCESS`、Stage33 `P2_TEACHING_APPROXIMATION`、Stage34 `P2_EMPIRICAL_PROCESS`（V14 仍 PARTIAL），均不升级；不新建求解器、不做跨过程物理耦合；不宣称 P3 / 物理验证 / 工程依据；GAP-001～214 的历史状态保持当时登记状态，不统一重置或覆盖；其中原已 CLOSED 的条目继续 CLOSED，原 OPEN 的条目继续 OPEN。GAP-215～224 全部 OPEN。该阶段开发记录不代表关闭、合并或重编号任何 GAP。（当时登记状态：GAP-001、GAP-002、GAP-003、GAP-004、GAP-005、GAP-017、GAP-063 为 CLOSED；GAP-001～214 其余 207 条为 OPEN；GAP-215～224 全部 OPEN。）`main` 未改（`2e090561…`）；未归档 Stage35、未启动 Stage36。
- 实际项目验证：否（教学表现层与跨引擎一致性验证；归档待独立审核）。

## 2026-12-17（TERRAIN-FOUNDATION-07-ARCHIVE-01 · Stage 32 ERO-04 正式归档）

- 变更类型：状态升级（**技术验收通过，正式归档**）；归档前历史状态：开发完成 / 已按 TASK-STAGE32-FIX-01 与 FIX-02 完成审核修正 / 等待独立审核（未正式归档）。
- 涉及条目：Stage 32 / ERO-04（风力侵蚀、沙丘形成与迁移）；分支 `learning/terrain-foundation-07`，实验目录 `experiments/TerrainFoundation07/`；技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`；归档日期 2026-12-17；归档提交为 `docs(stage32): formally archive ERO-04 technical stage`（`296f8635dc6947ab36fb91db2781c74bd757215d`）。
- 知识来源：Stage 28 `STAGE28_ALGORITHMS.md`、`STAGE28_CURRICULUM.md`（ERO-04）；Stage 29 `STAGE29_DATA_CONTRACT.md`（只读复用）；Stage 31 归档基线 `269378bdda0055d79ab56f6ecce7f8f4a691939f`；本阶段验收日志与证据索引。
- 变更内容：仅同步阶段状态、README/阶段报告/GAP 记录/验证文档状态行/证据索引、全局索引 §52、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` V3.4 与 TERR 注记；不改算法、数值参数、源代码、数据契约、测试、历史日志、GAP 或其他阶段状态。
- 验证方式：`logs/stage32_tests.log` **67/67 PASS、0 FAIL**（W 11 / D1 17 / D2 24 / CA 9 / V 6）；`logs/stage32_render.log` Three.js r160 几何投影 **10/10 一致性检查 PASS**；HTML sha256 `8646667899ae29d1…`、载荷哈希 `c21f93db00931a60…` 同源一致。自动化检查仅证明结构/账本/几何投影一致性，不代表物理验证。
- 适用技术版本：Node v22.23.4；Three.js r160（仓库内既有库，未安装新包）；Blender 未安装、未运行；三维页为几何投影 + Canvas 2D，**非 WebGL 光栅渲染**。
- 真实性与边界：**P2_EMPIRICAL_PROCESS**（CA 对照 P0/P1 教学近似）不变；稳定性 `dtMax_s` 为参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`），**不构成逐控制体局部 CFL 保证**；AeoLiS/Landlab 实际对照、参数标定、活性层厚度演化、多过程物理耦合均未完成，不得称真实物理验证。
- 保护与 GAP：GAP-195/197/198/199/214 及历史 GAP 全部保持 OPEN，未关闭/合并/重编号；未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage26～31；未创建或启动 Stage33；TERR 统计口径仍 `13 / 7 / 0 / 6`，ERO-04 不计为已完成课程。
- 实际项目验证：否（数值教学实验归档；归档不等于物理或工程验证）。

## 2026-12-17（TERRAIN-FOUNDATION-06-ARCHIVE-01 · Stage 31 ERO-03 正式归档）

- 变更类型：状态升级（**技术验收通过，正式归档**）；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档）。
- 涉及条目：Stage 31 / ERO-03（坡面重力再分配与休止角松弛）；分支 `learning/terrain-foundation-06`，实验目录 `experiments/TerrainFoundation06/`。
- 知识来源：Stage 28 `STAGE28_ALGORITHMS.md` §2/§6；Stage 29 `STAGE29_DATA_CONTRACT.md`（只读复用）；Stage 30 归档研究；本阶段验收日志与证据索引。
- 变更内容：仅同步阶段状态、README/阶段报告/算法文档头/GAP 记录/证据索引、全局索引 §51、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` V3.3 与 TERR 注记；不改算法、数值参数、数据契约、测试、历史日志、GAP 或其他阶段状态。
- 验证方式：最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`；`logs/stage31_tests.log` **86/86 PASS、0 FAIL**；`logs/stage31_render.log` Three.js r160 几何投影 **8/8 CHECK PASS**；同源 hash `412465db…` 一致。自动化检查仅证明结构/账本/几何投影一致性，不代表物理验证。
- 适用技术版本：Node v22.23.4；Three.js r160（仓库内既有库，未安装新包）；Blender 未安装、WebGL 光栅渲染未完成。
- 真实性与 GAP：P1/P2 逐项分级不变；完整滑坡物理验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际对照均未完成；GAP-194/197/198/199/200/214 与 GAP-208～214 及历史 GAP 全部保持 OPEN，未关闭/合并/重编号。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage26～30；Stage30 归档状态与验证证据未改；未创建 Stage32；TERR 统计口径仍 `13 / 7 / 0 / 6`，ERO-03 不计为已完成课程。
- 实际项目验证：否（数值技术实验归档；归档不等于物理或工程验证）。

## 2026-12-17（TERRAIN-FOUNDATION-05-ARCHIVE-01 · Stage 30 ERO-02 正式归档）

- 变更类型：状态升级（**已通过审核，正式归档**）；归档前历史状态：研究完成，等待独立审核（未正式归档）；真实性 **R0_RESEARCH** 不变。
- 涉及条目：Stage 30 / ERO-02；分支 `learning/terrain-foundation-05`；审核通过日期 2026-12-17；正式归档日期 2026-12-17（实际执行日）。
- 审核依据：TASK-11 内容提交 `5807ba899c084c6d168b63b5a3b842c94134cef2`、最新验证证据提交 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`；归档前重新核对远程 HEAD 为后者，审核通过后无新增科学内容变更。
- 变更内容：仅同步 `experiments/TerrainFoundation05/README.md`、`STAGE30_REPORT.md`、`evidence/EVIDENCE_INDEX.md`、`00_Overview/INDEX.md` §50、`00_Overview/GAPS.md`、全局路线图与根 README 的归档状态；不修改已审核研究正文、公式与数值例子，不新增科学内容。
- 验证方式：`validation/stage30_docs_check.json`（D-01～D-20）20/20 PASS；仅文档/结构/关键表述检查，**不代表物理验证**，不能替代人工科学审核；阶段性质为研究与知识整理。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28/29；GAP-208～214 及历史 GAP 全部保持 OPEN；未启动 Stage 31；未创建新仓库、未制作样片。
- 实际项目验证：否（研究阶段）。

## 2026-12-17（TERRAIN-FOUNDATION-05-TASK-11 · Stage 30 验证记录 HEAD 语义校准）

- 变更类型：修改（验证记录字段语义）；阶段状态保持 **研究完成，等待独立审核（未正式归档）**；真实性 **R0_RESEARCH** 不变。
- 涉及条目：Stage 30 / ERO-02；分支 `learning/terrain-foundation-05`；起点 HEAD `0585afff08fdebce692ebcd0247aa8b2f3161146`。
- 变更内容：`validation/stage30_docs_check.json` 字段改为 `checked_content_head`（被实际检查的内容提交）、`checked_content_head_is_verified`（运行时被检查文件相对该提交无未提交修改）、`validation_record_note`（说明随后只更新本 JSON 的证据提交不改变被检查的源文档与脚本；分支最新 HEAD 与 `checked_content_head` 不同属正常，不自引用、不为追求字符串相同制造循环提交）；停用 `checked_head_is_actual_head: true`；TASK-10 的 20/20 PASS、R0_RESEARCH、GAP-208～214 OPEN、保护信息均未变；未修改水量平衡公式、数值例子与 TASK-10 正文。
- 验证方式：`node tests/check_stage30_docs.mjs` → 20/20 PASS（不代表物理验证，不能替代人工公式审核）。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28/29；GAP-208～214 全部保持 OPEN；未启动 Stage 31；未归档 Stage 30。
- 实际项目验证：否（研究阶段）。

## 2026-12-17（TERRAIN-FOUNDATION-05-TASK-10 · Stage 30 地下水边界通量术语与方向校准）

- 变更类型：修改（边界通量术语与方向校准）；阶段状态保持 **研究完成，等待独立审核（未正式归档）**；真实性 **R0_RESEARCH** 不变。
- 涉及条目：Stage 30 / ERO-02；分支 `learning/terrain-foundation-05`；起点 HEAD `5f2d01381030638efcab6354c6a46ab790aa2f58`。
- 知识来源：控制体质量守恒方向约定与 R-30-01/R-30-02/S-30-01；详见 `STAGE30_REFERENCES.md` §5 TASK-10 说明。
- 变更内容：\(G_{\mathrm{in}}\) 明确限定为**外部地下水进入土壤控制体的输入**（侧向地下水流入、毛管上升、其他从控制体外进入土壤控制体的地下水通量）；\(D\) 明确限定为**离开土壤控制体的输出**（深层渗漏、**土壤水向地下水补给**、侧向地下水排出）；强调土壤水向地下水补给计入 \(D\) 而非 \(G_{\mathrm{in}}\)，毛管上升计入 \(G_{\mathrm{in}}\) 而非 \(D\)；停用方向不明确的"地下水补给"作为 \(G_{\mathrm{in}}\) 独立解释；同步 `STAGE30_RUNOFF_RESEARCH.md` §1.1.1–§1.1.4、§2.1、§4，`STAGE30_TECHNICAL_ASSESSMENT.md` §5 审核口径，`STAGE30_REPORT.md` §2.1/§8B，`README.md` 边界 6，`STAGE30_REFERENCES.md` §5，`evidence/EVIDENCE_INDEX.md` §5/§5A；三套控制体公式与数值例子不变；`tests/check_stage30_docs.mjs` 扩为 20 项（新增 D-20）。
- 验证方式：`node tests/check_stage30_docs.mjs` → 20/20 PASS（结构/引用/GAP/保护 + 关键公式表述；**不代表物理验证，不能替代人工公式审核**）。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28/29；GAP-208～214 全部保持 OPEN；未启动 Stage 31；未归档 Stage 30。
- 实际项目验证：否（研究阶段）。

## 2026-12-17（TERRAIN-FOUNDATION-05-REVIEW-02 · Stage 30 第二轮独立审核定点修正 TASK-07～09）

- 变更类型：修改（科学公式与控制体边界最终修正）；阶段状态保持 **研究完成，等待独立审核（未正式归档）**；真实性 **R0_RESEARCH** 不变。
- 涉及条目：Stage 30 / ERO-02；分支 `learning/terrain-foundation-05`；审核起点 HEAD `27017a73ceda337a07bb9308c5a41a1a7c91de7c`（当前 HEAD `03fc568…` 为其后证据提交，差异仅 `validation/stage30_docs_check.json`）。
- 知识来源：水文学控制体质量守恒与 R-30-01/R-30-02/S-30-01；R-30-03、R-30-07、R-30-12、S-30-02；GRASS `r.sim.water` 官方手册 O-30-01；Landlab `overland_flow` 源码 O-30-10（静态阅读，master，2026-12-17）；详见 `STAGE30_REFERENCES.md` §5 第二轮修正说明。
- 变更内容：TASK-07 将水量平衡控制体拆分为 A 地表控制体（\(P=I+ET_{\mathrm{surface}}+R_s+dS_{\mathrm{surface}}/dt\)）、B 土壤控制体（\(I=ET_{\mathrm{soil}}+D+dS_{\mathrm{soil}}/dt\)，一般式补 \(G_{\mathrm{in}}\)）、C 合并控制体（\(P=ET_{\mathrm{total}}+R_s+D+d(S_{\mathrm{surface}}+S_{\mathrm{soil}})/dt\)），明确入渗 \(I\) 为内部通量并在合并控制体抵消，区分 \(R_s\) 与 \(D\)，重述 \(R_e=P-I\) 适用条件（仅当 \(ET_{\mathrm{surface}}=0\)、\(\Delta S_{\mathrm{surface}}=0\)、无侧向地表入流时 \(R_e=R_s\)），新增手算数值例子（A：8+2+5+5=20；B：3+2+3=8=I；C：5+5+2+8=20；误计 \(I\) 得 28≠20 mm/h）；TASK-08 定义 Stream Power 三指标并按 SI 量纲核对：整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w gQS L\)（W，须乘河段长度 \(L\)）、单位河长功率 \(\Omega=\rho_w gQS\)（W/m）、单位河宽功率 \(\Omega/B=\rho_w gqS\)（W/m²）、单位床面面积功率 \(\omega=\tau_b V\)（W/m²）（任务书把 \(\rho_w gQS\) 标 W、\(\Omega/B\) 标 W/m，核算应为 W/m 与 W/m²，文档按正确 SI 量纲给出并说明差异），明确 \(Q\) vs \(q\)、\(\tau_b\)/\(V\) 口径与换算假设，强调功率指标不是侵蚀速率；TASK-09 区分 Manning 经典恒定均匀流关系与浅水/惯性/运动波模型中的阻力闭合，核对 Landlab 三组件阻力参数（`OverlandFlow` `mannings_n`；`OverlandFlowBates` `mannings_n`，Eq. 11 摩阻项；`KinwaveImplicitOverlandFlow` `roughness`+`depth_exp`，默认 1.5、Manning 用 5/3），禁止两种绝对化表述；全局更新公式表/变量表/流程图/技术评估/报告/README/证据索引；`tests/check_stage30_docs.mjs` 扩为 19 项（D-01～D-19，新增 D-17 控制体与入渗抵消、D-18 Stream Power 三定义、D-19 Manning 区分）并更新 `validation/stage30_docs_check.json`。
- 验证方式：`node tests/check_stage30_docs.mjs` → 19/19 PASS（结构/引用/GAP/保护 + 关键公式表述；**不代表物理验证，不能替代人工公式审核**）；数值例子与量纲核算为手算自洽推导，未新增安装运行或数值验证。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28/29；Stage 29 数据契约/DEM/算法/资产未改；GAP-208～214 全部保持 OPEN；未启动 Stage 31；未归档 Stage 30。
- 实际项目验证：否（研究阶段）。

## 2026-12-17（TERRAIN-FOUNDATION-05-REVIEW-01 · Stage 30 独立审核定点修正 TASK-01～06）

- 变更类型：修改（科学公式/单位/工具覆盖/引用/自动检查修正）；阶段状态保持 **研究完成，等待独立审核（未正式归档）**。
- 涉及条目：Stage 30 / ERO-02；分支 `learning/terrain-foundation-05`；审核 HEAD `7080a0c58640adbb46047bbd988b41c055613dee`；基线 `d93430a4e1ce7442d3448a551a1121145c8e88aa`。
- 知识来源：Crossref（CAESAR-Lisflood 论文 DOI `10.1002/esp.3478`）、Landlab `overland_flow` 源码（静态阅读，master，2026-12-17）、FastScape / fastscapelib-fortran / fastscapelib / xarray-simlab / numba / numpy 官方 LICENSE 文件（2026-12-17）、GRASS `r.sim.water` 官方手册；详见 `STAGE30_REFERENCES.md`（R-30-01～20、O-30-01～15）与 `evidence/EVIDENCE_INDEX.md`。
- 变更内容：TASK-01 水量平衡区分速率形式 \(P=I+ET+R_s+dS/dt\) 与累计形式 \(P_{\mathrm{cum}}=I_{\mathrm{cum}}+ET_{\mathrm{cum}}+R_{s,\mathrm{cum}}+\Delta S\)，区分六概念、Horton 改为"潜在地表径流源项"、GRASS `rain` 按 rainfall excess 源项解释、显式声明简化假设；TASK-02 Manning \(n\) 量纲改为 s·m⁻¹ᐟ³、补变量/单位/适用条件与局限、区分水力半径与地形/河床坡度、统一 `manningN`/`manning_n` 契约单位；TASK-03 补充 Landlab `OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow` 静态源码研究、与 `StreamPowerEroder` 职责区分、组合假设、Stage 29 非等距网格适配未验证与 A1～A7 实验设计、OverlandFlow vs D8 有条件结论；TASK-04 FastScape 许可分层（顶层 BSD-3-Clause、核心依赖 GPL-3.0、运行时依赖 BSD）与使用建议（法务待确认）；TASK-05 CAESAR-Lisflood 论文完整题录与 DOI、来源类型区分、仓库 404 如实记录、未安装运行声明；TASK-06 公式与变量单位表、工具覆盖 9 项与 6 类区分、证据等级区分、更新 `tests/check_stage30_docs.mjs`（16 项，含 Manning n 单位/水量平衡/OverlandFlow/FastScape 许可/CAESAR DOI/公式单位表/阶段状态与 GAP）与 `validation/stage30_docs_check.json`、`evidence/EVIDENCE_INDEX.md`、`STAGE30_REPORT.md`、`README.md`；同步 `STAGE30_GAP.md`/`00_Overview/GAPS.md` 的 GAP-211/GAP-214 进展说明（均保持 OPEN，未关闭任何 GAP）。
- 验证方式：文档一致性检查 `tests/check_stage30_docs.mjs` → 16/16 PASS（结构/引用/GAP/保护 + 关键单位与公式表述；**不代表物理验证，不能替代人工科学审核**）；未安装/运行任何工具（仅静态源码阅读与官方资料/Crossref 核对）。
- 真实性等级：**R0_RESEARCH**（不提高等级；未实现真实水力侵蚀/河流地貌演化/泥沙输运，未通过物理验证）。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28/29；未修改 Stage 29 数据契约/算法/DEM/资产；未启动 Stage 31；未归档 Stage 30。
- 适用技术版本：研究阶段，无运行时算法依赖。
- 实际项目验证：否（研究阶段）。

## 2026-12-17（TERRAIN-FOUNDATION-05 · Stage 30 / ERO-02 研究完成，等待独立审核）

- 变更类型：新增（研究/知识整理/技术路线评估）；阶段状态：**研究完成，等待独立审核（未正式归档）**。
- 涉及条目：Stage 30 / ERO-02 水力侵蚀与河流地貌；分支 `learning/terrain-foundation-05`；基线 `d93430a4e1ce7442d3448a551a1121145c8e88aa`；实验目录 `experiments/TerrainFoundation05/`。
- 知识来源：官方仓库/文档（GRASS GIS `r.sim.water`、Landlab 及 `StreamPowerEroder` 源码、CSDMS CAESAR-Lisflood/CHILD、Badlands、FastScape、WhiteboxTools、Whitebox Next Gen、ScienceDirect RUSLE 概览）与学术文献（R-30-01～17，沿用 Stage 28 已核验条目 + 题录级核对），访问日期 2026-12-17；详见 `experiments/TerrainFoundation05/STAGE30_REFERENCES.md` 与 `evidence/EVIDENCE_INDEX.md`。
- 变更内容：完成 `STAGE30_RUNOFF_RESEARCH.md`、`STAGE30_RIVER_GEOMORPHOLOGY.md`、`STAGE30_EROSION_MODELS.md`、`STAGE30_TOOLS_RESEARCH.md`、`STAGE30_3D_VISUALIZATION_DESIGN.md`、`STAGE30_TECHNICAL_ASSESSMENT.md`、`STAGE30_REFERENCES.md`、`STAGE30_REPORT.md`、`README.md`、`STAGE30_GAP.md`、`evidence/EVIDENCE_INDEX.md`；同步 `00_Overview/GAPS.md`（新增 GAP-208～214 全部 OPEN）、`00_Overview/INDEX.md` §50、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`（V3.1 注记，TERR 计数口径不变）。
- 验证方式：文档一致性检查 `tests/check_stage30_docs.mjs` → `validation/stage30_docs_check.json`（仅结构/引用/GAP/保护检查，**不代表物理验证**）；未安装/运行任何工具（除阅读 Landlab 源码 docstring）。
- 真实性等级：**R0_RESEARCH**（未实现真实水力侵蚀/河流地貌演化/泥沙输运，未通过物理验证，未达工程验证等级）。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28/29；Stage 29 归档提交 `ac61dabbaf710233470267dbb91a32dc57e4b43f` 未改；未启动 Stage 31；未归档 Stage 30；未开发完整侵蚀引擎；未制作正式样片。
- 适用技术版本：研究阶段，无运行时算法依赖；工具资料仅作调研（Landlab 2.12.0、GRASS GIS、Badlands v2.3.1、FastScape v0.1.0、WhiteboxTools/Next Gen 等按官方页面记录）。
- 实际项目验证：否（研究阶段；无算法求解器与三维资产）。

## 2026-12-17（TERRAIN-FOUNDATION-04-ARCHIVE-01 · Stage 29 ERO-01 正式归档）

- 变更类型：状态升级（**已通过独立审核，正式归档**）；仅同步归档状态、阶段报告/README、总索引、路线图、GAP 记录、根 README 与本变更日志；**不修改已验收算法、DEM 数据、Blender/Three.js 资产、Three.js 场景、validation JSON 或真实性等级**。
- 涉及条目：Stage 29 / ERO-01；关联 Stage 26/27/28（保护对象）、Stage 28 基线 `2339c06f8b8953967c77b45e996d132cfea07b8c`。
- 阶段名称：Stage 29 / ERO-01 地貌侵蚀基本原理与高度场守恒；归档目录 `experiments/TerrainFoundation04/`；分支 `learning/terrain-foundation-04`。
- 审核结论：已通过独立审核；归档日期 2026-12-17；归档前历史状态“开发完成，等待独立审核（未正式归档）”；**最终审核提交 SHA `890cd583d6dbf4b588059095983915e24bcc10f2`**。
- 修正记录：TASK-06 节点面积权重与体积账本几何一致性；TASK-07 交付配置、测试口径与报告一致性；TASK-08 补齐 Stage26 保护路径与 D-19 自检。归档不重跑或改写外部工具验证。
- 验证摘要：全量测试 **100/100 PASS**（10 套件）、文档检查 **21/21 PASS**、D-19 保护检查 PASS；证据见 `experiments/TerrainFoundation04/validation/stage29_test_summary.json` 与 `stage29_docs_check.json`，二者绑定代码冻结 HEAD `efe504e6b9a86681ef1fd7fdf9962468368eda11`。
- 知识来源：Stage 29 阶段报告、README、证据索引、`00_Overview/INDEX.md` §49 与既有验证 JSON。
- 适用技术版本：Node 22 / Python 3.13 / Landlab 2.12.0 / WhiteboxTools v2.4.0 / Blender 4.5.10 LTS / Three.js r160；仅引用已审核结果，不新增运行。
- 实际项目验证：是（`experiments/TerrainFoundation04/`；仅归档状态同步，不重新技术验证）。
- 真实性与 GAP：`P1_KINEMATIC_MASS_TRANSFER` 不变；GAP-201～207 和 GAP-182～200 全部保持 OPEN，未关闭/合并/重编号；Stage 30 未启动。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）及 Stage 26/27/28 目录；未修改已验收技术成果；3 个用户 `.miora` 未提交。

---

## 2026-12-17（TERRAIN-FOUNDATION-04 · Stage 29 ERO-01 开发完成，等待独立审核｜未正式归档）

- 变更类型：新增 + 开发阶段记录（**开发完成 / 等待独立审核**；不修改 `main`、不修改/覆盖 Stage 26/27/28 目录、不正式归档、不启动 Stage 30、不关闭任何 GAP）
- 阶段范围：Stage 29 / ERO-01 地貌侵蚀基本原理与高度场守恒；仓库 `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`；分支 `learning/terrain-foundation-04`（从 Stage 28 最终 HEAD `2339c06f8b8953967c77b45e996d132cfea07b8c` 创建）；实验目录 `experiments/TerrainFoundation04/`
- 新增内容：统一 DEM 契约 `src/grid_contract.js`（`terrain-erosion-grid-v1`，独立 dx/dy、cellArea=dx*dy、south_to_north、nodata=null、cell_centered/grid_nodes、来源/许可/精度/真实性/哈希）；Stage 27 真实 DEM 只读适配（17×17、dx=190.332348 m、dy=276.35 m、cellArea=52,598.3443698 m²、物理网格面积 13,465,176.1586688 m²、采样计费包络 15,200,921.5228722 m²、源 SHA 前后不变）；算法 `src/terrain_algorithms.js`（非等距坡度/坡向、D8 物理坡降、流向图/环流检测、Priority-Flood 填洼、Kahn 拓扑汇流、体积/填洼/质量代数账本）；测试 `tests/test_terrain_algorithms.mjs`（T-01～22，22/22 PASS）、`tests/test_real_dem.mjs`（6/6）、`tests/test_browser_qa.mjs`（10/10）、`tests/test_documents.mjs`、`tests/run_all.mjs`；工具对照 Landlab 2.12.0（3/3 PASS）与 WhiteboxTools v2.4.0 CLI（3/3 PASS，含 `BreachDepressions` 非物理异常检测拒绝、D8 边界策略差异记录、wrapper/ASCII 头异常记录）；Blender 4.5.10 LTS（4/4 PASS）与 Three.js r160（10/10 PASS，7 张截图）同源读取 `data/stage29_visualization_payload.json` 与 `data/compare_square_5x5.json`；文档 `README.md`、`CONVENTIONS.md`、`STAGE29_RESEARCH.md`、`STAGE29_ALGORITHMS.md`、`STAGE29_REFERENCES.md`（R29-01～06 + O-01～08）、`STAGE29_TOOLS.md`、`STAGE29_DATA_CONTRACT.md`、`STAGE29_MASS_LEDGER.md`、`STAGE29_EXPERIMENTS.md`、`STAGE29_GAP.md`、`STAGE29_REPORT.md`、`evidence/EVIDENCE_INDEX.md`；根 README/INDEX §49/ROADMAP/GAPS 同步
- 知识来源：O'Callaghan & Mark (1984) D8、Tarboton (1997) D∞、Quinn et al. (1991) MFD、Barnes et al. (2014) Priority-Flood、Hutchinson (1989)、Horn (1981) 及 GDAL/Landlab/WhiteboxTools/RichDEM/TauDEM/GRASS 官方文档；DOI 经 Crossref 核验；详见 `STAGE29_REFERENCES.md`
- 验证方式：算法 T-01～T-22 22/22 PASS（含 10 类非法契约、环流拒算、孤立无下游、平坦区 BFS、1e6 异常峰、NoData 隔离、输入不变、确定性、ASCII 翻转、真实 DEM 只读）；真实 DEM 6/6（非等距、填洼 0 体积、汇流分区守恒）；Landlab 3/3（含 dx=100/dy=200 非等距内部汇流）；Whitebox 3/3（含异常检测）；Blender 4/4（289v/256f、bounds 0–3045.317568×0–4421.6、z 2882–4399、源哈希一致、5×5 填洼 0→4 m/400 m³）；Three.js 10/10（4 模式 + 3 填洼截图、负向 API、跨引擎一致、0 页面异常）；文档/引用/保护检查见 `validation/stage29_docs_check.json`（仅结构检查，不代表物理验证）；全量 `validation/stage29_test_summary.json`
- 真实性与 GAP 状态：**P1_KINEMATIC_MASS_TRANSFER**（仅 DEM 几何/拓扑/账本；不是真实水文/侵蚀/泥沙模拟；未达 PHYSICS_VALIDATED/ENGINEERING_VALIDATED）；新增 **GAP-201～207 全部 OPEN**（D∞/MFD、破洼/平坦策略、真实 DEM 代表性/局部投影、工具对照/许可、质量参数、三维表达/时间轴、河网/边界策略）；**GAP-182～190、GAP-191～200 及历史 GAP 全部保持 OPEN**，未关闭/合并/重编号
- 保护与后续：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、未修改/覆盖 Stage 26/27/28 目录、未新建仓库、未写侵蚀引擎/Demo、未耦合植被/道路/桥梁/建筑/隧道、3 个 `.miora` 未提交；不正式归档 Stage 29、不启动 Stage 30；文档检查绑定内容冻结提交（`checked_head` 记录实际 HEAD），证据提交后最终分支 HEAD SHA 见交付消息；完成后等待独立审核

---

## 2026-12-17（TERRAIN-FOUNDATION-01 · Stage 26 地形基础与空间表达正式归档）

- 变更类型：状态升级（**独立审核通过，正式归档完成**）；仅同步归档状态、归档报告/README/总索引/路线图/GAP 记录并新增独立归档一致性审计；**不修改已通过审核的模型、参数、知识/课程技术内容、测试源码、技术验证结果、Blender/Three.js 资产或截图**
- 阶段范围：Stage 26 / TERR-01～03（地形坐标/高程/数据、地貌学与参数化分类、地形网格/拓扑/LOD/分块）；仓库 `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`；分支 `learning/terrain-foundation-01`；基线 `03b745f1b84bd53221c5451332bc27abe4ed5219`；实验目录 `experiments/TerrainFoundation01/`
- 审核结论：Stage 26 已通过独立审核，批准进入正式归档（归档日期 2026-12-17）；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`（最终归档 HEAD 为其后 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准）
- 状态变更：`开发完成，等待独立审核` → `独立审核通过，正式归档完成`
- 验证记录：沿用最终审核收尾真实运行结果 **6/6 套件、77/77 PASS、0 FAIL**（TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 回归 12/12、Three.js 浏览器 QA 12/12、文档与索引检查 11/11 含 DOC-11 性能数字一致性）；Blender 16/16 对象 ok、重开验证通过、三轴 bounds 全部匹配、`winding_negative_total=3` 保留；本次归档未重跑/改写技术测试与资产
- 归档证据完整性：保留三陡峰三角形原始调查报告（`reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`、`validation/karst_normal_anomaly_report.json`）、修正前 Blender 几何报告快照 `validation/karst_original_blender_geometry_report.json` 与修正后 `validation/blender_geometry_report.json`、最新 `validation/mesh_metrics.json`、DOC-11（`tests/test_documents.mjs`/`validation/document_check_report.json`）、`validation/browser_qa_report.json`、`validation/stage26_test_summary.json`；新增独立归档审计 `tests/check_stage26_archive.mjs`、`validation/archive_consistency_report.json`、`logs/archive_consistency.log`；原始问题记录与修正前证据未删除、未改写
- GAP 与真实性：**GAP-182～190 全部保持 OPEN**；GAP-163、GAP-177、GAP-181 等历史 GAP 保持原状态 OPEN；真实性等级保持 **`GEOMETRY_VALIDATED`**，不得标记为 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`；未关闭、重编号或合并任何 GAP
- 保护与后续：只在现有 `learning/terrain-foundation-01` 分支操作；未修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；未新建仓库/分支；未覆盖 Stage 23～25 已归档成果；用户原有未跟踪 `.miora` 文件未提交；**未启动 Stage 27**

---

## 2026-12-17（Stage 26 · 地形基础与空间表达 / TERR-01～03 开发完成，等待独立审核｜归档前记录）

- 变更类型：新增 + 开发阶段记录（**开发完成 / 等待独立审核**；不修改 `main`、不覆盖 Stage 23～25 成果与资产；不正式归档、不自行宣布归档；不关闭任何 GAP）
- 阶段范围：Stage 26（三门课程 TERR-01 地形坐标/高程/地形数据、TERR-02 地貌学基础与地貌分类、TERR-03 地形网格/拓扑/三维表达）；分支 `learning/terrain-foundation-01`；基线 `03b745f1b84bd53221c5451332bc27abe4ed5219`；实验目录 `experiments/TerrainFoundation01/`
- 新增内容：唯一参数源 `config/terrain_params.js`（T26）；核心模块 `src/core/geo_reference.js`（WGS84/Web Mercator/UTM/局部 EN/单位）、`teaching_data.js`（33×33 合成教学高程，3 nodata + 1 个 9999 m 异常）、`elevation_grid.js`（校验/清洗/重采样/双线性/垂直夸张）、`terrain_analysis.js`（Horn 坡度坡向/粗糙度/marching squares 等高线/山体阴影/剖面）、`terrain_mesh.js`（规则网格/Bowyer–Watson TIN/LOD/2×2 分块/法线/validateMesh）、`landforms.js`（9 种确定性参数化教学地貌 + 特征规则）；通用扩展模块 `src/generic/gen_terrain_02.js`（GEN-TER-02，`.legacy` 透传 GEN-TER-01；原 GEN-TER-01 文件未修改）；数据 `data/teaching_terrain*.json`、`data/landforms_metrics.json`；资产 `assets/terrain_meshes.json`（约 1.24 MB）、`assets/TERRAIN01_stage26_library.blend`（16 对象/4 collection/12416 顶点/23168 三角形）；4 张 SVG（`drawings/TERR-01_contours.svg`、`TERR-01_slope_aspect.svg`、`TERR-02_landform_profiles.svg`、`TERR-03_lod_wireframes.svg`）；Three.js 场景 `src/scenes/terrain.html` + `terrain_scene.js`（`window.TERRAIN26`）；9 张截图在 `renders/views/`；知识文档 `knowledge/TERR-01～03_*.md`、课程导读 `lessons/TERR-01～03.md`、`TERRAIN_TOTAL_INDEX.md`、`GENERIC_MODULES_EXTENSION.md`、`README.md`、`CONVENTIONS.md`、`reports/STAGE26_REPORT.md`、`reports/STAGE26_TEST_REPORT.md`、`GAPS/STAGE26_GAPS.md`、`evidence/EVIDENCE_INDEX.md`；测试 `tests/test_terrain01/02/03.mjs`、`test_generic_regression.mjs`、`test_browser_qa.mjs`、`test_documents.mjs`、`run_all.mjs`；机器可读证据 `validation/*.json`、`logs/*.log`
- 知识来源：通用地形/测绘/地貌/计算机图形学教材概念（DEM/DSM/DTM、WGS84/Web Mercator/UTM、Horn 1981 坡度算法、marching squares、Bowyer–Watson Delaunay）与仓库 Stage 25 通用模块现状；未引用未经核验的规范条文或真实 DEM 数据（GAP-189/190 OPEN）
- 验证方式：TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 回归 12/12、Three.js 浏览器 QA 12/12（9 截图、0 页面异常）、文档与索引一致性 11/11（含 DOC-11 性能数字一致性），全量 77/77；Blender 16/16 对象 ok + 重开验证；每条检查含 `cannot_prove` 边界说明；汇总 `validation/stage26_test_summary.json`
- 真实性与 GAP 状态：**GEOMETRY_VALIDATED**（教学合成高程 + 参数化教学地貌；非真实 DEM/GIS/地质/工程模型；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）；新增 **GAP-182～190 全部 OPEN**；历史 GAP（含 GAP-163/177/181 等）全部保持 OPEN；未关闭、未重编号、未合并
- 最终审核收尾（TASK-01～03，开发完成 / 等待独立审核）：① 调查 `TERR02_karst_peak_forest` 3 个法线异常三角形（polygon 0-based `[361,1135,1686]`，顶点 `[185,219,218]`/`[584,618,617]`/`[869,870,903]`）：XY 有向面积均 `+450 m²`、面法线 nz 均 >0、符合统一朝上 CCW 绕序，**不是 winding/索引顺序错误**，而是陡峰解析顶点法线（中心差分）与面法线不一致（点积 `-0.0532/-0.0405/-0.1078`）；不翻转、不改拓扑/资产，原始 Blender 快照保留，调查报告 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md` 与 `validation/karst_normal_anomaly_report.json`；② 以 `validation/mesh_metrics.json` 顶层 `timings.*` 精确同步 `knowledge/TERR-03` §7（regular step1/2/4、TIN step1/2、LOD0/1/2、2×2 tiles、9 地貌全部 18 项）、阶段报告 §8/§9 与课程导读旧约数，新增 DOC-11 自动一致性检查；③ 全量 6/6 套件 77/77 PASS，Blender 16/16 ok（`winding_negative_total=3` 保留，报告新增异常索引/有向面积/nz/`winding_negative_kind`；`.blend` SHA256 `9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4`），Three.js QA 12/12；GAP-182～190 全部保持 OPEN（GAP-186 补充定性后仍 OPEN），真实性等级保持 GEOMETRY_VALIDATED，不自行宣布正式归档
- 保护与后续：未修改 `main`；未覆盖 Stage 23～25 已审核/既有成果与资产（GEN-TER-01 原文件未修改）；用户原有未跟踪 `.miora` 文件未提交；不自行宣布正式归档；完成后等待独立审核

---

## 2026-12-16（Stage 24 · BRDG-05～08 桥梁基础第二阶段开发完成 / 待独立审核）

- 变更类型：新增 + 开发阶段记录（**Stage 24 开发完成 / 待独立审核**；不修改 `main`、Stage 23 已归档成果与受保护历史资产；不正式归档）
- 阶段范围：Stage 24 / BRDG-05～08（斜拉桥、悬索桥、桥墩/桥台/支座与基础、桥梁主要构件三维表达）；分支 `learning/bridge-foundation-02`；基线 `5429362daebf063a882e64a8dc5763cfd698e835`（Stage 23 最终审核 HEAD）；`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`
- 知识来源：姚玲森《桥梁工程》、林元培《斜拉桥》、钱冬生/陈仁福《大跨悬索桥》、FHWA *Bridge Inspector's Reference Manual (BIRM)*、基础工程教材及 Stage 23 本地知识文档（仅概念核对，未把规范条文写入代码或做规范符合性结论）
- 新增内容：`experiments/BridgeFoundation01/` 下四课 `lessons/BRDG-05_CABLE_STAYED_BRIDGE.md`～`BRDG-08_BRIDGE_COMPONENT_MODELING.md`、`knowledge/stage24/` 索引 + 6 专题、`STAGE24_REPORT.md`、`STAGE24_GAPS.md`；唯一参数源 `config/stage24_params.js`；统一构件库 `src/core/stage24/component_library.js`（40 类 `TYPE_DEFS`）；场景构建器 `cable_stayed.js`、`suspension.js`、`substructure.js`、`library_scene.js`、`model24.js`；检查器 `src/validation/stage24_checks.js`（48 项：U01～12、CS01～10、SB01～10、SUB01～08、LIB01～08）；Three.js 统一场景 `src/scenes/stage24.html` + `stage24_scene.js`（`window.BRIDGE24`）；五场景 `CS/CSH/SB/SUB/LIB`（standard/wide，合计 537 构件；standard hash `7dfc3804`/`a224820d`/`d9fa9381`/`18eaed87`/`a796dad9`，wide 哈希均不同）；Blender 资产 `assets/BRIDGE01_stage24_library.blend`（5 collection/537 对象，SHA256 `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649`）；17 张 SVG；16 张浏览器截图；28.77 s / 1280×720 / 30 fps / H.264 短验证预览（截图蒙太奇，非施工/受力动画，SHA256 `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b`）；测试脚本 `tests/stage24_*`、模型 dump、验证报告 `validation/stage24_*.json` 与日志 `logs/stage24_*.log`
- 验证方式：真实执行并写入机器可读报告——模型结构检查 480 总项 **PASS 260 / FAIL 0 / NOT_APPLICABLE 220**（allOk=true，NA 单列不计 PASS）；Node **58/58**；负向破坏 **48/48**（逐项真实触发目标检查 FAIL）；参数变体 **29/29**；哈希 **8/8**；SVG 参数对应 **17 文件 / 22 检查 PASS**；Blender 几何检查 **16/16 PASS**（537 对象、几何失败 0、最大包围盒误差 ≤ 0.003052 mm）；浏览器 QA **52/52 PASS** + 16 截图 + 0 页面异常；短验证视频报告 `ok=true`；文档/证据自检见 `validation/stage24_document_check_report.json`
- 真实性等级：保持 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）；未做承载力/抗震/抗风/疲劳/稳定/索力找形/支座力学/地基承载力/规范符合性验算
- GAP 状态：**新增 GAP-166～173 全部 OPEN**；历史 GAP-157～165、GAP-123～156、GAP-114 保持 OPEN（GAP-161 因斜拉/悬索已有独立模型但刚构/组合等未闭环且关闭需审核，保持 OPEN）；未关闭、未合并、未重编号任何 GAP
- 保护与后续：未修改 Stage 23 已审核核心/验证逻辑/五模型/旧资产/旧视频/历史测试报告及零坡度哈希基线；未提交用户原有 3 个未跟踪 `.miora` 文件；未新建项目目录；Stage 25（BRDG-09～14）保持待开展，本阶段完成后停止，等待独立审核

---

## 2026-12-16（BRIDGE-STAGE23-FINAL-ARCHIVE-01 · Stage 23 桥梁基础第一阶段正式归档）

- 变更类型：文档与归档状态同步（**Stage 23 正式归档**；仅同步阶段状态、阶段报告、README、总索引、路线图、GAP 总账、CHANGELOG 与归档证据引用；**不修改已通过审核的模型、核心算法、参数配置、验证逻辑、既有技术验证结果或渲染资产**）
- 阶段范围：Stage 23 / BRDG-01～04（桥梁类型与基本组成、总体布置与孔径、梁桥、拱桥），四门全部必修，未压缩为单阶段；分支 `learning/bridge-foundation-01`；上游建筑基础归档基线 `caec301e747959042ecdb8e9ccc5442291e95637`；`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改
- 阶段状态：**正式归档 / 已通过独立审核**（独立技术审核结论：正式通过；审核日期：2026-12-16；Archive 任务：`BRIDGE-STAGE23-FINAL-ARCHIVE-01`）
- 审核通过 SHA：`2d8627e6811d767c7e34b79c6b4943497395980a`（审核通过 HEAD，所有技术证据与零坡度模型哈希沿用该版本）
- 本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`（第一次归档提交：归档状态、文档、索引与证据引用同步；不冒充审核通过 SHA；其后 SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准）
- 阶段入口与归档证据：`experiments/BridgeFoundation01/README.md`（四门课程学习顺序、五模型入口、验证/日志/渲染入口）、`experiments/BridgeFoundation01/STAGE23_REPORT.md`（§12 正式归档记录、五项模型资产位置、证据索引、未解决 GAP 与真实性边界）；四课 `experiments/BridgeFoundation01/lessons/BRDG-01.md`～`BRDG-04.md` 与 `experiments/BridgeFoundation01/lessons/GLOSSARY.md`；五个模型资产 `experiments/BridgeFoundation01/assets/model_dump.json`、`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`
- 主要验证结果（沿用审核通过版本真实执行）：模型结构检查 480 总项 **PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（NA 单列不计 PASS）；Node **66/66**；负向 **27/27**；参数变体 **73/73**；哈希 **39/39**（五场景 standard/wide 零坡度哈希基线不变）；SVG 参数对应 **78/78**；Blender **262 对象**；浏览器 **28/28**；视频 **10/10**；文档路径检查 **538/538 PASS（17 份 Markdown，FAIL 0）+ 自检 7/7**；归档状态一致性检查 **24/24 PASS**（`experiments/BridgeFoundation01/validation/archive_consistency_report.json`、`experiments/BridgeFoundation01/logs/archive_consistency.log`）
- 资产保护：五场景模型、零坡度哈希、Blender 资产、21 张 SVG、12 秒 MP4、13 张关键帧、18 张采样帧、6 张浏览器视图均未修改或重渲；ARCH-01～19 历史归档成果与机械历史成果未修改；既有归档前文档一致性报告 26/26 保留为历史证据，未改写验证逻辑
- GAP 状态：**GAP-157～164 全部保持 OPEN；GAP-165 保持 OPEN；历史 GAP-123～156 与 GAP-114 保持 OPEN；未关闭/合并/重编号/删除任何 GAP，未新增 GAP**（详见 `00_Overview/GAPS.md`）
- 真实性等级：保持 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）；不得宣称承载力/抗震/抗风/疲劳/稳定/预应力/材料本构/施工安全/规范符合性验算通过
- 后续阶段入口：Stage 24（BRDG-05～08）待开展；Stage 25（BRDG-09～14）待开展；本归档任务不启动 Stage 24，完成后停止并等待下一步指令

---
## 2026-12-16（BRDG-STAGE23-REVIEW-FIX-01 · 桥梁基础第一阶段独立审核修正）
- 变更类型：修改（按 Stage 23 独立审核意见完成三项针对性修正；**不是重新开发 Stage 23**；不修改 `main`、ARCH-01～19 历史归档成果、机械历史实验成果与跨领域统一验收标准；不删除或重建五场景模型、Blender 262 对象、21 张 SVG、12 秒 MP4、13 张关键帧、18 张采样帧、6 张浏览器视图；不归档、不宣布正式通过，阶段状态保持**开发完成 / 待独立审核**）
- 涉及条目：Stage 23 / BRDG-01～04 `experiments/BridgeFoundation01/`；`src/core/{classifier,layout,model,simulation}.js`、`src/validation/checks.js`、`tests/{node_tests,negative_tests,hash_tests,variant_tests,check_document_paths,check_document_consistency}.mjs`、`lessons/BRDG-01.md`、`README.md`、`STAGE23_REPORT.md`、`tests/README.md`、`validation/*.json`、`logs/*.log`；`00_Overview/{CHANGELOG,INDEX,GAPS}.md`
- 知识来源：Stage 23 独立审核意见（刚构/组合判别漏洞、引道纵坡仅有字段无几何、文档错误引用）；全部参数仍为教学假设，未引用规范条文或工程选型结论
- 变更内容：
  - **基线与分支**：仓库 `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`，分支 `learning/bridge-foundation-01`，修正基线 `566c1c3df1ffda15901d4f0f14a01fce405d361b`；`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
  - **修正一（桥型判别器）**：刚构桥必须同时 `has_girder === true`、`has_pier === true`、`has_rigid_pier_joint === true`，否则返回 `invalid_rigid_frame_incomplete` 或等价 `invalid_*`，不再误判；组合体系必须包含两个及以上不同且已知主体系（`arch` / `beam` / `rigid_frame` / `cable_stayed` / `suspension`），未知体系 `invalid_composite_unknown_system`、重复成员 `invalid_composite_duplicate_system`、缺少任一体系基本结构特征 `invalid_composite_incomplete`；保留原六类桥型正确判别。
  - **修正二（引道纵坡几何）**：明确约定“坡度% =（远端顶标高 − 桥台连接端顶标高）/ 水平长度 × 100；+ 向外上坡，− 向外下坡，0 平坡”；支持统一 `approach_grade_pct` 与独立 `approach_grade_left_pct` / `approach_grade_right_pct`；按引道长度计算远端标高并生成 `top_surface_ends_mm` / `far_top_level_mm` / `slope_length_mm` 等真实几何字段；非零坡度模型生成 `ramp_slab` 旋转坡面板，零坡度保持原 `box` 路径与原字段结构；`validateLayout()` 校验连接端连续、水平长度、实际高程差、计算坡度、端点标高与 4% 教学上限；未实现的道路纵断面/竖曲线/排水/规范验算登记 **GAP-165（OPEN）**。
  - **修正三（文档引用）**：`lessons/BRDG-01.md` 错误路径 `knowledge/07_parameters_and_sources.md` 改为真实存在的 `knowledge/08_parameters_sources_and_assumptions.md`；README 组合桥型示意路径改为 `drawings/type_*.svg`；新增 `tests/check_document_paths.mjs`，扫描 Stage 23 全部 17 份 Markdown，覆盖本地相对路径存在性、已删除/缺失文件、目录误写成文件名，外部 URL 不纳入本地检查，内置 7 项检查器自检并输出总数/ PASS / FAIL。
  - **回归与证据**：Node **66/66**、模型结构检查 **480 总项 PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（NA 单列）、负向 **27/27**（新增 NEG-23～27 均真实触发预期 FAIL）、参数变体 **73/73**、哈希 **39/39**、SVG 参数对应 **78/78**、文档路径检查 **325/325 PASS + 自检 7/7**、文档一致性 **26/26**、渲染清单 **11/11**（均真实执行并写入 `experiments/BridgeFoundation01/validation/*.json` 与 `logs/*.log`）。
  - **零坡度哈希保持**：五场景 standard 保持 S `e89a586d` / C `48530166` / H `306aaa89` / A `b69145e7` / P `cefc40a3`（hash_full `6f6b9dba` / `bf6b8d45` / `acaf329e` / `1fee0a42` / `3b3a057a`），wide 保持 `a4705e52` / `2e804027` / `4abcccbf` / `2a91f500` / `405b7092`；显式 0% 与默认 standard 哈希一致，因此原有导出模型、Blender 262 对象、21 SVG、12 秒 MP4 与全部关键帧/采样帧/浏览器截图无需重建或重渲。
  - **保护与状态**：未修改 `main`、ARCH-01～19 历史成果、机械历史实验成果与跨领域统一验收标准；未提交用户 3 个未跟踪 `.miora` 文件；GAP-157～164 保持 OPEN，新增 GAP-165 OPEN，历史 GAP-123～156 与 GAP-114 保持 OPEN；真实性等级保持 `STRUCTURE_VALIDATED`；Stage 23 状态保持 **开发完成 / 待独立审核**，推送远程后等待独立复核，不自行归档。
- 验证方式：Node / 模型检查 / 负向 / 参数变体 / 哈希 / 文档路径 / 文档一致性 / 渲染清单真实执行并输出 JSON 与日志；未改动视频与图纸资产，沿用既有真实执行报告
- 适用技术版本：Node v22.23.2 / Blender 4.5.10 LTS（资产沿用）/ Three.js（共享依赖）/ Remotion 4（资产沿用）
- 实际项目验证：是（`experiments/BridgeFoundation01/` Stage 23 独立审核修正）；真实性等级保持 STRUCTURE_VALIDATED，GAP-165 新增 OPEN

---
## 2026-12-16（BRIDGE-FOUNDATION-01 · 桥梁基础主线启动与 Stage 23 BRDG-01～04 开发完成 / 待独立审核）
- 变更类型：新增（启动跨领域桥梁基础主线；修正跨领域总路线桥梁阶段编号冲突；完成 Stage 23 四门课程与首批可复用桥梁知识/参数化模型/验证资产；状态为**开发完成 / 待独立审核**，**未提前正式通过或归档**；不修改 `main`、ARCH-01～19 历史成果、机械历史成果、跨领域统一验收标准；不启动 ARCH-20、Stage 24/25 或地形/城市/人物车辆等其他课程；不新建仓库或仓库外知识库）
- 涉及条目：BRDG-01 桥梁类型与基本组成、BRDG-02 桥梁总体布置与孔径、BRDG-03 梁桥、BRDG-04 拱桥（Stage 23）；`experiments/BridgeFoundation01/`（`config/bridge_params.js`、`src/core/*`、`src/validation/checks.js`、`src/scenes/*`、`src/remotion/index.tsx`、`lessons/BRDG-01~04.md`、`lessons/GLOSSARY.md`、`knowledge/*.md`、`drawings/*.svg`、`assets/`、`renders/`、`tests/*`、`validation/*.json`、`logs/*.log`、`README.md`、`CONVENTIONS.md`、`STAGE23_REPORT.md`、`tests/README.md`）；`00_Overview/{MULTI_DOMAIN_3D_LEARNING_ROADMAP,INDEX,CHANGELOG,GAPS}.md`；根 `.gitignore`、`package.json`
- 知识来源：桥梁基础通用教学概念（梁/拱/刚构/斜拉/悬索/组合体系、四分法、桥位/跨径/横断面、拱轴线、支承与拱上构造等）与本阶段参数化模型/真实测试证据；**未引用任何具体规范条文、图集号或工程数值，未编造来源**；全部跨径/桥宽/梁高/板厚/拱圈厚/矢跨比/支座/桥台/河床/引道参数均为教学假设并逐构件标注
- 变更内容：
  - **分支与基线**：新建分支 `learning/bridge-foundation-01`，基线 `caec301e747959042ecdb8e9ccc5442291e95637`（上游 `learning/architecture-foundation-07` ARCH-19 归档后 HEAD）；实验目录 `experiments/BridgeFoundation01/`；`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
  - **路线编号修正**：跨领域总路线桥梁阶段由原冲突的 Stage 20～22 修正为 **Stage 23（BRDG-01～04）、Stage 24（BRDG-05～08）、Stage 25（BRDG-09～14）**；保留 BRDG 14 模块全部内容与顺序，全部必修；明确桥梁基础完成后才进入地形/城市/人物车辆等其他领域后续基础学习，所有领域基础完成后再统一开展工程与物理进阶；地形 TERR 原 Stage 23～25 原文保留不删改，登记编号复用冲突 **GAP-163** 待地形启动前重排；不修改其他领域规划顺序。
  - **四门课程与知识文档**：`lessons/BRDG-01.md`（六类桥型判别决策表、四分法、构件字典、命名规范、负向样本）、`BRDG-02.md`（总体布置与孔径、横断面、竖向标高、引道、跨河/谷/道路定性差异）、`BRDG-03.md`（简支/连续梁、T 梁/箱梁/空心板三独立截面族、支承关系表、湿接缝/横隔板）、`BRDG-04.md`（主拱圈、圆弧/抛物线/悬链线拱轴、矢高/矢跨比/拱脚/拱顶、实腹/空腹式、推力定性、错误清单）；`lessons/GLOSSARY.md`；`knowledge/` 8 份文档（原理组成、构件字典、判别逻辑、总体布置、梁桥建模、拱桥建模、验证与真实性边界、参数来源与教学假设）。
  - **参数与模型**：唯一参数源 `config/bridge_params.js`（5 场景 S/C/H/A/P、standard/wide、14 模块阶段映射、六类桥型表）；`src/core/layout.js` 总体布置生成器（桥长=跨径和+2×桥台厚、横断面分带精确闭合、墩站点、标高与引道）；`src/core/arch_axis.js` 拱轴线生成器（circle/parabola/倒置 catenary，ARCH01 方程回代误差 ≤ 1 mm）；`src/core/classifier.js` 桥型判别与 25 类构件四分法；`src/core/model.js` 五独立场景（旋转拱段 `arch_segment` + AABB + 关系 + openings + 确定性 hash）；`src/core/simulation.js` 逐构件装配与旋转拱段真实生长。
  - **五场景规模**：S 简支 T 梁桥 33 构件 / 30 关系 / 0 洞口 / hash `e89a586d`（wide `a4705e52`）；C 连续箱梁桥 35 / 35 / 0 / `48530166`（wide `2e804027`）；H 空心板梁桥 40 / 52 / 6 void / `306aaa89`（wide `4abcccbf`）；A 实腹式拱桥 57 / 64 / 0 / `b69145e7`（wide `2a91f500`）；P 空腹式拱桥 97 / 116 / 0 / `cefc40a3`（wide `405b7092`）。共 5 独立场景、2 变体、10 组检查实例。
  - **验证结果（真实执行，以 `validation/*.json` 为准）**：模型结构检查 480 总项 **PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（NA 单列不计 PASS；S 25+23NA、C 26+22NA、H 25+23NA、A 28+20NA、P 29+19NA，wide 同结构）；Node **39/39**；负向 **22/22**（均真实触发预期检查 FAIL）；哈希 **21/21**；参数变体 **64/64**；SVG 参数对应 **78/78**（21 张 SVG：15 模型视图 + 6 桥型示意）；Blender 5 场景 **262 对象** `ok=true`（`assets/BRIDGE01_bridge_library.blend`）；浏览器 QA **28/28** + 6 张截图；视频 **10/10**（`renders/BRIDGE01_bridge_foundation_lesson.mp4`，12.0 s / 360 帧 / 30 fps / 1280×720 / H.264，SHA256 `8697365cf83de9ad76dc388d1170d39634dad007feb942ce5cfb6f27be67bc26`，freezedetect 无冻结，固定相机 S/C/P 各 119/119 帧对对象几何变化、`unchangedPairs=0`、`camera_motion_used=false`）；文档一致性与渲染清单见 `validation/document_consistency_report.json`、`validation/render_manifest.json` 与对应日志。
  - **真实性等级**：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；未提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED；未验证承载力、抗震、抗风、疲劳、稳定、预应力、钢索应力、材料本构、施工安全或实际工程规范符合性；基础/河床冲刷仅示意、空心板 void 为孔洞记录而非布尔网格、拱桥为离散旋转盒体近似、斜拉/悬索/刚构/组合仅分类示意未建独立模型。
  - **GAP**：历史 GAP-123～156 全部保持原状态；新增 **GAP-157～164 全部 OPEN**（结构验算未做、参数教学假设、基础/河床冲刷仅示意、拱桥离散分段与推力未验证、斜拉/悬索/刚构/组合仅分类示意、桥面系/支座/伸缩缝/施工阶段简化、Stage 编号跨域复用冲突待重排、跨 GPU/BIM/规范审查未做）；GAP-114 保持 OPEN。
  - **提交分组**：按 `feat(bridge)`（模型/场景/配置）、`test(bridge)`（测试/验证/资产/图纸/渲染/日志）、`docs(bridge)`（四课/知识文档/README/CONVENTIONS/STAGE23_REPORT/总览索引/路线图/GAPS/CHANGELOG）分组提交并推送 `learning/bridge-foundation-01`；各提交 SHA 记录于 `experiments/BridgeFoundation01/STAGE23_REPORT.md` §9 与最终交付报告；不自行标记正式通过或归档，等待独立审核。
  - **保护证据**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～19 历史实验目录、机械历史成果、跨领域统一验收标准未修改；用户 3 个既有未跟踪 `.miora` 文件未纳入提交；未启动 ARCH-20、Stage 24/25、地形/城市/人物车辆。
- 验证方式：全部测试/验证/视频脚本真实执行并输出 JSON 与日志；文档一致性检查真实读取文件校验；渲染清单绑定文件 SHA256
- 适用技术版本：Blender 4.5.10 LTS / Three.js（共享 ARCH 依赖） / Remotion 4 / Node v22.23.2 / Chrome headless CDP / ffmpeg 9.1
- 实际项目验证：是（`experiments/BridgeFoundation01/` Stage 23）；真实性等级 STRUCTURE_VALIDATED，GAP-157～164 全部 OPEN

---

## 2026-12-16（ARCH-19-ARCHIVE-01 · 楼盖体系与楼板类型课程正式归档）
- 变更类型：状态升级（ARCH-19 经独立技术审核**正式通过**，状态由“开发完成 / 待独立审核”更新为 **正式通过 / 已归档**；仅做文档、课程状态与提交证据同步，不重新开发模型、不重跑技术测试、不重渲视频；不修改 `main`、ARCH-01～18 历史实验目录与归档成果、ARCH-19 模型源码/参数/几何/资产/视频/图纸/测试源码/其余技术验证结果/历史日志，不改跨领域统一验收标准，不改历史 GAP 编号与状态，不启动 ARCH-20 或桥梁、地形等其他领域课程）
- 涉及条目：ARCH-19 楼盖体系与楼板类型（Stage 22，`STAGE-22 / ARCH-19`）；`experiments/ArchitectureFoundation07/{STAGE22_REPORT.md,README.md,validation/document_consistency_report.json,logs/document_consistency.log}`；`00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG}.md`（`GAPS.md` 仅核对，内容未改）
- 知识来源：ARCH-19 独立技术审核结论（正式审核通过日期 **2026-12-16**）；技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`
- 变更内容：
  - **审核结果：正式通过 / 已归档**。ARCH-19 楼盖体系与楼板类型课程正式归档，状态更新为 **正式通过 / 已归档**。归档前历史状态为“开发完成 / 待独立审核”，仅作历史记录保留。
  - **分支与目录**：沿用 `learning/architecture-foundation-07`，实验目录 `experiments/ArchitectureFoundation07/`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`；未创建新分支或额外项目目录。
  - **提交标识**：技术审核基线 HEAD / 归档前分支 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；**正式归档提交**（第一次提交，归档状态与文档同步）`f89887dd3e7973a8674c49ab800c38f3645eaab0`；**SHA 回填提交**（第二次提交，回填正式归档提交 SHA）为分支最终 HEAD，以 `git rev-parse HEAD` 为准，不预写自引用 SHA。
  - **归档范围**：同步 `STAGE22_REPORT.md`（新增 §12 正式归档记录）、`README.md`、`00_Overview/INDEX.md`（V1.10，§43 归档记录与证据索引）、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`（V2.2，ARCH-19 与 Stage 22 完成状态、进度看板与证据索引）与本 CHANGELOG；并留存文档一致性检查真实报告与日志。`00_Overview/GAPS.md` 仅核对，未改写。`GAP-123～148` 全部保持 OPEN，`GAP-149～156` 全部保持 OPEN，GAP-114 保持 OPEN。
  - **最终技术指标（沿用归档前权威结果，未重跑技术测试、未修改技术结果 JSON）**：模型检查 standard 63/63 + wide 63/63（126/126；NOT_APPLICABLE 单列不计 PASS）、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 6 场景 230 对象、浏览器 29/29（7 张截图）、SVG 9 张、视频检查 10/10（12.0s / 360 帧 / 1280×720 / 30fps / H.264，freezedetect 0 命中，A/C/E 各 119/119 帧对对象几何变化）、文档一致性 8/8、最终审计 24/24；`renders/ARCH19_floor_system_lesson.mp4` SHA256 `14285f6cf010607a6ade619f6177e4a5ba1e60f6a8114bbcf4004f5d49782724`。
  - **真实性等级**：保持 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），未提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
  - **建筑基础进度**：建筑基础体系 19 门全部正式通过 / 已归档（ARCH-01～19）；归档前历史计数：已正式归档 18 门、待独立审核 1 门（仅作历史记录）。ARCH-20 与桥梁、地形等其他领域课程未启动。
  - **保护证据**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～18 历史成果与跨领域统一验收标准未修改；ARCH-19 模型源码、参数配置、六类场景模型、验证规则与测试源码、Blender 文件、SVG 图纸、MP4 视频、渲染截图、逐帧证据与其余 JSON 技术验证结果均未修改；用户未跟踪 `.miora` 文件未提交。
- 验证方式：归档后真实执行文档一致性检查 8/8 PASS；模型/渲染/最终审计等权威技术结果沿用归档前真实执行证据，未重跑、未改写、未重渲
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160（共享） / Remotion 4 / React 18.3 / TypeScript 5.6 / Node v22 / Chrome headless CDP 9407
- 实际项目验证：是（`experiments/ArchitectureFoundation07/` Stage 22 / ARCH-19 正式归档同步）；真实性等级保持 STRUCTURE_VALIDATED，GAP-123～156 保持 OPEN

---

## 2026-12-16（STAGE-22 / ARCH-19 · 楼盖体系与楼板类型 开发完成 / 待独立审核）
- 变更类型：新增（Stage 22 / ARCH-19 楼盖体系与楼板类型完整基础学习；状态为**开发完成 / 待独立审核**，**未提前正式归档**；不修改 `main`、不修改 ARCH-01～18 历史成果（尤其 ARCH-18 正式归档成果）、不改跨领域统一验收标准、不改历史 GAP 编号/状态、不启动建筑以外内容、不创建额外分支或项目目录）
- 涉及条目：ARCH-19 楼盖体系与楼板类型（Stage 22）；`experiments/ArchitectureFoundation07/`（`config/floor_system.js`、`src/core/model19.js`、`src/core/classifier.js`、`src/core/simulation19.js`、`src/validation/checks.js`、`src/scenes/`、`src/ui/panel.tsx`、`src/remotion/index.tsx`、`lessons/`、`knowledge/`、`drawings/`、`assets/`、`renders/`、`tests/`、`validation/`、`logs/`、`README.md`、`STAGE22_REPORT.md`、`CONVENTIONS.md`）；`00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG,GAPS}.md`；`.gitignore`
- 知识来源：公开机构/大学/行业概念资料与标准名称概念核对（住房和城乡建设部、国家标准全文公开系统、The Concrete Centre、SteelConstruction.info、PCI、NPCA、MIT OCW 等；未编造条文编号/设计数值）；本阶段六场景参数化模型与真实测试证据
- 变更内容：
  - **分支与基线**：沿用 `learning/architecture-foundation-07`，由 ARCH-18 正式归档后基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3` 创建；实验目录 `experiments/ArchitectureFoundation07/`。
  - **八课与知识文档**：`lessons/ARCH-19-01.md`～`08.md` + `GLOSSARY.md`；`knowledge/` 8 份文档（楼盖分类、单双向板判别、梁板支承与传力、肋梁/井字/无梁差异、压型钢板组合、预制楼板、洞口边界连续性、建模常见错误与检查），每份含 11 个规定章节（学习目标/基本原理/真实构件组成/典型构造/三维建模方法/参数和量级/常见错误/已验证内容/教学假设/未验证内容/参考资料与来源链接）。
  - **唯一参数与统一模型**：`config/floor_system.js`（schema `arch19-floor-v1`，mm 数据层、Z 向上右手系、standard/wide 两变体、判别阈值 3.0 标注教学辅助、10 行跨度—板厚/梁高量级表逐行注明限制）；统一数据结构 `components`/`relations`（support/adjacent/assembly/opening_in/embedded_in）/`openings`/`zones`/`attrs`；`classifier.js` 板型判别器（含三边/角部歧义与 caveats）；`simulation19.js` 纯函数装配状态与 `animatedBbox`。
  - **六类独立场景**（每个独立参数/构件清单/关系清单/几何检查/结构检查/哈希，独立查看 + 统一对比视图）：A 普通梁板式 14 构件/24 关系/2 洞口/hash `11d1a128`（wide `23e1b98c`）；B 单向/双向对比 5 样本 40/55/0/hash `f1df52a1`（wide `0e33878b`）；C 单向肋/井字/密肋 53/147/0/hash `6b720092`（wide `f7fb19ea`）；D 无梁楼盖 Flat Plate/柱帽/局部加厚 37/34/0/hash `0a87efaf`（wide `779a3b3c`）；E 压型钢板组合楼板钢柱/钢梁/钢板/肋/栓钉/叠合层 59/84/0/hash `4c82f18c`（wide 67/95/0/hash `a4d464ed`）；F 预制空心板（16 void）/叠合板/板缝/支承 27/52/16/hash `89a9d31a`（wide `f1e0c29d`）。
  - **验证结果（真实运行 JSON/日志）**：模型检查 standard 63/63 + wide 63/63 PASS（合计 126/126；NOT_APPLICABLE 单列不计 PASS；缺失必需构件 FAIL）；负向 20/20；Node 22/22；哈希 18/18；参数变体 126/126；进度 7/7；Blender 6 场景 230 对象几何检查通过；浏览器 QA 29/29 + 7 张截图；SVG 9 张；Remotion 12s/360 帧/30fps/1280×720 教学短片（A/C/E 固定正交相机真实构件装配、各 119/119 帧对对象几何变化、freezedetect 0 命中）；视频检查 10/10；文档一致性 8/8；渲染清单与最终审计见 `validation/`、`logs/`。
  - **真实性等级与 GAP**：真实性等级由证据推导为 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），不提升为 PHYSICS_VALIDATED/ENGINEERING_VALIDATED；历史 GAP-123～148 全部保持 OPEN、未改写/未重编号，GAP-114 保持 OPEN；新增 **GAP-149～156**（教学假设、未做结构计算、判别器边界简化、洞口样本有限、组合楼板未验算、预制吊装接缝未验证、无梁柱帽冲切未验算、像素级运动学/BIM/性能未评估）全部 OPEN。
  - **文档同步**：`STAGE22_REPORT.md`、`README.md`、`CONVENTIONS.md`、`tests/README.md`；`00_Overview/INDEX.md` 新增 §43 并更新版本/当前分支；`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 更新 ARCH-19 完整必修定义与状态为开发完成/待独立审核、新增 Stage 22 行、更新进度看板为已归档 18 门 + 待独立审核 1 门；`GAPS.md` 新增 GAP-149～156 并保持历史 OPEN；`.gitignore` 放行本阶段 logs 并忽略临时 profile/node_modules。
  - **阶段状态**：ARCH-19 **开发完成 / 待独立审核**，未提前写成“正式通过 / 已归档”；正式归档待独立审核确认后执行。保护：`main` 与 ARCH-01～18 未修改；未跟踪 `.miora` 文件未提交。
- 验证方式：本阶段真实执行模型/负向/Node/哈希/变体/进度/Blender/浏览器/视频/文档一致性/渲染清单/最终审计脚本，日志与 JSON 为权威证据
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160（共享） / Remotion 4 / React 18.3 / TypeScript 5.6 / Node v22 / Chrome headless CDP 9407
- 实际项目验证：是（`experiments/ArchitectureFoundation07/` Stage 22 / ARCH-19 开发验证）；真实性等级保持 STRUCTURE_VALIDATED，状态待独立审核

---
## 2026-12-16（ARCH-18-ARCHIVE-01 · 地下结构、防水与回填课程正式归档）
- 变更类型：状态升级（ARCH-18 经独立技术审核**正式通过**，状态由“开发完成 / 待独立审核”更新为 **正式通过 / 已归档**；仅做文档、课程状态与提交证据同步，不重新开发模型、不重跑技术测试、不重渲视频；不改 `main`、不改 ARCH-01～17、不修改 ARCH-18 模型源码/参数/几何/资产/视频/既有测试标准/测试结果/历史日志；不启动 ARCH-19、不创建新分支或实现目录）
- 涉及条目：ARCH-18 地下结构、防水与回填（Stage 21）；`experiments/ArchitectureFoundation06/{STAGE18_REPORT.md,README.md,tests/check_document_consistency.mjs,validation/document_consistency_report.json,logs/document_consistency.log}`；`00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG}.md`
- 知识来源：ARCH-18 独立技术审核结论（正式审核通过日期 **2026-12-16**）；技术审核基线 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`
- 变更内容：
  - **审核结果：正式通过 / 已归档**。ARCH-18 地下结构、防水与回填课程正式归档，状态更新为 **正式通过 / 已归档**（正式审核通过日期 2026-12-16）。
  - **提交标识**：原始实现提交 `84587a94f5aca91b3c93864004c58ea1549caeff`；ARCH-18-FIX-01 修正提交 `64e9277d478a1a0cd9969d5d9283e571d2a59802`；ARCH-18-FIX-02 修正提交 `5312c5660e99a9365a25e7458a92286ac9a7736a`；ARCH-18-FIX-02-CLOSEOUT 提交（= 技术审核基线 HEAD / 归档前分支 HEAD）`ea393ed10b0dbe970797fbdfd03808f5c65f7442`；**正式归档提交** `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；随后单独提交 SHA 回填，回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准，不预写自引用 SHA。
  - **分支与目录**：沿用 `learning/architecture-foundation-06`，实验目录 `experiments/ArchitectureFoundation06/`；未新建项目目录或分支。
  - **最终测试指标（沿用归档前权威结果，未重跑技术测试、未修改测试结果 JSON）**：模型三分类 10 场景 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**；Node 67/67；负向 20/20；进度 7/7；哈希 8/8；文档一致性 8/8；浏览器 33/33（页面错误 0）；截图 20/20；Blender 87/87；逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`）；视频检查 5/5（12 s / 360 帧 / freezedetect hits=0）；渲染清单 `allOk=true`；最终审计 36/36（`validation/final_audit.json`、`logs/final_run_ARCH18.log`、`logs/final_audit.log` 最新块一致为 36/36）。
  - **视频 SHA256**：`renders/ARCH18_basement_lesson.mp4`，1,877,162 B，SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（与视频报告、渲染清单一致，未重渲）。
  - **文档同步**：`STAGE18_REPORT.md` 新增 §16 正式归档记录并更新文首状态（含正式审核日期、技术审核基线、FIX-01/FIX-02/FIX-02-CLOSEOUT、归档提交与 SHA 回填提交、最终指标、视频 SHA256、真实性等级、GAP 状态、保护证据）；`README.md` 同步归档状态；`00_Overview/INDEX.md` §42 与文首标记正式通过/已归档，记录归档分支/目录/最终 HEAD，并同步建筑课程完成 18/19、未完成 1 门（ARCH-19）；`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 同步 ARCH-18 行、Stage 21 行、进度看板（18 已归档 + 1 未开始）、证据索引与 V2.0 变更记录，完整保留 ARCH-19 楼盖体系与楼板类型必修定义（未压缩、未合并）；`00_Overview/CHANGELOG.md` 记录正式归档。
  - **文档一致性检查**：归档同步后真实执行 `node tests/check_document_consistency.mjs`，结果 **8/8 PASS**（`validation/document_consistency_report.json`，`ok=true`）。因阶段状态正式由待审核变为已归档，`tests/check_document_consistency.mjs` 的 DC04/DC06 状态断言同步为归档口径，并保持/强化课程、知识、GAP、ARCH-01～17 保护与真实性等级检查，未降低检查标准；`tests/final_audit.mjs` 技术判定标准未修改。
- 验证方式：归档后真实执行文档一致性检查 8/8 PASS；模型/渲染/审计权威结果沿用归档前真实执行证据，未重跑、未改写、未重渲
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160 / Remotion 4 / React 18.3 / TypeScript 5.6 / Node v22（本轮均未改动）
- 实际项目验证：是（`experiments/ArchitectureFoundation06/` 归档文档同步）；真实性等级保持 **STRUCTURE_VALIDATED**，不提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED
- 仓库保护：`main` 与 `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 历史成果零变更；GAP-123～148 全部保持 OPEN（GAP-123～129 与 GAP-130～148 均未关闭、未改写、未重编号），GAP-114 保持 OPEN；ARCH-19 仍为独立未开始必修课程，未创建实现目录或开发内容；用户未跟踪 `.miora` 文件未提交
- 归档提交 SHA：`fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`（其后 SHA 回填提交以本分支最终 HEAD 为准）

---

## 2026-12-16（ARCH-18-FIX-02-CLOSEOUT · 最终审计日志一致性收尾）
- 变更类型：修改（ARCH-18-FIX-02 收尾：修复最终审计完整日志与摘要日志/结果 JSON 的历史口径不一致；不修改模型几何、参数、施工状态机，不修改视频与渲染素材，不降低测试标准，不删除历史日志，不改 `main`，不改 ARCH-01～17，不启动 ARCH-19，不创建新分支或新实验目录；状态保持“开发完成 / 待独立审核”，真实性保持 `STRUCTURE_VALIDATED`）
- 涉及条目：ARCH-18 地下结构、防水与回填（最终审计证据链）；`experiments/ArchitectureFoundation06/`（`tests/final_audit.mjs`、`README.md`、`tests/README.md`、`STAGE18_REPORT.md`、`logs/*`、`validation/*`）；`00_Overview/CHANGELOG.md`
- 知识来源：ARCH-18-FIX-02-CLOSEOUT 任务书；`tests/final_audit.mjs` 实际日志输出方式核查
- 变更内容：
  - **问题**：收尾前 `validation/final_audit.json` 为 36/36 PASS、`logs/final_run_ARCH18.log` 最新为 36/36 PASS，但 `logs/final_audit.log` 仍停留在旧的 32/32 PASS 完整输出。根因是 `final_audit.mjs` 只打印逐项 stdout 并向 `final_run_ARCH18.log` 追加摘要，不写 `final_audit.log`。
  - **修复**：`tests/final_audit.mjs` 保持 36 项检查与判定逻辑不变，新增将逐项 `PASS/FAIL` 完整输出与汇总行以同一完成时间戳追加写入 `logs/final_audit.log`；旧 32/32 记录保留为历史块，不删除、不改写。
  - **真实重跑**：文档一致性检查 8/8 PASS；渲染清单 `allOk=true` 且关键文件哈希与实际一致；最终审计 36/36 PASS；`validation/final_audit.json` 36/36 PASS；`logs/final_run_ARCH18.log` 与 `logs/final_audit.log` 最新结果与时间戳一致；视频 SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1` 与报告/清单一致。
  - **收尾记录**：`STAGE18_REPORT.md` 新增 §15，并修正 §14.7 证据表内 `validation/final_audit_report.json` 笔误为 `validation/final_audit.json`；`README.md` 与 `tests/README.md` 同步日志写入方式。
- 验证方式：本分支真实执行 `node tests/check_document_consistency.mjs`、`node tests/write_render_manifest.mjs`、`node tests/final_audit.mjs`，日志与 `validation/*.json` 为权威证据
- 适用技术版本：Node v22 / Three.js r160 / Remotion 4（未升级）
- 实际项目验证：是（`experiments/ArchitectureFoundation06/`）；状态“开发完成 / 待独立审核”，未提前归档，等待独立审核
- 仓库保护：`main` 与 `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 零变更；用户未跟踪 `.miora` 文件未提交
- 提交 SHA：本轮独立提交推送至 `origin/learning/architecture-foundation-06`，最终 HEAD 与本次提交 SHA 以 `git rev-parse HEAD` 为准

---

## 2026-12-16（ARCH-18-FIX-02 · 节点特写施工顺序字幕与阶段语义校正）
- 变更类型：修改（ARCH-18 定点修正：只校正节点特写讲解字幕、课程说明与视频证据的一致性；不重新设计模型、不扩大任务范围；不开启新阶段、不改 `main`、不改 ARCH-01～17、不启动 ARCH-19、不删除检查/不降低标准；状态保持“开发完成 / 待独立审核”，真实性保持 `STRUCTURE_VALIDATED`）
- 涉及条目：ARCH-18 地下结构 / 防水体系与节点 / 施工缝后浇带穿墙节点 / 施工阶段；`experiments/ArchitectureFoundation06/`（`src/scenes/scene.js`、`tests/render_plates.mjs`、`tests/final_audit.mjs`、`tests/write_render_manifest.mjs`、`src/remotion/lesson_meta.json`、`lessons/ARCH-18-05`、`lessons/ARCH-18-07`、`knowledge/KNOWLEDGE_WATERPROOF_SYSTEMS_AND_NODES.md`、`knowledge/KNOWLEDGE_CONSTRUCTION_SEQUENCE.md`、`knowledge/KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md`、`CONVENTIONS.md`、`README.md`、`STAGE18_REPORT.md`、`validation/*`、`logs/*`、`renders/*`）；`00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md`
- 知识来源：ARCH-18-FIX-02 任务书；GB 50108-2008、GB 50208-2011、GB 50010-2010（2015 年版）、GB 50007-2011、JGJ 120-2012（仅术语/概念核对，未做规范符合性结论）
- 变更内容：
  - **A 节点阶段语义实测核对**：按 `simulation18.js` 的 `stageOfComponent()` 与 `stateAtProgress()` 逐阶段逐进度实测——墙底节点 `SLAB_BASE`/`WP_A_MEM_SLAB`/`NODE_WS_PLATE` 为 **S04 已完成结构**（S05 追加 `WALL_EXT_1`，S07 出现 `WP_A_MEM_WALL_1` 0.1–0.6 与 `NODE_WS_EXTRA` 0.4–0.8）；后浇带节点 `WALL_EXT_1/2` 为 **S05 已完成结构**（S07 才出现 `NODE_JOINT_STRIP`/`NODE_JOINT_BAND`）；穿墙管道 `WALL_EXT_1`/`NODE_PIPE_SLEEVE`/`BODY`/`RING` 为 **S05 已安装完成**（S07 出现 `NODE_PIPE_WP_WALL` 0.15–0.7 与 `NODE_PIPE_WP_ROOT_W/E/S/N` 0.62–1）。
  - **B 字幕口径校正**：三条节点字幕改为区分“已完成结构/已安装构件”与“S07 后续防水处理”；后浇带字幕明示“仅表达构造关系，不模拟后期浇筑工艺”（本模型未模拟后浇带混凝土浇筑全过程）。
  - **C 关键构件与章节口径**：S07 关键构件由三个节点共用同一清单改为按场景分别取真实构件 ID；章节重划为 CH-A～CH-F，**CH-F 330–360 = 防水节点特写**（修正前 CH-F 标注“地面恢复”而实际画面为节点特写）。
  - **D 视频证据修复（V05）**：首轮重渲 `freezedetect hits=1`（命中 3.5–4.0 s / 帧 105–119）。根因为 S03 镜头被压到 `r=3.5` 退化近景，且 `WP_A_MEM_SLAB`（8 mm 卷材）与 `WP_A_PROT_SLAB`（50 mm 保护层）被 `WP_SYSTEM_COLOR` 覆盖为同一粉色导致保护层生长几乎不改变像素（逐帧 YAVG 差 0.02–0.05，低于约 0.45 门槛）。修复：恢复 S03 有效机位 `{ t:[0,-6.0,0], r:22, th:0.78, ph:1.15 }`，并按新增 `CONVENTIONS.md` §7.3 将保护层/附加层同主防水层分色（保护层 WP_A 绿 `0x2fc99b`/WP_B 青蓝 `0x2f8fd6`；附加层 WP_A 黄 `0xffd166`/WP_B 橙 `0xf08a24`）——**仅渲染配色，模型几何与全量哈希不变**。
  - **E 审计与证据**：新增最终审计 **AUD-16**（字幕关键词 + CH-F 章节范围 330–360 + `plate_report.json` 的 `subtitle_revision='ARCH-18-FIX-02'` 与 `node_subtitle_semantics` 三项齐全）；渲染清单新增 `validation.node_subtitle_evidence` 并纳入 `allOk`；修正 `allOk` 被赋成末位 `&&` 操作数（非布尔）的问题。
  - **F 文档同步**：`lessons/ARCH-18-05`、`lessons/ARCH-18-07` 与三篇知识文档补阶段语义段与 FIX-02 修正说明；`CONVENTIONS.md` 新增 §7.2 节点特写字幕与阶段语义规则、§7.3 防水构件渲染配色规则；`README.md`、`STAGE18_REPORT.md`（新增 §14）、INDEX §42 与 ROADMAP V1.9 同步。
  - **验证结果（FIX-02 后真实执行）**：模型三分类 58 项 ×10 场景 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**；Node 67/67；负向 20/20；进度 7/7；哈希 8/8；文档一致性 8/8；浏览器 33/33（含 B13～B15）；截图 20/20；Blender 87/87；视频 5/5（12 s / 360 帧 / **freezedetect hits=0** / sha256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1` / 1,877,162 B，两次渲染字节一致）；逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`、`plate_report.revision='ARCH-18-FIX-02'`）；渲染清单 `allOk=true`；最终审计 **36/36**。
- 验证方式：全部验证脚本真实重跑，结果以 `experiments/ArchitectureFoundation06/validation/*.json` 与 `logs/*.log` 为权威源；节点阶段语义以 `stateAtProgress` 实测为准，字幕口径以 `plate_report.json` 与 AUD-16 为准
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160 / Remotion 4 / React 18.3 / TypeScript 5.6 / Node v22（未升级）
- 实际项目验证：是（`experiments/ArchitectureFoundation06/`）；真实性等级 `STRUCTURE_VALIDATED`；状态“开发完成 / 待独立审核”，未正式审核、未归档
- 仓库保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 未修改；`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js` 零改动；用户未跟踪 `.miora` 文件未提交；未启动 ARCH-19；GAP-130～148 全部保持 OPEN，未新增、未关闭、未重编号
- 提交 SHA：修正基线 `cb9f74be9ab249c002b510bff75dcc453b980823`；修正提交 `5312c5660e99a9365a25e7458a92286ac9a7736a`（70 files changed, 2877 insertions(+), 1561 deletions(-)）已推送至 `origin/learning/architecture-foundation-06`；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准（见 `experiments/ArchitectureFoundation06/STAGE18_REPORT.md` §11、§14）

---

## 2026-12-16（ARCH-18-FIX-01 · 地下结构施工状态机、防水体系完整性与验证规则修正）
- 变更类型：修改（ARCH-18 定点技术修正：真实构件进度状态机、土体开挖分段退场、顶板防水体系、WP_B 四面找平层、穿墙管根防水与关系拆分、检查三分类与新增负向/进度测试、固定相机逐帧证据与文档同步；不开启新阶段、不改 `main`、不改 ARCH-01～17、不启动 ARCH-19、不删除检查/不降低标准；状态保持“开发完成 / 待独立审核”，真实性保持 `STRUCTURE_VALIDATED`）
- 涉及条目：ARCH-18 地下结构 / 防水体系 / 施工缝后浇带穿墙节点 / 基坑回填 / 施工阶段 / 程序化综合；`experiments/ArchitectureFoundation06/`（`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js`、`src/scenes/scene.js`、`tests/*`、`validation/*`、`logs/*`、`renders/*`、`assets/*`、`lessons/*`、`knowledge/*`、`CONVENTIONS.md`、`README.md`、`STAGE18_REPORT.md`）；`00_Overview/{GAPS,INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md`；`package.json`
- 知识来源：ARCH-18-FIX-01 任务书；GB 50108-2008、GB 50208-2011、GB 50010-2010（2015 年版）、GB 50007-2011、JGJ 120-2012（仅术语/概念核对，未做规范符合性结论）
- 变更内容：
  - **A 施工状态机与土体开挖**：`simulation18.js` 新增 `stateAtProgress(stageId, progress, scenario)`，阶段内按进度驱动真实构件生长/退场（S00 坑内土体按 `cutZ` 自上而下退场 + `SOIL_EXCAVATION` 形成坑空间 + 坑外保留；S02/S04/S05/S06 自底锚生长；S03/S07 防水先于保护层；S08 回填逐层；S09 覆土先于地面恢复）；`stateAt` 保留为 `progress=0.02` 旧语义。`model18.js` 土层拆为 `SOIL_<key>_PIT` + 四个 `SOIL_<key>_OUT_*`；`scene.js` 取消 `group==='soil'` 强制常显，新增 `setProgress`/`probeComponent(s)`，开挖空间高对比色。新增 `tests/run_progress_tests.js`（PG-01～07，采样 0/0.25/0.5/0.75/1）。
  - **B 顶板防水体系**：`waterproof.wall_top` -1100→-600；新增 `WP_A_MEM_ROOF`/`WP_A_PROT_ROOF`、`WP_B_LEVEL_ROOF`/`WP_B_MEM_ROOF`/`WP_B_PROT_ROOF`；`TOP_SOIL` 底标高改为顶板顶 + 叠合总厚 = -542；新增 `R_<sys>_COVER_ROOF`、`R_<sys>_PROT_ROOF`、`R_<sys>_CONTINUE_ROOF`。
  - **C WP_B 墙面找平层**：`wallWaterproof` 按四面叠加找平层 24 + 涂层 4 + 保护层 30，新增 `WP_B_LEVEL_WALL_1..4` 与 `R_<sys>_LEVEL_W<i>`，修正原局部墙角块语义。
  - **D 穿墙管道节点**：管道/套管沿 Y 穿墙（`pen_len=900`、`embed_len=900`、`wp_patch=1800`、`root_w=220`）；新增 `NODE_PIPE_WP_WALL`（大面防水覆盖 `WALL_EXT_1`）与 `NODE_PIPE_WP_ROOT_W/E/S/N`（管根收头）；新增关系 kind `waterstops`，`R_PIPE_RING` 用 `waterstops`，`wp_continuous` 仅连接大面防水与四个管根收头。
  - **E 三分类验证**：`checks.js` 每条检查新增 `applies`，不适用返回 `NOT_APPLICABLE` 且不计入通过数；必需构件缺失一律 FAIL；新增 WP12（顶板防水/保护层/覆土）、WP13（WP_B 四面完整找平层）、WP14（管根防水与关系）、NT09（翼环不得冒充防水连续）、SG06/SG07/SG08（进度/顺序/开挖变化）；负向测试 14→20（NEG-15～20）。
  - **F 文档同步**：CONVENTIONS 关系 kind `waterstops` 与 `stateAtProgress` 权威 API、三分类验证；README/STAGE18_REPORT 新增 FIX-01 章节；四课与三篇知识文档增加 FIX-01 修正说明；新增 GAP-144～148（全部 OPEN，旧 GAP 未关闭）；ROADMAP V1.8、INDEX V1.6/§42、本条目。
  - **验证结果（FIX-01 后真实执行）**：模型三分类 58 项 ×10 场景 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**；Node 67/67；负向 20/20；进度 7/7；哈希 8/8；文档一致性 8/8；浏览器 33/33（含 B13～B15 固定相机证据）；截图 20/20；Blender 87/87；视频 5/5（12 s / 360 帧 / sha256 `26dcde3a2f59d41df081a0724e2b204944ef6af6a5686567c33467b66494f1a5`）；逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`）；渲染清单通过；最终审计 35/35。
- 验证方式：全部验证脚本真实重跑，结果以 `experiments/ArchitectureFoundation06/validation/*.json` 与 `logs/*.log` 为权威源；固定相机逐帧证据 `component_progress_evidence.json`；三分类结果 `model_structure_checks.json`
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160 / Remotion 4 / React 18.3 / TypeScript 5.6 / Node v22（未升级）
- 实际项目验证：是（`experiments/ArchitectureFoundation06/`）；真实性等级 `STRUCTURE_VALIDATED`；状态“开发完成 / 待独立审核”，未正式审核、未归档
- 仓库保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 未修改；用户未跟踪 `.miora` 文件未提交；未启动 ARCH-19
- 提交 SHA：修正基线 `3edeec504cd90ae5420868fe6847c692cf353b6d`；修正提交与推送 SHA 见 `experiments/ArchitectureFoundation06/STAGE18_REPORT.md` §11、§13（以 `git rev-parse HEAD` 为准）

---

## 2026-12-16（STAGE21-ARCH18 · 地下结构、防水与回填开发完成 / 待独立审核）
- 变更类型：新增（新实验目录、八课与五类知识、参数化地下建筑模型、两套防水体系、三类节点、基坑水位回填场景、施工状态机、验证/渲染证据与总览同步；不改 ARCH-01～17 归档成果，不改 `main`；ARCH-18 仅标“开发完成 / 待独立审核”，未正式审核、未归档）
- 涉及条目：ARCH-18 地下结构与空间组织 / 地下室结构体系 / 墙底板顶板构造 / 地下防水体系 / 施工缝后浇带穿墙节点 / 基坑地下水与回填 / 施工阶段 / 程序化综合；`experiments/ArchitectureFoundation06/`（`CONVENTIONS.md`、`README.md`、`STAGE18_REPORT.md`）；`00_Overview/INDEX.md` §42、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`（V1.7，ARCH-18 行 / Stage 21 行 / 进度看板 / 证据索引 / 变更记录）、`GAPS.md`（GAP-130～143）；`.gitignore`（日志入库例外与忽略规则）
- 知识来源：ARCH-18 任务书；概念核对资料 GB 50108-2008《地下工程防水技术规范》、GB 50208-2011《地下防水工程质量验收规范》、GB 50010-2010（2015 年版）《混凝土结构设计规范》、GB 50007-2011《建筑地基基础设计规范》、JGJ 120-2012《建筑基坑支护技术规程》（仅术语/概念核对，未逐条实现或做规范符合性结论）
- 变更内容：
  - **八课与五类知识**：`lessons/ARCH-18-01`～`08` + `GLOSSARY.md`；`knowledge/KNOWLEDGE_UNDERGROUND_STRUCTURE.md`、`KNOWLEDGE_WATERPROOF_SYSTEMS_AND_NODES.md`、`KNOWLEDGE_CONSTRUCTION_SEQUENCE.md`、`KNOWLEDGE_PROCEDURAL_BASEMENT_MODELING.md`、`KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md`，每份均含学习目标、关键概念、真实构造逻辑、三维建模方法、常见错误、验证方法、可复用资产与未解决问题。
  - **参数化模型**：唯一参数源 `config/basement.js`；`src/core/model18.js` 十场景双哈希 `arch18-full-v1`；`src/core/simulation18.js` 的 S00～S09 状态机驱动构件真实出现、长高、隐藏，不以相机移动冒充施工。
  - **防水与节点**：WP_A 外贴卷材 8 + 保护层 50 与 WP_B 涂料 4 + 保护层 30 + 找平层 24 两套体系，均含底板下防水、侧墙外防水、保护层与 `wp_covers`/`wp_protected_by`/`wp_continuous` 关系；墙底交接（附加层+止水钢板）、后浇带（止水带）、穿墙管道（套管+管道+翼环）三类节点为独立构件与关系。
  - **基坑/水位/回填**：坑底 -7200、肥槽 800、水位 -2000、5×1440 分层回填与顶板覆土均为教学假设；检查覆盖回填不侵入地下室内部、水位与参数一致。
  - **检查与结果**：52 项模型层检查 ×10 场景 = **520/520**（几何尺寸/空间关系、防水位置与层次、节点同轴相交、回填空间、阶段顺序与哈希确定性）；Node、负向、哈希、浏览器、截图、Blender、视频、最终审计与文档一致性检查的结果与日志以 `validation/*.json`、`logs/` 和 `STAGE18_REPORT.md` 为准，不在此预写未产生的数字。
  - **真实性等级与 GAP**：`STRUCTURE_VALIDATED`（含 GEOMETRY_VALIDATED）；未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED（无地勘、水压力/渗流、抗浮、土压力、结构承载力、防水等级规范符合性、支护稳定、压实度与配筋校核）。新增 GAP-130～143 全部 OPEN；GAP-114 与 GAP-123～129 保持 OPEN；ARCH-19 仍为独立“未开始”，未合并未删减。
- 验证方式：模型层 10 场景 ×52 项检查实际运行通过；其余验证以本阶段 `validation/` 权威 JSON 与 `logs/` 执行日志为准；概念解释与实际模型构件/关系交叉核对
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160 / Remotion 4 / React 18.3 / TypeScript 5.6 / Node v22（沿用现有底座，未升级）
- 实际项目验证：是（`experiments/ArchitectureFoundation06/`）；真实性等级 `STRUCTURE_VALIDATED`；未正式审核、未归档
- 仓库保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 实验目录与归档提交未修改；ARCH-17 模型/参数/视频/资产/验证证据未动；用户未跟踪 `.miora` 文件未提交；未启动 ARCH-19
- 提交 SHA：基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`；实现提交与推送 SHA 见 `experiments/ArchitectureFoundation06/STAGE18_REPORT.md` §11

---

## 2026-12-16（ARCH-17-ARCHIVE-01 · ARCH-17 正式归档与状态同步）
- 变更类型：状态归档（仅同步四份文档的状态口径与提交标识；不改模型源码/配置/参数、测试逻辑、原验证 JSON、视频/截图/Blender 资产、GAP 状态或真实性等级）
- 涉及条目：ARCH-17 地基与基础工程；`experiments/ArchitectureFoundation05/STAGE17_REPORT.md`（文首状态、§15/§16/§17 与新增 §18）；`00_Overview/INDEX.md`（版本行、分支行、§41 引言与 §41.5）；`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`（ARCH-17 行、Stage 20 行、编号口径说明、总述、进度看板、证据索引与 V1.6 历史说明）；本日志
- 知识来源：正式技术审核结论（正式审核通过 2026-12-16）；技术审核 HEAD `c80ea1550af4c1b0766489ad9af5dd8b48e7b291`；ARCH-17-FIX-01 修正提交 `822ea6216e4f46df9a257a0ead3bd45958c65643`
- 变更内容：
  - **审核结果：正式通过 / 已归档**。ARCH-17 状态由“开发完成 / 待正式审核”改为“正式通过 / 已归档”，正式审核通过日期 2026-12-16；仅做文档状态同步，不重新制作模型、不重跑模型测试、不重生成原验证 JSON。
  - **提交标识**：技术审核 HEAD `c80ea1550af4c1b0766489ad9af5dd8b48e7b291`（归档前分支 HEAD）；FIX-01 修正提交 `822ea6216e4f46df9a257a0ead3bd45958c65643`；本次归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`（状态正式变更提交）；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准，不预写自引用 SHA。
  - **ARCH-17-FIX-01 修正（文档级）**：土层边界统一到唯一参数源（密实砂砾持力层 `-7000~-13500`、风化岩 `-13500~-22000`）；四处补充“≥3d 是本教学模型桩距检查阈值，真实工程须按桩型/施工方法/地质条件/适用规范与设计要求确定”的适用范围说明；`config/foundation.js`、`src/core/model.js`、`src/validation/checks.js` 零改动，DP3/NEG-12 保持在位，五场景哈希未变。
  - **8/8 文档一致性检查**：`tests/check_document_consistency.mjs` DC01～DC08 全部 PASS（土层标高、3d 表述、ARCH-18/19 未开始、ARCH-01～16 零变更、GAP-123～129 全 OPEN、真实性等级未越级），结果 `validation/document_consistency_report.json`（`ok=true`），日志 `logs/document_consistency.log`。**该 8/8 是文档检查，不得与模型测试混为一谈**；模型/渲染权威结果仍为模型 250/250、Node 56/56、负向 38/38、哈希 9/9、浏览器 29/29、截图 23/23、Blender 28/28、视频 6/6、最终审计 27/27，均未重跑、未改变。
  - **状态一致性**：四份文档当前状态一致为“正式通过 / 已归档（2026-12-16）”；ARCH-18、ARCH-19 仍各自独立“未开始”，未启动 ARCH-18；建筑基础体系总课程数仍为 19（16 原定 + 3 追加），未增删。
  - 历史说明：本日志此前 STAGE20 条目中的“开发完成 / 待正式审核”“未归档”以及路线图 V1.6 中的同口径表述均为**归档前历史状态**，已被本条正式归档结论取代；历史过程保留，不删除、不误读为当前状态。
- 验证方式：`node tests/check_document_consistency.mjs` 8/8 PASS（仅文档层，未触碰模型/参数/JSON）；四文档状态交叉核对；main/ARCH-01～16/GAP/等级/视频与验证 JSON 的 SHA256 归档前后比对
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160 / Remotion 4（本轮均未改动）
- 实际项目验证：是（`experiments/ArchitectureFoundation05/` 文档归档）；真实性等级仍为 `STRUCTURE_VALIDATED`（含 GEOMETRY_VALIDATED），不升 PHYSICS/ENGINEERING
- 仓库保护：`main` 与 `origin/main` 均 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未改；ARCH-01～16 相对基线 `6ad12469b32d41e232a84ddeedd12927d3ed9de4` 零变更；GAP-123～129 全 OPEN（`00_Overview/GAPS.md` 未改）；视频 SHA256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf` 与 12 份验证 JSON SHA256 未变；三个未跟踪 `.miora` 文件未提交
- 归档提交 SHA：`338f17dd13b4f0961af6dbbb456f540a4c0b32df`（其后 SHA 回填提交以本分支 HEAD 为准）

---

## 2026-12-16（STAGE20-ARCH17 · ARCH-17 地基与基础工程开发完成 / 待正式审核）
- 变更类型：新增（新实验目录、八课文档、三类正式知识、五场景参数化模型、验证/渲染证据与总览更新；不改 ARCH-01～16 归档成果，不改 `main`；ARCH-17 仅标“开发完成 / 待正式审核”，未归档）
- 涉及条目：ARCH-17 地基与基础工程（ARCH-17-01 概论 / 02 浅基础 / 03 桩基础 / 04 地层与地下水 / 05 构造与钢筋 / 06 施工流程 / 07 与上部结构连接 / 08 程序化与综合验证）；`experiments/ArchitectureFoundation05/`；`00_Overview/INDEX.md` §41、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`（V1.6，ARCH-17 行 / Stage 20 行 / 进度看板 / 证据索引）、`GAPS.md`（GAP-123～129）；`.gitignore`（仅追加 ARCH-17 日志与忽略规则）
- 知识来源：ARCH-17 任务书；概念核对资料 GB 50007-2011、GB 50202-2018、JGJ 94-2008、16G101-3、22G101-3、GB 50010（仅术语/概念核对，未逐条实现或做规范符合性结论）；`experiments/ArchitectureFoundation05/lessons/` 与 `knowledge/` 三篇正式条目
- 变更内容：
  - **八课与三类知识**：`lessons/ARCH-17-01`～`08` + `GLOSSARY.md`；`knowledge/KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS.md`（A 领域知识）、`PROCEDURAL_FOUNDATION_MODELING.md`（B 建模与程序化）、`VALIDATION_AND_AUTHENTICITY.md`（C 真实性与验证）。
  - **统一参数化模型**：唯一参数源 `config/foundation.js`；五场景 A 多层框架+独立基础（420 构件 / 523 关系 / `05b7b95d` / `6206fecc`）、B 剪力墙+筏板（63 / 50 / `4dbe12d9` / `104d9080`）、C 桩基础+多桩承台（261 / 311 / `8b5ced93` / `0c7e11ee`）、D 地层+基坑+地下基础（144 / 138 / `e12c072a` / `7313f3ed`）、TYPES 类型对比（208 / 234 / `a9725a3d` / `8cf2cb03`）；全量哈希 schema `arch17-full-v1`（几何/关系/土层/空间/时间轴/attrs）。
  - **检查与结果**：OV/SH/DP/SG/RB/CS/SS/PG 共 50 项 ×5 场景 = **250/250**；Node **56/56**；负向 **38/38**（NEG-01～38）；哈希 **9/9**（H01–H09）；浏览器 QA **29/29**（B01–B17）；截图/关键帧 **23/23**；Blender 几何 **28/28**（1096 对象，`foundation_library.blend` / `.glb`）；视频检查 **6/6**；渲染清单与最终一致性审计 **27/27**。结果 JSON 在 `validation/`，权威运行日志 `logs/final_run_ARCH17.log`。
  - **渲染与图纸**：6 张 SVG（关系图/类型对比/桩承台/钢筋保护层/地层水位/施工时间轴）；Three.js r160 场景（双裁剪/水平下扫剖切/爆炸/高亮/`window.ARCH17`）；React+TS 面板（typecheck + esbuild bundle）；Remotion 4 `FoundationLesson` 12 s 教学短片（H.264 / 1280×720 / 30fps / 360 帧 / 1,926,504 B / sha256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`，无音轨），对象状态变化驱动（开挖收缩消失、垫层/基础/承台长高、钢筋揭示、模板滑入拆出、桩与上部结构落位、回填增长、爆炸位移），非仅移动相机。
  - **复用与新增**：只读复用 `ArchitectureFoundation01/src/core/units.js`（TOL/stableStringify/hashOf）、`geometry.js` 检查范式、`ArchitectureFoundation04` 的构件/关系 schema 与浏览器 QA/清单/负向测试范式、`Mechanical3DRenderingHyperFrames01/src/three.min.js`；新增 `config/foundation.js`、`src/core/{model,simulation}.js`、`src/validation/checks.js`、`src/scenes/*`、`src/ui/FoundationPanel.tsx`、`src/remotion/*`、`tests/*`、`drawings/*`、`assets/*`、`lessons/*`、`knowledge/*`。
  - **关键真实修复**：补齐浏览器全局配置；全量哈希纳入 `attrs`；SH8/RB5/CS4/PG3 改用当前场景模型；DP6 改取最深持力层顶面；`tests/helpers.js` 变异后重算哈希；修正 Three.js `BoxGeometry(sx, sz, sy)` 轴映射（水平楼板不再竖显）；修正 B06/B08/B10 断言与证据；Blender 关系端点接受土层 key/空间 id。
  - **真实性等级与 GAP**：`STRUCTURE_VALIDATED`（含 GEOMETRY_VALIDATED）；未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED（无地勘/材料/荷载/承载力/沉降/抗浮/渗流/支护/结构计算或规范符合性）。新增 GAP-123～129 全部 OPEN（参数假设、无工程计算、钢筋抽样、桩直桩示意、剖切/土体近似、施工时间轴简化、承台垫层与桩头细部未建模）；GAP-114 保持 OPEN；ARCH-18、ARCH-19 仍为独立“未开始”，未合并且未删减。
- 验证方式：模型结构 250/250、Node 56/56、负向 38/38、哈希 9/9、浏览器 29/29、截图 23/23、Blender 28/28、视频 6/6、最终审计 27/27（均实际运行，日志与 JSON 入库）；概念解释/文档与实际模型哈希交叉核对
- 适用技术版本：Blender 4.5.10 LTS / Three.js r160 / Remotion 4.0.550 / React 18.3 / TypeScript 5.6 / Node v22.23.2
- 实际项目验证：是（`experiments/ArchitectureFoundation05/`）；真实性等级 `STRUCTURE_VALIDATED`；未正式审核、未归档
- 仓库保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage 16 `412e078`、Stage 17 `4360717`、Stage 18、Stage 19 归档提交 `e5c6bd3b3d6ed52d50863dea4b05b19b95221f4e` 及 ARCH-01～16 实验目录未修改；用户未跟踪 `.miora` 文件未提交；改动限于 `experiments/ArchitectureFoundation05/`、`.gitignore` 追加段与 `00_Overview/` 四个文档
- 提交 SHA：`5d35d5bd482c065dc17350b1a64163f465d3832e`（实现提交，114 文件，+24384/-9；已推送至 `origin/learning/architecture-foundation-05`）；随后文档 SHA 回填提交只更新本行与本阶段报告 §15，最终 HEAD 以分支 `git rev-parse HEAD` 为准（见 `experiments/ArchitectureFoundation05/STAGE17_REPORT.md` §15）

---

## 2026-12-16（STAGE19-ARCHIVE · 第十九阶段正式归档与状态同步）
- 变更类型：状态归档（仅同步 Stage19 状态文档与一致性检查；不改模型源码、参数、测试逻辑、性能 JSON、渲染画面、GAP 状态或真实性等级）
- 涉及条目：Stage 19（ARCH-13～16）报告、README、`INDEX.md` §40、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 建筑阶段进度表与本日志；`tests/check_doc_consistency.mjs`、`validation/doc_consistency_results.json`、`logs/stage19_archive_doc_check.log`
- 知识来源：正式技术审核结论（审核通过 2026-12-16）；技术基线提交 `62d2b94350a7bf7e12034cc09b28c50d7d0bb857`（`learning/architecture-foundation-04`）
- 变更内容：
  - **审核结果：正式通过 / 已归档**。学习范围 ARCH-13 场地与建筑群 / ARCH-14 施工过程与状态机 / ARCH-15 街区尺度 / ARCH-16 程序化生成与镜头；四课共用同一模型与证据链。
  - 最终验证：506 构件 / 320 关系；geometry hash `e92ecf33` / full hash `915f7ac2`；结构 37/37、Node 37/37、FIX 22/22、Hash 5/5、Browser 23/23、渲染清单负向 5/5；8 关键帧 + 6 视图；视频 1280×720 / 30 fps / 240 帧 / 8 s；性能以 `validation/performance_results.json` 为唯一权威源。最终同源运行记录 `logs/final_run_STAGE19-FINAL-FIX.log`。
  - 文档一致性检查由 11 项扩至 12 项：D09/D10 改为归档状态检查，新增 D12 四处状态一致性（报告状态字段、INDEX §40、ROADMAP Stage19 行、本日志归档条目）；结果 12/12 PASS，实际日志 `logs/stage19_archive_doc_check.log`。
  - 历史说明：本日志中此前各条及路线图 V1.5 中的“开发完成 / 待正式审核”均为**归档前历史状态**，已被本条正式归档结论取代；历史过程保留，不删除、不误读为当前状态。
- 验证方式：`node tests/check_doc_consistency.mjs`（12/12 PASS）；link/metadata 校验；性能 JSON 与视频 SHA256 提交前后比对；main/Stage16～18 提交未变核对
- 适用技术版本：Three.js r187 / WebGL2 / HeadlessChrome/158；Blender 4.x 基线未变
- 实际项目验证：是（`experiments/ArchitectureFoundation04/`）；真实性等级仍为 `STRUCTURE_VALIDATED`，不升 PHYSICS/ENGINEERING；GAP-114～122 全部 OPEN；ARCH-17/18/19 仍未开始；未启动 Stage20
- 仓库保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage16 `412e078`、Stage17 `4360717`、Stage18 归档提交未修改；性能 JSON SHA256 `dc7d82ff76fb60a2415a2d24d50cab4613da7e827bbd31d0a681aff0f09e6fff`、视频 SHA256 `7e5fb5aac1ca810fca10ea9cdf2f6fee7e3f3d9b55e15b3327a2214e90152c71` 不变
- 归档提交 SHA：`e5c6bd3b3d6ed52d50863dea4b05b19b95221f4e`（其后 SHA 回填提交以本分支 HEAD 为准）

---

## 2026-12-16（STAGE19-ROADMAP-FINAL · 路线图阶段进度表同步与检查补强）
- 变更类型：修改（只改路线图进度表、变更记录与文档检查脚本；不改 `model.js`、测试逻辑、参数、性能 JSON、渲染画面；不重编码视频；不改等级与 GAP）
- 涉及条目：`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` Stage 19 进度行与 V1.5 历史行、`tests/check_doc_consistency.mjs`、`validation/doc_consistency_results.json`、`logs/roadmap_doc_check_STAGE19-ROADMAP-FINAL.log`、本日志
- 知识来源：最终验证 JSON 组与 `validation/performance_results.json`；历史数据来自路线图 V1.5 原始记录
- 变更内容：
  - Stage 19 进度行改用最终口径：ARCH-13~16、506 构件 / 320 关系、geometry hash `e92ecf33` / full hash `915f7ac2`、结构 37/37、Node 37/37、FIX 22/22、Hash 5/5、Browser 23/23、清单负向 5/5、8 关键帧 + 6 视图、1280×720/30fps/240 帧/8 s 视频；性能以 `validation/performance_results.json` 为准；等级 `STRUCTURE_VALIDATED`；GAP-114～122 全 OPEN；状态“开发完成 / 待正式审核”。
  - V1.5 历史行保留初始测试数据，新增“已被 STAGE19-FIX / STAGE19-FINAL-FIX 最终验证取代、不得视为当前最终数据”说明；历史过程不删除，当前行不再出现旧口径。
  - `check_doc_consistency.mjs` 新增 D10（直接解析进度表 Stage 19 行，核对 21 项最终字段、禁止正式通过/已归档、禁止旧口径）与 D11（V1.5 旧数字保留且必须标注取代关系），检查项由 9 扩至 11。
- 验证方式：`node tests/check_doc_consistency.mjs` → 11/11 PASS（`validation/doc_consistency_results.json`）；实际执行日志 `logs/roadmap_doc_check_STAGE19-ROADMAP-FINAL.log`；link/metadata 校验；性能 JSON 与视频 SHA256 提交前后比对
- 适用技术版本：Three.js r187 / WebGL2 / HeadlessChrome/158；Blender 4.x 基线未变
- 实际项目验证：是（`experiments/ArchitectureFoundation04/`）
- 提交 SHA：待回填
- 状态：开发完成 / 待正式审核，不宣布归档

---

## 2026-12-16（STAGE19-DOC-FINAL · 性能数据与全阶段统计最终一致性）
- 变更类型：修改（只改文档与新增一致性检查脚本；不改 `model.js`、测试逻辑、模型参数、渲染画面；不重编码视频；不改等级与 GAP）
- 涉及条目：Stage19 报告/README/ARCH15/ARCH16、`INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、本日志、`tests/check_doc_consistency.mjs`
- 知识来源：唯一权威 `experiments/ArchitectureFoundation04/validation/performance_results.json`（SHA256 `dc7d82ff76fb60a2415a2d24d50cab4613da7e827bbd31d0a681aff0f09e6fff`）、最终日志 `logs/final_run_STAGE19-FINAL-FIX.log` B23
- 变更内容：
  - 性能最终数据：12/100/500 Mesh avg `0.283/0.492/1.825` ms、InstancedMesh avg `0.242/0.242/0.258` ms；p50 Mesh `0.1/0.3/1.7`、Instanced `0/0/0`；p95 Mesh `2.6/2.7/4.2`、Instanced `2.5/2.7/2.9`；draw calls `12/100/500 → 1/1/1`；geometries `421`、textures `0`、`gpu_memory_bytes=null`。6 个 avg 数值在 6 份最终文档中完全一致，CHANGELOG 旧值明确标注为历史测试数据。
  - 统计统一：506 构件 / 320 关系、结构 37/37、Node 37/37、FIX 22/22、Hash 5/5、Browser 23/23、清单负向 5/5、8 关键帧 + 6 视图、视频 1280×720/30fps/240 帧/8 s、geometry hash `e92ecf33` / full hash `915f7ac2`；等级统一 `STRUCTURE_VALIDATED`；GAP-114～122 全 OPEN；ARCH-17/18/19 未启动；状态“开发完成 / 待正式审核”。
  - 新增 `tests/check_doc_consistency.mjs`：逐字段核对 JSON ↔ 文档、统计 JSON、旧值残留（历史须标注）、GAP 与状态；结果 `validation/doc_consistency_results.json`。
- 验证方式：文档一致性脚本、link/metadata 校验、JSON 与视频 SHA256 提交前后比对
- 适用技术版本：Three.js r187 / WebGL2 / HeadlessChrome/158；Blender 4.x 基线未变
- 实际项目验证：是（`experiments/ArchitectureFoundation04/`）
- 提交 SHA：修正提交 `3b24e15c25747cbc6927977882d9d586c96b4f5f`（11 文件）；SHA 回填提交以本分支 HEAD 为准
- 状态：开发完成 / 待正式审核，不宣布归档

---

## 2026-12-16（STAGE19-FINAL-FIX · 全量哈希完整性、性能数据一致性与归档准备）
- 变更类型：修改（只处理数据一致性与文档收尾；不改几何/施工/Instancing/LOD/相机实现；不动 `main` 与 Stage16～18；不关闭 GAP；不启动 Stage20）
- 涉及条目：`experiments/ArchitectureFoundation04/src/core/model.js`、`tests/run_hash_tests.js`、Stage19 报告/README/ARCH15/ARCH16、`INDEX.md` §40、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、本日志
- 知识来源：Stage19 最终统一模型、FIX-08 哈希专项 5 项、重跑浏览器 QA B23 性能原始 JSON、同源最终运行日志
- 变更内容：
  - FIX-08：`full hash` 升级为 `stage19-full-v2`，单一真值函数 `hashFullOf()` 覆盖 12 类字段（geometry、布局/分布身份、phases、sequence、phase_frames、tempIds、componentPhase、p3_steps、componentInstallStep、kinematics、cameras.path、timeline.frames/layout_switch）；`stableStringify` 键排序保证确定性；geometry hash 仍只绑构件身份与几何。新增 `tests/run_hash_tests.js` 5/5（步骤顺序/install_step/帧区间/相机关键帧篡改均被 full hash 捕获，geometry hash 不受非几何篡改影响）。
  - FIX-09（历史测试数据，仅作过程记录；最终 B23 数据见本文件 STAGE19-DOC-FINAL 条目与 `validation/performance_results.json`）：重跑 B23 生成当时版本的性能 JSON，avg Mesh 0.350/0.525/1.942 ms → Instanced 0.275/0.275/0.267 ms，draw calls 12/100/500 → 1/1/1；该组数值已被最终 JSON 取代，不得当成本阶段最终结果。
  - FIX-10：明确历史日志（只到 B14）与最终完整日志的口径分界；重跑 Node/FIX/hash/Browser/清单负向；重生成绑定新 full hash 的清单产物。
- 验证方式：模型确定性复算、哈希篡改负向、浏览器实测、渲染清单正/负向、同源最终运行日志
- 适用技术版本：Three.js InstancedMesh / WebGL2（HeadlessChrome/158）；Blender 4.x 基线未变
- 实际项目验证：是（`experiments/ArchitectureFoundation04/`）
- 提交 SHA：修正提交 `990089f8ca2f634c754fb5d3a93ed21379cb9b36`；SHA 回填提交以本分支 HEAD 为准
- 状态：开发完成 / 待正式审核；真实性等级 GEOMETRY/STRUCTURE/KINEMATICS_VALIDATED，不升 PHYSICS/ENGINEERING；GAP-114～122 全 OPEN

---

## 2026-12-16（STAGE19-FIX · 定点修正与全量重验）
- 变更类型：修改（STAGE19-FIX：修正几何/施工/坡道/实例化真实缺陷，不改 `main`、不改 Stage16～18、不关闭 GAP、不启动 ARCH-17～19）
- 涉及条目：ARCH-13/14/15/16 知识文档、跨模块复用说明、Stage19 README/报告、`INDEX.md` §40、`GAPS.md` STAGE19-FIX 复核说明；不改 V1.1 的 30 条知识条目状态
- 知识来源：Stage19 最终统一模型、37 项结构检查、37 项 Node、22 项 FIX 专项（20 负向）、23 项浏览器 QA、12/100/500 性能实测、8 关键帧 + 6 视图 + 240 帧 + 8 s 样片与清单负向证据
- 变更内容：
  - FIX-01：新增 `makeTransform()` 统一局部→世界变换，基础/柱/梁/板/围护/屋面/室内全部同源旋转；布局 C 的 BLD-EAST 完整旋转 90°；新增 SP9/PG10 与 5 项负向。
  - FIX-02：吊装终点由真实 bbox 推导，路径点统一为构件中心；新增柱底对基础顶、梁端对柱支承检查 CS9 与 5 项负向。
  - FIX-03：按真实依赖生成 36 个 P3 逐层步骤与构件安装帧；新增 CS10、浏览器 B17/B18 与 5 项负向。
  - FIX-04：坡道改为 4 顶点/2 三角形倾斜网格；SP6 扩展几何检查，新增 B19 与 5 项负向。
  - FIX-05：3 组 Three.js `InstancedMesh` + instanceId 映射、三档 LOD、12/100/500 浏览器实测；新增 B20/B21/B23 与 `performance_results.json`。
  - FIX-06：相机 f160 补完整 `pos`/`target`；新增 PG9 与 B22。
  - FIX-07：全量重验与 240 帧重渲，生成 `logs/final_run_STAGE19-FIX.log`，视频重算 SHA，渲染清单绑定最终哈希 `e92ecf33`。
- 验证方式：结构检查 **37/37**；Node **37/37**（11 正向 + 26 负向）；FIX 专项 **22/22**；浏览器 **23/23**（B01–B23）；渲染清单负向 **5/5**；样片 1280×720 / 30 fps / 240 帧 / 8.000 s / **1,078,466 B** / sha256 `7e5fb5aac1ca810fca10ea9cdf2f6fee7e3f3d9b55e15b3327a2214e90152c71`
- 适用技术版本：Three.js r160 / 无头 Chrome CDP / Node.js；无新增 npm 依赖
- 实际项目验证：是（`experiments/ArchitectureFoundation04/`）；状态**开发完成 / 待正式审核**，真实性等级保持 `STRUCTURE_VALIDATED`；GAP-114～122 全部 OPEN；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`
- 提交 SHA：STAGE19-FIX 修正提交 `810faa208bb386a79c6b5e0edb8d62a2f677bba8`（46 文件，3324 行新增 / 355 行删除）；其后 SHA 回填提交为本分支 HEAD

---

## 2026-12-15（STAGE19 · 建筑群体、场地布局、施工过程与程序化场景）
- 变更类型：新增（新分支 `learning/architecture-foundation-04`，新实验目录 `experiments/ArchitectureFoundation04/`；不改 `main`、不改 Stage 16/17/18 归档、不关闭 GAP、不启动 ARCH-17~19）
- 涉及条目：ARCH-13 场地与建筑群、ARCH-14 施工过程与阶段变化、ARCH-15 街区尺度、ARCH-16 程序化生成与镜头；不改 V1.1 的 30 条知识条目状态
- 知识来源：Stage19 统一模型、32 项结构检查、36 项 Node 测试、16 项浏览器 QA、8 关键帧 + 6 视图 + 8 s 样片与清单负向证据
- 变更内容：
  - 新增 `config/demo.js`（场地/建筑/街区/施工/镜头唯一参数真值）、`src/core/model.js`（506 构件 / 320 关系 / hash `e92ecf33` / hash_full `88b244b1`）、`src/validation/checks.js`（SP/CS/UB/PG 共 32 项 + `refit()`）、`src/scenes/demo_scene.{html,js}`（阶段显隐、真实物体运动、相机路径、6 视图）。
  - 新增 `tests/` 7 个脚本与 `validation/` 8 份 JSON；新增 `renders/`（8 关键帧 + 6 视图 + 240 帧 + 8 s MP4）与 `logs/` 真实执行日志。
  - 新增 `knowledge/` 五份文档（ARCH13–ARCH16 + 跨模块复用）、`README.md`、`STAGE19_REPORT.md`。
  - 修复红线/控制线实体板遮挡、贴地要素层序、塔吊吊臂不可读、相机 target 空画面、清单视图数误用 Stage18 的 7 张、参数变体自比较与克隆污染。
  - 更新 `INDEX.md` §40、`GAPS.md` STAGE19 复核说明、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` Stage19 行/进度看板/证据索引/V1.5 变更记录、根 `.gitignore`。
- 验证方式：结构检查 **32/32**；Node **36/36**（10 正向 + 26 负向）；浏览器 **16/16**（B01–B16，含轮廓渲染与吊臂扫掠）；渲染清单负向 **5/5**；样片 1280×720 / 30 fps / 240 帧 / 8.000 s / **1,113,962 B** / sha256 `bfcfb481ae499787ede7ec948f3bc4eb74b8605ff1d7ff1626695f1d23dc65a2`
- 适用技术版本：Three.js r160 / 无头 Chrome CDP / Node.js；无新增 npm 依赖
- 实际项目验证：是（`experiments/ArchitectureFoundation04/`）；状态**开发完成 / 待正式审核**，真实性等级保持 `STRUCTURE_VALIDATED`；GAP-114～122 全部 OPEN；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`
- 提交 SHA：代码与证据提交 `eeffa76d00105887c6b5d469dd7318ab6f0cc381`（72 文件，5648 行新增）；SHA 回填提交以本分支 HEAD 为准

---

## 2026-12-15（STAGE18-ARCHIVE · 建筑基础第二组正式归档）
- 变更类型：状态归档（Stage 18 由「待审核」改为「正式通过 / 已归档」；仅文档同步，不改源码、模型、测试、渲染、GAP 状态或真实性等级）
- 阶段与范围：第十八阶段 **ARCH-10 门窗与幕墙 / ARCH-11 建筑材料、表面与材质表达 / ARCH-12 室内空间与内部构造**
- 审核结果：**正式审核通过**；归档日期 **2026-12-15**；分支 `learning/architecture-foundation-03`（当前基线 `9ee97d5ad4bf302b61ccaa45ec09618162c48e83`）
- 关键技术成果：真实洞口的参数化分段外墙；门窗运动学（双扇左右外框独立铰链、自由边中间会合、`swing` 真正驱动内外开、室内门按走廊空间关系定向）；幕墙四件套与每层三道横梁；几何/材质哈希分离与 15 材质库；室内净高、地面层序与家具落位。
- 最终模型：1731 构件 / 2092 关系 / 几何 hash **`3ddaa824`**（hash_full `990955ee`）；样片 8 s / 240 帧，sha256 `3d10e5a3ed9e78254f8dde8efb5e44f632441e2911d25982df886965fa7cf75b`。
- 测试结果：结构检查 **26/26**（DW10+M8+IN8）、Node **50/50**、浏览器 **20/20**、渲染清单负向 **5/5**；归档保护 `protected_violations=0`、5 张图纸 SHA256 `unchanged`。
- 真实性等级：仍为 **STRUCTURE_VALIDATED**，未提升；本阶段不构成建筑工程设计认证。GAP-114～122 全部保持 OPEN，ARCH-13～16 与 ARCH-17～19 仍未完成；未启动 Stage 19。
- 对应分支与本轮归档提交：分支 `learning/architecture-foundation-03`；本轮归档提交 SHA 以推送后的 `git rev-parse HEAD` 为准，不预写尚未产生的 SHA。
- 实际项目验证：是（`experiments/ArchitectureFoundation03/`）；main `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`、Stage 16 `412e078`、Stage 17 `4360717` 均未修改。

---

## 2026-12-15（STAGE18-FIX · 门扇铰链、双扇构造与内外开方向定点修正）
- 变更类型：修改（Stage 18 定点缺陷修正，不改 main / Stage16 / Stage17 归档，不重建项目，不删知识文档/测试/GAP）
- 涉及条目：`ARCH-DOOR-WINDOW-CURTAIN-001`（ARCH-10 门窗与幕墙）；路线图 ARCH-19 前置依赖；GAP-118~122（保持 OPEN）；INDEX §39.7
- 知识来源：本分支 HEAD `0f271ab` 的实际几何/运动学复核 + `DW10` 负向变异实测 + 浏览器世界坐标实测
- 变更内容：
  - **双扇门真实铰链**：`buildDoor()` 左扇铰链在左外框（x=17563）、右扇在右外框（x=19237），两扇独立 `hingeSide/pivot/to_deg`（左 +90° / 右 −90°），自由边在中间会合（中缝 3 mm），把手贴各自自由边；修正前两扇共用 `hinge:'x0'` 导致右扇绕中缝旋转、互相穿过。
  - **`swing` 真正参与运动**：外门 `to_deg = door_deg × dirX × (in?+1:−1)`，`dirX=(hinge==='x0'?+1:−1)`，兼容左/右铰链、单/双扇（DOOR-2 in −90° 进内部 / 反转 +90° 进外部）；室内门 `D-INT`（hinge y1、swing out）由房间-走廊空间关系推导 +90°，自由边 x 16690→17484 进走廊，修正前 −90° 开进会议室。
  - **校验/测试**：新增 `DW10`（按 `rotPt(to_deg)` 实际旋转落点判方向，不读 `swing` 字符串）与 6 项负向 `N21–N26`、4 项正向 `D01–D04`；浏览器新增 `B15–B20`（双扇反向、枢轴固定、自由边张开、内外开对照、室内门进走廊）。
  - **文档与数据**：知识文档 ARCH-10 增 §1.1b/§1.1c（双扇铰链、坐标与角度符号、内外开公式）；幕墙横梁统一为每层 3 道（底/窗台/顶，代码 96 根 = 8 跨×3×4 层）；报告文档提交 SHA 由误记 `4475632` 更正为 `0f271abcb5f8c80b1ab82f0766f1859bd475ddff`；路线图 ARCH-19 前置移除"ARCH-19 自身"循环依赖。
  - **数值变化**：hash `0fb2179d`→`3ddaa824`、hash_full `64175b9d`→`990955ee`；检查 25→26、Node 40→50、浏览器 14→20；构件/关系 1731/2092 不变。8 s 样片、关键帧、视图、渲染清单按新模型全部重生成。
- 验证方式：Node 50/50、结构检查 26/26、浏览器 20/20（含门方向正负向与外开对照）、渲染清单与负向、8 s 样片 ffprobe + SHA256、归档保护 `protected_violations=0`
- 适用技术版本：Three.js r160 / Node（沿用 Stage 18 基线，无新增依赖）
- 实际项目验证：是（`experiments/ArchitectureFoundation03/`，分支 `learning/architecture-foundation-03`）；修正提交 `7d981448293c657a57d9683976448770600bde06`
- 真实性等级：不变（GEOMETRY / KINEMATICS / STRUCTURE 部分），**未提升** PHYSICS / ENGINEERING_VALIDATED；GAP-118~122 全部保持 OPEN

---

## 2026-12-15（第十八阶段 · Stage 18：建筑围护系统、材料与室内空间基础 + ARCH 编号统一）
- 变更类型：新增（新分支 `learning/architecture-foundation-03`，新实验目录 `experiments/ArchitectureFoundation03/`；不改 `main`、不改 Stage 16/17 归档、不启动 Stage 19）＋ 修改（路线图 ARCH 编号口径统一）
- 涉及条目：新增 `ARCH-10`（`ARCH-DOOR-WINDOW-CURTAIN-001`）、`ARCH-11`（`ARCH-MATERIAL-001`）、`ARCH-12`（`ARCH-INTERIOR-001`）；修改路线图 B 组 ARCH-05/08/09 定义、新增 F 组 `ARCH-17`/`ARCH-18`/`ARCH-19` 登记；综合项目 `Six-Storey-Structural-Systems-Demo` 增加围护、幕墙、室内与材料样板子系统
- 知识来源：本阶段任务书（三模块必修内容与 ≥8 项正负向测试要求）＋ 常见建筑构造（板式/梁式楼梯外，门/窗/幕墙/材料分层/室内构造的基本做法）＋ 复用 Stage 16/17 技术底座的实测（25 项结构检查 / 40 项 Node / 14 项浏览器 / 7 类参数变体 / 240 帧 / ffprobe 与 sha256）
- 变更内容：
  - **ARCH 编号统一（前置任务）**：路线图 B 组 ARCH-05～09 改为只保留第十七阶段实际执行的定义（体系分类 / 梁柱框架 / 剪力墙核心筒 / 楼层竖向连续 / 楼梯电梯井），原定义中的"地基、基础与地下结构"（原 ARCH-05）与"楼盖体系与楼板类型"（原 ARCH-08）**整体迁移为 ARCH-17 / ARCH-18 / ARCH-19 并登记为必修**，新增 §3.1 编号历史说明与 F 组表；进度看板 ARCH 总数 16 → 19（已完成 12、未完成 7）；**未删除任何课程**，历史目录与已归档代码不改名不改写。GAP-114 记录处理结果但保持 OPEN（待三门新课真正完成）。
  - **ARCH-10 门窗与幕墙**：内核无 CSG，改**参数化分段外墙**实现真洞口——按洞口表把南 F1–F3 外墙切成 pier/spandrel/lintel，洞口为真空缺，实际替换 7 片基底整片外墙（`WAL-ENV-S1-S/S2-S/S2-N/S3-S/S3-N/S4-N/S5-N`）。8 樘洞口：`DOOR-MAIN`（1800×2400 双扇）、`WIN-1/2/4/5`（1600×1500 平开/推拉）、`WIN-3`（上悬 45°）、`WIN-6`（3000×1800 固定）、`DOOR-2`（900×2400）。门族（框 60/扇 45/缝 3/执手/门槛）＋ 窗族（框 60/中梃/扇 50/玻璃 20）＋ 北立面 F2–F5 幕墙（立柱 150×100 ×36、横梁 120×80 ×96、面板 24 厚 ×64、连接件 150×100×**360** ×36）。**幕墙连接件同时与楼板边与立柱背面面积接触（各 18000 mm²），并桥接上下层立柱 120 缺口**，不是贴表皮。
  - **ARCH-11 材料与表面**：`src/materials/library.js` 15 种材质 / 10 个物理类别 + `TYPE_MAP` + 参数区间 `LIMITS`；**几何哈希与材质哈希分离**（`hash 0fb2179d` / `hash_full 64175b9d`），绑定由"类型→材质"推导，仅分层件用 `attrs.material` 覆盖；三组分层样板 `A-WALL` 250（砖 200+岩棉 38+涂料 12）、`A-FLOOR` 80（面层 20+找平 30+垫层 30）、`A-CEIL` 50（石膏板 20+岩棉 30）；`M7` 强制不同类别至少一个非颜色通道差 ≥0.05，据此把 9 种材质粗糙度拉开梯度。
  - **ARCH-12 室内空间**：F2 东南角会议室 `ROOM-MEET` 净 2350×3600（x 14300–16650 / y 900–4500），四道 120 厚隔墙，`P-E` 开 `D-INT`（900×2100）通走廊；**净高 3060 = 3900−120−620−20−80**（空腔 620 容纳 600 深主梁）；地面三层 SUB30/LEVEL30/FINISH20（完成面 3980）；家具 4 件（桌 1400×700×750、柜 450×900×1800、椅 400×400×450×2）全部落在完成面 ±0.5 mm。
  - **校验**：新增独立检查组 **DW1–DW9 / M1–M8 / IN1–IN8 共 25 项**，全部为几何或参数判定；`refit()` 变异工具统一负向测试流程。`DW2` 的墙面总面积**由参数推导** `(W+2×offset)×层净高`（修掉"删墙段后总面积跟着缩水导致负向测试失效"的坑）。
  - **运动学**：门绕 z 竖轴 90°、平开窗绕 z 60°、上悬窗绕 x（枢轴在扇顶边）45°、推拉窗沿 x 平移 520（双扇 y 错开 40 分占双轨）；开启净空用**采样扫掠**（绝对跨度等分，±5°）+ 2D SAT 判定。
  - **实测**：模型 **1731 构件 / 2092 关系 / hash `0fb2179d` / hash_full `64175b9d`**（基底 Stage 17 的 1348/1952/`7621a315` 原样未改，`S01` 每轮核对）；结构检查 **25/25**；Node **40/40**（含 20 项负向，全部真实失败并被对应检查捕获）；浏览器 **14/14**；渲染清单负向 **5/5**（含正向对照）；参数变体 幕墙 `cols=6`、吊顶空腔 720 均全绿。
  - **交付物**：关键帧 8 张、观察视图 7 张（overview/facade/curtain/materials/interior/plan/section）、240 帧、样片 `renders/envelope_materials_interior_8s.mp4`（1280×720 / 30 fps / 240 帧 / **8.000 s** / 1,382,968 B / sha256 `19476faa2072cb599e8261922c49a34cd5d0f374b0f3153e4b08b5f7481bc209`）；4 份知识文档（ARCH-10/11/12 + 跨模块复用说明）；`README.md`、`STAGE18_REPORT.md`；`validation/` 8 份 JSON；`logs/` 9 份真实日志（含失败与排障过程）。
- 验证方式：来源核验 + 示例可运行 + 视觉检查 + 成片验证（Node 40/40、浏览器 14/14、检查 25/25、清单负向 5/5、ffprobe 8.000 s）
- 适用技术版本：Node v26.11.1；Three.js r160；ffmpeg/ffprobe 9.1；无头 Chrome 158（CDP）；不涉及 Blender/Remotion（本阶段未使用）
- 实际项目验证：否（教学假设参数，非规范值；无材料本构、风压、承载力、疏散与声光热计算。等级为 GEOMETRY_VALIDATED / KINEMATICS_VALIDATED / 部分 STRUCTURE_VALIDATED，**未达 PHYSICS_VALIDATED 与 ENGINEERING_VALIDATED**）

## 2026-12-15（第十七阶段 · STAGE17-FIX3 定点修正：梯梁分段连接构造与连续支承真实性）
- 变更类型：修改（定点修正，不重做实验、不推翻六层模型、不改六体系样本、不改 main、不改 Stage 13/14/15/16 归档、不启动 Stage 18）
- 涉及条目：`ARCH-CIRCULATION-001`（ARCH-09 竖向交通）；综合项目 `Six-Storey-Structural-Systems-Demo` 的竖向交通子模型
- 知识来源：第二次复审意见（锯齿梁仍为 12 段独立长方体，段间只有几何端面接触，模型中没有连接构造）＋ 两种可行表达（一体式锯齿梁 / 分段梁 + 显式连接构造）的可行性与内核能力评估 ＋ 本阶段实测（Node 57 项 / 浏览器 14 项 / 27 项结构检查 / 4 个参数变体 / 180 帧 / ffprobe 与 sha256）
- 变更内容：
  - **方案选择**：A 一体式锯齿形梯梁在现有架构下不可行——构件 schema 是"一构件 = 一个 AABB"，验证内核只有 AABB 判定（`A3` 以交集体积 > 1000 mm³ 判穿插），连续锯齿体若用多盒拼成会被判穿插。按"优先评估 A，不支持则采用 B 并如实记录局限"改用 **B：分段式梯梁 + 内侧拼接板**。理由与局限写入 ARCH-09 §1.2 与 GAP-116/117。
  - **几何**：新增 `stair_stringer_splice`（200 × 12 × 150），每处接缝一块，贴梯梁**内侧腹板面**（side1 y `ay0+150…ay0+162`、side2 y `ay1−162…ay1−150`），与前后梁段各跨 100 mm、竖向覆盖 150 mm 重叠区；与两侧梁段为 **y 向零体积面接触**（单侧 100×150 = 15 000 mm²），不用体积叠合冒充连接。构件 1084 → **1348**；关系新增 `stair_splice_on_stringer` **528** 条（每块 2 条），1424 → **1952**。踏步尺寸/标高、楼梯井位置、平台尺寸一律未改。
  - **参数**：`config/demo.js` 新增 `stringer.splice = { thickness: 12, length: 200 }`；新增校验 `E_STAIR_SPL_T`（板厚 6..40）、`E_STAIR_SPL_L`（板长 < 2×踏步深）、`E_STAIR_SPL_C`（单侧跨接 ≥ `MIN_SPLICE_COVER_MM` = 60）。
  - **检查**：新增 **E8-STAIR-STRINGER-JOINTS**（总 **27** 项）。判定：板存在且类型正确 + 与两侧梁段均 y 向面接触且面积 > 0 + 单侧覆盖 ≥ 60 mm + 竖向覆盖 ≥ 90 mm + 板厚 ≥ 6 mm 且与参数一致 + 路径首尾接触；**不把单纯 AABB 相交/接触认定为结构连接**；任一梁段缺失时报出断点 ID 与 `x≈… z≈…` 坐标。E2/E7/F2/F3/G1 白名单加入该类型，场景 `PALETTE` 同步加色。
  - **负向测试**：`T52` 删一块板、`T53` 板沿 y 移出接触 60 mm、`T54` 缩到单侧覆盖 40 mm、`T55` 减薄到 2 mm、`T56` 删中段梁验证断点定位，全部必须被 E8 检出；`T57` 正算 264 块板逐一验证贴面/覆盖/板厚 + 路径首尾。`T47–T51` 与 `T46` 原样保留，未删未放宽；`T03`/`T05` 增加拼接板数量与关系公式断言。Node 51 → **57** 项。
  - **实测**：模型 **1348 构件 / 1952 关系 / hash `7621a315`**；Node **57/57**；结构检查 **27/27**（E 组 8 项）；浏览器 **14/14**（hash、构件、关系、检查四项与 Node 一致，浏览器内 27/27）；变体 3 层 682/971 `67ea4142`、8 层 1792/2606 `e106d31f`、核心筒换尺寸 1348/1952 `48a6960c`，均 27/27；归档保护 `protected_violations=0`、5 张图纸 `unchanged`。
  - **渲染与清单**：关键帧 9 + 体系图 6 + 180 帧重抓；样片重编码 1,150,829 B / sha256 `648b0afc946417c2ed782007f78451bb9df7db95444c19b43d0e312bfe2be64d`（H.264 1280×720 30 fps 6.000 s）；`render_manifest.ok=true` 且 `model=7621a315/1348/1952`、`checks 27/27`；`manifest_negative` 4 个坏例仍全部 exit 1。对比图新增第 4 组"接缝局部三维"：`renders/compare/stair_{plan,elev,iso,joint}_{before,after}.svg` + `stair_before_after.png`（基线改为 `7b96c9a2` 的 `77a5b717`，即无连接板的 FIX2 版本）。
  - **过程失败保留**：首次回归 56/57，`T44` 因清单仍指向旧哈希（`00000000 ≠ 7621a315`、`1084 ≠ 1348`）判红 → 重抓关键帧/180 帧/重编码/重生成清单后转绿；对比图首版 4 行被裁 → 视口加到 1860×2060；整跑轴测里拼接板被踏面遮挡 → 另加"接缝局部三维"如实呈现，不伪造可见性。
  - **GAP**：新增 **GAP-117**（拼接板为教学级连接表达，无螺栓/焊缝/承载力验算，不是工程节点设计）；**GAP-116 保持 OPEN**（加连接板 ≠ 实现连续斜梁/斜板）；GAP-114、GAP-115 保留未关闭。等级仍为 STRUCTURE_VALIDATED，未升级至 PHYSICS/ENGINEERING_VALIDATED。
  - **状态**：Stage 17 仍为**待补充修正审核**，未标为正式通过；未启动 Stage 18。
- 提交：代码与证据 `579621b8460d26600b8335fd428db5473de3cd50`，文档提交以它为父提交（本条目随文档提交入库）
- 验证方式：示例可运行 + 视觉检查 + 成片验证（Node/浏览器/图纸哈希/ffprobe/sha256 交叉核对）
- 适用技术版本：Three.js r160 / Node v26.11.1 / ffmpeg 9.1
- 实际项目验证：是（`experiments/ArchitectureFoundation02/`）

## 2026-12-15（第十七阶段 · STAGE17-FIX2 补充修正：楼梯梯段支承结构真实性）
- 变更类型：修改（缺陷修正，不重做实验、不推翻六层模型、不改六体系样本、不改 main、不改 Stage 13/14/15/16 归档、不启动 Stage 18）
- 涉及条目：`ARCH-CIRCULATION-001`（ARCH-09 竖向交通）；综合项目 `Six-Storey-Structural-Systems-Demo`
- 知识来源：复审意见（`stair_waist` 仍是逐级独立水平垫块，无连续支承）＋ 楼梯构造类型学习（板式/梁式/悬挑）＋ 本阶段实测（Node 51 项 / 浏览器 14 项 / 26 项结构检查 / 4 个参数变体 / 180 帧 / ffprobe 与 sha256）
- 变更内容：
  - **构造类型定为梁式楼梯**：`knowledge/ARCH09_VERTICAL_CIRCULATION.md` 新增 §1.1，列出板式/梁式/悬挑三类的主要传力构件与踏步支承方式，说明选用"锯齿形梯梁 + 独立踏步板"的理由，并划分结构支承（梯梁）与踏步几何（踏面/踢面）的角色。未采用板式斜板的原因（AABB 内核无法表达旋转棱柱、斜面-踏面只能线接触）如实记录为 GAP-116，不假装建了连续斜板。
  - **几何替换**：删除每级 `250×1200×120` 的水平垫块 `stair_waist`，改为每跑两侧各一根 `stair_stringer`、每侧 12 段、截面 `150×300`（梁顶 = 该级踏面底）。梁高 300 > 踢面 150 ⇒ 相邻梁段竖直接缝重叠 150 mm，12 段首尾相接成连续支承链；梁段 1 端面抵平台竖向侧面（重叠 150 = 平台板厚）；踢面板宽度收为净宽 900（夹在两梁之间，不碰井壁）。踏面/踢面尺寸、标高、楼梯井位置、平台尺寸一律未改。构件 940 → 1084，关系 848 → 1424。
  - **参数与前置约束**：`config/demo.js` 删除 `waist_thickness`，新增 `stringer: {width: 150, depth: 300}`；新增 `E_STAIR_STR_W`（两侧梁宽之和 < 梯段宽）、`E_STAIR_STR_D`（梁高 > 踢面高，否则接缝不重叠、支承链断开）。
  - **检查**：新增 **E7-STAIR-STRINGER-PATH**（26 项）。判定为逐段几何接触计算而非数量核对：段间 x 向面接触、下端与平台侧面面接触、上端经末级踏面接到达平台、每级踏面两端各有一根梁托住（接触面积 ≥ 梁宽 × 200）、梯梁不穿筒壁/井壁/楼板/平台。E2 同步改为抽检梁宽/梁高/梁顶，F2/F3/G1 类型白名单由 `stair_waist` 改为 `stair_stringer`。
  - **负向测试**：新增 `T46`（24 条链 / 264 处接缝独立重算）与 `T47` 删一段梁、`T48` 梁下移 60 mm、`T49` 梁挪离平台 200 mm、`T50` 删一整侧梁、`T51` 踏面移出支承范围，全部必须被 E7 检出（T51 额外断言失败原因必须是"未被有效托住"）。Node 45 → 51 项，未放宽任何既有断言。
  - **实测**：模型 1084 构件 / 1424 关系 / hash `77a5b717`；Node 51/51；结构检查 26/26；浏览器 14/14（hash、构件、关系、检查四项与 Node 一致）；变体 3 层 550/707 `5c9830bf`、8 层 1440/1902 `6cd11ad9`、核心筒换尺寸 1084/1424 `0486b1c6`，均 26/26；归档保护 `protected_violations=0`、5 张图纸 `unchanged`。
  - **渲染与清单**：关键帧 9 + 体系图 6 重抓，180 帧重抓，样片重编码 1149319 B / sha256 `74948be6…f538a483`（H.264 1280×720 30 fps 6.000 s），`render_manifest.ok=true` 且 `model=77a5b717/1084/1424`；`manifest_negative` 4 个坏例仍全部判失败。对比图升级为三视图：`renders/compare/stair_{plan,elev,iso}_{before,after}.svg` + `stair_before_after.png`（平面 x–y / 侧面 x–z / 三维轴测，基线为 `936a5429` 的 `9b9ebbf9`）。
  - **日志**：9 份（新增 `logs/manifest_negative.log`，`logs/stair_compare.log` 覆盖上一轮），均含命令/环境/退出码/耗时。
  - **GAP**：新增 GAP-116（连续斜板/斜梁受 AABB 内核限制未建，现为锯齿近似）；GAP-109~115 全部保留，GAP-114（编号口径）与 GAP-115（屋面楼梯洞口未开）明确不得删除。
  - **状态**：Stage 17 仍为**待补充修正审核**，未标为正式通过；未启动 Stage 18。
- 提交：代码与证据 `7b96c9a23647b5e3f5d993e678378a72dada023b`，文档提交以它为父提交（本条目随文档提交入库）
- 验证方式：示例可运行 + 视觉检查 + 成片验证（Node/浏览器/图纸哈希/ffprobe/sha256 交叉核对）
- 适用技术版本：Three.js r160 / Node v26.11.1 / ffmpeg 9.1
- 实际项目验证：是（`experiments/ArchitectureFoundation02/`）

## 2026-12-15（第十七阶段 · STAGE17-FIX 补充修正：楼梯几何 / 渲染清单元数据 / 核心筒楼面参数化）
- 变更类型：修改（缺陷修正，不重做实验、不推翻六层模型、不改六体系样本、不改 main、不改 Stage 13/14/15/16 归档）
- 涉及条目：`ARCH-VERTICAL-001`（ARCH-08）、`ARCH-CIRCULATION-001`（ARCH-09）、`ARCH-SHEAR-CORE-001`（ARCH-07 走道板参数化）；综合项目 `Six-Storey-Structural-Systems-Demo`
- 知识来源：首轮审核意见 + 本阶段实测（Node 45 项 / 浏览器 14 项 / 25 项结构检查 / 4 个参数变体 / 180 帧 / ffprobe 与 sha256）
- 变更内容：
  - **P0 楼梯几何**：`src/core/model.js` 原实现每级生成"从本层楼面到该级顶部的实体块"（高度 150…1800 递增，一跑 3.931 m³）。改为每级三个有名字的构件：踏面板 `280×1200×60`（顶面=该级标高）、踢面板 `30×1200×90`（顶面顶住踏面底，组合踢面 90+60=150）、梯段板 `250×1200×120`（托在踏面下、逐级错台）；平台板厚 = 踢面高 150，平台边缘即该跑第 13 级踢面，平台侧向 30 mm 外伸与起步踢面板形成真实面接触。构件总数 652 → 940。
  - **P0 检查与测试**：E1（26 个高差逐个 150 + 踢面板存在且高+踏面厚=150）、E2（踏面 280/60、逐级无缝、沿上行方向逐级升高、梯段板托底、同层无穿插）、E3（平台标高与板厚、四处面接触）全部重写；新增 8 项楼梯负向测试 T36–T43（抬高/压低/减薄/删踏面/删踢面/反向/缝隙/平台错位），Node 由 35 项增至 45 项。
  - **P1 渲染清单元数据**：`capture_scene.mjs` 改为在主场景 `waitReady` 后立即取 info 并校验（hash 8 位十六进制、counts > 0），修掉"遍历完体系样本页后取到 sample 模型导致 hash=null、counts=0"的根因；`write_render_manifest.mjs` 重写为与 `model_checks.json` 逐项比对、不一致即 exit 1；新增 `manifest_negative.mjs` 4 个坏例（M1–M4）全部被判失败。
  - **P1 核心筒楼面参数化**：写死的 `9200 / 9700` 改为 `p.derived.core_walk`（`split_x = lift.void.x1 + lift.wall`，N/S 板向墙内伸 `core.walk.embed=100`），新增 `E_CORE_WALK_EMBED`、`E_CORE_WALK_N/S` 校验；新增核心筒换平面尺寸变体（6400–13600 / 壁 220），940/848 `1b422ba8`，25/25，楼面分界随布局改变。
  - **参数**：`config/demo.js` 新增 `tread_thickness 60`、`riser_thickness 30`、`waist_thickness 120`、`landing_thickness 150`、`core.walk.embed 100`，并加 `E_STAIR_TT/RT/WT/LT/SPAN/WELL_DEPTH` 校验。
  - **实测**：模型 940 构件 / 848 关系 / hash `9b9ebbf9`；Node 45/45；结构检查 25/25；浏览器 14/14（hash 与 Node 一致）；变体 3 层 478/419 `eb8e27fb`、8 层 1248/1134 `f8a2d4ad`、核心筒换尺寸 `1b422ba8`；归档保护 `protected_violations=0`、5 张图纸 `unchanged`。
  - **渲染**：关键帧 9 + 体系图 6 重抓，180 帧重抓，样片重编码 1149359 B / sha256 `973bad97…ebd54789`（H.264 1280×720 30fps 6.000 s），`render_manifest.ok=true` 且 `model=9b9ebbf9/940/848`。新增 `renders/compare/stair_before_after.png`（修正前后同尺度立面投影对比，由两版 `model.js` 各建模型生成）。
  - **日志**：8 份（新增 `logs/stair_compare.log`），全部由 `tools/run_with_log.mjs` 覆盖写入。
  - **GAP**：新增 GAP-115（屋面板未开楼梯洞口，顶层由 30 mm 收口承担）；GAP-109~114 全部保留未关闭，其中 GAP-114（ARCH 编号口径冲突）明确保留，路线图原定的地基基础与楼盖板型仍未学习。
  - **状态**：Stage 17 标记为**待补充修正审核**，未标为正式通过。
- 验证方式：示例可运行 + 成片验证（Node/浏览器/图纸哈希/ffprobe/sha256 交叉核对）
- 适用技术版本：Three.js r160 / Node v26.11.1 / ffmpeg 9.1
- 实际项目验证：是（`experiments/ArchitectureFoundation02/`）

## 2026-12-15（第十七阶段 · 建筑结构体系与竖向空间组织 ARCH-05~09）
- 变更类型：新增（新分支 `learning/architecture-foundation-02`，不改 main、不改 Stage 13/14/15/16 归档）
- 涉及条目：`ARCH-STRUCT-001`（ARCH-05 体系分类）、`ARCH-FRAME-001`（ARCH-06 梁柱框架）、`ARCH-SHEAR-CORE-001`（ARCH-07 剪力墙与核心筒）、`ARCH-VERTICAL-001`（ARCH-08 楼层与竖向连续性）、`ARCH-CIRCULATION-001`（ARCH-09 楼梯电梯井）；综合项目 `Six-Storey-Structural-Systems-Demo`
- 知识来源：本阶段实测（Node 35 项 / 浏览器 14 项 / 25 项结构检查 / 6 体系样本 / 180 帧渲染 / ffprobe 与 sha256）
- 变更内容：
  - **模型**：六层教学建筑 652 构件 / 842 关系 / hash `49c3bd29`，包围盒 `(-800,-800,-1500)~(20600,19400,23400)`。板四边支承沿用 Stage 16 的 `4×板数` 公式（49 板 → 196 条），未回退到"每板两条边"。
  - **检查**：25 项 A–G 全部几何判定（梁端真实落在柱面、柱链/墙链/井壁链独立重算、板顶=标高且梁顶=板底、核心筒楼面无梁穿越、楼梯 26 级逐级、轿厢净距 ≥100、体系身份不靠厚度），无一项依赖常数断言。
  - **样本**：砌体 22 / 框架 70 / 剪力墙 26 / 框架-剪力墙 74 / 框架-核心筒 76 / 钢框架 70 六个三维样本 + 六张实拍体系图。
  - **场景**：A 完整 / B 结构裸露 / C 分层拆解三状态，`seekFrame` 纯函数 180 帧 @30fps，同帧两次求值一致。
  - **测试**：Node 35/35（含 12 项负向变异：删柱段、错位筒壁、抬梁、抬板、删踏步、轿厢越界、隔墙当结构、板边指错梁、回退旧实现）；浏览器 14/14（hash/构件/关系/检查四项与 Node 一致，浏览器内 25/25）；层数变体 3 层 `ef8c6e36`（334/416）、8 层 `a53ee229`（864/1126）均 25/25，关系数由参数推导。
  - **渲染**：`renders/six_storey_structural_systems_6s.mp4` 1143983 B / sha256 `7dac9823…7f62e49`，H.264 1280×720 30fps 180 帧 6.000 s；9 关键帧 + 6 体系图 + 180 逐帧（逐帧不入库，`validation/frame_manifest.json` 留痕）。
  - **日志**：`tools/run_with_log.mjs` 生成 7 份真实日志（命令 / 环境 / stdout / stderr / exit_code / 耗时），根 `.gitignore` 加 `!experiments/ArchitectureFoundation02/logs/*.log` 放行。
  - **复用**：`units.js`、`grid.js`、`geometry.js`、`slab_support.js` 直接从 Stage 16 引用（未改一行）；`browser_harness.mjs` 因 Stage 16 版本写死实验目录而重写薄粘合层，已记入 GAP/报告。
  - **等级**：ARCH-05 `GEOMETRY_VALIDATED`，ARCH-06~09 `STRUCTURE_VALIDATED`；不声称 KINEMATICS/PHYSICS/ENGINEERING。
  - **GAP**：新增 GAP-109（教学假设参数）、GAP-110（墙下基础/地下结构缺失）、GAP-111（墙身份靠标签+厚度）、GAP-112（梁柱节点无构造/刚接判定）、GAP-113（拆解与轿厢位移非动力学/控制系统）。
- 验证方式：示例可运行 + 成片验证（Node/浏览器/图纸哈希/ffprobe/sha256 交叉核对）
- 适用技术版本：Three.js r160 / Node v26.11.1 / ffmpeg 9.1
- 实际项目验证：是（`experiments/ArchitectureFoundation02/`）

## 2026-12-15（第十六阶段 · STAGE16-FIX 复核修正：楼板四边支承 + 运行日志归档）
- 变更类型：修改（缺陷修正，不重做实验、不改跨域路线规划、不改 main、不改 Stage 13/14/15 归档）
- 涉及条目：`ARCH-FOUNDATION-001`（ARCH-03 基础构件 / ARCH-04 综合场景）；新增 `src/validation/slab_support.js`、检查 C7、测试 T23–T29、`tools/stamp_log.mjs`、`tests/replay_legacy_defect.js`；知识文档 `COMMON_ERRORS.md` 第 13 条
- 知识来源：本阶段实测（Node 29 项 / 浏览器 10 项 / 图纸 E1–E6 / ffprobe 与 sha256）；复核指出的两处缺陷
- 变更内容：
  - **缺陷 1（结构关系遗漏）**：`buildRelations()` 每块楼板只连 2 条边梁（X 向 1 条 + Y 向 1 条，共 72 条），而 A03/A04 文档写「板四周落在梁上」。更严重的是 C1 的期望公式同样是 `2×板数`——用错的公式验证错的实现，测试因此一直"通过"。
  - **修正**：每块板四条边界各建一条关系（`Y_MIN/Y_MAX` 对应两条 X 向梁、`X_MIN/X_MAX` 对应两条 Y 向梁），ID `REL-SLB-<层>-<分格>-<边界>`，附 `edge`/`edge_at_mm`。默认 36 板 → 板-梁关系 72→**144**、总关系 332→**404**（基础-柱 20 / 梁端-柱 186 / 板-梁 144 / 墙-柱 54）。期望公式改 `4×板数`，**不写死 404**：`variant_wide` 12 板→156、`variant_tall` 30 板→372。
  - **哈希口径**：关系纳入模型哈希（`relations:[{id,from,to,edge}]`）。构件坐标未变但支承图变了就不再是同一模型，hash `a7328e8b`→**`3d09aef2`**。
  - **缺陷 2（证据不可审计）**：阶段报告列出的 `logs/*.log` 未真正入库，且内容不含命令/环境/退出码。
  - **修正**：新增 `tools/stamp_log.mjs`（ESM，原地加「RUN 时间 · note / COMMAND / CWD / ENV / 输出 / EXIT CODE / RESULT」，重复执行不叠加）；9 份真实日志入 `logs/`（含 2 份失败记录）：`node_tests`、`browser_qa`、`drawings`、`capture_keyframes`、`capture_video`、`render_ffmpeg`、`render_manifest`、`legacy_defect_replay`。保留 `browser_qa.log` 首跑失败（`building_scene.html` 漏加载 `slab_support.js`，exit 1）与修复过程；`.gitignore` 确认不忽略这些日志。
  - **新增专项检查/测试**：`slab_support.js` 不看关系自带 `edge` 标签，而从梁坐标反推边界再与应有梁 ID 比对，并核验梁存在/类型/同层/梁顶=板底(≤0.5 mm)/接触轴 z/接触面积>0/沿边搭接>0；检查 **C7-SLAB-EDGE-SUPPORT**（模型检查 21→22 项）。T23 每板恰 4 条且四边界各 36、T24 逐条命中、T25 单删 144 次全部检出、T26 同板双删 216 组全部检出、T27 默认+wide+tall 按公式通过、T28 ID 唯一稳定可追溯、T29 回退旧实现必须 FAIL（缺 72 条边）。
- 验证方式：示例可运行 + 产物校验 + 全量回归。Node **29/29**、浏览器 **10/10**（B2 关系 404/404、hash `3d09aef2` 与 Node 一致、checks 22/22）、图纸 **6/6**（E1–E6 不受影响）、模型检查 **22/22**、变体 156/372 均 22/22、样片重渲 120 帧 722843 B / sha256 `1a7cf6b1bc890788916ce0802cff09ddc7660b81c4a11e0c27fe92ed5a221a38`。
- 适用技术版本：Three.js r150+、Node v26.11.1（首轮 v22.23.2，两版结果一致）、ffmpeg 9.1、Chrome CDP（`--headless=new --enable-unsafe-swiftshader --use-angle=swiftshader`）
- 实际项目验证：否（教学级模型；四边支承只到几何接触层，无板的受力计算）
- 等级声明：不变。ARCH-01/02 `GEOMETRY_VALIDATED`；ARCH-03/04 `STRUCTURE_VALIDATED`；**不声称** KINEMATICS/PHYSICS/ENGINEERING_VALIDATED
- 新增缺口：GAP-107（四边支承为几何接触，未做单向/双向板判断与内力）、GAP-108（关系随分格线性增长，超大网格性能未验证）
- 分支：`learning/architecture-foundation-01`
- 提交：`295a0ec`（四边支承 + C7 + T23–T29 + 日志工具 + gitignore 放行）、`0d2a411`（9 份运行日志 + 回归 JSON + 重渲染）、`9b51ecd`（知识文档/报告/INDEX/CHANGELOG/GAPS）

---
## 2026-12-15（第十六阶段 · 跨领域三维基础体系规划 + 建筑基础 ARCH-01~04）
- 变更类型：新增（不改 main、不改 Stage 13/14/15 归档成果；所有内容留在 `learning/architecture-foundation-01`）
- 涉及条目：`OVERVIEW-MULTI-DOMAIN-ROADMAP`、`OVERVIEW-CROSS-DOMAIN-FOUNDATION`、`OVERVIEW-DOMAIN-FOUNDATION-ACCEPTANCE`、实验资产 `ARCH-FOUNDATION-001`（ARCH-01~04）
- 知识来源：本阶段实测（Node 22 项 / 浏览器 10 项 / 图纸 E1-E6 / 渲染 ffprobe）；建筑构造与制图常识（未引用规范条文，尺寸标注为教学量级）
- 变更内容：
  - **路线总规划**：`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 建立六域体系（机械回顾 + 建筑 16 / 桥梁 14 / 地形 13 / 城市 11 / 人物车辆 10 个实质模块），明确"先横向铺满基础、再统一进阶"、依赖与并行规则、阶段拆分（Stage 16~31）与进阶门槛；机械已归档的十五阶段不重排，仅列 5 项补课盲区。
  - **共用技术底座**：`00_Overview/CROSS_DOMAIN_3D_FOUNDATION.md` 给出 10 项能力及状态（7 EXECUTABLE / 3 DOC_ONLY / 0 MISSING）、Blender/Three.js/Remotion/HyperFrames 职责边界、8 项跨域接口协议、5 条复用红线（含"机械运动学模块不得当作通用物理系统"）、跨域验证诚实清单（仅机械+建筑已验证）。
  - **统一验收标准**：`00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md` 九项强制检查、六级标签 VISUAL_ONLY→ENGINEERING_VALIDATED、逐级升级条件、6 条禁止升级红线（画面漂亮/测试数量/AABB 通过均不得升级）、证据包与验收记录模板。
  - **建筑实验**：`experiments/ArchitectureFoundation01/` 完成 A01–A04。参数化生成 221 构件（FND 20 / COL 60 / BMX 48 / BMY 45 / SLB 36 / WAL 12）与 332 条支承关系，hash `a7328e8b`（此两处已于同日 STAGE16-FIX 修正为 404 条 / `3d09aef2`，见上一条），bbox `(-900,-900,-1350)~(23700,16500,11400)`；轴网 x 6000/6000/5400/5400（22800）、y 6000/3600/6000（15600），层高 3900/3900/3600，总高 11400。
  - **图纸派生与校验**：平面 F1/F2/F3、南立面、B 轴剖面共 5 张 SVG 全部由模型派生（`data-cid` 可回溯）；E1–E6 交叉校验 6/6，含"由图纸反推参数重建 221=221"的往返一致证明；SVG 两次导出逐字节一致。
  - **四视图场景与动画**：overview/plan(切 5100)/elevation/section 四视图，拆解按类型+楼层分层错位（板 1500/层、梁 1000/层、墙 300/层+外推、基础 -2400），关系线改为接触面中心到接触面中心；5 s 样片 1280×720/24fps/120 帧（sha256 `4885fe3e…baeaf`），7 张关键帧 + contact sheet。
  - **知识沉淀**：`knowledge/` 7 篇（A01 空间尺度、A02 图纸↔模型、A03 基础构件、A04 综合验证、术语表、常见错误 12 条、验收记录）。
- 验证方式：来源核验 + 示例可运行 + 视觉检查 + 产物校验。Node **22/22**、浏览器 **10/10**（模型 hash/构件/关系/检查/图纸五项对齐；9 帧 Node↔浏览器逐位一致；f119=f0=`a2412d9c`）、图纸 **6/6**、模型检查 **21/21**、变体 `variant_wide`(90)/`variant_tall`(207) 均 21/21、渲染产物 4 项通过。（以上计数为首轮基线；同日 STAGE16-FIX 后为 Node 29/29、模型检查 22/22、关系 404、hash `3d09aef2`）
- 适用技术版本：Three.js r150+（只读复用 Stage 11 `three.min.js`）、Node v22.23.2、ffmpeg 9.1、Chrome CDP（`--headless=new --enable-unsafe-swiftshader --use-angle=swiftshader`）
- 实际项目验证：否（教学级模型；尺寸不来自规范，无外部工程校核）
- 等级声明：ARCH-01/02 `GEOMETRY_VALIDATED`；ARCH-03/04 `STRUCTURE_VALIDATED`；**不声称** KINEMATICS/PHYSICS/ENGINEERING_VALIDATED
- 分支：`learning/architecture-foundation-01`（基于 Stage 15 归档 `6bec435`）
- 提交：`82f2a6bdefc6e03a4e52ca0bdc66c890463691a5`（代码 + 三份总纲）、`3972870fae48ff9dab27c674d66117ee6d73a23b`（图纸/渲染/校验产物）、`b2e6fb3`（知识文档/阶段报告/INDEX/CHANGELOG/GAPS）

---

## 2026-12-15（MechanicalMultiMechanismPhysics01 · STAGE15-FIX：异常时序互锁真实化 / 渲染日志补齐 / GAP 编号统一）
- 变更类型：修正（不改 Stage 13/14 归档成果、不改 `main`、不重写 Geneva 与 Slider-Crank 运动学；所有改动留在 `experiments/MechanicalMultiMechanismPhysics01/`）
- 涉及条目：实验资产 `MECH-MULTI-PHYS-001`；关联 `MECH-MULTI-001`（Stage13）、`MECH-PHYS-001`（Stage14）
- 知识来源：本阶段实测（Node/浏览器/确定性/异常场景四套矩阵）；`logs/render_ffmpeg.log` 为本机 ffmpeg 9.1（libavcodec 63.24.100）真实执行输出
- 变更内容：
  - **互锁真实化**：新增 `src/coordination/mechanism_scheduler.js`（两个机构时钟＋三条规则 R1 无 index permit 不得进运动段／R2 已开始的运动段必须走完／R3 只有 Geneva 不动时送料才可推进）与 `src/adapters/feeder_clock_bridge.js`（只替换时间基，不碰 Stage 14 桥）；`geneva_kinematic_bridge.js` 从 `setDelay(n)` 语义改为 `clockAt(f)` 注入；`runtime` 增加 `requestFeed()`（返回 `deferred/resolved_frame`）、`clockLag()`、逐帧 `clock_frames/delay_frames/schedule`；`process_state_machine` 新增前瞻拒绝码 `FEEDER_ADVANCING`。
  - **修正前的缺陷**（已如实记录在 `README.md` 排错 9–12 与 `GAP-091`）：`permits.feed` 运行时不控制运动；`feed_during_index`（offset 55）出现 29 帧"分度中送料推进"重叠，只记违规不拦截；`setDelay` 在角度停止后失效，形成"走一帧停一帧"的爬行。
  - **三类异常场景 + 1 个额外证据场景**（`src/scenarios/abnormal_defs.js` + `run_abnormal.js` → `validation/abnormal_scenarios.json`，144 行/场景逐帧审计）：A `feed_during_index` offset55 → 0 重叠、0 违规、分度推迟 29 帧（`index_starts=[30,88]`）、`delivered=0`、`BLOCKED_NO_WORKPIECE@88`；B `index_while_feeder_not_retracted` offset16 → 分度推迟 10 帧、推头 face 0.2679→0.3068 单调退回、`DELIVERED@127`；C `feed_request_during_index` → 两次请求 `deferred/GENEVA_INDEXING`、`resolved_frame=74`；D `feed_gate_hold` offset40 → 推头在行程起点保持 9 帧（面位恒 0.367492，Δ≤1e-9），`impact:STROKE_START`，`mid_stroke_holds=0`。四场景 61 项断言全过。
  - **测试**：Node **42/42（483 断言）**（新增 F7 互锁调度 9 项）、浏览器 **20/20**（新增 B6 两项在浏览器复现互锁）、确定性 **9/9**（新增 `scheduler_state_survives_snapshot`、`nominal_matches_prefix_baseline`）、场景矩阵 6/6、异常矩阵 4/4。
  - **确定性关键结论**：nominal 144 帧哈希与修正前（`3c881ce`）逐位相同（基线由脚本从 git 产物逐字导出，非手抄），因此互锁修正没有改变名义运动。
  - **渲染日志修复**：`logs/render_ffmpeg.log` 原为 0 字节；新增 `tests/encode_video.mjs` 真实执行编码并采集 stdout/stderr/退出码/耗时/大小/SHA256/ffprobe，写 `logs/render_ffmpeg.log` + `validation/render_encode.json`。参数搜索（4 preset × 8 crf）确认 `-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 24`（不带 `+faststart`）重编码得到 **与入库 MP4 逐字节相同**（322997 B，sha256 `475daee7…2214`），故样片无需重渲，`git` 中该文件未被修改。
  - **GAP 编号统一**：源码/清单里的 `GAP-1511` 统一为 `GAP-087`，`GAP-1508` 统一为 `GAP-086`；`GAPS.md` 重写 GAP-091（互锁已实现，剩余为"不可中途抢占 + 无硬件对照"），新增 GAP-097（导出表长度限制相位）、GAP-098（延后无相位恢复/节拍补偿）。
  - 文档同步：`STAGE15_REPORT.md`（新增 3.4 / 5.1 / 第 10 节）、`README.md`、`knowledge/` 5 份（架构、工艺协调、多体接触、状态校验、确定性边界）。
- 验证方式：`npm test`、`npm run test:browser`、`npm run test:determinism`、`npm run test:scenarios`、`npm run test:abnormal`、`npm run encode:video`、`npm run render:manifest`；`sha256sum` 比对 MP4；`git status` 确认 `renders/physics_multi_6s.mp4` 未变更。
- 适用技术版本：Node v22.23.2；Rapier 0.21.0；ffmpeg 9.1（libavcodec 63.24.100 / libavformat 63.16.100）；HeadlessChrome（swiftshader）。
- 实际项目验证：否（教学级；互锁为软件时钟保持，非硬件安全回路）。
- 分支：`learning/mechanical-multi-mechanism-physics-01`；修正前 HEAD `3c881cedff64fe12cb5f7b6b48c33eb6cedb6642`。
- 最终提交 SHA：`a1203c799e94d6b1d3aad0a66ebe59d742fb9a56`（功能 + 文档 + 验证产物；本条为 SHA 回填提交）。

---

## 2026-12-15（MechanicalMultiMechanismPhysics01 · 第十五阶段：多机构协同与真实物理交互场景）
- 变更类型：新增（多机构 × 物理整合运行时 / 工艺协调层 / 空间校验层 / 统一场景 / 6 场景矩阵 / Node+浏览器测试 / 6 秒验证样片 / 知识文档 5 份；只读复用 Stage 11/13/14，不改其源码、公式、配置与归档产物）
- 涉及条目：实验资产 `MECH-MULTI-PHYS-001`；关联 `MECH-MULTI-001`（Stage13）、`MECH-PHYS-001`（Stage14）、`MECH-GENEVA`、送料曲柄滑块；不升级既有领域条目状态
- 知识来源：Rapier `@dimforge/rapier3d-compat@0.21.0` 实测；Stage 13 `feeder_data.js` / `scene_config.js`（实例 mount）；Stage 11 `geneva_data.js`；Stage 14 `src/physics/*`、`src/adapters/*`、`contact_geometry`
- 变更内容：
  - 新增 `experiments/MechanicalMultiMechanismPhysics01/`：`config/scene_config.js`（单一数据源）、`src/adapters/geneva_kinematic_bridge.js`（含 delay 相位）、`src/coordination/{workpiece_zone,process_state_machine}.js`、`src/validation/{obb,contact_classifier,scene_validator}.js`、`src/runtime/multi_mechanism_physics_runtime.js`（boot/reset/advance/gotoFrame/walk/snapshot/summary + 逐帧哈希）、`src/scenes/multi_mechanism_physics.{html,js}`（统一 Three.js 场景、固定相机、四视角 + `clip` 视角、`seekFrame` 钩子）、`src/scenarios/{scenario_defs,run_scenarios}.js`、`src/util/reuse.js`。
  - 架构：Master Timeline → 冻结机构数据（`dataIndex=f+29`）→ 工艺协调 → kinematic 刚体 → Rapier → 动态工件 → 物理状态校验 → Three.js（单向，渲染层不得写动态刚体）。工件位置 100% 来自物理积分。
  - 互锁：全部依据实测机构位姿与工件状态（推头前缘 ≥0.30 m、通道 `[0.245,0.320]`、推进率 0.4 mm/帧、分度 0.30°/帧），不使用帧号；拒绝分度通过 `setDelay(n+1)` 形成真实相位延迟（不冻结、不瞬移）；送料冲突只做检测+违规（`FEED_ADVANCE_DURING_INDEX`），不冻结数据驱动推头（GAP-091）。
  - 名义数值：工件 0.261270 → 0.222633 m（−38.637 mm），峰值 0.13717 m/s；几何接触 step 167–231（f33.4–46.2）与 500–520（f100–104，再接触）；最大 |yaw| 0.2193°；护栏穿透 0；轮盘最小间隙 6.813 mm；周期 #0 `DELIVERED`（判定 f59）、#1 `BLOCKED_NO_WORKPIECE`（判定 f117），delivered 1；`physics_step=715`（144 帧，f0 初始态）。
  - 场景矩阵 6 个：`nominal`、`no_blank_in_lane`（两周期均 BLOCKED，位移 −0.007 mm，不瞬移补料）、`lateral_drift_guard`（GUARD_CONTACT 仍 DELIVERED）、`backstop_impact`（0.60 m/s 停靠 0.221041，穿透 0.0162 mm）、`feed_during_index`（违规 + delay 29）、`state_unknown`（违规 + delay 143，全程拒绝分度）。
  - 确定性 7/7：144 顺序重复、30 帧定种子随机访问、15×3 重复、11 次独立重放、f50 快照续跑、停放件不污染（漂移 7.0 µm）、哈希含工艺状态；仅声明同进程同构建，不宣称跨平台位级一致（GAP-086）。
  - 测试：Node **33/33（421 断言）**、浏览器 **18/18**（含 `window.__stage15.runAll()` 144 帧哈希与 `nominal_trace.json` 逐帧一致、相机 f0==f143、HUD/渲染非空、无 console 错误）；`npm test` / `test:browser` / `test:determinism` / `test:scenarios` / `test:all`，失败非零退出。
  - 渲染：MP4 1280×720/24fps/144 帧/6.000s（sha256 `475daee7…`），固定单相机（`view=clip`，探针 f0 与 f143 完全相同）+ 8 关键帧 + 4×2 联系表 + `render_manifest.json`；**自研 CDP 逐帧适配器，未运行官方 HyperFrames Runtime**（GAP-093 保持 OPEN）。
  - 修正本轮自测发现的三处真实问题：① 导轨穿过 Geneva 轮盘体积 → 起点改到 x=0.172（避让轮缘 2 mm）；② `rail_low` 与 Stage 13 滑枕包络冲突 → 下半导轨止于 x=0.232（GAP-088）；③ 面间隙判据忽略 Y 向导致停放区工件被判"全域接触" → 增加同通道判据。
  - 文档：`knowledge/` 5 份（架构 / 工艺协调 / 多体接触 / 状态校验 / 确定性边界）、`STAGE15_REPORT.md`、`README.md`（含 8 条排错）、`.gitignore`；更新 `INDEX.md`（Stage15 资产段）、本 CHANGELOG、`GAPS.md`（新增 GAP-086~096，全部 OPEN）。
- 验证方式：`npm run test:all`（scenarios 6 + determinism 7/7 + Node 33/33 + 浏览器 18/18）、`npm test` 退出码、ffprobe、CDP 截图人工核对、f45 重渲染与 MP4 源帧 sha256 逐字节一致。
- 适用技术版本：Node v22.23.2；npm 10.9.8；Rapier 0.21.0；Three.js（复用 Stage13 内置版本）；ffmpeg 9.1；HeadlessChrome（swiftshader）。
- 实际项目验证：否（教学级多机构物理 demo；参数未标定，非产线节拍/夹具/安全/寿命结论）。
- 分支：`learning/mechanical-multi-mechanism-physics-01`；基础提交 `cccc083e31df889c02eb5050a16d9b498ca44019`（第十四阶段最终提交，`git ls-remote` 核验）。
- 最终提交 SHA：`47fb7e0b3d8ac9ea1ca6e152f378d9e5b89ab778`（功能 + 文档 + 验证产物一次提交；本条 SHA 回填为证据提交）。

---

## 2026-12-15（MechanicalPhysicsInteraction01 · 第十四阶段补充修正：D2b 障碍物碰撞与测试入口）
- 变更类型：修正/补充（新增 D2b 实验与测试入口；不改 Stage13、不改 D1/D3、不重制样片、不改适配层）
- 涉及条目：实验资产 `MECH-PHYS-001`；关联 `MECH-MULTI-001`、D2 摩擦实验
- 知识来源：Rapier `@dimforge/rapier3d-compat@0.21.0` 实测；D2b 自建场景
- 变更内容：
  - 新增 `src/experiments/exp_d2b_obstacle_collision.js`：无摩擦 STATIC 地面 + STATIC 墙（面 x=0.58 m）+ 60 mm DYNAMIC 方块（e=0.6、v0=1.5 m/s、CCD、120 Hz × 360 步）；两用例（墙 e=0.6 匹配 / 墙 e=0 单侧），记录碰撞前/后速度、位置、几何最小间隙、原始 START/END 与接触力记录（0 条，未验证）。
  - D2b 结果：匹配组 vx 1.5 → −0.8838（实测 e 0.5892）；单侧组 vx 1.5 → −0.4440（实测 e 0.2960）。证实 Rapier 默认按两侧恢复系数**平均值**合成；重复指纹 `43523ef0` 一致；11/11 数值断言通过。产物 `validation/d2b_obstacle_collision.json`、`logs/d2b_obstacle_collision.log`。
  - 测试：`tests/run_node_tests.js` 新增 `F8_d2b_obstacle_collision` 6 项，Node 总数 88 → **94/94**；浏览器仍 20/20。
  - 入口：`package.json` 的 `test` 改为 `node tests/run_node_tests.js`；新增 `test:browser` / `test:determinism` / `test:d2b` / `test:all`；已验证失败返回非零（缺失 D2b 产物时 exit 1）。
  - 报告：`STAGE14_REPORT.md` 清除步长表格残留疑问标记，统一“固定步长 1/120 s、24 fps、每帧 5 子步”；`ENGINE_BENCHMARK_REPORT.md`、`PHYSICS_VALIDATION_REPORT.md` 同步 D2b 与 94 项测试数字；`knowledge/CONTACT_AND_COLLISION.md` 新增恢复系数合成律说明。
  - 索引：`INDEX.md` 增加 D2b 与测试入口行；`GAPS.md` 中 GAP-077/079 补充 D2b 观察，**GAP-076~085 全部保持 OPEN，未关闭**。
- 验证方式：`npm test`（94 pass）、`npm run test:all`（确定性 + D2b 11/11 + Node 94 + 浏览器 20）、负向缺失产物测试（exit 1）、D2b 日志与 JSON 核对。
- 适用技术版本：Node v22.23.2；Rapier 0.21.0；HeadlessChrome 158（浏览器用例）。
- 实际项目验证：否（教学参数，非工业动力学结论）。
- 分支：`learning/mechanical-physics-interaction-01`；补充修正基线 `3fc39ef7fd78beed99d94d45c462747ad642cdf7`。
- 代码/文档提交 SHA：`1f457788442f26bd007bcbe82577234f7678ec45`。

---

## 2026-12-15（MechanicalPhysicsInteraction01 · 第十四阶段：机械物理交互与混合动力学）
- 变更类型：新增（物理适配层 / 混合场景 / 实验与测试 / 渲染证据 / 知识文档；只读复用 Stage13，不改其源码、公式、配置、帧数据）
- 涉及条目：实验资产 `MECH-PHYS-001`；关联 `MECH-MULTI-001`（Stage13）、`MECH-GENEVA`、送料曲柄滑块；不升级既有领域条目状态
- 知识来源：Rapier `@dimforge/rapier3d-compat@0.21.0`、cannon-es `0.20.0`、jolt-physics `1.1.2` 官方文档/实测；Stage13 `feeder_data.js`/`scene_config.js`/`_harness.js`、Stage11 `geneva_data.js`
- 变更内容：
  - 新增 `experiments/MechanicalPhysicsInteraction01/`：`src/physics/`（WorldManager、BodyRegistry、FrameDriver、EventCollector、SnapshotManager、contact_geometry、constants）、`src/adapters/`（PhysicsThreeAdapter、FeederKinematicBridge）、`src/util/stage13_loader.js`、`src/experiments/`（基准、D1 推工件、D2 摩擦、D3 关节、确定性场景）、`src/scenes/`（Geneva+Feeder+动态工件 E 场景，四视角与 `seekFrame` 钩子）。
  - 时间与复用：24fps/120Hz/每帧 5 子步/144 帧；`IDX speed=1 offset=0`、`FEED speed=1 offset=29`、分度窗 0–14/58–72/116–129；桥 `dataIndex=f+29`、mount Rz180/[0.495,0,0.022]；保留 Stage13 互锁（F5 经 `buildScene` 验证 walk 0 违规、`delivered_frame=44`）。
  - 实验数值：D1 工件 x 0.26127→0.22260 m（−38.67 mm）、峰值 0.1372 m/s、几何接触约 f34–46、最大重叠 0.073 mm；D2 μ=.05/.8 斜面行程 1.4117/0.0011 m、平面停距 1.0183/0.0626 m（理论 1.0194/0.0637）；D3 revolute 锚点漂移 0.032 mm、prismatic 横向 0 mm 且 z→−0.25，指纹可复现。
  - 确定性：144 顺序 + 30 固定种子随机 + 15 帧×3 + 11 个全新世界重放 + f50 快照恢复续跑，全部哈希一致/`maxAbsDiff=0`；仅声明同进程同构建，不宣称跨平台位级一致。
  - 测试与渲染：Node **88/88**（F1–F7）、headless Chrome158 WASM 浏览器 **20/20**；独立逐帧辅助渲染 MP4 1280×720/24fps/144 帧/6.000s + 联系表 + 6 关键帧（官方 HyperFrames Render 未接入，标 NOT_ATTEMPTED/BLOCKED）。
  - 文档：`knowledge/` 10 份、`reports/` 4 份、`README.md`、`STAGE14_REPORT.md`；更新 `INDEX.md`、本 CHANGELOG、`GAPS.md`（新增 GAP-076~085）。
- 验证方式：`node tests/run_node_tests.js`（88 pass）、`python tests/run_browser_qa.py`（20 pass）、`node validation/run_determinism.js`、D1/D2/D3/基准脚本与 JSON、ffprobe、CDP 截图人工核对。
- 适用技术版本：Node v22.23.2；Rapier 0.21.0 / cannon-es 0.20.0 / jolt-physics 1.1.2；Three.js（复用 Stage13 内置版本）；ffmpeg 9.1；HeadlessChrome 158。
- 实际项目验证：否（教学级物理 demo 与自动化验证；参数未标定，非工业动力学结论）。
- 分支：`learning/mechanical-physics-interaction-01`；基线 `e94814b1f5f705003b057b47ffe9b129ac42e3e4`。
- 功能提交 SHA：`79c52ae760926fe746d0af2702f7e05e93d435f8`。
- 证据/文档提交 SHA：`8c6932a17640c43f674576aaacda6ebe5ff8f372`。

---

## 2026-12-15（MechanicalMultiMechanismScene01 · 第十三阶段：多机构同场景运行与运动协调）
- 变更类型：新增（多机构场景层 8 个运行时模块 / 配置 / 页面 / 6 个脚本 / 4 套 Node 测试 / 统一 QA / 知识文档 5 份 / 样片与官方 render 证据）
- 涉及条目：实验资产 `MECH-MULTI-001`；沿用 `UNIVERSAL_MECHANICAL_FRAME_DRIVER.md`、`MECHANISM_SCENE_TEMPLATE.md`、`COORDINATE_AND_TRANSFORM_ADAPTER.md`、`SPATIAL_VALIDATION_GUIDE.md`，不改其条目状态
- 知识来源：Stage 12 冻结模板（坐标适配器/对象注册表/机制清单/时间轴/相机/HUD/两机构几何与 manifest/日内瓦数据）、Stage 5 曲柄滑块 `slider_kinematics.py::solve`、`MechanicalSpatialAssembly01/reusable/spatial_validation`、Stage 13 新增场景层
- 变更内容：
  - 新增 `experiments/MechanicalMultiMechanismScene01/`：`config/scene_config.js`；`src/{scene_namespace,mechanism_instance_registry,master_timeline,payload_carrier,process_interlock,multi_mechanism_frame_driver,multi_mechanism_scene_manager}.js`；`template/multi_mechanism_scene_factory.js`；`scene/index.html`（`?mode=frame|qa`）与 `scene/feeder_data.js`（200 帧、6.25°/帧 = 150°/s，由 `scripts/export_feeder_frames.py` 从同一 `solve()` 重采样，与 Stage 12 导出 29 角交叉核验 `max_dpos=0.0`）。
  - 两机构（`IDX` 日内瓦 4 槽 / `FEED` 曲柄滑块）挂同一 `THREE.Scene`、共用 1 根主时间轴（24 fps/144 帧；映射 `IDX f+0`、`FEED f+29`，全覆盖、无小数帧）与场景级相机/3 盏灯/HUD；全局 ID `<NS>::<local>` 消歧 5 个重名局部件；每帧驱动 8 个对象（7 动态 + 1 工件 `SCENE::payload`）。
  - 工艺互锁：状态 `READY/INDEXING/DWELL/FEEDING/RETRACTING/INTERLOCKED` + 6 条规则（`INTERLOCK_FEED_DURING_INDEX`、`INDEX_START_NOT_RETRACTED`、`PAYLOAD_PUSHED_DURING_INDEX`、`ILLEGAL_TRANSITION`、`MISSING_STATE`、`MISSING_MECHANISM`），判据全部来自导出帧事实与承载件（领先面/running-min/工位挡块）；正向 144 帧 0 违规、12 次合法转移，负向 6 类被拒；严格闸门 `PROCESS_INTERLOCK` 拒绝帧不写场景。
  - 布局两轮修正：初始 19/19 帧轮盘-曲柄/底座板相交 → 180° 安装（滑块朝轮、曲柄在外）；随后 11/19 帧工件-滑块穿插 → 推料面改用**领先面** `face = mount_radius + cx·align − sliderHalf` 且安装半径 `0.495 m`（推导在配置注释与 `scripts/layout_probe.js`）。派生值不变：面 0.2675…0.3675 m、间隙 45…145 mm、送达帧 44、状态计数 44/55/20/17/8。
  - 空间检测（复用既有模块，19 帧 × 12 对 = 228 条）：`COLLISION` 3（仅工件-滑块设计接触帧 0/36/43）、`APPROXIMATION` 0、`UNKNOWN` 19（工件-送料机架，保持 UNKNOWN）、`SAFE` 206；离散采样，不宣称连续时间无碰撞。
  - 验证：`test_scene_structure` 27/27、`test_determinism` 15/15（144 顺序唯一、30 随机种子 20261214、15×3 重复、回原帧、隔离 0 差异）、`test_interlock` 16/16、`test_performance` 4/4（双机构 144 帧 0.0714 ms/帧；576 帧 4× 拼接仅成本测量 0.0515；单机构 0.0248/0.0247；Node v22.23.4 无渲染）、`qa/run_qa.py` 16/16（浏览器 `?mode=qa` 144 帧 0 错误/144 唯一哈希/WebGL2；10 帧 × 2 独立进程与 Node 哈希逐位一致；自研与官方 MP4 均 1280×720/24/144 帧/6.000 s）。
  - 样片：官方 `renders/official_multi_mechanism_scene_6s.mp4`（`npx hyperframes check ok:true`、`render exit=0` 15.5 s、583.8 KB，隔离项目 `official_multi_mechanism_scene/`）；自研 `renders/multi_mechanism_scene_6s.mp4`（144 帧独立无头 Chrome 截图 + ffmpeg）+ 12 帧联系表 + 5 张静帧 + `qa/MANUAL_VISUAL_REVIEW.md`。
  - 知识文档：`knowledge/MULTI_MECHANISM_SCENE_ARCHITECTURE.md`、`MASTER_TIMELINE_AND_COORDINATION.md`、`MULTI_MECHANISM_NAMESPACE.md`、`MULTI_MECHANISM_QA.md`；`STAGE13_REPORT.md`（报告回答 10 问）。
  - 更新 `00_Overview/INDEX.md` §36、本 CHANGELOG、`00_Overview/GAPS.md`（GAP-063 CLOSED；新增 GAP-068~075）、`.gitignore`（官方项目 assets/.hyperframes 与 `renders/_probe/`）。
- 验证方式：Node 四套 62/62 PASS；空间检测 228 条分级；统一 QA 16/16 PASS；官方 HyperFrames check ok + render exit 0；ffprobe 规格核对；人工审片记录（`qa/MANUAL_VISUAL_REVIEW.md`）
- 适用技术版本：Node v22.23.4；Python 3.13；Chrome 系统版（SwiftShader/ANGLE）；hyperframes CLI 0.10.43；FFmpeg/ffprobe 9.1；three.js（vendored r150 前版本）
- 实际项目验证：否（实验场景；教学级程序化几何，无 CAD 公差/接触力/动力学，见 GAP-068~075）
- 分支：`learning/mechanical-multi-mechanism-scene-01`（基线 `learning/mechanical-animation-generalization-01` @ `a8d4fb137b87dc4358c829c233edac0b751a79b7`）
- 功能提交 SHA：`cc09f95a0336dba87977835c6a90c40ecfd81839`

---

## 2026-12-14（MechanicalAnimationGeneralization01 · 第十二阶段补充修正：通用帧驱动器校验加固）
- 变更类型：修改（修复校验漏洞 + 新增负面用例；不新增机构、不改运动学、不重渲视频、不动 main）
- 涉及条目：`00_Overview/UNIVERSAL_MECHANICAL_FRAME_DRIVER.md`（§2/§3/§3.1/§3.2/§4 重写）、`INDEX.md` §35.6、`GAPS.md` GAP-065~067
- 知识来源：本阶段实测（`experiments/MechanicalAnimationGeneralization01/`），无外部资料
- 变更内容：
  - **修复 `rotation_rad` 校验漏洞**：原实现只判 `Array.isArray()`，长度 0/2/4、`NaN`、`±Infinity`、字符串元素、`null` 都能通过并流入 `eulerToQuaternion`，最终在 `matrixWorld` 里变成全 `NaN`（零件静默消失、无异常）。现要求长度为 3 且每元素为有限 `number`，违规报 `INVALID_ROTATION_RAD` 并指明第几个元素与原因；"完全没有旋转表示"另立 `MISSING_ROTATION`（此前误报为 `INVALID_QUATERNION`）。
  - **修复帧内角色声明校验不足**：原实现只判两种"动态/静态互相矛盾"，缺 `role` 字段、`role` 为未知字符串、`OPTIONAL` 的 role 都可以静默通过。现每个帧内零件必须有 `role` 且取值 ∈ {`moving`,`static`}：`MISSING_PART_ROLE` / `INVALID_PART_ROLE` / 既有 `ROLE_MISMATCH_*`，全部带具体 `part_id`。`CAMERA` 混入机械 parts 仍报 `CAMERA_OVERWRITE`，并给出 `CAMERA_IN_MECHANISM_PARTS` 别名。
  - **新增 85 项检查**（驱动器测试 39 → 124，124/124 PASS）：`rotation_rad` 组 47 项（含合法三元素正例）、角色组 34 项、既有 n09a/n09b 各补 4 项断言（part_id + 别名，只加不减）。
  - **新增双机构确定性测试** `validation/test_mechanism_determinism.js`（20 项，20/20 PASS）：两机构各 144 顺序 + 30 随机（种子 20261214）+ 15 帧×3 重复 + 返回原帧一致 + 机构交替切换不污染 + matrixWorld 全有限。
  - 浏览器 QA 的随机/重复访问从 20/10 提升到 **30/15**（`template/qa_runner.js`，与 Node 测试同种子同列表），29/29 仍全 PASS。
- 验证方式：Node 测试（124/124、20/20）；浏览器 QA 29/29 + 独立进程重载 2/2 + 成片检查 2/2；坐标适配器 18/18；改动前先核实 GitHub HEAD 与 `2b99b9b` 一致
- 适用技术版本：Three.js r160；Node 22.23.4；hyperframes 0.10.43（本轮未重跑官方 render，仅确认原证据仍在）
- 实际项目验证：是（`experiments/MechanicalAnimationGeneralization01/`；两机构真实几何 + 真实导出帧数据）
- 分支：`learning/mechanical-animation-generalization-01`
- 功能提交 SHA：`5b7ca61d7ac98127909470425d2aeae36ac2e701`
- 文档一致性修正（INDEX §35 / REPORT 同步最终数字）：`c02c03c202dad46db42e06788e227997ed1f9783`（仅文档）

---

## 2026-12-14（MechanicalAnimationGeneralization01 · 第十二阶段机械动画通用化与跨机构迁移）
- 变更类型：新增（独立实验资产 + 4 篇正式知识条目 + 1 个缺口批次；不修改 main、不覆盖前十一阶段资产）
- 涉及条目：`00_Overview/UNIVERSAL_MECHANICAL_FRAME_DRIVER.md`、`MECHANISM_SCENE_TEMPLATE.md`、`CROSS_MECHANISM_ANIMATION_MIGRATION.md`、`HYPERFRAMES_RENDER_TROUBLESHOOTING.md`；`INDEX.md` §35；`GAPS.md` GAP-059~064
- 知识来源：Stage 10 `frame_interface.py`、Stage 5 `slider_kinematics.py`（两者均为已验证模块，直接调用未重写）；Three.js r160；HyperFrames 官方 CLI 0.10.43；本阶段实测
- 变更内容：
  - 建立单一实现 `src/universal_frame_driver.js`：绝对帧赋值、角色制度（REQUIRED_DYNAMIC / REQUIRED_STATIC / OPTIONAL / CAMERA）、前置完整性校验 + 全有或全无，39 项 Node 测试（含 10 项必需负面用例）。
  - 建立 `template/` 通用模板：坐标适配器（basis det=+1 校验）、对象注册表、摄像机控制器、时间轴、机构注册表、场景工厂、HUD 渲染器、QA 运行器；第二个机构（曲柄滑块）只写 geometry + manifest + 导出脚本。
  - 场景页改为读取生成的 `scene/scene_manifest.js` 动态装载机构；HUD 读数由 manifest 的 `hud.readouts` 声明；官方包装页同步去机构分支。
  - 打通官方 HyperFrames `render`：minimal（1920×1080/240 帧/10 s）与两机构（1280×720/144 帧/6 s）均 exit=0；记录 `HYPERFRAMES_BROWSER_PATH` + `--no-browser-gpu` 处置与 6 类失败模式归因。
  - 统一 QA 入口 `qa/run_qa.py`：通用检查 + 机构专有检查 + 独立进程重载 + 成片校验；新增人工审片记录 `qa/MANUAL_VISUAL_REVIEW.md`。
- 验证方式：通用驱动器 39/39、坐标适配器 18/18、浏览器 QA 14/14（日内瓦）+ 15/15（滑块）、独立进程重载 2/2 一致、成片校验 2/2；官方 check 两机构 `ok:true`（lint/runtime/layout/motion/contrast errorCount 全 0）、官方 render `exit=0` 且 ffprobe 1280×720 / 24-1 / 144 帧 / 6.000000 s；复用度量 81.8% / 83.2%（含导出层 76.2% / 74.4%）
- 适用技术版本：Three.js r160；hyperframes 0.10.43 / Node 22.23.4；Chrome 158（系统 Chrome 经 `HYPERFRAMES_BROWSER_PATH` 指定）；FFmpeg 9.1
- 实际项目验证：是（`experiments/MechanicalAnimationGeneralization01/`；两机构同模板实跑 + 官方 CLI 渲染）
- 分支：`learning/mechanical-animation-generalization-01`
- 功能提交 SHA：`e1c55ab594070a1e81fcf76ab8fe846c9ca38a1d`

---

## 2026-12-14（Mechanical3DRenderingHyperFrames01 · 第十一阶段真实三维机械动画与 HyperFrames 官方运行时验证）
- 变更类型：新增（独立实验资产 + 正式知识条目；部分通过；不修改 main、不覆盖前十阶段资产）
- 涉及条目：`00_Overview/THREEJS_MECHANICAL_SCENE_ADAPTER.md`、`COORDINATE_AND_TRANSFORM_ADAPTER.md`、`MECHANICAL_3D_FRAME_DRIVING.md`、`HYPERFRAMES_RUNTIME_VALIDATION.md`；`INDEX.md` §34；`GAPS.md` GAP-055~058；`experiments/Mechanical3DRenderingHyperFrames01/`；`experiments/HyperFramesRuntimeValidation01/`
- 知识来源：stage-10 `frame_interface.py` + 已验证 GenevaSpec；Three.js 0.160.1（本地复用）；HyperFrames 官方 CLI 0.10.43 实测；本阶段验证
- 变更内容：建立真实 Three.js 三维日内瓦槽轮场景（真实槽口/轴/曲柄销/支撑）、坐标与变换适配器、绝对帧状态驱动；144 帧确定性 + 20 随机 + 10 重复 + 10 独立进程验证；6 s 三维样片、三视角、联系表、23 项自动 QA、人工审片记录、可复用五步模板；隔离安装官方 HyperFrames 并完成 doctor/init/lint/check/snapshot/负面测试与 Three.js 组合 snapshot
- 验证方式：坐标 10/10、浏览器 11/11、独立进程 10/10、QA 23/23、官方 check `ok:true` + 乱序重复帧像素一致 + 负面测试 2 error/1 warning；官方 render 因沙箱阻断如实记 FAIL_ENVIRONMENT
- 适用技术版本：Three.js r160；hyperframes 0.10.43 / Node 22.23.4；FFmpeg 9.1
- 实际项目验证：是（本阶段两个独立实验目录；官方 CLI 隔离安装）
- 分支：`learning/mechanical-3d-rendering-hyperframes-runtime-01`
- 功能提交 SHA：`f6a5d948418ab06634e5da53c0dfd41f3f89d97d`（第十二阶段回填；该提交即第十二阶段分支的基线）

---

## 2026-12-14（MechanicalAnimationTimeline01 · 第十阶段机械动画确定性时间轴与 HyperFrames 学习验证）
- 变更类型：新增（独立实验资产 + 正式知识条目；不修改 main、不覆盖前九阶段资产）
- 涉及条目：`00_Overview/ANIMATION_TIMELINE_PRINCIPLES.md`；`INDEX.md` §33；`GAPS.md` GAP-051~054；`references/HyperFrames/` 六份研究；两个独立实验目录
- 知识来源：HyperFrames 官方 README/docs/SKILL.md（GitHub raw 与 API）；本仓库 `MechanicalGenevaDrive01` 100 PASS 验证报告；本阶段实测
- 变更内容：建立 `evaluate_frame(frame_index, fps, config)` 确定性帧接口（复用外日内瓦槽轮运动学）、14 个机械动画组件元数据、自动 QA 入口、本地自研 frame adapter 与 6 s 验证片；完成 Remotion/HyperFrames 路线对比与采纳建议
- 验证方式：帧接口 17/17 PASS；浏览器 22/22 PASS；组件 10/10 PASS；QA 59 项 57 PASS / 0 FAIL / 2 SKIPPED；144 PNG + MP4 1280×720/24 fps + 8 关键帧联系表；知识库 metadata/links/final tests 回归
- 适用技术版本：Node 22.23.4（原生 CLI，无第三方安装）；Chrome 本地；FFmpeg 9.1；Blender 4.5 未参与本阶段渲染
- 实际项目验证：是（`experiments/MechanicalAnimationTimeline01`、`experiments/HyperFramesSeekableAnimation01`）；HyperFrames 官方 runtime 未安装、未验证
- 决策记录：用户明确选择「不安装第三方依赖」；官方 HyperFrames 的 lint/check/snapshot/render 未运行，报告中保持 SKIPPED
- 分支：`learning/mechanical-animation-timeline-hyperframes-01`
- 功能提交 SHA：`cc09f95a0336dba87977835c6a90c40ecfd81839`（交付前回填）

---

## 2026-12-14（MechanicalScenePlanningLayout01 · 第九阶段机械场景智能规划与空间布局）
- 变更类型：新增（独立实验资产；不修改 main、不修改前八阶段已审核模块）
- 涉及条目：实验资产 `MECH-SPL-001`；索引 `INDEX.md` §32；`GAPS.md` GAP-045~050；不改 30 条领域条目状态
- 知识来源：前八阶段资产注册系统（24 条）+ 第八阶段装配/几何检测模块 + 第九阶段可复现测试与 Blender 回读
- 变更内容：
  - 新增 `experiments/MechanicalScenePlanningLayout01/`：5 份知识文档、3 个 schema、8 个可复用模块、4 组回归测试、2 个综合案例。
  - 需求解析 10 条 / 61 PASS；机构规划 10 案例 / 120 PASS；空间布局 10 案例 / 234 PASS；冲突处理 9 场景 / 52 PASS。
  - 案例 A 旋转→往复由规划器自主选择曲柄滑块；案例 B 搬运—定位—夹紧保留 `workpiece_locating` 的 `UNMET_REQUIREMENT`，状态 INFEASIBLE，不伪造 Locator。
  - Blender 重开回读 CASE_A / CASE_B 各 144 帧；位置误差 8.08e-9 / 1.88e-8 m，角度误差 <1e-5°；6 s / 1280×720 样片。
  - 新增 GAP-045~050：定位/加工/释放资产缺失、无真实网格包络、离散运动检查、评分未工程标定、跨项目未验证、NLU 关键词边界。
- 验证方式：`python .../test_requirement_parser.py`、`test_mechanism_planner.py`、`test_layout_solver.py`、`test_conflict_resolver.py` 全 PASS；`blender -b ... readback_blender.py -- --case CASE_A|CASE_B --frames 144` PASS
- 适用技术版本：Python 3.11+；Blender 4.5；ffmpeg（仅 MP4 合成）；无新增 pip/npm 依赖
- 实际项目验证：否（实验工程；未做动力学、载荷、制造公差、连续碰撞）
- 分支：`learning/mechanical-scene-planning-layout-01`
- 功能提交 SHA：`eb28df0663d5ec49a5def9cc0de0160ba90413fe`
- SHA 回填提交：本日志所在提交之后紧邻的 `docs(stage9)` 提交

---

## 2026-12-14（MechanicalSceneTransferValidation01 · 文档与 Blender 回读证据一致性修正）
- 变更类型：修改（只改文档、回读脚本与证据产物；不改机构、不重建场景、不重渲染）
- 涉及条目：第七阶段实验资产；`scene_planner.py` 的既有扩展记录（不新增框架改动）
- 知识来源：`transfer_profile.py` 生成的 `scene_plan.json` 齿轮参数（主动 12 齿 / 从动 24 齿 / 2:1 / −0.5）与重新打开 `.blend` 的 `matrix_world` 回读
- 变更内容：
  - 把 4 份报告及 INDEX §30 中误写的"12/36 齿轮副"改为"主动 12 齿 / 从动 24 齿，减速 2:1、外啮合反向、运动学比值 −0.5"；第六阶段自身的 12/36 表述保持不变。
  - `scripts/check_transfer_scene.py` 的 `KEY_OBJECTS` 补入 `clamp_yoke`，D01 增加"plan 声明的动画对象必须全部被逐帧读取"的覆盖断言，D12 周期重复检查也纳入该对象；新增 D14 检查其真实位移及与 `clamp_pad` 的逐帧关系。
  - 重读现有 `.blend`：216 帧 × **21 对象**，14 PASS / 0 FAIL；测试套件 45/45（原 44 项复核全 PASS + D14）；测试文件中 B03 的"planner 本身未修改"改为准确描述（仍用第六阶段框架、`scene_planner.py` 已向后兼容扩展、经 SceneProfile 接入、第六阶段回归一致）。
  - 同步更新 `blender_readback.json`、`test_results.txt` 与所有统计数字（20→21、13→14、44→45）。
- 验证方式：`python validation/run_transfer_tests.py --with-readback` → TOTAL 45 PASS 45 / FAIL 0；`python scripts/validate_transfer_scene.py` → spec 5/5、plan 20/23（3 SKIPPED）、runtime 6/6；第六阶段 `python validation/run_scene_tests.py` → TOTAL 55 PASS 54 / FAIL 0 / KNOWN 1、F 9/9
- 适用技术版本：Blender 4.5.10 LTS；未重新渲染，MP4 与接触表未改动
- 实际项目验证：否（教学实验；分支 `learning/scene-transfer-validation-01` 未合并 main）

---

## 2026-12-14（MechanicalSceneTransferValidation01 · 机械场景迁移与自动构建能力验证）
- 变更类型：新增（第七阶段：新机器 + 框架向后兼容扩展；无领域条目状态升级，无 APPROXIMATION/UNVERIFIED 升级）
- 涉及条目：实验资产 `MECH-SAA-001`（场景自动构建系统）的跨场景迁移验证；复用 `MECH-GPR-001`、`MECH-WQR-001`、`MECH-TGL-001`；新增 `GAP-041`，`GAP-040` 保持 OPEN
- 知识来源：机械往复搬运—定位—夹紧单元（24 条资产重扫、3 机构 / 6 连线 / 21 动画对象、216 帧 `matrix_world` 回读、9 s 样片）
- 变更内容：
  - 新增 `experiments/MechanicalSceneTransferValidation01/`：检索脚本、`scene_spec.json`、规划/图/采样/校验脚本、Blender 回读脚本、A–E 测试套件、4 份报告、对象清单与事件表、`.blend`、216 主帧 + 216 特写帧、9 s MP4 与接触表。
  - 新增 4 个场景侧文件：`transfer/whitworth_adapter.py`（调用已有 Whitworth 几何/运动学）、`carriage_model.py`（只消费机制通道的工件模型）、`transfer_profile.py`（布局/相位/对象/相机/不变量/GAP）、`bootstrap.py`（注册入口）。
  - 共用框架增加向后兼容扩展点：`module_adapter.register_adapter`、`scene_planner.register_requirements/SceneProfile/register_scene_profile`、`motion_runtime.register_workpiece_model`、`assembly_graph` 读 `plan["model_nodes"]`、`build_scene.py --bootstrap/--blend-name` 与相机列表来自 plan；schema 允许 profile 专用约束与相机数组。
  - `scene_validator.validate_plan`：三条送料机专用相位规则在窗口缺失时标 SKIPPED（带理由），通用相位顺序检查改为机器无关，新增由 `timeline.phase_invariants` 驱动的 5 条规则求值。
  - `scene_planner._score`：对无 adapter 的资产扣 8 分，避免选到接不进图的减速候选；第六阶段选型不变。
  - 新增 `00_Overview/MECHANICAL_SCENE_MIGRATION_GUIDE.md`；`INDEX.md` 追加第 30 节；`GAPS.md` 更新 GAP-040 并新增 GAP-041。
- 验证方式：资产重扫 fingerprint `0e5a77360f11c49c` 与归档一致；三级校验 spec 5/5、plan 20/23（3 SKIPPED / 0 FAIL）、runtime 6/6；Blender 回读 216 帧 × 21 对象 14 PASS / 0 FAIL（最大位置偏差 0.001 mm；首次遗漏的 clamp_yoke 已补齐）；第六阶段回归 `TOTAL 55: PASS 54 / FAIL 0 / KNOWN 1`、F 组 9/9；样片人工检视（往复、夹紧、卸料、料仓塌落可辨）
- 适用技术版本：Blender 4.5.10 LTS（Workbench）、Python 3.13.14（媒体合成用 Python 3.11 + Pillow 12.0）、ffmpeg；不修改 main，不自动合并
- 实际项目验证：否（教学实验；分支 `learning/scene-transfer-validation-01` 未合并 main，完成后等待审核）

---

## 2026-12-14（MechanicalSceneAutoAssembly01 · 验证结果一致性修正）
- 变更类型：修改（只改验证器与验证产物，不改机构、不改场景、不重渲染）
- 涉及条目：`MECH-SAA-001`（场景自动构建系统）的验证链路；`GAP-036`（仍 OPEN，未关闭）
- 知识来源：`assembly_validation.json` / `test_results.txt` / `blender_readback.json` 三份产物对同一分度角给出矛盾结论后的复现与溯源
- 变更内容：
  - 修正 `reusable/scene_validator.py` 的 `RUN-INDEX-ANGLE`：分度窗计数改为"统计样片触及的窗"（原逻辑丢掉跨出样片 0.01 s 的第 3 个窗，少算一整步 90°）；期望值改为按 planar 角与 +Y yaw 的镜像关系判定符号（原逻辑在消息里硬写负号、判定只看幅值）；新增"最后一个完整窗末端必须正好整数步"的精确断言。
  - `validation/run_scene_tests.py` 把 9 条 runtime 检查打印为 F 组（单独计数、不并入 A–E 的 55 项），并让 F 组 error 也返回非零退出码——此前这 9 条只写进 JSON，失败不会出现在 PASS/FAIL 表里。
  - 重新生成 `assembly_validation.json`、`test_results.txt`；`VALIDATION_REPORT.md` 新增 §7.1 记录冲突根因、三套符号约定、两个验证器的分工与反向对照。
- 验证方式：`python validation/run_scene_tests.py` 重跑（A–E 55 项 PASS 54 / FAIL 0 / KNOWN 1；F 组 9/9）；另用临时探针注入 4 类故障（不转 / 只转 2 步 / 符号翻转 / 转角超量）确认检查仍会 FAIL
- 适用技术版本：Python 3.13.14；未重跑 Blender（回读数据沿用上一轮，192 帧 × 16 对象）
- 实际项目验证：否（教学实验；分支 `learning/scene-auto-assembly-01` 未合并 main）

---

## 2026-12-14（MechanicalSceneAutoAssembly01 · 机械场景自动构建与多机构组合）
- 变更类型：新增（阶段框架 / 资产注册 / 场景规划 / 适配运行时 / 综合案例；第六阶段收口；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-SAA-001`（场景自动构建系统）与综合案例 `MECH-SAA-CASE-001`（间歇送料 + 夹紧）；上游复用 `MECH-GPR-001`、`MECH-GNV-001`、`MECH-CAM-001`、`MECH-TGL-001`；新增知识资产 `MECH-SAA-K1`～`K4`
- 知识来源：本轮 `MechanicalSceneAutoAssembly01` 的三层框架推导、24 条资产注册表、55 项测试、192 帧逐帧回读、8 s 样片、13 条实测排错记录
- 变更内容：
  - 新增 `reusable/asset_registry.py`、`asset_discovery.py`、`asset_registry.json`、`asset_manifest.schema.json`：扫描 `experiments/` 生成 24 条资产（VERIFIED 6 / DERIVED 15 / APPROXIMATION 1 / UNVERIFIED 2），fingerprint `0e5a77360f11c49c`，支持按功能、中英文、输入输出、等级检索，重复扫描确定性一致。
  - 新增 `reusable/scene_spec.schema.json`、`scene_planner.py`、`scene_validator.py`、`schema_check.py`：需求 → 能力 → 资产 → 组合 → 连线 → 时间轴 → 预期运动 → 验证项 → GAP；三级校验 SPEC-/PLAN-/RUN-。
  - 新增 `reusable/module_adapter.py`、`assembly_graph.py`、`motion_runtime.py`、`scene_controller.py`、`coordinate_system.py`：5 个 adapter（只 import 原模块）、端口图拓扑求值、统一时间基逐帧位姿、播放/暂停/继续/重置/定位。
  - 新增 `scenes/intermittent_feeding_machine.json`：综合案例唯一输入（5 条需求 / 8 s / 24 fps / 3 s 周期）。
  - 新增 `scripts/build_scene.py`、`scripts/check_scene.py`：Blender 建场（只写关键帧、不含运动公式）+ 重开 `.blend` 逐帧回读对账。
  - 新增 `validation/run_scene_tests.py` 与 A–E 五组共 55 项测试；`validation/` 下 7 份数据与 2 份报告（VALIDATION_REPORT、KNOWN_LIMITATIONS）。
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`、`README.md`、`examples/minimal_example.py`。
  - 新增 `00_Overview/SCENE_AUTO_ASSEMBLY_GUIDE.md`；`INDEX.md` 追加第 29 节；`GAPS.md` 新增 GAP-036～GAP-040。
  - 交付：`blend/MechanicalSceneAutoAssembly01.blend`（192 帧）、`renders/MechanicalSceneAutoAssembly01_8s.mp4`（1280×720 / 8 s / 24 fps / 画中画特写）、`renders/contact_sheet.png`、`main_0001..0192.png`、`detail_0001..0192.png`。
- 验证方式：自动测试 55 项（PASS 54 / FAIL 0 / KNOWN 1）+ Blender 逐帧回读 192 帧 × 16 对象（位置 0.001 mm、姿态 0.000°）；样片人工检视（分度/推料/夹紧可辨）
- 适用技术版本：Blender 4.5.10 LTS（Workbench）、Python 3.13.16、ffmpeg 9.1；不依赖第三方 Python 包
- 实际项目验证：否（教学实验；分支 `learning/scene-auto-assembly-01` 未合并 main）

---

## 2026-12-14（MechanicalDrivetrainAssembly01 · 完整轴系动力传动组合）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；第五阶段收口；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-DRV-001`；复用 `MECH-UJ-001`（`UJSpec`/`UniversalJoint`/`build_fork`/`build_cross`/`build_tube`/`cross_trunnion_axes`）、`MECH-OLH-001`（`OldhamSpec`/`OldhamCoupling`/`mesh_box`/`mesh_cylinder`）、`MECH-CLB-001`（`ClutchSpec`/`BrakeSpec`/`CombinedDrive`/`clutch_stack_offsets`）
- 知识来源：本轮 `MechanicalDrivetrainAssembly01` 的链路推导、85 项测试、180 帧样片与逐帧回读、相位表与转矩竞争阈值
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/drivetrain_geometry.py`、`drivetrain_motion.py`、`drivetrain_controller.py`、`drivetrain_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_drivetrain_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_drivetrain.py`、`scripts/check_drivetrain.py`、`blend/MechanicalDrivetrainAssembly01.blend`、720×720 / 24 fps / 180 帧 / 7.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 28 节与"当前索引维护分支"、本 CHANGELOG、`GAPS.md`（新增 GAP-035 并补入 P1）。
- 验证方式：`85 PASS, 0 FAIL`；Blender 180 帧逐帧回读 14 项全 PASS（电机 `1.49e-4°`、万向节输出 `1.93e-4°`、离合器输入 `1.93e-4°`、负载 `1.33e-4°`、飞轮与制动盘 `0.0°`、Oldham 盘心 `0.0 mm`、盘自转 `1.93e-4°`、压盘 `1e-6 mm`、摩擦块间隙 `0.0 mm`、十字轴正交残差 `7.6e-8`、锁死帧增量 `5.46e-4°`、静止帧 `0.0°`、打滑 91 帧、三周期 `[0,1,2]`）；解析-数值对照：`T_cap 128.520`、`T_brake 33.696`、`eng* 26.218%`、`t_stop` 0.214 vs 0.216 s、`∫₀^{2π} r dθ = 2π`（`mean(r)=1` 而 `mean(1/r)=1.000244`）
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（刚体运动学链 + 教学级 1-DOF 库仑；无转子动力学、承载、结构、装配验证）
- 分支：`learning/mechanical-drivetrain-assembly-01`；基线 `6620f069e7c2a567c56788a8874b5d9dd25edcbc`
- 本轮修掉的问题：下游三个根对象只写 `Rx(φ)` 覆盖初始 `Rz(α)`（回读 `joint_output 0.633°`、锁死帧增量 0.2417°）→ 改 `(Rz(α)@Rx(φ)).to_quaternion()` 后降到 1.9e-4° 与 5.46e-4°；`alpha_deg` 与 `uj.angle_rad` 两处真源 → `__post_init__` 用 `replace()` 强制同步；电机与叉架包络重叠 8 mm → `motor_stub 0.028→0.065`、`uj` 盒 ±0.020、`mid_shaft` 起点 0.020；`load_never_exceeds_clutch_input` 因纹波滞后一帧 → 改容差式 `load_does_not_run_away_above_input`；首版相机裁掉电机、底座占半屏 → `(-0.010, −0.560, 0.330)` / lens 42；`FRAMES=181` 使末帧落在周期边界凭空多出第 4 周期 → `FRAMES=180`、`DURATION=(FRAMES−1)/FPS`

---

## 2026-12-14（MechanicalClutchBrake01 · 多片摩擦离合器与盘式制动器）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-CLB-001`；复用约定来自 `MECH-UJ-001` / `MECH-OLH-001`；下游 `MechanicalDrivetrainAssembly01`（第五阶段任务 5）
- 知识来源：本轮 `MechanicalClutchBrake01` 的 z 派生与两种平均半径推导、76 项测试、108 帧样片与逐帧回读、场景转矩竞争时间线
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/clutch_geometry.py`、`clutch_torque.py`、`brake_geometry.py`、`brake_torque.py`、`clutch_brake_drive.py`、`clutch_brake_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_clutch_brake_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_clutch_brake.py`、`scripts/check_clutch_brake.py`、`blend/MechanicalClutchBrake01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 27 节、本 CHANGELOG、`GAPS.md`（新增 GAP-034）。
- 验证方式：`76 PASS, 0 FAIL`；Blender 108 帧回读 8 项全 PASS（输入角 `1.5e-5°`、输出角 `1.2e-5°`、压力盘 `1e-6 mm`、摩擦块间隙 `6e-6 mm`、同步帧角增量差 `0.0229°/帧`、静止帧角增量 `0.0°`、打滑 49 帧、片包关闭 24.0 mm）；解析-积分对照：接合 4.48 vs 4.40 ms、制动 12.01 vs 12.00 ms、转角 8.598° vs 8.584°、热量 14.039 J vs 动能 14.062 J
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（理想容量 + 教学级 1-DOF；无摩擦动力学、热衰退、粘滑、压力建立、磨损与夹紧力标定）
- 分支：`learning/mechanical-clutch-brake-01`；基线 `18bb8002c0abe9cb896d488ec6e7f6d988617656`
- 本轮修掉的问题：回读用绝对角判"同步"（161.18° 假误差）与用帧差判"静止"（0.403° 假爬行）→ 改增量口径；片堆对称居中拖走固定背板 → 成员 0 锚定；摩擦块释放方向写反；制动热量积分 0.83% 偏差 → 制动 `dt=10 μs` + 梯形积分；静止后离合器每步推轴 0.286 rad/s → 加静态保持分支；光轴/光盘无可读特征 → 加输入轴径向键与制动盘 6 个螺栓凸台；首版相机使 24 mm 压缩几乎不可见 → 相机 `(0.345, −0.315, 0.190)` / lens 48

---

## 2026-12-14（MechanicalOldhamCoupling01 · Oldham 十字滑块联轴器）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-OLH-001`；复用约定来自 `MECH-UJ-001`；下游 `MechanicalDrivetrainAssembly01`
- 知识来源：本轮 `MechanicalOldhamCoupling01` 两槽约束求交的闭式解、A/B/C 三组偏心对照、48 项测试、108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/oldham_geometry.py`、`oldham_motion.py`、`oldham_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_oldham_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_oldham.py`、`scripts/check_oldham.py`、`blend/MechanicalOldhamCoupling01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 26 节、本 CHANGELOG、`GAPS.md`（新增 GAP-033）。
- 验证方式：`48 PASS, 0 FAIL`；三组偏心（2/5/10 mm）输出比值恒 1，盘心轨迹半径恒为 e/2（误差 0），滑动幅值 = e，峰值滑速 = e·ω，盘心位置周期 = π；Blender 108 帧回读扭转 `1.1e-5°`、盘心/轨道半径/两向滑动 `0.0 mm`、榫—槽共线 `6e-8`、两榫正交 `0.0`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（纯运动学；无摩擦磨损、间隙空程、盘不平衡、扭矩容量）
- 分支：`learning/mechanical-oldham-coupling-01`；基线 `58f9198b9f20568fc58a106881237b4cfb94b1df`
- 本轮修掉的问题：`slide_in_output_slot` 符号与自身"沿 v 投影"的声明差 2e（回读差 20 mm 才暴露）；关键帧四元数写成 `(x,y,z,w)` 导致三个对象 twist 差 180°；C 组 e=10 mm 触发 `R_jaw ≥ e + R_disc` 异常

---

## 2026-12-14（MechanicalDoubleUniversalJoint01 · 双万向节等速补偿）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-DUJ-001`；复用 `MECH-UJ-001`；下游 `MechanicalDrivetrainAssembly01`
- 知识来源：本轮 `MechanicalDoubleUniversalJoint01` 两节串联闭式解、A/B/C 三工况对照、52 项测试、108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/double_universal_geometry.py`、`double_universal_kinematics.py`、`double_universal_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_double_universal_joint_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_double_universal_joint.py`、`scripts/check_double_universal_joint.py`、`blend/MechanicalDoubleUniversalJoint01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 25 节、本 CHANGELOG、`GAPS.md`（新增 GAP-032）。
- 验证方式：`52 PASS, 0 FAIL`；A 组（20°/20°/ψ=0）比值恒 1、偏移恒 −90°（极差 1.8e-15）；B 组（ψ=90°）波动 0.249452；C 组（15°/25°）波动 0.127502；中间轴 0.9397…1.0642；Blender 108 帧回读中间轴 1.8e-5°、输出 1.7e-5°、正交性 1.6e-5°、耳轴方向 0.021°
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（纯运动学；无二次力矩、中间轴弯振、承载）
- 分支：`learning/mechanical-double-universal-joint-01`；基线 `a87f63604341a534a2b7fbf256e40edd556fb0c6`

---
## 2026-12-14（MechanicalUniversalJoint01 · 十字轴万向节）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-UJ-001`；第五阶段入口项；下游 `MechanicalDoubleUniversalJoint01`
- 知识来源：本轮 `MechanicalUniversalJoint01` 相交轴闭式运动学、耳轴相位约束、50 项测试、108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/universal_joint_geometry.py`、`universal_joint_kinematics.py`、`universal_joint_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_universal_joint_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_universal_joint.py`、`scripts/check_universal_joint.py`、`blend/MechanicalUniversalJoint01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 24 节、本 CHANGELOG、`GAPS.md`（新增 GAP-031）。
- 验证方式：`50 PASS, 0 FAIL`；三组夹角 ratio 极值 `cosα`/`secα` 与解析式一致；解析 vs 数值微分差 `1.01e-12`；`∫ratio dθ=2π`；Blender 108 帧回读叉耳方向 `0.0237°`、耳轴正交性 `0.000024°`、比值误差 `0.00044`；最小示例实际输出三组表
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（纯运动学；无二次力矩、承载、摩擦、面级干涉）
- 分支：`learning/mechanical-universal-joint-01`；基线 `342bfbfe6fae0a1b3cbe964bf8516e9ac6ea7a29`

---

## 2026-12-14（MechanicalIndexingAssembly01 · 间歇送料组合）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-INDEX-001`；复用 `MECH-GENEVA-001`、`MECH-CAM-001`；阶段综合任务
- 知识来源：本轮 `MechanicalIndexingAssembly01` 相位控制、四槽 Geneva 台角、3-4-5 凸轮推料、192 帧样片与 9 帧回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/indexing_assembly_geometry.py`、`indexing_assembly_motion.py`、`indexing_assembly_validation.py`、`phase_controller.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_indexing_tests.py`、`indexing_assembly_validation_results.json`、`indexing_assembly_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`blender_readback.json`、`source_metrics.json`。
  - 新增 `scripts/build_indexing.py`、`scripts/check_indexing.py`、`blend/MechanicalIndexingAssembly01.blend`、720×720 / 24 fps / 192 帧 / 8.000 s MP4、6 帧接触表与 9 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 23 节、本 CHANGELOG、`GAPS.md`（新增 GAP-030）。
- 验证方式：`44 PASS, 0 FAIL`；五周期台角 `-450°`；分度期推料杆保持 `0.318 m`；工件推出 `0.490 m` 并下落；Blender 回读台角误差 `5.01e-6°`、推料杆 `1.32e-8 m`、工件 `1.09e-8 m`；最小示例实际 `INDEXING_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（刚性运动学与相位；无接触力、摩擦、节拍精度）
- 分支：`learning/mechanical-indexing-assembly-01`；基线 `b359ecbb232d02f7a705fe76384963c63bd6fb1b`

---

## 2026-12-14（MechanicalToggleLinkage01 · 肘节与过中心锁止）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-TOGGLE-001`；关联 `MECH-WITHWORTH-001`（对照，不复用代码）、`MECH-GENEVA-001`（后续组合）
- 知识来源：本轮 `MechanicalToggleLinkage01` 两圆交点闭式解、虚功位移比、Blender 108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/toggle_geometry.py`、`toggle_motion.py`、`toggle_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_toggle_tests.py`、`toggle_validation_results.json`、`toggle_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_toggle.py`、`scripts/check_blender.py`、`blend/MechanicalToggleLinkage01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 22 节、本 CHANGELOG、`GAPS.md`（新增 GAP-029）。
- 验证方式：`69 PASS, 0 FAIL`；A 组止于死点、B 组 `Jx=+0.008569 m`；Blender 回读最大位置误差 `4.63e-10 m`、角误差 `6.83e-7°`；最小示例实际 `TOGGLE_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（刚性平面运动学与关键帧一致性；未做摩擦、弹性、夹紧力标定）
- 分支：`learning/mechanical-toggle-linkage-01`；基线 `477379e7baf0b77a8e817a31355ece0f54136b5c`

---

## 2026-12-14（MechanicalWhitworthQuickReturn01 · Whitworth 急回机构）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-WITHWORTH-001`；关联 `MECH-SLIDER-CRANK-001`（对照，不复用代码）与 `MECH-GENEVA-001`（间歇运动对照）
- 知识来源：本轮 `MechanicalWhitworthQuickReturn01` 长槽摇杆闭链几何、`sinβ=r/h`、`K=(π+2β)/(π-2β)`、Blender 108 帧样片
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/whitworth_geometry.py`、`whitworth_motion.py`、`whitworth_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_whitworth_tests.py`、`whitworth_validation_results.json`、`whitworth_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_whitworth.py`、`blend/MechanicalWhitworthQuickReturn01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与静帧。
  - 更新 `00_Overview/INDEX.md` 第 21 节、本 CHANGELOG、`GAPS.md`（新增 GAP-028）。
- 验证方式：`70 PASS, 0 FAIL`；A 组 K=2.1784、B 组 K=2.6394；滑块过中心连续；连杆闭合误差 < `1e-12 m`；最小示例实际 `WHITWORTH_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅刚性平面闭链与 Blender 逐帧姿态；未做受力、冲击、惯性、寿命）
- 分支：`learning/mechanical-whitworth-quick-return-01`

---

## 2026-12-14（MechanicalGenevaDrive01 · 外日内瓦槽轮）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-GENEVA-001`；复用关系为任务 5 提供 `index/dwell` 相位；不改其他状态
- 知识来源：本轮 `MechanicalGenevaDrive01` 纯 Python 外日内瓦精确槽线几何、`Δθ=2π/n`、速度比、Blender 108 帧样片
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/geneva_geometry.py`、`geneva_motion.py`、`geneva_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_geneva_tests.py`、`geneva_validation_results.json`、`geneva_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_geneva.py`、`blend/MechanicalGenevaDrive01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与静帧。
  - 更新 `00_Overview/INDEX.md` 第 20 节、本 CHANGELOG、`GAPS.md`（新增 GAP-027）。
- 验证方式：`100 PASS, 0 FAIL`；A 组 4 槽 90° 分度、B 组 6 槽 60° 分度；入口/出口速度比 0；分度积分误差 `5.1e-8 rad`；最小示例实际 `GENEVA_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅理想槽线运动学与 Blender 逐帧姿态；未做接触、间隙、冲击、摩擦、惯性、寿命）
- 分支：`learning/mechanical-geneva-drive-01`

---

## 2026-12-14（MechanicalRatchetPawl01 · 棘轮与棘爪）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-RATCHET-001`；关联 `MECH-CAM-001`（间歇运动对照）与 `MECH-GENEVA-001`（待建）；不改其状态
- 知识来源：本轮 `MechanicalRatchetPawl01` 纯 Python 锯齿棘轮/棘爪教学几何、`δθ=2π/N`、驱动—保持周期、Blender 108 帧样片
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/ratchet_geometry.py`、`ratchet_motion.py`、`ratchet_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_ratchet_tests.py`、`ratchet_validation_results.json`、`ratchet_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_ratchet_pawl.py`、`blend/MechanicalRatchetPawl01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与 5 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 19 节、本 CHANGELOG、`GAPS.md`（新增 GAP-026）。
- 验证方式：`83 PASS, 0 FAIL`；A 组 24 齿 15°/步，B 组 36 齿每次 2 齿 20°/步；Blender 最大轮角误差 `1.58e-6°`；最小示例实际 `RATCHET_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 逐帧姿态；未做接触力、冲击、弹跳、弹簧、寿命）
- 分支：`learning/mechanical-ratchet-pawl-01`

---

## 2026-12-14（MechanicalDifferential01 · 开放式锥齿轮差速器）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-DIFF-001`；复用 `MECH-BEVEL-001` 的锥齿轮几何；关联 `MECH-GEAR-001` 与 `MECH-WORM-001`；不改其状态
- 知识来源：本轮 `MechanicalDifferential01` 纯 Python 45° 节锥差速器教学几何、`ω_L+ω_R=2ω_C`、四工况运动学、Blender 96 帧样片
- 变更内容：
  - 新增 `knowledge/DIFFERENTIAL_PRINCIPLES.md`、`DIFFERENTIAL_GEOMETRY.md`、`DIFFERENTIAL_KINEMATICS.md`。
  - 新增 `reusable/differential_geometry.py`、`differential_motion.py`、`differential_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_differential_tests.py`、`differential_validation_results.json`、`differential_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`、`make_source_metrics.py`。
  - 新增 `scripts/build_differential.py`、`blend/MechanicalDifferential01.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 18 节、本 CHANGELOG、`GAPS.md`（新增 GAP-025）。
- 验证方式：`157 PASS, 0 FAIL`；工况 B `k=-0.5`，壳体 2 圈、左 1 圈、右 3 圈、行星轮相对自转 1 圈；最大残差 `2.73e-5°`；最小示例实际 `DIFFERENTIAL_EXAMPLE_OK`
- 复用关系：`differential_geometry.py` 运行时加载 `MechanicalBevelGear01/reusable/bevel_geometry.py`，复用 `BevelSpec`、`build_bevel_gear`、`build_shaft`、`MeshData`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 关键帧；未做扭矩、摩擦、效率、寿命、NVH）
- 分支：`learning/mechanical-differential-01`

---

## 2026-12-14（MechanicalBevelGear01 · 标准直齿锥齿轮）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-BEVEL-001`；关联 `MECH-GEAR-001`（平行轴齿轮副对照）与 `MECH-WORM-001`（交错轴对照）；不改其状态
- 知识来源：本轮 `MechanicalBevelGear01` 纯 Python 90° 相交轴直齿锥齿轮教学几何、`tanδ=z1/z2`、`R=m/2*sqrt(z1²+z2²)`、Blender A 组 96 帧样片
- 变更内容：
  - 新增 `knowledge/BEVEL_PRINCIPLES.md`、`BEVEL_GEOMETRY.md`、`BEVEL_KINEMATICS.md`。
  - 新增 `reusable/bevel_geometry.py`、`bevel_motion.py`、`bevel_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_bevel_tests.py`、`bevel_validation_results.json`、`bevel_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`、`make_source_metrics.py`。
  - 新增 `scripts/build_bevel_gear.py`、`blend/MechanicalBevelGear01_A.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 17 节、本 CHANGELOG、`GAPS.md`（新增 GAP-024）。
- 验证方式：`108 PASS, 0 FAIL`；A 组 `δ1=26.565°/δ2=63.435°/R=.447214 m/i=2`；B 组 `δ1=δ2=45°/R=.530330 m/i=1`；A 组样片主动 2 圈、从动 -1 圈，最大角度误差 `3.81e-5°`；最小示例实际 `BEVEL_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 关键帧；未做共轭接触、强度、效率、噪声、寿命）
- 分支：`learning/mechanical-bevel-gear-01`

---

## 2026-12-14（MechanicalWormGear01 · 蜗轮蜗杆传动）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-WORM-001`；关联 `MECH-GEAR-001`（平行轴齿轮副对照）与 `MECH-SCREW-001`（螺旋/升角对照）；不改其状态
- 知识来源：本轮 `MechanicalWormGear01` 纯 Python 交错轴蜗杆/蜗轮教学几何、`i=z/starts` 运动学、Blender B 组 96 帧样片；标准蜗轮蜗杆公式
- 变更内容：
  - 新增 `knowledge/WORM_PRINCIPLES.md`、`WORM_GEOMETRY.md`、`WORM_KINEMATICS.md`。
  - 新增 `reusable/worm_geometry.py`、`worm_motion.py`、`worm_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_worm_tests.py`、`worm_validation_results.json`、`worm_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`。
  - 新增 `scripts/build_worm_gear.py`、`blend/MechanicalWormGear01_B.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 16 节、本 CHANGELOG、`GAPS.md`（新增 GAP-023）。
- 验证方式：`88 PASS, 0 FAIL`；A 组 1 头/30 齿/`i=30`/`λ=9.93°`；B 组 2 头/40 齿/`i=20`/`λ=19.15°`；B 组样片蜗杆 4 圈、蜗轮 72°、采样帧角度误差最大 `2.05e-6°`；最小示例实际 `WORM_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 关键帧；未做共轭接触、摩擦、效率、寿命、自锁实验）
- 分支：`learning/mechanical-worm-gear-01`

---

## 2026-12-14（MechanicalScrewDrive01 · 丝杆螺母传动）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-SCREW-001`；关联 `MECH-RACK-001` 的旋转—直线对照；不改其状态
- 知识来源：本轮 `MechanicalScrewDrive01` 纯 Python 螺旋线/梯形带扫掠、理想旋转—直线运动学、Blender B 组 96 帧样片；标准丝杆/多头螺纹公式
- 变更内容：
  - 新增 `knowledge/SCREW_PRINCIPLES.md`、`SCREW_GEOMETRY.md`、`SCREW_KINEMATICS.md`。
  - 新增 `reusable/screw_geometry.py`、`screw_motion.py`、`screw_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_screw_tests.py`、`screw_validation_results.json`、`screw_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`。
  - 新增 `scripts/build_screw_drive.py`、`blend/MechanicalScrewDrive01_B.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 15 节、本 CHANGELOG、`GAPS.md`（新增 GAP-022）。
- 验证方式：`97 PASS, 0 FAIL`；A 组 `p=5 mm, lead=5 mm, λ=4.94°`；B 组 `p=4 mm, starts=4, lead=16 mm, λ=10.38°`；B 组样片 2 圈、螺母行程 `0.032 m`、采样帧位置误差最大 `1.79e-9 m`；最小示例实际 `SCREW_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅刚体运动学/几何与 Blender 关键帧；真实接触/摩擦/效率/寿命/自锁未验证）
- 分支：`learning/mechanical-screw-drive-01`

---

## 2026-12-14（MechanicalChainPolygonRefine01 · 链多边形相位细化）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；不重渲染、不改历史实验）
- 涉及条目：实验资产 `MECH-CHAIN-001` 的细化；关联 GAP-020、GAP-021；不改 30 条领域条目状态
- 知识来源：本轮 `MechanicalChainDrive01` 相位一致多边形位移推导、62 项自动测试与数值积分；旧平均速度 `ChainDrive` 对照
- 变更内容：
  - 新增 `knowledge/POLYGON_REFINEMENT.md`。
  - `reusable/chain_geometry.py` 增加 `polygon_phase`、`polygon_displacement`、`inverse_polygon_displacement`、`PolygonChainPath`、`make_polygon_chain_path`。
  - `reusable/chain_motion.py` 增加 `PolygonChainDrive`、`PolygonChainState`；新增 `chain_motion_average.py` 保留 `AverageSpeedChainDrive` 对照。
  - `reusable/chain_validation.py` 增加 `validate_polygon_chain`；修复追加时被截断的 `validate_chain_pair` 定义。
  - 新增 `validation/run_polygon_tests.py`、`polygon_test_results.txt`、`polygon_refine_results.json`、`POLYGON_REFINE_REPORT.md`、`plot_polygon_phase.py`、`polygon_phase_curves.png`；新增 `examples/polygon_minimal_example.py`。
  - 更新 `README.md`、`reusable/README.md`、`00_Overview/INDEX.md` 第 14.8 节、本 CHANGELOG、`GAPS.md`（新增 GAP-021）。
- 验证方式：`62 PASS, 0 FAIL`；A 组 `N=70,L=0.889 m,C_fit=0.300092 m`；B 组 `N=78,L=1.23825 m,C_fit=0.402230 m`；一圈积分 `0.1904999998 m` 对 `0.1905 m`；有限差分速度误差 `1.18e-8 m/s`；最小示例实际 `POLYGON_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS（本轮未调用 Blender 重渲染）
- 实际项目验证：否（仅代码/运动学验证；未做滚子接触、载荷、磨损、寿命验证）
- 分支：`learning/mechanical-chain-polygon-refine-01`

---

## 2026-12-14（MechanicalChainDrive01 · 链传动实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-CHAIN-001`；关联 `MECH-BELT-001`、`MECH-GEAR-001`、`MECH-PLANET-001`、`MECH-RACK-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalChainDrive01` 纯 Python 节圆/切线路径、整数链节、刚性多边形效应、Blender 工程与 96 帧 B 组样片；标准滚子链公式
- 变更内容：
  - 新增 `knowledge/CHAIN_PRINCIPLES.md`、`CHAIN_GEOMETRY.md`、`CHAIN_KINEMATICS.md`。
  - 新增纯 Python `reusable/chain_geometry.py`、`chain_motion.py`、`chain_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`chain_validation_results.json`、`blender_motion.csv`、`blender_metrics.json` 与可复现测试脚本。
  - 新增 `scripts/build_chain_drive.py`、`scripts/make_chain_stills.py`、`blend/MechanicalChainDrive01_B.blend`、4 s MP4、contact sheet 与关键帧。
  - 更新 `00_Overview/INDEX.md` 第 14 节、本 CHANGELOG、`GAPS.md`（新增 GAP-020）。
- 验证方式：A/B 两组 `54 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；A 组 `N=70`、`L=0.889 m`、`C=0.299576 m`；B 组 `N=78`、`L=1.238250 m`、`C=0.401703 m`；B 组 Blender 96 帧链节位置误差 `1.36e-8 m`、朝向误差 `1.12e-5°`；视频 1080×1080 / 24 fps / 4.000 s
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；滚子接触/张力/摩擦/寿命未验证）
- 分支：`learning/mechanical-chain-drive-01`

---

## 2026-12-14（MechanicalBeltDrive01 · 带传动实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-BELT-001`；关联 `MECH-GEAR-001`、`MECH-PLANET-001`、`MECH-RACK-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalBeltDrive01` 纯 Python 切线/圆弧几何、无滑动运动学、Blender 工程与两条 96 帧样片；标准带传动公式
- 变更内容：
  - 新增 `knowledge/BELT_PRINCIPLES.md`、`BELT_GEOMETRY.md`、`BELT_KINEMATICS.md`。
  - 新增纯 Python `reusable/belt_geometry.py`、`belt_motion.py`、`belt_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`belt_validation_results.json`、开/交叉两组 `blender_motion_*.csv`、`blender_markers_*.json`、`blender_metrics.json` 与可复现测试/分析脚本。
  - 新增 `scripts/build_belt_drive.py`、`scripts/render_belt_drive.py`、`blend/MechanicalBeltDrive01_open.blend`、`blend/MechanicalBeltDrive01_crossed.blend`、两条 4 s MP4、两条 contact sheet 与关键帧。
  - 更新 `00_Overview/INDEX.md` 第 13 节、本 CHANGELOG、`GAPS.md`（新增 GAP-019）。
- 验证方式：A/B 两组 × 开/交叉 `66 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；A 组开口近似带长相对误差 `3.44e-5`；Blender 两条 96 帧样片的带轮角度误差 `5.23e-5°` / `2.61e-5°`，带标记路径误差 `2.94e-8 m` / `2.93e-8 m`；视频 1080×1080 / 24 fps / 4.000 s / 96 帧
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；带体柔性/打滑/张力/摩擦未验证）
- 分支：`learning/mechanical-belt-drive-01`

---

## 2026-12-14（MechanicalPlanetaryGear01 · 行星齿轮实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-PLANET-001`；关联 `MECH-GEAR-001`、`MECH-RACK-001`、`MECH-CAM-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalPlanetaryGear01` 纯 Python 几何、Willis 运动学、Blender 工程与 96 帧样片；标准简单行星排公式
- 变更内容：
  - 新增 `knowledge/PLANETARY_PRINCIPLES.md`、`PLANETARY_GEOMETRY_AND_ASSEMBLY.md`、`PLANETARY_KINEMATICS.md`。
  - 新增纯 Python `reusable/planetary_geometry.py`、`planetary_kinematics.py`、`planetary_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`planetary_validation_results.json`、`blender_motion.csv`、`blender_metrics.json` 与可复现测试/分析脚本。
  - 新增 `scripts/build_planetary_gear.py`、`scripts/render_planetary_gear.py`、`blend/MechanicalPlanetaryGear01.blend`、`renders/MechanicalPlanetaryGear01_4s.mp4`、5 张关键帧与 contact sheet。
  - 更新 `00_Overview/INDEX.md` 第 12 节、本 CHANGELOG、`GAPS.md`（新增 GAP-018，修正 GAP-015 描述）。
- 验证方式：A/B 两组纯 Python 测试 `34 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；Willis 三态残差 0；A/B 组 24 步干涉 `0/0`；Blender 96 帧太阳角度误差 `2.61e-5°`、行星架 `6.53e-6°`、行星轮自转 `1.31e-5°`、行星中心半径 `1.84e-8 m`；视频 1080×1080 / 24 fps / 4.000 s / 96 帧
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；真实接触/载荷/内渐开线未验证）
- 分支：`learning/mechanical-planetary-gear-01`

---

## 2026-12-14（MechanicalTransmissionAPI · 传动模块接口加固）
- 变更类型：修改（接口兼容性 / 方向字段语义；无样片重制）
- 涉及条目：实验资产 `MECH-API-001`；关联 `MECH-GEAR-001`、`MECH-RACK-001`
- 知识来源：对 `gear_motion.py`、`rack_motion.py` 的构造期参数检查与方向边界测试
- 变更内容：
  - `ExternalGearPair` 新增压力角、齿顶高系数、齿根高系数一致性检查；不匹配抛 `ValueError`。
  - `RackPinionPair` 新增压力角、齿顶高系数、齿根高系数一致性检查；模数检查保留。
  - `RackPinionPair.sample()` 用 `displacement_positive_x` / `velocity_positive_x` 替代 `direction_positive_x`。
  - 新增 `experiments/MechanicalTransmissionAPI/` 接口测试与报告；更新两个 reusable README。
  - 更新 `INDEX.md` 第 11 节、本 CHANGELOG、`GAPS.md`（GAP-017 CLOSED）。
- 验证方式：新增接口测试 `22 PASS, 0 FAIL`；既有齿轮测试 `21 PASS, 0 FAIL`；既有齿条测试 `23 PASS, 0 FAIL`；不重新渲染
- 适用技术版本：Python 3.13.16
- 实际项目验证：否（仅接口/参数验证）

---

## 2026-12-14（MechanicalSpatialAssembly01 · 复杂机械场景空间结构与自动装配系统 · 第八阶段）
- 变更类型：新增（装配知识 / 两类可复用模块 / 综合装配场景 / 验证报告；未改 30 条领域条目状态）
- 涉及条目：实验知识资产 `MECH-ASP-K1~K5`；关联 `MECH-GEAR-001`、`MECH-CAM-001`、曲柄滑块既有实验资产、第六/七阶段场景框架，但不改其状态
- 知识来源：本轮 `MechanicalSpatialAssembly01` 装配层级、米制坐标、六类约束语义、AABB/OBB/三角面分级检测；知识标记 VERIFIED / DERIVED / APPROXIMATION / UNVERIFIED
- 变更内容：
  - 新增 `knowledge/ASSEMBLY_KNOWLEDGE.md`、`COORDINATE_SYSTEM_GUIDE.md`、`JOINT_CONSTRAINT_GUIDE.md`、`SPATIAL_VALIDATION_GUIDE.md`、`MECHANICAL_ASSEMBLY_GUIDE.md`、`assembly_schema.json`。
  - 新增 `reusable/assembly_structure/`：`assembly_tree.py`、`transform.py`、`datum.py`、`joint.py`、`assembly_solver.py`、`assembly_schema.json`、`test_assembly_structure.py`、最小示例与 README。
  - 新增 `reusable/spatial_validation/`：`collision_detection.py`、`clearance_check.py`、`spatial_validator.py`、README；修复退化三角面顶点距离除零边界。
  - 新增 `scenes/assembly_scene.json`、`scripts/build_assembly.py`、`scripts/build_blender_assembly.py`、`scripts/readback_blender.py`、`scripts/run_scene_spatial_validation.py`、`scripts/import_stage07_assembly.py`。
  - 新增综合装配场景：16 Part / 6 SubAssembly / 14 Joint；复用齿轮副、曲柄滑块、凸轮机构模块；192 帧驱动，零求解违规。
  - 新增 `blend/MechanicalSpatialAssembly01.blend`、`renders/main_0001/0048/0096/0144/0192.png` 关键帧与 `renders/MechanicalSpatialAssembly01.mp4`（1280×720 / 24 fps / 8 s；全 192 帧可由构建脚本重渲染）。
  - 新增验证数据 `assembly.json`、`poses.json`、`assembly_validation.json`、`collision_test_results.json`、`scene_collision_results.json`、`blender_readback.json`、`stage07_assembly_import.json` 与三份验证报告。
  - 更新 `00_Overview/INDEX.md` 第 31 节、本 CHANGELOG、`GAPS.md`（新增 GAP-042、GAP-043）。
- 验证方式：装配结构 51 PASS / 0 FAIL；空间六类测试 6 PASS / 0 FAIL；回读 192 帧 × 16 Part，最大位置误差 8.26e-09 m、最大相对姿态误差 9.66e-06°；场景 2112 次 pair-check，非预期精确碰撞 0、齿轮副精确碰撞 0；第七阶段导入 41 Part / 29 Joint，重建误差 0.0 m
- 适用技术版本：Python 3.13；Blender 4.5.10 LTS；ffmpeg 9.1
- 实际项目验证：否（运动学、几何与结构回读；未做真实公差链、接触力、动力学与装配工艺）
- 分支：`learning/mechanical-spatial-assembly-01`
- 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`

---

## 2026-12-14（MechanicalSpatialAssembly01 · 补充修正：实体包含检测与真实 OBB）
- 变更类型：修正（空间验证模块 / 测试 / 报告；不改装配结构、场景、样片与其他条目状态）
- 涉及条目：实验资产 `MECH-ASP-K4`；不改 `MECH-ASP-K1~K3/K5`
- 变更内容：
  - `collision_detection.py`：OBB 改由局部包围盒 + 真实世界旋转构造（`from_local_aabb` / `apply_transform`），不再把世界 AABB 当 OBB；`Mesh` 保留局部顶点、局部 AABB 与 transform；新增封闭流形拓扑检查、三射线点在体判定与 `analyze_containment()`；同 t 交点去重避免穿过棱边时奇偶翻转。
  - `spatial_validator.py`：结果新增 `surface_intersection` / `containment` / `collision_type` / `safe_by_obb`；完全包含判为 `collision`，开放或非流形网格判为 `unknown`，真实 OBB 分离可排除 AABB 假阳性。
  - `run_scene_spatial_validation.py`：从 `matrix_world` 适配器保留局部网格与真实旋转；摘要新增表面/部分体积/包含/UNKNOWN/OBB 排除统计。
  - `run_collision_tests.py`：保留原 T1–T6，新增 T7–T15；JSON 中两组独立统计。
  - 文档更新：`SPATIAL_VALIDATION_GUIDE.md`、`SPATIAL_VALIDATION_REPORT.md`、`AUTOMATION_CAPABILITY_REPORT.md`、模块 README、`INDEX.md` 第 31 节、本 CHANGELOG、`GAPS.md`（新增 GAP-044）。
- 验证方式：装配结构 51 PASS / 0 FAIL；原空间测试 6 PASS / 0 FAIL；新增 T7–T15 9 PASS / 0 FAIL；场景 192 帧 × 11 对 = 2112 次 pair-check 重跑，非预期精确碰撞 0、齿轮副碰撞 0、实体包含 0、UNKNOWN 0；`blender_readback.json` 复跑 SHA256 不变，`all_pass=true`。
- 适用技术版本：Python 3.13；Blender 4.5.10 LTS
- 实际项目验证：否（几何与回读；未做连续扫掠体、复杂拓扑体积积分、动力学）
- 分支：`learning/mechanical-spatial-assembly-01`
- 修正提交 SHA：`cc09f95a0336dba87977835c6a90c40ecfd81839`

---

## 2026-12-14（MechanicalRackPinion01 · 齿轮齿条实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-RACK-001`；关联 `MECH-GEAR-001`、`MECH-CAM-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalRackPinion01` 纯 Python 几何、Blender 工程与 96 帧样片；标准齿轮齿条公式
- 变更内容：
  - 新增 `knowledge/RACK_PINION_PRINCIPLES.md`、`RACK_GEOMETRY.md`、`RACK_KINEMATICS.md`。
  - 新增纯 Python `reusable/rack_geometry.py`、`rack_motion.py`、`rack_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`rack_validation_results.json`、`blender_motion.csv` 与可复现测试脚本。
  - 新增 `scripts/build_rack_pinion.py`、`scripts/render_rack_pinion.py`、`blend/MechanicalRackPinion01.blend`、`renders/MechanicalRackPinion01_4s.mp4`、5 张关键帧与 contact sheet。
  - 更新 `00_Overview/INDEX.md` 第 10 节、本 CHANGELOG、`GAPS.md`（GAP-016）。
- 验证方式：A/B/C 三组纯 Python 测试 `23 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；Blender 96 帧实测齿轮转角误差 3.286e−6°、齿条位移误差 1.370e−8 m；视频 1280×720 / 24 fps / 4.000 s / 96 帧
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；真实接触/导轨/负载未验证）









---

## 2026-12-17（Stage 27 · 峡谷、河流与地表材质基础 TERR-04～06 + TASK-A/B/C，独立审核通过 / 正式归档完成）
- 变更类型：新增（新分支 `learning/terrain-foundation-02`，从 Stage 26 正式归档 HEAD `bb775ff7ad267064d7d2550829d5de1f02264aad` 创建；未修改 main；未修改/覆盖 Stage 23～26 归档成果；无 30 条领域条目状态升级）
- 涉及条目/实验资产：`TerrainFoundation02`、TERR-04、TERR-05、TERR-06、TASK-A（真实 DEM 采样）、TASK-B（网格进阶）、TASK-C（跨模块组合）；不占 30 条计数
- 知识来源：本轮程序化地形/水系/材质模块与测试；Open-Meteo Elevation API（Copernicus DEM GLO-90 / COP-DEM GLO-90）Mount Rainier 小区域采样；Stage 25/26 原通用模块只读复用
- 变更内容：
  - 新增 TERR-04/05/06 知识文档、课程导读、`TERR_0X/README.md`、`README.md`、`CONVENTIONS.md`、`TERRAIN_TOTAL_INDEX.md`、`GENERIC_MODULES_EXTENSION.md`、`GAPS/STAGE27_GAPS.md`。
  - 新增核心模块 `canyon_cliff.js`、`water_system.js`、`surface_material.js`、`dem_adapter.js`、`mesh_advanced.js`、`src/generic/terrain27_cross_modules.js` 与参数源 `config/terrain_params.js`。
  - 新增真实 DEM 采样 `data/real_dem_mount_rainier.json` / `.asc` 与抓取/适配管线；新增 Three.js 场景 `src/scenes/terrain27.html`、`terrain27_scene.js`、`dem_data.js`；Blender 资产 `assets/TERRAIN02_stage27_library.blend`（18/18 对象 ok、重开验证通过）与 `assets/stage27_assets.json`。
  - 新增 9 套件自动化测试与机器可读报告 `validation/stage27_mesh_metrics.json`、`stage27_blender_report.json`、`browser_qa_report.json`、`terr03_perf_sync.json`、`terr0X_tests.json`、`dem_tests.json`、`mesh_advanced_tests.json`、`generic_regression.json`、`cross_module_tests.json`、`stage27_test_summary.json`；12 张截图 `renders/views/stage27_*.png`。
  - 新增 `reports/STAGE27_REPORT.md`、`STAGE27_TEST_REPORT.md`、`TASK_A_REAL_DEM_REPORT.md`、`TASK_B_MESH_ADVANCED_REPORT.md`、`TASK_C_CROSS_MODULE_REPORT.md`、`evidence/EVIDENCE_INDEX.md`。
  - 更新根 `README.md`、`00_Overview/INDEX.md` 第 47 节、本 CHANGELOG、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`GAPS.md`、`ALIASES.md`、`aliases.json`。
- 验证方式：Node 测试 TERR-04 10/10、TERR-05 10/10、TERR-06 10/10、DEM 19/19、网格进阶 9/9、GEN-TER 回归 6/6、跨模块 6/6、浏览器 QA 11/11、文档 11/11 → 9/9 套件 92/92 PASS；Blender 4.5.10 LTS 18/18 对象 ok（28933 顶点/54976 三角形，winding_negative_total=0，10 材质含 Principled BSDF，重开验证 true）；TERR-03 §7 性能与 `validation/terr03_perf_sync.json` 一致（DOC-11）。
- **DEM-XY-01 独立审核修正（2026-12-17）**：真实 DEM 局部米制网格由统一平均 `cell_size_m=233.3 m` 改为 X/Y 独立 `dx=190.332348 m`、`dy=276.35 m` 非等距网格（`x(i)=i*dx, y(j)=j*dy, z=原始高程`；物理范围 3045.3176×4421.6 m，Y/X≈1.451934；`cell_size_m=null`、`non_uniform_grid=true`），新增 `gridSpacingMeters`/`buildNonUniformDemMesh`/`nonUniformGeometryReport` 与 DEM-10～19 测试（X/Y 间距、非平均、首末范围、拓扑、法线、高程不变、几何报告、非法输入、原始数据/Stage 26 哈希不变），更新 Blender `dem_spacing_check`、Three.js WEB-05、`validation/dem_nonuniform_geometry_report.json` 与 `reports/DEM_X_Y_SPACING_INVESTIGATION.md`；保留修正前快照与旧报告副本；GAP-183/189 保持 OPEN；真实性仍 GEOMETRY_VALIDATED；未归档，等待再次独立审核。
- 状态与边界：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档前审核基线 HEAD `c92749bbccf69908a203692b51ff462eae37dca1`；归档仅同步状态/文档/索引/审计证据，不重新开发、不修改技术内容与测试证据）；真实性等级保持 `GEOMETRY_VALIDATED`（真实 DEM 仅采样/可视化管线验证，不代表测绘/工程精度；河流/湖泊/海岸/材质为教学表达）；GAP-182～190 全部保持 OPEN，GAP-163/177/181 等历史 GAP 保持 OPEN；实现提交 `089e093955785af521471d6a1cc8318fd28507c6`，DEM-XY-01 修正提交 `5d88328115614d081682db2452724bd7885617aa`，内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`（技术内容与资产自此冻结），前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90`（仅文档）；归档提交 SHA 与最终分支 HEAD 由交付报告记录（不在提交自身文件中自引用）。
- 正式归档（2026-12-17）：Stage 27 已通过独立技术审核，归档前状态 `开发完成，等待独立审核` → 归档后 **`独立审核通过，正式归档完成`**；新增归档报告 `experiments/TerrainFoundation02/reports/STAGE27_ARCHIVE_REPORT.md` 与独立一致性审计 `validation/archive_consistency_report.json`（`tests/check_stage27_archive.mjs`）；技术结果保留引用 9/9 套件 92/92 PASS、Blender 18/18 对象、Three.js 11/11、DEM-XY-01 非等距几何证据；归档相对归档前审核基线零技术文件变更；不关闭任何 GAP，`main` 与 Stage 23～26 保持未修改，不启动 Stage 28。

---

## Stage 27 地形里程碑（2026-12-17，独立审核通过 / 正式归档完成）

| 日期 | 版本标记 | 内容 | 标记 |
|---|---|---|---|
| 2026-12-17 | V2.5 | **TERRAIN-FOUNDATION-02 Stage 27（TERR-04～06 + TASK-A/B/C）独立审核通过 / 正式归档完成**（归档日期 2026-12-17；`learning/terrain-foundation-02`，归档前审核基线 `c92749bbccf69908a203692b51ff462eae37dca1`，基线 `bb775ff7ad267064d7d2550829d5de1f02264aad`，实验目录 `experiments/TerrainFoundation02/`）：三门课程知识文档/课程导读/核心模块/Blender/Three.js 验证；TASK-A 真实 DEM（Copernicus GLO-90 / Open-Meteo，17×17 Mount Rainier 采样，289v/512t；DEM-XY-01 修正为非等距 dx=190.332348 m、dy=276.35 m、范围 3045.3176×4421.6 m）；TASK-B 网格进阶（法线失配 3→0、约束 TIN 64/64、红绿细分 3840→4160t、独立崖面接缝误差 0）；TASK-C 跨模块组合（3 模块/85 构件/2 关系、道路–地形间隙 0 m）；9 套件 92/92 PASS；Blender 18/18 ok；Three.js 11/11 + 12 截图；真实性 **GEOMETRY_VALIDATED**；GAP-182～190 全部 OPEN；`main` 未修改、Stage 23～26 未修改/覆盖；**正式归档完成，未启动 Stage 28**；实现提交 `089e093955785af521471d6a1cc8318fd28507c6`、DEM-XY-01 修正提交 `5d88328115614d081682db2452724bd7885617aa`、内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`、前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90` 已记录；归档提交 SHA 与最终分支 HEAD 由交付报告记录（详见 `experiments/TerrainFoundation02/reports/STAGE27_REPORT.md`、`STAGE27_ARCHIVE_REPORT.md` 与 `validation/archive_consistency_report.json`） | Stage 27 TERRAIN-FOUNDATION-02 |

## Stage 28 地貌侵蚀与沉积研究里程碑（2026-12-17，研究/课程设计第一阶段，等待独立审核）

| 日期 | 版本标记 | 内容 | 标记 |
|---|---|---|---|
| 2026-12-17 | V2.6 | **TERRAIN-FOUNDATION-03 Stage 28 地貌侵蚀与沉积第一阶段：研究/课程设计完成，未写核心代码，未正式归档，等待独立审核**（`learning/terrain-foundation-03`，基线 `4de651edad276a6929c2a1520d9ae227efaaef53`，实验目录 `experiments/TerrainFoundation03/`）：六大知识模块（A 基本原理/高度场守恒、B 水力侵蚀与河流地貌、C 重力侵蚀与坡面运动、D 风力侵蚀与沉积、E 冰川与海岸侵蚀、F 三维表现）调研完成；成熟工具/GitHub 调研 14 项（Blender、Houdini HeightField、Gaea、World Machine、Landlab、Fastscape、Badlands、Three.js + BlenderGIS、WhiteboxTools、RichDEM、AeoLiS、iSOSIA、GOSPL；含官方/GitHub、许可证、维护、算法路线、DEM/动态/导出/Blender/Three.js/Remotion 集成与建议结论）；算法研究 7 种必需（Hydraulic、Thermal、Stream Power、Sediment Transport、Aeolian、Slope Failure、Glacial）+ Flow Routing/Coastal 补充，区分物理过程/经验模型/艺术近似；课程体系五层 + 7 门课程 ERO-01～07（每门 10 项要素）与建议后续 Stage 29～35；真实性 **R0_RESEARCH**（无新增模拟代码/Blender/Three.js 技术资产/物理验证；不提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）；**新增 GAP-191～200 全部 OPEN**，GAP-182～190 及历史 GAP 全部保持 OPEN；未修改 `main`、未修改/覆盖 Stage 23～27 归档成果、未写侵蚀引擎/Demo、未混入植被/道路/隧道工程耦合；文档一致性检查 `tests/check_stage28_docs.mjs` → `validation/stage28_docs_check.json`（文档检查不冒充技术测试）；详见 `experiments/TerrainFoundation03/README.md`、`STAGE28_RESEARCH.md`、`STAGE28_TOOLS.md`、`STAGE28_ALGORITHMS.md`、`STAGE28_CURRICULUM.md`、`STAGE28_ROADMAP.md`、`GAPS/STAGE28_GAP.md` 与 `TERRAIN_TOTAL_INDEX.md` | Stage 28 TERRAIN-FOUNDATION-03 |
| 2026-12-17 | V2.7 | **TERRAIN-FOUNDATION-03 Stage 28 独立审核定点修正（TASK-01～05）：文档/引用/数值修正完成，仍待独立复审，未正式归档**：修正 `STAGE28_ALGORITHMS.md` 水力侵蚀水连续/悬移质质量/Exner 方程与变量/单位/源汇，补全粒子容量公式与 Meyer-Peter–Müller 无量纲—有量纲转换，核对 SPL/Bagnold/无限斜坡/Glen-SIA/CERC/一线模型公式与边界；区分图形学 Thermal Relaxation、地貌学热侵蚀/冻土融化与坡面重力再分配，ERO-03 更名为“坡面重力再分配与休止角松弛”；新增 `STAGE28_REFERENCES.md`（R-01～R-18：名称/作者/年份/DOI 或核验链接/支持公式/适用范围/算法章节关联）；修正 `STAGE28_RESEARCH.md` 非等距网格单格面积为由错误近似值改为 52,598.3443698 m²，并统一全网格面积 13,465,176.1586688 m² 与体积/质量口径；新增 C-17/C-18 引用与公式结构检查，文档/引用检查 18/18 PASS（仅结构一致性，不冒充物理验证）；GAP-191～200 与历史 GAP 全部保持 OPEN，未修改 `main`、Stage 26/27 归档目录，未写引擎/Demo、未启动 Stage 29；详见 `experiments/TerrainFoundation03/README.md`、`STAGE28_REFERENCES.md` 与 `validation/stage28_docs_check.json` | Stage 28 TERRAIN-FOUNDATION-03 |

---

## 2026-12-19（Stage 33 · ERO-05 · V12 独立解析验证与 M6 动态可视化）

- 变更类型：新增（V12 拆分验证 / M6 真实数据可视化原型 / 全量回归 / 索引同步；不改历史 GAP 状态，不升级物理真实性等级）
- 涉及条目：实验资产 `TerrainFoundation08`、ERO-05；不占 30 条领域条目计数，不改 Stage26～32 归档成果
- 分支：`learning/terrain-foundation-08-v12-m6-01`；基线 `477705e24b87fd6eef09f21bd747b78296cb7493`；实现提交 `ec1a04d`
- 变更内容：
  - 新增 `src/physics/bueler.mjs` 与 `tests/v12_bueler_similarity.mjs`：实现 Bueler et al. 2005 Result 2 一维等温 SIA 相似解，完成 32/32 PASS 的初值、单位、误差范数、冰缘、体积、三网格与非法参数验证。`V12-BUELER-1D=PASS`。
  - 新增 `STAGE33_V12_BUELER_VALIDATION.md` 与 `STAGE33_V12_CISM_RESEARCH.md`：量化冰缘钉扎误差主导；CISM 官方仓库/版本/许可/技术栈调研完成，明确 `V12-CISM=NOT_RUN`。原始 V12 占位保持 NOT_RUN，不冒充整体 PASS。
  - 新增 `visualization/schema/VISUALIZATION_SCHEMA.json`、`exporters/export_visualization.mjs`、`blender/import_glacier.py`、`viewer/{index.html,app.js,vendor/three.module.js}` 与 `configs/example_m6_demo.json`：60 帧真实求解器数据驱动 Three.js 动态场景，含播放/时间轴/倍速/通道/相机/HUD；Blender 数据接口交付但未运行 Blender。
  - 新增 `STAGE33_VISUALIZATION_DATA_CONTRACT.md` 与 `STAGE33_M6_VISUALIZATION.md`：13 通道、PHYSICS/CONCEPTUAL_LEDGER、cell/face 布局、插值标记、显示归一化与禁止表述写入契约。
  - 更新 `tests/run_all.mjs`：注册 V12 与 M6 五组测试；新增独立浏览器烟测 `tests/m6_viewer_smoke.mjs`。
  - 更新 `00_Overview/AGENT_USAGE.md`、`00_Overview/INDEX.md`、本 CHANGELOG 与 TerrainFoundation08 的 README/测试报告/GAP/数据契约。
- 验证方式：全量 `node tests/run_all.mjs` **49 项 = 47 PASS / 0 FAIL / 0 PARTIAL / 2 NOT_RUN**（原始 V12 占位与 V12-CISM NOT_RUN）；M6 数据层 29/29 PASS；浏览器烟测 20/20 PASS；M1/full 双跑 `deterministic=true`，M6 载荷两次生成 SHA 同为 `7ce9270cc88ede7c6ff5097f1360bf45b95bfd38a4df950d8624267eda4e8ef0`。
- 证据：`outputs/visualization/viewer_evidence/` 含 3 张帧截图、3 张画布截图、30 帧源图与 `m6_demo_frame_step.mp4`（帧步进合成，非实时录屏、非成片）、`m6_viewer_smoke.json/.md`。
- 适用技术版本：Node 22.23.4；Three.js 0.160.1（本地 vendored）；Chrome/Edge + ffmpeg 9.1（烟测/合成）；Bueler 2005 解析相似解。
- 实际项目验证：否（解析相似解对照 + 教学数据可视化；未做真实冰川数据标定、CISM 独立模型运行、Blender 实渲染或正式成片 QC）。
- 状态与边界：真实性保持 **P2_TEACHING_APPROXIMATION**；未标记 `PHYSICS_VALIDATED`；所有历史 GAP 保持 OPEN，无关闭/合并/重编号；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改；未启动 Stage34，未归档 Stage33；提交后停止等待独立审核。

---

## 2026-12-19（Stage 33 · ERO-05 · V12 + M6 独立审核后定点修复 FIX-01）

- 变更类型：定点修复（M6 数据契约、严格导出校验、Blender 网格/元数据、文档状态一致性；不改 M1–M5 求解器核心与 V12 数值结果）
- 分支：`learning/terrain-foundation-08-v12-m6-fix01`；审核基线 `9591f0604ea81089883387b13ad6b96d80e731b0`；实验目录 `experiments/TerrainFoundation08/`
- 变更内容：
  - Schema `layout` 补全 `cell/face/scalar/categories`、`truth` 补全三种标签；新增本地锁定验证器 `stage33-jsonschema-lite-v1`，按 schema 解释执行正/负向验证，不再把“解析 JSON 成功”当验证通过。
  - 导出器移除 `diag()` 静默补零；物理模块开启时缺失/长度错/NaN/Inf 一律拒绝；模块关闭时只允许显式 `contract-zero:*` 零值，并逐帧记录 `channel_sources` 与 `source_step`。
  - 新增逐帧严格校验：`s=z_b+H`、`delta_z_b=z_b-initial_bed`、面布局 n+1、账本非负、物理时间严格递增、动画时间映射、frame_index 连续、唯一末帧、插值帧标记。
  - Blender 接口修复基底前后两排与冰体四排逐帧同步、拓扑一致检查、1 BU=1 m、显式 FPS/fps_base 映射、逐帧 JSON 元数据与文本块；Blender 本体未安装，实际导入 NOT_RUN。
  - 新增 `STAGE33_FIX01_REPORT.md`；更新 README、测试报告、GAP、M6/数据契约文档、全局 INDEX/AGENT_USAGE/CHANGELOG。
- 验证方式：全量 `node tests/run_all.mjs` **55 项 = 52 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**（NOT_RUN：原始 V12 占位、V12-CISM、Blender 实际导入）；M6 专项 8 组 PASS；Blender 静态/数据 2 组 PASS；浏览器烟测 20/20 PASS；M6 载荷两次生成 SHA 同为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 状态与边界：V12-BUELER-1D 仍 32/32 PASS，V12-CISM 与原始 V12 仍 NOT_RUN；真实性保持 **P2_TEACHING_APPROXIMATION**；未关闭/合并/重编号任何历史 GAP；未启动 Stage34，未归档 Stage33；提交后停止等待独立审核。

## 2026-12-19（Stage 33 · ERO-05 · M6 双端数据校验闭环 FIX-02）

- 变更类型：定点修复（JS/Python 双端校验一致性、通道身份唯一源、共享 fixture 与负向测试；不改 M1–M5 求解器核心与 V12 数值结果）
- 分支：`learning/terrain-foundation-08-v12-m6-fix02`；审核基线 `c57909f9afbdaeff5ed60100037b257bd7f6dd14`；实验目录 `experiments/TerrainFoundation08/`
- 变更内容：
  - 新增唯一通道身份源 `visualization/schema/CHANNEL_IDENTITY.json` 与 `channel_identity.mjs`；Schema 增加 `uniqueItemProperties:["name"]` 与 `x-semantic:"stage33-m6-channels-v1"`，验证器实际解释执行；exporter 不再重复定义通道身份。
  - Blender Python `validate_payload()` 重写：全通道有限数值/类型拒绝、非负账本、`delta_z_b`/`s` 不变量、n 与 n+1 布局、时间映射、来源枚举、零值契约与插值显示标记，错误结构化且不崩溃。
  - 新增 `tests/fixtures/m6_validation/`（6 类共享样本）、`tests/m6_dual_validation.mjs`（21 类双端负向 + 3 组正向 + 6 组 fixture 一致性）并注册到 `run_all.mjs`。
  - 同步 `STAGE33_FIX02_REPORT.md`、测试报告、GAP §13、可视化数据契约 §4.2、README、全局 INDEX/AGENT_USAGE。
- 验证方式：全量 `node tests/run_all.mjs` **58 项 = 55 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**（NOT_RUN：原始 V12 占位、V12-CISM、Blender 实际导入）；M6 专项 8 组 PASS；Blender 静态/数据 2 组 PASS + 1 组 NOT_RUN；双端校验 3 组 PASS；浏览器烟测 20/20 PASS。M6 载荷 SHA 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 状态与边界：V12-BUELER-1D 仍 32/32 PASS，V12-CISM 与原始 V12 仍 NOT_RUN；Blender 本体未安装，实际导入 NOT_RUN；真实性保持 **P2_TEACHING_APPROXIMATION**；未关闭/合并/重编号任何历史 GAP；未启动 Stage34，未归档 Stage33；提交后停止等待独立审核。

## 2026-12-19（Stage 33 · ERO-05 · M6 双端验证器最终加固 FIX-03-FINAL）

- 变更类型：最终定点加固（Python 异常安全、逐通道来源策略、载荷级时间元数据；不改 M1–M5 求解器核心与 V12 数值结果）
- 分支：`learning/terrain-foundation-08-v12-m6-fix03-final`；FIX-02 基线 `c12f065d95d3181ae119a0f3bb7cadff3de89b0f`；实验目录 `experiments/TerrainFoundation08/`
- 审核问题与根因：Python 对畸形通道名/末帧未做类型防御；FIX-02 来源策略依赖全局白名单叠加，未与通道身份严格绑定；载荷级时间元数据为“存在才比较”；新增边界样本缺少双端共享证据；文件读取/JSON 解码错误以 traceback 暴露。
- 变更内容：
  - `CHANNEL_IDENTITY.json` 为 13 通道逐一定义 `allowed_source_policies`；`channel_identity.mjs`、`schema_validator.mjs`、`export_visualization.mjs` 与 Blender Python 均从唯一身份文件读取，禁止第二套策略；`data_channels` 只保留身份字段投影。
  - `import_glacier.py` 加固通道名/帧/网格/模块/时间/末帧类型防御与 bool 排除；文件入口以结构化 `INPUT_ERROR` 返回，不冒充物理校验通过。
  - JS/Python 均强制六项时间元数据、统一映射容差与逐帧索引/布尔类型校验；`V_deposit` 四类整体遵守来源与零值契约。
  - 从真实 M6 载荷复制新增 13 类共享负向 fixture（原 6 类保留）；新增 32 类畸形结构/类型边界与 2 类输入错误测试。同步 `STAGE33_FIX03_REPORT.md`、测试报告、数据契约 §4.3、GAP §14、实验 README、全局 INDEX/AGENT_USAGE/CHANGELOG。
- 验证方式：`node tests/m6_visualization.mjs` 9 组 PASS；`node tests/blender_static.mjs` 2 组 PASS + `BLENDER-IMPORT` NOT_RUN；`node tests/m6_dual_validation.mjs` 5 组 PASS（19 类共享 fixture、21 类原负向、32 类畸形边界、3 组正向、2 类输入错误）；`node tests/m6_viewer_smoke.mjs` 20/20 PASS；全量 `node tests/run_all.mjs` **61 项 = 58 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。M6 载荷 SHA 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 状态与边界：V12-BUELER-1D 仍 32/32 PASS，V12-CISM 与原始 V12 仍 NOT_RUN；Blender 本体未安装，实际导入/Cycles 未运行；真实性保持 **P2_TEACHING_APPROXIMATION**；未关闭/合并/重编号任何历史 GAP；未启动 Stage34，未归档 Stage33；不声称所有验证器缺口彻底消失；提交后停止等待独立审核。

## 2026-12-19（Stage 33 · ERO-05 · M6 Python/JS Schema 契约一致性收尾 FIX-04-FINAL）

- 变更类型：最终定点修复（Python 与 Schema 规则对齐、超大整数异常安全、通道布局唯一事实源；不改 M1–M5 求解器核心与 V12 数值结果）
- 分支：`learning/terrain-foundation-08-v12-m6-fix04-final`；FIX-03 基线 `569e25e420280a3c14376956db069eaedf9acd87`；实验目录 `experiments/TerrainFoundation08/`
- 审核问题与根因：`validate_payload()` 未逐项覆盖 Schema 全部必需字段/类型/范围/额外字段（漏 dt_ice/dt_ero、interpretation、vertical_exaggeration 与 additionalProperties）；`math.isfinite()` 对超大整数抛 OverflowError；Python 与 JS 各自硬编码 cell/face/scalar 通道布局，与身份文件存在漂移风险。
- 变更内容：
  - Python `validate_payload()` 逐项对齐 `VISUALIZATION_SCHEMA.json` 实际规则；`_finite()` 排除 bool/NaN/±Infinity/非数字并捕获 OverflowError/TypeError/ValueError，完整载荷不抛未处理异常。
  - `CHANNEL_IDENTITY.json` 新增 `layout_contract` 与逐通道 `layout`/`minimum`；JS/Python 改从身份文件派生 cell/face/scalar/categories 布局，移除硬编码通道分类；`V_ice` 保持 Schema 独立字段；`x-semantic` 新增布局契约版本并真正解释执行。
  - 从真实载荷复制新增 12 类共享负向 fixture + 9 类数值边界 + 7 类布局/来源边界测试；同步 `STAGE33_FIX04_REPORT.md`、测试报告、数据契约 §4.4、GAP §15、实验 README、全局 INDEX/AGENT_USAGE/CHANGELOG。
- 验证方式：`node tests/m6_visualization.mjs` 9 组 PASS；`node tests/blender_static.mjs` 2 组 PASS + `BLENDER-IMPORT` NOT_RUN；`node tests/m6_dual_validation.mjs` 7 组 PASS（31 类共享 fixture、21 类原负向、32 类畸形边界、9 类数值边界、7 类布局/来源边界、3 组正向、2 类输入错误）；`node tests/m6_viewer_smoke.mjs` 20/20 PASS（帧步进 MP4 偶发空输出加一次等待重试后稳定，断言阈值不变）；全量 `node tests/run_all.mjs` **63 项 = 60 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。M6 载荷 SHA 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 状态与边界：V12-BUELER-1D 仍 32/32 PASS，V12-CISM 与原始 V12 仍 NOT_RUN；Blender 本体未安装，实际导入/Cycles 未运行；真实性保持 **P2_TEACHING_APPROXIMATION**；未关闭/合并/重编号任何历史 GAP；未启动 Stage34，未归档 Stage33；main `2e090561…` 与 Stage32 `b4a9de7d…` 未改；不声称所有验证器缺口彻底消失；提交后停止等待独立审核。

## 2026-12-19（Stage 33 · ERO-05 · M6 整数字段 JS/Python 数值边界一致性收尾 FIX-05-FINAL）

- 变更类型：最终定点修复（仅 Python `_check_int()` 整数边界 + 共享测试 + 文档；不改 M1–M5 求解器核心、V12 数值结果与 M6 物理数据）
- 分支：`learning/terrain-foundation-08-v12-m6-fix05-final`；FIX-04 基线 `2317cf3a061439742110799794c3115ba2158268`；实验目录 `experiments/TerrainFoundation08/`
- 审核问题与根因：Python `int` 为任意精度，`_check_int()` 原仅检查类型与下限，会接受 JS `JSON.parse` 解析为 `Infinity`、`Number.isInteger()` 判定为 false 的超大整数，造成双端对同一载荷判断不一致。
- 变更内容：
  - `import_glacier.py` 的 `_check_int()` 增加 `_finite(value)` 有限 JS Number 约束：拒 bool、拒低于下限、拒无法表示为有限 JS Number 的整数；`float()` 溢出由 `_finite()` 既有异常捕获处理；覆盖 grid.n/frame_count/frame_index/source_step；不引入 2^53 安全整数限制，`_finite()` 职责不变。
  - 从真实载荷复制新增 4 类整数字段超大值共享 fixture（`oversized_source_step`、`oversized_source_step_sequence`、`oversized_frame_index`、`oversized_grid_n`，真实 JSON 数字字面量）；新增 `M6-DUAL-FIX05-INTEGER` 套件 15 项，逐样本 JS/Python 独立验证、双端拒绝、无 `PYTHON_ENTRY`。同步 `STAGE33_FIX05_REPORT.md`、测试报告、数据契约 §4.5、GAP §16、实验 README、全局 INDEX/AGENT_USAGE/CHANGELOG。
- 验证方式：`node tests/m6_visualization.mjs` 9 组 PASS；`node tests/blender_static.mjs` 2 组 PASS + `BLENDER-IMPORT` NOT_RUN；`node tests/m6_dual_validation.mjs` 8 组 PASS（35 类共享 fixture、21 类原负向、32 类畸形边界、9 类数值边界、7 类布局/来源边界、15 类整数边界、3 组正向、2 类输入错误）；`node tests/m6_viewer_smoke.mjs` 20/20 PASS（帧步进 MP4 retries=0）；全量 `node tests/run_all.mjs` **64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。M6 载荷 SHA 仍为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 防回退：`CHANNEL_IDENTITY.json` 仍为 13 通道身份/来源/布局唯一源；两端无 CELL/FACE/SCALAR 硬编码；`V_ice` 仍为 Schema 独立字段。
- 状态与边界：本轮仅修复整数字段 JS/Python 数值边界一致性，不宣称物理验证能力升级。V12-BUELER-1D 仍 32/32 PASS，V12-CISM 与原始 V12 仍 NOT_RUN；Blender 本体未安装，实际导入/Cycles 未运行；真实性保持 **P2_TEACHING_APPROXIMATION**；未关闭/合并/重编号任何历史 GAP；未启动 Stage34，未归档 Stage33；main `2e090561…` 与 Stage32 `b4a9de7d…` 未改；不声称所有验证器缺口彻底消失；提交后停止等待独立审核。

## 2026-12-19（Stage 33 · ERO-05 · 整体最终验收准备与证据审计 TASK-STAGE33-04）

- 变更类型：审计/整理（盘点 + 统一验收矩阵 + 开放项分类 + 真实性表述审计 + 全量真实复跑 + 文档一致性修订；**不开发新物理模块、不扩展 M6 校验器、不归档 Stage33**）
- 分支：`learning/terrain-foundation-08-final-acceptance-prep`；基线 `905cfc2ca30657ccadf21e08e713b97f02127d93`；实验目录 `experiments/TerrainFoundation08/`
- 知识来源：`00_Overview/INDEX.md` §53、`AGENT_USAGE.md` §7 与 Stage33 全部实现/验证/修复文档及 `outputs/` 真实日志。
- 变更内容：
  - 新增 `STAGE33_FINAL_ACCEPTANCE_MATRIX.md`（12 部分验收矩阵，严格区分代码存在/静态检查/自动化测试/独立数值验证/实际软件环境验证/真实数据验证六层证据）；新增 `STAGE33_FINAL_OPEN_ITEMS.md`（BLOCKER/NON_BLOCKING/FUTURE_LEARNING 分类，当前无 BLOCKER）；新增 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`（最终建议 `READY_WITH_DISCLOSED_LIMITATIONS`，非归档批准）。
  - 文档一致性修订：`STAGE33_M6_VISUALIZATION.md` §5.1/§6 FIX-02 旧回归口径同步为 FIX-05（5组29项/58项55PASS → 9组/64项61PASS）；`STAGE33_TEST_REPORT.md` 头 + §11 追加本轮真实执行记录；`STAGE33_GAP.md` 新增 §16b；实验 README、全局 INDEX §53、AGENT_USAGE §7 同步状态。
  - 真实性/科学表述审计：全文检查 P2 标签与违规肯定表述，修订 1 处旧口径，无 P2→PHYSICS_VALIDATED 升级；M6 载荷 SHA 复算一致。
- 验证方式：5 入口本轮真实执行 —— `node tests/run_all.mjs` **64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**（`2026-12-19T08:24:41.015Z`）、`node tests/m6_visualization.mjs` 9 组 PASS、`node tests/blender_static.mjs` 2 PASS + 1 NOT_RUN、`node tests/m6_dual_validation.mjs` 8 组 PASS、`node tests/m6_viewer_smoke.mjs` 20/20 PASS（MP4 retries=0）；NOT_RUN 如实保留，测试数量守恒，未降断言/未改口径。
- 适用技术版本：Node v22.23.4；Three.js r160.1（本地 vendored）；Blender 未安装、实际导入 NOT_RUN；CISM/Glimmer 未安装。
- 状态与边界：真实性保持 **P2_TEACHING_APPROXIMATION**；三项 NOT_RUN（原始 V12、V12-CISM、Blender 实际导入）如实披露；未做真实冰川数据标定；未关闭/合并/重编号任何历史 GAP；未启动 Stage34，未归档 Stage33；main `2e090561…` 与 Stage32 `b4a9de7d…` 未改；M1–M5 核心方程、V12 数值结果、M6 校验器实现未改。最终建议仅为验收准备结论，不构成归档批准；提交后停止等待独立审核。
- 实际项目验证：否（审计/整理轮；自动化一致性证据不代表物理验证）。

## 2026-12-19（Stage 33 · ERO-05 · 正式归档 TASK-STAGE33-05）

- 变更类型：正式归档（仅同步阶段状态、实验 README、全局索引 §53、路线图、AGENT_USAGE、验收准备报告与归档报告；**不开发新模型、不改核心方程/数值、不重跑测试、不关闭 GAP、不启动 Stage34**）
- 归档分支：`learning/terrain-foundation-08`（Stage33 主研究分支，延续 Stage30–32 归档分支命名惯例；该分支原 HEAD `65acd95` 为归档前基线 `0c5c308` 的直系祖先，以 `--ff-only` 快进纳入全部已审核历史，未覆盖/强推/改写提交）；归档前基线（最终验收准备 HEAD）`0c5c3088e338d8363bb68dfd2976f97c917d590b`；实验目录 `experiments/TerrainFoundation08/`
- 正式验收结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；归档日期 2026-12-19；归档前历史状态：开发完成 / TASK-STAGE33-04 最终验收准备完成 / 等待独立审核（未正式归档）。
- 归档提交：`aa18371ac9c8e5e337bd9c74988d6278c521f034` — `docs(stage33): formally archive ERO-05 glacier dynamics`（本归档任务第一次提交；其后的回填提交仅固化本 SHA，自身 SHA 不预写，以远程分支 ref 的 `git rev-parse` 为唯一判定依据）。
- 归档依据（沿用已审核证据，**非本归档任务重跑**）：全量 64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN（`2026-12-19T08:24:41.015Z`）；V12-BUELER-1D 32/32 PASS；V12-CISM / 原始 V12 / Blender 实际导入 NOT_RUN；M6 数据层 9 组 PASS、双端一致性 8 组 PASS、Blender 静态/数据 2 PASS + 1 NOT_RUN、Three.js 浏览器烟测 20/20 PASS；M6 载荷 SHA `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。验收矩阵 `STAGE33_FINAL_ACCEPTANCE_MATRIX.md`（六层证据分级）、开放项 `STAGE33_FINAL_OPEN_ITEMS.md`（无 BLOCKER）、验收准备报告 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`。
- 变更内容：实验 `README.md` 状态改为正式归档并新增 §6 归档记录；全局 `INDEX.md` §53 标题/首段/§53.2 更新、新增 §53.3 正式归档、全局两处状态行同步；`AGENT_USAGE.md` §7 明确 Stage33 已归档、后续只读引用；路线图 V3.x 追加 Stage33 归档条；新增 `STAGE33_ARCHIVE_REPORT.md`（归档分支/基线/提交/日期/结论/真实性/文件清单/GAP/NOT_RUN/保护核验/差异摘要）。
- 真实性等级：保持 **P2_TEACHING_APPROXIMATION**，不升级 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。归档不意味着完成真实冰川预测/标定/同化、CISM/Glimmer 对照、Blender 实际导入、Cycles 渲染、外部科学专家审阅，或所有 GAP 解决。
- GAP 状态：所有历史 GAP 保持 OPEN，未关闭/合并/重编号/删除；Cycles 归 FUTURE_LEARNING，不因归档强制安装执行。
- 保护核验：`main` `2e090561…` 未改；Stage26～32 归档与 Stage28 原始文档未改；M1–M5 核心方程/数值、V12 数值、M6 契约/Schema/双端校验器未改；未删测试/降断言/改统计；未安装 CISM/Blender；未启动 Stage34。
- 后续入口：Stage33 归档成果只读引用，后续学习不得擅自修改；Stage34 未启动。归档完成后停止，等待独立审核。

## 2026-12-19（Stage 34 · ERO-06 · 海岸侵蚀/岸线变化/沉积 TASK-STAGE34-01 开发完成）
- 变更类型：新增（研究 + 实现 + 验证 + 可视化 + 交付准备；开发完成、等待独立审核；**不归档 Stage34、不启动 Stage35、不改历史阶段记录**）
- 工作分支：`learning/terrain-foundation-09`（基线 Stage33 归档 HEAD `7ff90d107b3819971a33a65f6aa85fe64b6769c7`）；实验目录 `experiments/TerrainFoundation09/`
- 知识来源：`STAGE28_CURRICULUM.md` ERO-06、`STAGE28_ALGORITHMS.md` §9、`STAGE28_REFERENCES.md` R-16～R-18；Stage27 海岸几何、Stage30 Exner/账本、Stage32 沙源受限（只读）；Badlands/Landlab/AeoLiS 官方文档（仅调研）
- 变更内容：新增 CERC + 一线岸线 + 简化剖面 + 泥沙账本的零外部依赖教学模型；`stage34-coastal-v1` 数据契约/JSON Schema；Three.js 动态可视化；Blender 同源导入 + Cycles 视觉渲染；17 份 Stage34 文档。
- 验证方式：`node tests/run_all.mjs` 14/14 PASS（解析解 L2=1.27e-4、守恒误差 ~1e-11、10 类非法输入拒绝、确定性 SHA 一致）；浏览器烟测 7/7 PASS；Blender 实跑+Cycles 8/8 PASS。日志 `outputs/test_log.json`、`evidence/viz_qa.json`、`evidence/blender_qa.json`。
- 适用技术版本：Node v22.23.4；Three.js（Stage33 vendored，MIT）；Blender 4.5.10 LTS；无大型求解器依赖。
- 状态与边界：真实性 **P2_EMPIRICAL_PROCESS**，未标定、合成波浪边界、非工程岸线预测；Badlands/Landlab/AeoLiS 仅文档调研（GAP-199/211 OPEN）；历史 GAP 全部保持 OPEN，不关闭/合并/重编号；`main`/Stage26～33 与 Stage27 海岸资产未改（SHA256 一致）。最终建议 `READY_WITH_DISCLOSED_LIMITATIONS`；提交后停止等待独立审核。
- 实际项目验证：部分（数值/守恒/一致性/浏览器/Blender 真实执行；非真实海岸物理验证）。

## 2026-12-19（Stage 34 · ERO-06 · 独立审核修复 TASK-STAGE34-01-FIX-01）
- 变更类型：一致性修复（不改模型路线、不新增功能；修复审核发现的账本/验证/契约/边界/可视化/Blender/剖面/V14 不一致，完成后等待独立审核；**不归档 Stage34、不启动 Stage35**）
- 工作分支：`learning/terrain-foundation-09`；FIX-01 精确基线 HEAD `9a3b6927eaa5e4ed4ef54d2ebd476852c452fbd6`（本地/远程核验一致）
- 变更内容：
  - FIX-A：每帧独立冻结账本快照，按当帧 `xs` 重算 bulk/solid/mass 与误差，删除末帧覆盖，`lambda` 来自配置；
  - FIX-B：V11 严格单调断言 + L1/L2/L∞ 三组记录，V4 阈值 L2<5e-4，新增不收敛/非法误差负向测试；
  - FIX-C：`wave_series/source_series` 严格递增、初始岸线参数有限性、波向最短角路径（350°↔10° 经 0°）、clamp 保持；
  - FIX-D：`closed/flux/open` 语义分离，`open` 用相邻内部面外推并记录 `boundary_method`，不复退零通量；
  - FIX-E：Blender 真正消费剖面 `xc/z`、侵蚀/沉积、时间/单位/来源/真实性；逐帧 `hide_render+hide_viewport` 显隐，保存重开逐帧验证；Cycles 实跑；
  - FIX-F：Three.js 波向箭头/波纹相位来自 `theta_wave_deg`，与 `Q_bulk` 箭头分离；剖面应用 `shoreline_shift_m`，显示缩放仅记录；
  - FIX-G：V14 实际执行 Stage27 `generateCoastScene()` 并映射特征点，保护原始 SHA，不传递 `GEOMETRY_VALIDATED`；
  - FIX-H：前滨改为 `B/Wf` 坡度，水下/前滨/后滨连续，海平面只改高程；
  - FIX-11：新增 `src/validation/contract.js` 可执行逐帧输出契约验证器（DC1–DC3）。
- 验证方式：`node tests/run_all.mjs` **44/44 PASS**（V1–V14 + FA/FB/FC/FD/FH/DC + 负向测试）；浏览器烟测 **13/13 PASS**；Blender 静态/实跑/重开/Cycles **10/10 PASS**。日志 `outputs/test_log.json`、`outputs/contract_validation.json`、`evidence/viz_qa.json`、`evidence/blender_qa.json`。
- 适用技术版本：Node v22.23.4；Three.js vendored；Blender 4.5.10 LTS；playwright-cli Chromium。
- 状态与边界：真实性保持 **P2_EMPIRICAL_PROCESS**，未标定、非工程预测；历史 GAP 全部保持 OPEN；main/Stage26–33/Stage27 原始资产未改；最终建议仍为 `READY_WITH_DISCLOSED_LIMITATIONS`；提交后停止等待独立审核。
- 实际项目验证：部分（数值/账本/浏览器/Blender/契约真实执行；非真实海岸物理验证）。

## 2026-12-19（Stage 34 · ERO-06 · 独立审核修复 TASK-STAGE34-01-FIX-02）
- 变更类型：V14 验证真实性修复（删除恒真断言，不重设计海岸模型、不启动 Stage35）
- 工作分支：`learning/terrain-foundation-09`；FIX-02 精确基线 HEAD `d8263ccb74f11f11e709160ec8c93a6528365425`（本地/远程核验一致）
- 变更内容：
  - 删除 V14 恒真断言 `|| true`，新建 `tests/v14_mapping.mjs` 共用可失败验证器；
  - Stage27 接口只读实跑，明确轴向/方向/单位/网格/原点规则，特征点按沿岸排序取每类中位点，与目标几何基准对照；
  - 新增 V14-N1…N6 负向测试（缺类别/轴交换/方向反转/尺度错误/原点偏移/类别错标），全部被同一验证器拒绝；
  - 新增机器可读证据 `evidence/v14_geometry_mapping_fix02.json` 与 `evidence/EVIDENCE_INDEX.md`；
  - Stage27 仅 beach/rock_cliff 两类、无一一单元对应，V14 如实标为 PARTIAL/OPEN_GAP；三层验证状态（Stage27 几何 / 映射一致性 / Stage34 过程模型）分离且不继承。
- 验证：`node tests/run_all.mjs` **50 项 = 49 PASS + 1 PARTIAL + 0 FAIL + 0 NOT_RUN**；FIX-01 全部测试无回退；证据 `outputs/fix02_regression.txt`、`outputs/test_log.json`、`evidence/v14_geometry_mapping_fix02.json`。
- 状态与边界：真实性保持 **P2_EMPIRICAL_PROCESS**，未升级 PHYSICS_VALIDATED/ENGINEERING_VALIDATED；Stage26～33、Stage27 原始资产、历史 GAP 均未改；提交后停止等待独立审核。
- 实际项目验证：部分（Stage27 几何接口与坐标映射真实执行；非真实海岸物理验证）。

## 2026-12-19（Stage 34 · ERO-06 · 正式归档 TASK-STAGE34-ARCHIVE-01）
- 变更类型：正式归档（用户已明确授权；仅固化归档状态、新增归档记录与全局索引同步；**不开发新模型、不重跑测试、不改算法/数据/证据、不关闭 GAP、不启动 Stage35**）
- 归档分支：`archive/stage34-ero-06`，从正式开发分支 `learning/terrain-foundation-09` 归档前 HEAD `057243cecccf66772ae33a98fe6d07948acac8dc` 创建；提交信息 `archive(stage34): preserve ERO-06 accepted deliverables`；开发分支保留，不删除/不强制重置；提交后以 `git rev-parse origin/archive/stage34-ero-06` 判定远程 HEAD。
- 归档前核验：已重新读取远程状态，FIX-01 `d8263ccb74f11f11e709160ec8c93a6528365425` 与 FIX-02 `057243cecccf66772ae33a98fe6d07948acac8dc` 均存在且为最新历史；验收矩阵、最终报告、V14 机器可读证据与 OPEN_GAP 清单均已复核，无未经审核的新提交。
- 阶段状态：`开发完成 / 等待独立审核（FIX-02 后）` → **`ARCHIVED`**；主题 `ERO-06：海岸侵蚀、岸线变化与沉积`；**归档结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**，真实性保持 **P2_EMPIRICAL_PROCESS**，不升级 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- V14 与 GAP：V14 保持 **PARTIAL**，不得改为完整 PASS；第三类海岸地貌特征缺失与 Stage27→Stage34 一一单元对应缺失继续保留为 OPEN_GAP；所有历史 GAP 保持 OPEN，未关闭/合并/重编号。
- 归档内容：新增 `experiments/TerrainFoundation09/STAGE34_ARCHIVE_REPORT.md`、`STAGE34_ARCHIVE_MANIFEST.md`、`STAGE34_FIX_RECORDS.md`；最终报告/验收矩阵/测试报告/开放项/V14 证据/证据索引/GAP/完整回归日志原样保留。仓库无顶层 `archive/` 规范，沿用 Stage27/33 实验目录内归档惯例，不另建重复目录。
- 全局同步：`00_Overview/INDEX.md` §54 → `ARCHIVED` 并新增 §54.3；`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 新增 V3.7 归档条并同步进度话术；`00_Overview/AGENT_USAGE.md` §8、实验 README 与根 README 状态同步；本 CHANGELOG 追加归档条目。
- 保护核验：`main` 保持 `2e090561…`；Stage26～33 归档、Stage27 原始海岸几何（SHA256 `2729701653…5e6ed`）、Stage28 原始课程文档、Stage30/32/33 求解器未改；未清理项目、未安装大型求解器、未启动 Stage35。归档完成后停止，等待用户下一步指令。
- 实际项目验证：部分（沿用真实脚本/浏览器/Blender 证据；归档本身不产生新的物理验证）。
