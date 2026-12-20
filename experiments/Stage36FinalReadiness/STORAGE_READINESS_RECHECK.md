# 存储空间与磁盘位置复核（STORAGE_READINESS_RECHECK）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-04）
- 日期：2026-12-20（Asia/Shanghai）
- 唯一允许写入磁盘：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 性质：只读复核 + 本轮自建临时探测目录已清理；未删除任何正式成果、历史课程或审核证据。

---

## 1. 结论先行

| 项 | 结果 |
|---|---|
| 项目根实际体积 | **2.3 G**（含 `.git` 796 M 与 9 个工作树；口径见 §2） |
| G 盘可用 | **20 G** |
| 工作树预警线 3.2 G | 未触发；余量约 0.9 G |
| 工作树峰值硬上限 3.5 G | 未触发；余量约 1.2 G |
| 每波次入库目标 ≤0.4 G | 预案满足；Wave 1 预计新增入库 ≤0.4 G，但需实测 |
| 每波次硬上限 0.6 G | 预案满足；>0.6 G 必须暂停申请调整 |
| 项目根外 Stage36 工作目录 | 在扫描的常见路径中 **0 处**；未发现需记录/处置的外部项目文件 |
| 遗留 Stage36 临时文件 | 本轮 `.tasktmp` 已清理，`absent`；历史其他 worktree 未发现 `.tasktmp` |
| 是否满足预算前提 | **PARTIALLY_MET**：当前满足，但余量有限，安装缓存与临时帧必须严格限定 G 盘并逐波监控 |

---

## 2. 测量口径

`du -sh` 项目根包含：

- 主工作区
- `.git/`（796 M）
- `.worktrees/`（9 个工作树）
- 现有实验、产物、证据与日志

不包含：npm cache（当前默认在 C 盘用户目录）、系统运行时元数据、未创建的正式 Wave 目录。

预算中的“工作树体积”沿用课程设计阶段同一口径（项目根 + 工作树 + 缓存 + 临时帧 + 正式交付物），因此可与 3.2/3.5 G 阈值直接比较。

---

## 3. 实测数据

| 项 | 命令 | 结果 |
|---|---|---|
| 项目根体积 | `du -sh <project-root>` | **2.3 G** |
| `.git` 体积 | `du -sh <project-root>/.git` | **796 M** |
| G 盘可用 | `df -h /g` | **20 G** |
| 工作树数 | `git worktree list` | **9** |
| 本轮临时目录 | `test -d .../.tasktmp` | **absent**（已清理） |

工作树清单（全部在 G 盘项目根内）：

| 路径 | HEAD/分支 | 体积 |
|---|---|---:|
| 项目根 | `learning/terrain-foundation-10-fix-01` @ `74f77af` | 计入 2.3 G |
| `.worktrees/stage36-curriculum-design-01` | `c221d4c` | 84 M |
| `.worktrees/stage36-curriculum-design-fix-01` | `60376bd` | 84 M |
| `.worktrees/stage36-curriculum-design-fix-02` | `837f48e` | 84 M |
| `.worktrees/stage36-curriculum-design-fix-03` | `82a999d` | 84 M |
| `.worktrees/stage36-curriculum-design-fix-04` | `e0af7c5` | 84 M |
| `.worktrees/stage36-final-readiness-01` | `e0af7c5`（本任务） | 84 M |
| `.worktrees/stage36-pipeline-validation-01` | `2ac7c29` | 385 M |
| `.worktrees/stage36-preflight-asset-lock-01` | `7a5b5e3` | 70 M |

---

## 4. 磁盘外项目文件扫描

扫描范围（只读，未移动/删除）：

- `C:/Users/lms89`
- `C:/Users/lms89/Desktop`、`Downloads`、`Documents`
- `C:/Users/lms89/.workbuddy`
- `C:/Users/lms89/AppData/Local/Temp`
- `D:/WorkBuddyData/WorkBuddy/spaces`

命令形态：`find <path> -maxdepth 2|4 -iname '*stage36*' -print`。

结果：**0 条命中**。未发现项目根外的 Stage36 工作目录、临时文件、渲染文件或日志。因此无需记录外部路径、大小、SHA 或归属，也未执行任何删除/移动。

边界：这是常见路径的有限深度扫描，不是全盘逐字节审计；若用户怀疑其他位置，应另行给出路径复核。

---

## 5. 预算对照

| 预算项 | 阈值 | 当前/预计 | 判定 |
|---|---|---|---|
| 工作树预警线 | 3.2 G | 当前 2.3 G；Wave 1 预计 +0.302 G `node_modules` + ≤0.4 G 入库 ≈ 3.0 G | 未触发，但接近；需逐波实测 |
| 工作树峰值硬上限 | 3.5 G | 预计 ≈3.0 G，未含全部临时帧/cache | 未触发；不得突破 |
| 长期保留目标 | 0.3–1.0 G | 取决于归档清理；本任务不清理 | 保持 |
| 长期保留硬上限 | 1.2 G | 未评估删除，不宣称满足 | 待正式收口 |
| G 盘最低可用 | 10 G | 20 G | 满足 |
| 每波次新增入库目标 | ≤0.4 G | Wave 1 预案 ≤0.4 G | 预案满足；需实测 |
| 每波次预警 | >0.4 G | 未发生 | 发生时必须预警并独立审核 |
| 每波次绝对硬上限 | 0.6 G | 预案 ≤0.4 G | 预案满足 |
| 超过硬上限 | >0.6 G | 未发生 | 必须暂停并申请调整 |

---

## 6. Wave 1 预计新增体积

| 项 | 预计 | 入库? | 说明 |
|---|---:|---|---|
| `node_modules` | ~302 MB | 否 | 可由锁文件重建；必须放在 G 盘工作树内 |
| npm cache | 另计 | 否 | 当前默认在 C 盘；安装前必须重定向到 `<worktree>/.tasktmp/npm-cache` |
| 契约/schema/源码 | <10 MB | 是 | 小文件 |
| P1–P4 `.blend` | 视复杂度 | 是 | 单文件目标 ≤200 MB；需实测 |
| 材质/灯光/镜头证据 | 小 | 是 | PNG/JSON |
| Wave 1 新增入库合计 | ≤0.4 G 目标 | 是 | 超过 0.4 G 预警；超过 0.6 G 暂停 |

不得为达标删除正式成果、历史课程或审核证据。

---

## 7. 明确不做

- 未创建 `experiments/BridgeProduction01/`。
- 未创建 `learning/bridge-production-01`。
- 未安装依赖、未下载 tarball、未渲染成片。
- 未删除或移动任何历史证据。
- 未在 G 盘以外创建项目文件、工作树、日志或渲染文件。
- 未把系统运行时元数据当作项目文件存放位置。

---

## 8. 限制

- 体积受工作树与缓存影响，正式安装后必须重新测量。
- 本复核不宣称长期保留目标已满足；清理决策需独立任务。
- 本复核不授予 Wave 1 启动权限。
