# 环境与存储只读复核（ENVIRONMENT_AND_STORAGE_RECHECK）

- 任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-03）
- 日期：2026-12-20（Asia/Shanghai）
- 性质：**只读检查**。本轮未安装依赖、未下载文件、未渲染、未清理或删除任何文件。
- 唯一允许写入磁盘：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`

---

## 1. 工具链环境（只读实测）

| 工具 | 锁定/预期 | 本轮实测 | 判定 |
|---|---|---|---|
| Node.js | 22.23.2 | `v22.23.4` | patch 漂移；`USER_CONFIRMATION_REQUIRED` |
| npm | 10.9.8 | `10.9.9` | patch 漂移；`USER_CONFIRMATION_REQUIRED` |
| npm registry | 锁文件为 `registry.npmmirror.com` | `https://registry.npmjs.org/` | 源不一致；`USER_CONFIRMATION_REQUIRED` |
| npm cache | 必须在 G 盘项目内 | `C:\Users\lms89\AppData\Local\npm-cache`（G 盘外） | 安装前必须重定向，不得使用默认路径 |
| Blender | 4.5.10 LTS | `Blender 4.5.10 LTS`，build date 2026-05-19 | 可用 |
| Chrome | 可用 | `Google Chrome 159.0.8154.108` | 可用 |
| FFmpeg | 9.1 | `ffmpeg version 9.1-full_build-www.gyan.dev` | 可用 |
| Python | 3.13.16 | `Python 3.13.14` | patch 漂移；`USER_CONFIRMATION_REQUIRED` |
| Remotion runtime | 需安装 | 本任务 worktree `node_modules` = `absent`；历史项目 `node_modules` = `absent` | `NOT_RUN`；需获批后安装 |

验证命令（本轮实际执行，只读）：
```
node --version; npm --version; npm config get registry; npm config get cache
blender.exe --version; chrome.exe --version; ffmpeg -version; python --version
test -d <worktree>/node_modules; test -d <hist-project>/node_modules
```

---

## 2. 存储实测

| 项 | 实测值 | 预算线 | 判定 |
|---|---:|---:|---|
| G 盘可用空间 | **21 G** | ≥10 G | 满足 |
| 项目根目录占用 | **2.5 G** | 3.2 G 预警 / 3.5 G 峰值硬上限 | 未触发预警 |
| `.git` 目录占用 | 796 M | 计入项目根 | — |
| Git worktree 数量 | 11 | — | 均为历史审计/归档 worktree |
| 每波次新增入库目标 | ≤0.4 G | 0.6 G 硬上限 | 沿用既有预算，未变更 |
| 长期保留硬上限 | 1.2 G | — | 沿用既有预算，未变更 |

验证命令：`df -h /g`、`du -sh <项目根>`、`du -sh <项目根>/.git`、`git worktree list`。

---

## 3. 项目目录外历史临时文件/任务目录扫描

扫描范围（只读，`find -maxdepth 4`）：`C:\Users\lms89`、`Desktop`、`Downloads`、`Documents`、`AppData\Local\Temp`、`D:\WorkBuddyData`。
匹配关键词：`*stage36*`、`*license-dependency*`。

**结果：0 命中。**

本任务 worktree 内 `.tasktmp` 目录：不存在（`absent`）。本轮未创建任何临时目录。

如后续发现其他磁盘存在项目文件，须先报告具体路径、大小和性质，不得直接删除。

---

## 4. Git 工作区与 Worktree 状态

- 本任务 worktree：`audit/stage36-license-dependency-plan-01`，基线 HEAD `6202bdde5fa4a4036501f319d770f21e861f931f`，状态干净。
- Worktree 总数 11，均为历史审计/归档分支，位于项目根 `.worktrees/` 内。
- 主工作区存在与本任务无关的未提交改动（TerrainFoundation10 输出文件与根目录 .miora/tools 等），本轮未触碰。
- 未创建正式 Stage36 开发分支或目录；未修改 main 或任何归档分支。

---

## 5. 结论

| 项 | 状态 |
|---|---|
| 工具链可执行性 | `MET`（Blender / Chrome / FFmpeg 可用；Node/npm/Python 有 patch 漂移但可执行） |
| 版本一致性 | `NOT_MET`（Node 22.23.4 / npm 10.9.9 / Python 3.13.14 与锁定值不符，需用户确认） |
| Remotion runtime | `NOT_RUN`（依赖未安装） |
| 存储余量 | `MET`（G 盘 21 G ≥ 10 G；项目 2.5 G < 3.2 G 预警线） |
| 磁盘位置合规 | `MET`（无项目外临时文件/任务目录命中；写入均在 G 盘项目根内） |
| 环境整体 | `PARTIALLY_MET`（可执行且空间充足，但版本漂移与 Remotion 运行时缺失未闭环） |
