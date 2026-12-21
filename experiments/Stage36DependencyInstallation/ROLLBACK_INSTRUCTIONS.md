# 回滚说明（仅针对本次依赖安装）

- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 适用 worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01`
- 回滚目标：仅撤销本次在目标 Remotion 项目中安装的 `node_modules` 与任务临时文件；不删除正式课程、源码、归档、证据或历史 worktree。
- 禁止事项：不得使用 `git clean -fdx`、`git reset --hard`、`git gc --prune=now`、强制推送或删除保护分支；不得删除其他 worktree 的 `node_modules`；不得在 G 盘外创建回滚临时文件。

## 1. 回滚前确认

1. 关闭正在使用目标目录的 Node、Remotion、Chrome 进程。
2. 确认操作路径仅位于本任务 worktree：

```powershell
$wt = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01'
$target = Join-Path $wt 'experiments\Stage36PipelineValidation\src\remotion'
$nm = Join-Path $target 'node_modules'
$target
$nm
```

3. 确认 `package.json` 与 `package-lock.json` 仍与锁定基线一致（本次安装未改这两个文件）：

```powershell
(Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $target 'package.json')).Hash.ToLower()
# 期望：9f26836f690b81ae8794c3823e7c07b8b7e604910ae6a445d39171274731583c

(Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $target 'package-lock.json')).Hash.ToLower()
# 期望：038fdccdc5d874c60fb6a827136544c492bd769e5e7ecf4fe83c9cecf5ae70b5
```

4. 如任一哈希与期望不符，先停止并报告，不要删除或覆盖任何文件。

## 2. 回滚依赖安装

本次安装产物仅为目标目录下未跟踪的 `node_modules`（约 282.6 MB / 17,255 文件），锁文件与源码均未修改。按用户偏好直接永久删除（不进入回收站）：

```powershell
$nm = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01\experiments\Stage36PipelineValidation\src\remotion\node_modules'
if (Test-Path -LiteralPath $nm) {
    Remove-Item -LiteralPath $nm -Recurse -Force
}
Test-Path -LiteralPath $nm   # 期望：False
```

注意：

- 只删除上述精确路径；不要使用通配符删除 `node_modules`，不要触及主工作区或其他 worktree。
- 本任务此前已清理 `node_modules/.remotion`（Headless Shell 自动下载缓存）与 `node_modules/.cache`（webpack 缓存），它们不是 npm 锁定依赖，无需恢复；失败与清理证据保留。
- `experiments/Stage36DependencyInstallation/` 下的报告、日志与证据用于审核，不应在依赖回滚时删除。

## 3. 清理本任务临时目录（如被重新创建）

```powershell
$tasktmp = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01\.tasktmp'
if (Test-Path -LiteralPath $tasktmp) {
    Remove-Item -LiteralPath $tasktmp -Recurse -Force
}
Test-Path -LiteralPath $tasktmp   # 期望：False
```

本任务最终状态下 `.tasktmp` 已不存在；`.tasktmp/smoke` 已先移除 junction 再删除，目标依赖未受影响。若重新运行 Smoke Test，删除 `.tasktmp` 前应先确认没有残留 junction 指向需保留的目录。

## 4. 回滚后验证

```powershell
$target = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01\experiments\Stage36PipelineValidation\src\remotion'
Test-Path -LiteralPath (Join-Path $target 'node_modules')   # 期望：False
git -C 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01' status --short
git -C 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01' diff --exit-code -- 'experiments/Stage36PipelineValidation/src/remotion/package.json' 'experiments/Stage36PipelineValidation/src/remotion/package-lock.json'
```

预期：

- `node_modules` 不存在；
- `package.json` / `package-lock.json` 无 diff；
- 除 `experiments/Stage36DependencyInstallation/` 交付文件外，无其他已跟踪文件修改；
- GAP、main、Stage24/25/35 归档 refs 未变化。

如需重新安装，按 `INSTALLATION_REPORT.md` 第 4 节命令，在强制将 `TEMP`、`TMP`、`npm_config_cache` 与 registry 指向 G 盘 worktree 环境后重新执行 `npm ci --ignore-scripts=false`。

## 5. 回滚本任务 Git 提交（可选，仅在该提交已合并或需撤销时）

- 本任务提交只增加 `experiments/Stage36DependencyInstallation/` 下的报告、脚本与证据，不修改主分支或归档。
- 若需撤销提交，使用 `git revert <任务提交 SHA>` 生成反向提交，并重新运行 `git diff --check` 与保护 refs 核验；不要对 `main` 或其他保护分支执行 reset 或 force push。
- 若尚未推送且明确不需要保留提交历史，也仅可在本任务分支上按用户指示处理；不得影响其他 worktree 或未提交的用户改动。

## 6. 已发生的外部清理说明

- 本任务基线只读探测在 C 盘沙箱 npm cache 留下的 2 个 debug 日志（合计 3,094 B）已永久删除并记录；它们不是项目交付物，无需恢复。
- 同目录 4 个框架启动日志及 `_npx`/`_cacache` 未动。
- 本次没有安装系统级软件、没有修改全局 Node/npm 配置、没有执行全局升级、没有修改浏览器或 Blender 安装目录。