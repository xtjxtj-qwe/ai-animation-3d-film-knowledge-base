# Stage36 存储与资源预算（STORAGE_AND_RESOURCE_BUDGET）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-09）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 依据：`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`、`Stage36PipelineValidation/STORAGE_AND_TEMP_CLEANUP_REPORT.md`、`ProjectStorageCleanup01/STORAGE_BEFORE_AFTER.md`、当前实测磁盘数据
- 性质：**预算与治理计划文档，不是 Stage36 正式开发**。未创建任何正式资产/渲染/成片。
- 修正：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-01`（F-02）统一硬上限：**预警线 3.2 GB / 工作树峰值硬上限 3.5 GB / 长期保留目标 0.3–1.0 GB（硬上限 1.2 GB）/ G 盘可用最低 10 GB**；已删除与 3.5 GB 硬上限冲突的旧表述。

---

## 1. 实测现状（2026-12-20）

| 项 | 实测值 | 说明 |
|---|---|---|
| 项目根（含 `.worktrees`） | **84 MB**（已提交内容，不含未提交依赖） | 历史清理后已从 10 GB+ 级别降回小体积 |
| `Stage36PipelineValidation` 工作树 | **385 MB**，其中 `src/remotion/node_modules` **302 MB**、交付目录 **15 MB** | `node_modules` 不入库、可由 `npm ci` 重建 |
| `Stage36Preflight` | 0.7 MB | 只读前置证据 |
| 任务工作树 `.worktrees/stage36-curriculum-design-01` / `-fix-01` | 各约 1–2 MB（仅 Markdown/JSON） | 仅设计交付，不含依赖/渲染 |
| G 盘 | 139 GB 总量，**20 GB 可用（86% 已用）** | **唯一允许写入磁盘**；剩余空间是硬约束 |
| 其他磁盘 | **0 字节写入** | 所有项目文件、工作树、临时、缓存、渲染、日志仅在 G 盘项目根内 |

**关键约束**：G 盘仅剩约 20 GB；正式开发峰值统计值（口径见 §3.3）**预警线 3.2 GB、硬上限 3.5 GB**，且 G 盘可用空间不得低于 10 GB。

---

## 2. 存储治理规则（强制）

1. **唯一位置**：项目文件、工作树、`.tasktmp`、npm cache、Chrome profile、Remotion 临时目录、渲染序列、日志、报告全部位于 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\` 内（工作树在 `.worktrees\<branch>\`，临时在 `<worktree>\.tasktmp\`）。**严禁**在 C:/D:/其他盘创建项目相关文件或工作区；**禁止**为降低统计值把文件转移到其他磁盘；**不删除**正式源工程、学习快照、课程、视频和验收证据。
2. **环境变量显式指向**：每个任务命令设置 `TEMP`/`TMP`/`npm_config_cache` 到 `<worktree>\.tasktmp`；Chrome 无头 profile、Remotion 临时目录同样指向 `.tasktmp`。
3. **不回收历史工作树**：不为节省空间恢复/重建已清理的历史 worktree；只保留当前任务工作树，任务结束经审核后按流程清理。
4. **不删除正式资产**：正式源工程（`.blend` 及 P1–P4 快照）、GLB、契约/schema、脚本、lockfile、成片、Cycles 静帧/序列（或降级证据）、报告、人工验收、Manifest、历史归档与 GAP 永不删除。
5. **先哈希后删除**：任何中间/临时文件只有在 SHA-256 与验证结论写入证据后才可删除；删除方式按用户偏好永久删除（不进回收站），但仅限 `.tasktmp` 与明确可再生产物。
6. **不入库大文件**：`node_modules/`、`.tasktmp/`、`*.log` 由 `.gitignore` 排除；lockfile 与证据日志（按路径显式 `git add -f`）入库；不启用 Git LFS；单文件 < 100 MB（GitHub 限制），成片目标 ≤ 60 MB。
7. **无未授权下载**：除 `npm ci` 精确安装锁定依赖外，不下载模型/贴图/HDRI/音频/字体；下载依赖前须报告并获批准（含包名/版本/来源/影响）。
8. **预算预警**：正式开发每个波次结束时统计工作树与交付目录体积（口径见 §3.3，含 `node_modules`、缓存、临时帧、正式交付物）；峰值统计值达到**预警线 3.2 GB** 即暂停并清理 `.tasktmp`/中间帧后再继续；**硬上限 3.5 GB** 不得突破。

---

## 3. 正式开发存储预算（建议上限）

> 基于已验证链路实测（Pipeline Validation 15 MB 交付 + 302 MB `node_modules`；12 s 1080p30 成片 4.0 MB；Cycles 静帧/序列小尺寸 PNG）与 Stage36 目标规模（45–60 s / 1620 帧 / ≥150 离线帧 / 36 帧 Cycles 序列）推算。**上限为硬预算，超出须先清理或申请调整。**

**峰值统计口径（统一）**：峰值统计值 = **工作树（源码/源工程/`.blend` 快照/GLB/交付目录）+ `node_modules` + 缓存（npm cache / Chrome profile）+ 临时帧（Remotion 渲染临时帧、离线帧中间产物、重复渲染 MP4）+ 正式交付物**；全部位于 G 盘项目根内。**禁止**把文件转移到其他磁盘以降低统计值；**禁止**为省空间删除正式源工程、学习快照、课程、视频和验收证据。

### 3.1 长期保留（入库/交付，必须保留）

| 类别 | 内容 | 预估体积 | 保留策略 |
|---|---|---:|---|
| 契约与脚本 | `contract/`、`schema/`、`scripts/`、`tests/`、`docs/`、`remotion/src` | 5–15 MB | 长期保留，入库 |
| 源工程 | `assets/bridge_s36.blend` + `stages/P1–P4_*.blend`（5 个） | 50–200 MB | **长期保留**（可编辑源工程，禁止删） |
| 传递资产 | `assets/bridge_s36.glb` | 5–30 MB | 长期保留 |
| 依赖锁 | `package.json`、`package-lock.json` | < 1 MB | 长期保留，入库（`node_modules` 不入库） |
| Cycles 静帧 | ≥3 张 1280×720 PNG | 5–20 MB | 长期保留 |
| Cycles 短序列 | ≥36 帧 1280×720 PNG（或降级后实际帧） | 30–100 MB | 长期保留（验收证据） |
| Three.js 离线帧 | ≥150 帧 1920×1080 PNG | 150–450 MB | 长期保留（成片素材/确定性证据）；若体积超预算可转无损 PNG 压缩或保留关键帧+哈希，但须在报告披露 |
| 最终成片 | `stage36_bridge_film.mp4`（45–60 s 1080p30 H.264，约 4–8 Mbps） | 25–60 MB | **长期保留** |
| 证据与报告 | `reports/*.json`、日志、截图、抽帧、`VISUAL_ACCEPTANCE.md`、`STAGE36_REPORT.md`、`GAPS.md`、`EVIDENCE_MANIFEST.json` | 20–80 MB | 长期保留 |
| **小计（长期保留）** | | **约 0.3–1.0 GB** | 目标 ≤ 1.0 GB |

### 3.2 临时/可再生产物（`.tasktmp`，记录哈希后可删）

| 类别 | 内容 | 预估峰值 | 处置 |
|---|---|---:|---|
| `node_modules` | Remotion 4.0.550 + React + Three.js + TS（`npm ci`） | ~300–350 MB（实测 302 MB） | 保留于工作树本地以便复跑，**不入库**；任务归档后可删，可由 lockfile 重建 |
| npm cache | `npm_config_cache` | 300–400 MB（Pipeline 实测 327 MB） | 运行结束即删（可重建） |
| Remotion 渲染临时帧 | JPEG/PNG 逐帧（1620 帧，约 100–400 KB/帧） | 0.3–0.8 GB | 渲染成功并校验后删 |
| Chrome 无头 profile / 截图缓存 | QA/离线捕获临时 | 50–150 MB | 任务结束删 |
| 重复渲染验证 MP4 | 第 2 次渲染（SSIM 用） | 25–60 MB | 记录 SHA/SSIM 后删 |
| 中间编码片段/测试输出 | Cycles 片段、音频/字幕测试输出 | 20–100 MB | 记录后删 |
| **小计（峰值临时）** | | **约 1.0–1.8 GB** | 结束清理后接近 0（保留 `node_modules` 时约 0.35 GB） |

### 3.3 总量控制

| 指标 | 预算/目标 | 统一值（硬约束） |
|---|---:|---:|
| 峰值预警线（口径见上） | 达到即暂停并清理 | **3.2 GB** |
| 工作树峰值硬上限（含 `node_modules` + 缓存 + 临时帧 + 正式交付物） | 1.5–2.5 GB | **3.5 GB** |
| 长期保留交付（入库） | 0.3–1.0 GB | **1.2 GB** |
| G 盘可用空间 | ≥ 10 GB | **≥ 10 GB（最低值）** |
| 单文件大小 | 成片 ≤ 60 MB；`.blend` ≤ 200 MB | **< 100 MB（GitHub）**；超出须拆分/优化或说明 |
| 每波次新增入库体积 | ≤ 0.4 GB | **0.6 GB** |

---

## 4. 保留 / 可删决策表

| 文件/目录 | 长期保留 | 可删条件 | 备注 |
|---|---|---|---|
| `assets/bridge_s36.blend`、`stages/P1–P4_*.blend` | **是** | 永不 | 正式源工程 + 学习过程快照 |
| `assets/bridge_s36.glb`、`contract/`、`schema/`、`scripts/`、`tests/`、`remotion/src`、lockfile | **是** | 永不 | 可复现与审计基础 |
| `outputs/stage36_bridge_film.mp4` | **是** | 永不 | 最终交付 |
| `outputs/cycles/**`、`outputs/three_frames/**` | **是** | 永不（除非独立审核批准并保留哈希+抽样） | 验收证据/素材 |
| `reports/**`、`docs/**`、`STAGE36_REPORT.md`、`GAPS.md`、`EVIDENCE_MANIFEST.json` | **是** | 永不 | 证据链 |
| `node_modules/` | 否（本地保留） | 归档后/空间紧张时可删 | `npm ci` 重建；不入库 |
| `.tasktmp/npm-cache`、Chrome profile、Remotion 临时帧、重复渲染 MP4 | 否 | 记录 SHA/结果后删除 | 永久删除（不进回收站） |
| 失败/废弃的中间渲染 | 否 | 记录失败原因与哈希后删除 | 失败样本关键帧可保留 1–2 张作证据 |
| 历史归档分支/`experiments/Stage24/25/35*`、`00_Overview/GAPS.md` | **是** | 永不（本任务无权修改） | 只读保护 |

---

## 5. 每波次存储检查清单

| 时点 | 检查 | 通过标准 |
|---|---|---|
| 任务开始 | `df -h /g`、`du -sh .worktrees/<branch>`、确认 `TEMP/TMP` 指向 `.tasktmp` | 可用 ≥ 10 GB（最低值）；无其他盘写入路径 |
| 每次大批量渲染前 | 预估输出体积（帧数×单帧大小）并记录 | 峰值统计值 < 预警线 3.2 GB，硬上限 3.5 GB |
| 渲染/校验后 | 记录产物 SHA 与结论 → 删除 `.tasktmp` 中间帧 → 复测体积 | 工作树峰值回落；可用 ≥ 10 GB |
| 波次结束 | `git status`、`du -sh`、`.tasktmp` 不存在、`node_modules` 未入库 | 入库新增 ≤ 0.4 GB；仅新增交付目录 |
| 阶段结束 | 全量清单 + Manifest verify + 磁盘复核 | 长期保留 ≤ 1.2 GB；G 盘可用 ≥ 10 GB |

---

## 6. 风险与应对（存储相关）

| 风险 | 触发信号 | 应对 |
|---|---|---|
| G 盘空间耗尽（仅 20 GB 可用） | 可用接近 10 GB 下限 / 峰值统计值 ≥ 3.2 GB 预警线 / `.tasktmp` > 1 GB | 暂停渲染；清理 npm cache/临时帧；降低离线帧分辨率或数量并披露；必要时分批渲染；禁止转移到其他磁盘或删除正式证据 |
| `node_modules` 被误提交 | `git status` 出现大量依赖文件 | `.gitignore` 已排除；提交前检查 `git diff --cached --stat`；禁止 `git add -A` 盲加 |
| 大文件推送失败（>100 MB） | 单个 `.blend`/PNG/MP4 超限 | 拆分/压缩/降低分辨率或采样；成片保持 H.264；不启用 LFS |
| 渲染临时帧膨胀 | 1620 帧 PNG 全量落盘 | 优先用 Remotion 默认 JPEG 中间帧；或分段渲染后合并并清理；必要时降低离线帧分辨率（需披露） |
| 误删正式证据 | 清理脚本范围过宽 | 只删 `.tasktmp` 与明确列出的可再生文件；删除前先写清单+SHA；禁止递归删除交付目录 |
| 其他盘残留项目文件 | 工具默认写入系统 TEMP | 所有命令显式设置 TEMP/TMP；如发现误写立即报告并迁移/清理 |

---

## 7. 结论

- 预算以实测为基线：正式开发峰值统计值（工作树+`node_modules`+缓存+临时帧+正式交付物）目标 1.5–2.5 GB、**预警线 3.2 GB、硬上限 3.5 GB**；长期保留交付 0.3–1.0 GB（**硬上限 1.2 GB**）；G 盘可用始终 **≥ 10 GB**。
- 所有项目文件、工作树、缓存、临时、日志、渲染仅写入 G 盘项目根内，禁止为降低统计值转移到其他磁盘；正式源工程、学习快照、课程、视频与验收证据永不删除；只清理 `.tasktmp` 与可再生产物且先哈希后删除。
- 当前实测：项目根 84 MB、Pipeline 工作树 385 MB（`node_modules` 302 MB 不入库）、G 盘 20 GB 可用——满足 Stage36 预算前提。
- 本文件是预算规划，未执行任何 Stage36 正式渲染或存储操作。
