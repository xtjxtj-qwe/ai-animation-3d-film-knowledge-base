# Agent 运行环境隔离审计报告

## 1. 范围与方法

- 任务：`FIX-07-STORAGE-CHECK-02`
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`audit/stage36-storage-governance-fix-07`
- 起点提交：`cdb76c79afb0a73e9c0dc90f41b632e16a7c2b0a`（FIX-07-STORAGE-CHECK-01）
- 固定工作目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 审计时间：只读环境调查 `2026-12-22T15:02:27Z`，补充进程/环境复核约 `2026-12-22T15:05:30Z`，隔离验证 `2026-12-22T15:04:41Z–15:04:52Z`（UTC）。
- 方法：仅读取当前 PowerShell 进程环境变量、`[Environment]` 的 User/Machine 持久环境变量、`Win32_Process` 进程名/父子 PID/可执行路径、已知工具目录元数据；没有读取 `.npmrc`、Token、Cookie、账号密码、密钥等敏感内容；没有进行无边界全盘扫描；没有修改任何全局或用户持久环境变量。

## 2. 执行环境变量调查结果

| 变量 | 当前 PowerShell 进程（继承） | User 持久环境 | Machine 持久环境 | 解析位置/分类 |
|---|---|---|---|---|
| `TEMP` | `E:\Temp` | `E:\Temp` | `C:\Windows\TEMP` | 非 G 盘；User 覆盖 Machine；宿主/用户控制 |
| `TMP` | `E:\Temp` | `E:\Temp` | `C:\Windows\TEMP` | 非 G 盘；User 覆盖 Machine；宿主/用户控制 |
| `LOCALAPPDATA` | `C:\Users\lms89\AppData\Local` | 未设置（空） | 未设置（空） | 非 G 盘；Windows 用户配置继承值 |
| `APPDATA` | `C:\Users\lms89\AppData\Roaming` | 未设置（空） | 未设置（空） | 非 G 盘；Windows 用户配置继承值 |
| `USERPROFILE` | `C:\Users\lms89` | 未设置（空） | 未设置（空） | 非 G 盘；Windows 用户配置继承值 |
| `HOMEDRIVE` | `C:` | 未设置（空） | 未设置（空） | 非 G 盘；Windows 用户配置继承值 |
| `HOMEPATH` | `\Users\lms89` | 未设置（空） | 未设置（空） | 非 G 盘；与 `HOMEDRIVE` 组合为用户目录 |
| `NPM_CONFIG_CACHE` | `C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\.cache\node\npm-cache` | 未设置（空） | 未设置（空） | 非 G 盘；宿主/工具运行时缓存 |
| `XDG_CACHE_HOME` | 未设置（空） | 未设置（空） | 未设置（空） | 无显式路径 |
| `REMOTION_TEMP_DIR` | 未设置（空） | 未设置（空） | 未设置（空） | 无显式路径 |
| `TMPDIR` | 未设置（空） | 未设置（空） | 未设置（空） | 无显式路径 |

补充观察：

- 当前进程存在 `NPM_CONFIG_USERCONFIG` 和 `NPM_CONFIG_GLOBALCONFIG`，路径位于宿主 `sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\` 下；仅记录路径存在，没有读取其内容（可能包含凭据）。
- `CHROME_CRASHPAD_PIPE_NAME` 为命名管道，不是文件系统输出目录；对应 Chrome 进程由宿主/用户浏览器环境管理。
- 固定项目根与 FIX-07 Worktree 中未发现 `package.json`、`package-lock.json`、`.npmrc`、`.env`（本次任务不安装依赖，不修改依赖配置）。

## 3. Agent 启动进程父子关系与相关进程

`Win32_Process` 观察到的当前 PowerShell 父链：

| PID | PPID | 进程 | 可执行路径 | 说明 |
|---:|---:|---|---|---|
| 3272 | 26716 | `pwsh.exe` | `C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\pwsh\pwsh.exe` | 当前任务 PowerShell；继承 `TEMP=TMP=E:\Temp` |
| 26716 | 33996 | `Doubao.exe` | `D:\Program Files\Doubao\app\Doubao.exe` | Agent 宿主进程 |
| 33996 | 36392 | `Doubao.exe` | `D:\Program Files\Doubao\app\Doubao.exe` | Agent 宿主进程 |
| 36392 | - | 未在 `Win32_Process` 快照中返回 | - | 祖先进程已不可见或无法确认；控制权标记为未知 |

同一时刻可识别相关进程统计（仅名称/PID/可执行路径）：

| 进程名 | 数量 | 可执行路径 | 控制边界判断 |
|---|---:|---|---|
| `Doubao.exe` | 19 | `D:\Program Files\Doubao\app\Doubao.exe` | Agent 宿主控制 |
| `chrome.exe` | 56 | `C:\Program Files\Google\Chrome\Application\chrome.exe` | 用户/宿主浏览器控制；非项目脚本启动 |
| `node.exe` | 4 | 3 个可见为 `C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\node\node.exe`，1 个可执行路径为空 | 宿主/工具运行时与其子进程；未读取其环境块 |
| `pwsh.exe` | 1（调查时） | 同上沙箱 pwsh 路径 | 当前任务 Shell |
| `powershell.exe` | 2 | `C:\Windows\system32\WindowsPowerShell\v1.0\PowerShell.exe` | 系统 Shell；父进程非当前任务 |
| `cmd.exe` | 4 | `C:\Windows\system32\cmd.exe` | 系统命令壳；非当前任务启动 |
| `python.exe` | 1 | `D:\Programs\Python311\python.exe` | 用户环境已有进程；非本任务启动 |

限制：没有读取其他进程的环境块，也没有终止或修改任何宿主/浏览器进程；父子关系基于当时 `Win32_Process` 快照。

## 4. 工具配置、日志、缓存和临时目录

1. `NPM_CONFIG_CACHE` 指向 `C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\.cache\node\npm-cache`，该目录存在且为真实目录（非重解析点）。这是宿主/工具运行时提供的 Node/npm 缓存，不在 G 盘；本任务未清理、未移动、未删除，也未修改该全局配置。
2. `XDG_CACHE_HOME`、`REMOTION_TEMP_DIR`、`TMPDIR` 当前进程和持久环境均为空；不能仅凭空值推断所有工具绝不在其他盘创建缓存，工具可能默认回落到 `TEMP`/`LOCALAPPDATA` 等宿主路径。
3. 本项目根目录由宿主直接管理或外部运行的 `.playwright-cli`、`.workbuddy`、`.workbuddy-ai` 等目录存在，但本任务未启动浏览器自动化或这些工具；不修改、不删除、不移动。
4. 已有项目根中 FIX-07 测试脚本未在本次任务中重跑；本次新增的项目启动器只向子进程设置 G 盘 `.runtime` 下的目录（见隔离报告）。

## 5. 控制权分类

| 类别 | 对象/路径 | 是否可修改 | 本轮处理 |
|---|---|---|---|
| 项目脚本可控 | `.runtime` 启动器设置的 `TEMP/TMP/TMPDIR`、`XDG_CACHE_HOME`、`NPM_CONFIG_CACHE`、`REMOTION_TEMP_DIR`、`PROJECT_LOG_DIR`，均位于 `G:\...\.runtime\` | 可控制；已实测 | 已实现子进程隔离并验证 |
| Agent 用户进程可控制 | 当前 Agent 进程环境（继承 User `TEMP/TMP=E:\Temp`）；如需持久化修改用户级环境变量 | 需要用户授权/外部宿主支持；本任务禁止修改全局环境 | 本任务未修改，只对项目子进程覆盖 |
| 宿主程序自身控制 | `Doubao.exe` 及 `sandbox_runtime` npm 缓存、`Chrome` 缓存/运行时、`E:\Temp` 中宿主运行时临时文件 | 不能由项目脚本控制；不应擅自改宿主全局配置 | 只记录，不删除、不移动、不修改 |
| 无法确认控制权 | `E:\Temp` 中通用 GUID `.tmp`、`agent_infra_*.mdat` 条目的具体创建者和归属；父 PID 36392 的进程 | 未知 | 归属记为 `unknown`，不删除、不移动 |

## 6. 结论与要求分类

- **已验证**：当前 Agent 进程与用户级 `TEMP/TMP` 为 `E:\Temp`，系统级为 `C:\Windows\TEMP`；项目子进程可通过 `.runtime` 启动器将 `TEMP/TMP/TMPDIR`、缓存、日志目录解析到 G 盘项目内；`NPM_CONFIG_CACHE` 当前指向 C 盘宿主沙箱缓存。
- **未验证**：宿主 `Doubao.exe`、Chrome 等在未干预状态下的全部临时文件精确归属（无法直接读取其内部环境块/运行时配置）；`E:\Temp` 中未知 `.tmp`/`.mdat` 的具体创建进程。
- **平台无法控制**：宿主/Agent 运行时在 `E:\Temp` 的通用临时项写入、`sandbox_runtime` 宿主缓存、Chrome 自身缓存；不通过修改宿主全局配置处理。
- **需要用户授权才能修改**：修改 Windows User/Machine 级 `TEMP/TMP`、`NPM_CONFIG_CACHE` 或宿主全局配置；本任务未执行此类修改。