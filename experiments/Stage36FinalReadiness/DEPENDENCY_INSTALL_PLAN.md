# 依赖安装执行预案（DEPENDENCY_INSTALL_PLAN）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-02）
- 状态：**待用户批准；本任务未执行任何安装命令**
- 禁止：`npm install` / `npm ci` / `npm update` / `pip install` 及任何依赖安装、升级、删除操作，直到用户明确批准。

---

## 1. 执行前提（全部未满足）

| # | 前提 | 当前状态 |
|---:|---|---|
| P-1 | 用户批准完整包清单与版本 | `USER_CONFIRMATION_REQUIRED` |
| P-2 | 用户批准 `registry.npmmirror.com` 作为下载源，或批准单独重锁到官方源 | `USER_CONFIRMATION_REQUIRED` |
| P-3 | 用户接受 Node 22.23.4 / npm 10.9.9 / Python 3.13.14 的 patch 漂移，或要求先修正环境 | `USER_CONFIRMATION_REQUIRED` |
| P-4 | Remotion 主体资格确认（C3）完成 | `USER_CONFIRMATION_REQUIRED` |
| P-5 | 安装缓存与临时目录全部重定向到 G 盘项目根内 | 预案已写；尚未执行 |
| P-6 | 正式 Wave 1 任务书与用户授权完成 | `NOT_MET` |

---

## 2. 拟安装目标

- 工作目录：`experiments/Stage36PipelineValidation/src/remotion/`（历史验证工程；正式开发目录尚未创建）。
- 锁文件：`package-lock.json`（lockfileVersion 3，316 个包条目，完整 `resolved` + `integrity`）。
- 预计新增 `node_modules`：约 **302 MB**（历史实测）；npm cache 另计。
- 安装产物不入库；`.gitignore` 已排除 `node_modules/`。

---

## 3. 拟执行命令（未执行）

在获得批准且 P-1～P-5 闭环后，按以下顺序执行。`<worktree>` 指 G 盘内实际任务工作树绝对路径。

```bash
# 1) 确认工作树与磁盘
cd <worktree>
git status --short --branch

# 2) 将缓存与临时目录限制在 G 盘项目根内
export npm_config_cache="<worktree>/.tasktmp/npm-cache"
export TMP="<worktree>/.tasktmp"
export TEMP="<worktree>/.tasktmp"
mkdir -p "$npm_config_cache" "$TMP"

# 3) 进入锁文件目录
cd experiments/Stage36PipelineValidation/src/remotion

# 4) 仅使用现有锁文件安装（禁止 npm install）
npm ci --no-audit --no-fund

# 5) 安装后验证
node node_modules/typescript/bin/tsc --noEmit
node node_modules/@remotion/cli/remotion-cli.js versions
node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts
```

Windows PowerShell 等价形式（获批后择一执行，不混用）：

```powershell
$wt = '<worktree>'
$env:npm_config_cache = Join-Path $wt '.tasktmp\npm-cache'
$env:TMP = Join-Path $wt '.tasktmp'
$env:TEMP = Join-Path $wt '.tasktmp'
Set-Location (Join-Path $wt 'experiments\Stage36PipelineValidation\src\remotion')
npm ci --no-audit --no-fund
node node_modules\typescript\bin\tsc --noEmit
node node_modules\@remotion\cli\remotion-cli.js versions
node node_modules\@remotion\cli\remotion-cli.js compositions src\index.ts
```

---

## 4. 安装后验证标准

| 验证 | 期望 | 失败处理 |
|---|---|---|
| `npm ci` | 退出码 0；`node_modules` 生成 | 记录错误；不删除正式成果；报告源/版本问题 |
| `tsc --noEmit` | 退出码 0，无类型错误 | 停止，报告类型漂移 |
| `remotion-cli.js versions` | 输出 Remotion 4.0.550 等版本 | 停止，报告版本不符 |
| `remotion-cli.js compositions` | 输出 `PipelineValidation 30 1920x1080 360 (12.00 sec)` | 停止，报告 composition 注册失败 |
| 磁盘 | 安装后项目根仍 < 3.2 GB 预警线 | 暂停并报告；不删正式成果 |

---

## 5. 回滚方式（获批后如失败）

1. 保留 `package.json`、`package-lock.json` 与所有已提交证据。
2. 删除未入库的 `node_modules/`。
3. 删除 G 盘 `.tasktmp/npm-cache` 与临时目录内容。
4. 不删除 `.blend`、成片、证据、课程材料或历史归档。
5. 在报告中记录失败命令、退出码、版本与磁盘变化。

---

## 6. 明确不做

- 不在本任务中实际安装依赖。
- 不修改 `package.json` / `package-lock.json`。
- 不把 npm cache 放在 C 盘用户目录。
- 不因安装失败而删除正式成果。
- 不把安装成功等同于 Stage36 视觉/工程验收通过。
- 不启动 Wave 1 或创建正式开发分支/目录。

---

## 7. 批准记录位

用户获批后应记录：

```text
批准人：
批准日期：
批准的包清单：DEPENDENCY_APPROVAL_MANIFEST.json（SHA-256 见交付 Manifest）
批准下载源：registry.npmmirror.com / 官方 registry（二选一）
是否接受 patch 漂移：是 / 否
缓存位置：<worktree>/.tasktmp
备注：
```
