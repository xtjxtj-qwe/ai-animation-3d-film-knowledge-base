# FIX-03 运行期限制与未实现边界

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`

本文件保留并更新 FIX-02 已披露的技术边界。FIX-03 修复了容量预算入口的模板绑定与绕过问题，但**没有**实现操作系统级文件系统配额/沙箱，也没有完成真实非 G 盘写入测试。

## 1. 明确状态

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| `CROSS_DISK_RUNTIME_MONITORING` | **PARTIAL** | 运行期是轮询检测 + 进程树终止 + 事后审计；不是实时硬拦截/OS 沙箱 |
| `OS_LEVEL_HARD_LIMIT` | **NOT_IMPLEMENTED** | 无文件系统配额/内核级写入阻断；3.5GB 为运行期检测终止阈值 |
| 真实非 G 盘写入测试 | **NOT_RUN** | 仅在 G 盘夹具/模拟根验证；未在 C/D/E/F 创建项目写入 |
| `DEPENDENCY_REINSTALLATION` | **NOT_RUN** | 未执行 `npm ci`、未重装依赖、未删除 `node_modules` |
| `STAGE36_WAVE1` | **NOT_AUTHORIZED** | 未启动正式课程/制作、未创建 Stage36 Wave1 开发分支 |
| `REMOTION_RENDER_BUDGET_ENFORCEMENT` | **PASS** | 预算模板/参数预启动拒绝与公式解析通过（受控 stub；未做正式 render） |
| `REMOTION_STILL_BUDGET_ENFORCEMENT` | **PASS** | 预算模板/参数预启动拒绝与 wrapper still 校验通过（未做正式 still） |
| `REMOTION_COMPOSITIONS_BUDGET_ENFORCEMENT` | **PASS** | 独立校准模板 + 缺省移除 + 真实受控 compositions 验证 |
| `GENERIC_GUARD_BUDGET_ENFORCEMENT` | **PASS** | 直接 guard / 改名 Operation 拦截 + 通用显式模板允许 |
| `BUDGET_PREFLIGHT` | **PASS** | 启动前模板/预算文件/参数/阈值判定测试通过 |
| `REAL_REMOTION_COMPOSITIONS` | **PASS（受控验证）** | 仅 listing/bundle/Chrome 启动路径；无视频输出 |
| `REGRESSION_TEST` | **PASS** | 40/40 |
| `HISTORICAL_PROTECTION` | **PASS** | 见 `HISTORICAL_PROTECTION_REPORT.md` |
| `STORAGE_GOVERNANCE` | **PARTIAL** | 预算机制修复完成，但运行期监控边界保留 |

## 2. 跨盘写入防护边界

### 2.1 三层能力区分

1. **启动前路径与环境约束（预防）**：工作目录、run 目录、输出/日志/缓存/配置参数、环境变量（`TEMP`/`TMP`/`npm`/Puppeteer/Playwright/Remotion 等）必须位于 G 盘项目根内，否则拒绝启动；这是治理入口层面的约束。
2. **运行期间写入监控与异常终止（检测/响应）**：动态枚举实际 ready 的非 G 盘根（C:/D:/E:/F:）及共享缓存根，按采样间隔轮询快照差异；检测到明确归属本次任务的违规写入后终止进程树并保留证据。它**不是**实时文件系统拦截，且存在采样间隔、扫描耗时和终止窗口。
3. **任务结束后审计（事后审计）**：postcheck 做全盘范围复核，报告最终状态与过程状态（过程峰值/最后大小分离）；不能代替运行期阻止已发生的写入。

### 2.2 覆盖范围

- 盘符：动态枚举所有实际 ready 的非 G 盘根（本轮为 `C:\`、`D:\`、`E:\`、`F:\`），不只检查固定缓存目录；共享缓存根/临时根/用户目录按策略轮询。
- 扫描间隔：默认监控间隔 `1000 ms`（可在策略范围内调整到最小 `200 ms`，真实 compositions 使用 200 ms）；共享缓存根每 3 tick、非 G 盘根浅层深度 1 每 10 tick、显式 strict 外部路径每 tick（实际生效受 tick 时长影响）。
- 检测方式：文件快照枚举对比 + 项目关键词/内容归属（npm 日志等）+ 运行元数据（run ID/paths）匹配；CIM 进程表按父 PID 追踪目标进程后代。
- 检测延迟：真实 compositions 实测最大单 tick 扫描 `4,883.76 ms`、最大检测延迟估计 `5.084 s`（采样间隔 + tick 扫描 + 终止耗时模型）；终止进程树耗时实测在失败尝试中约 685–1063 ms（受控真实 compositions 前三次失败尝试），不同负载下可能更长。
- 无法读取的区域：如 `System Volume Information`、`Config.Msi`、`PerfLogs`、`Recovery` 等权限拒绝目录记录为 coverage gaps，不声称已全面覆盖；任意子目录/全部系统进程写入也无法靠轮询保证实时拦截。
- 共享目录归属：仅有项目关键词/可归属证据的文件才计为违规；无关系统/其他进程写入通用文件名保留为**未归属观察项**（真实 compositions 观测 13 条），不自动删除、不误终止；无法确认归属的文件始终保留。

### 2.3 未实现/不能声称

- 未实现 OS 级文件系统沙箱、卷过滤、Windows 文件系统 minifilter 或配额；无法声称“拦截任意进程对任意路径的写入”。
- 运行期只能声称“轮询检测到明确归属本项目的事件后终止进程树并留证”。
- 真实非 G 盘写入测试为 `NOT_RUN`；T12、T23–T30 等外部根/共享根测试均为 G 盘内受控夹具/模拟根，不代表真实 C/D/E/F 项目写入。
- 绕过全部治理入口直接运行 `npx remotion`/`node`/`npm`/Blender 等不受工具约束，属于规则禁止项而非内核阻断。

## 3. 容量预算运行期边界

### 3.1 不是严格配额

3.5GB 项目根硬上限、3.2GB 预警线、Worktree 峰值上限与 G 盘 10GB 最低剩余均为十进制字节阈值：

- **启动前**：`storage-preflight.ps1` / `run-guard.ps1` / `run-remotion.ps1` 在目标子进程创建前测量当前项目根、Worktree、G 盘剩余、预计新增、安全余量并作出阻断/允许决策；这是确定性的预先约束（预防）。
- **运行期间**：`run-guard.ps1` 轮询测量项目根/Worktree/run 目录/G 盘剩余，在达到硬上限或（未获有效审批的）预警线高占用时终止进程树（检测/响应）。采样间隔、tick 扫描耗时与终止耗时构成越限窗口，窗口内可能额外写入，无法像 OS 配额一样保证磁盘占用永不越过 3.5GB。
- **不能隐藏的事实**：真实 compositions 的 tick 扫描约 2–5 秒，最大检测延迟估计 5.084 s；高负载/大目录时可能更长。若任务需要严格保证不超过 3.5GB，应停止在缺乏 OS 级配额的情况下运行高占用写入任务，或只执行预检/只读任务。

### 3.2 FIX-03 新增的审批/预算限制

- 当前主项目根已超过 3.2GB 预警线。高占用操作预计完成后越过预警线时默认阻断；仅当操作在 `approval_policy.real_context_allowed_operations` 白名单（真实上下文仅 `remotion:compositions`）、提供项目内审批文件且 `validation_scope=controlled_validation`、operation/profile/max_projected_root_bytes 精确匹配时，才允许 warning 线；硬上限 3.5GB 一律不可覆盖。
- 审批只影响运行期 warning 终止策略：preflight 已获 `WARNING_ALLOWED` 且审批有效时，运行期达到 3.2GB 预警线不终止，但达到 3.5GB 硬上限仍立即终止。该机制用于受控验证，不得扩权为正式高占用制作许可。
- `REMOTION_COMPOSITIONS` 是固定校准模板；观测峰值变化（FIX-03 run_dir 峰值较 FIX-02 +21%）提示固定数字存在漂移风险。若后续真实运行接近/超过 expected 或 total，应重新校准并如实报告，不得降低阈值或改写证据。

### 3.3 操作预算与依赖

- `DEPENDENCY_OPERATION` 模板保留但 `executable=false`；本轮未执行任何依赖安装/更新，未修改 `package.json`/`package-lock.json`，未运行 `npm ci`。
- 正式 `render/still` 未执行；`REMOTION_RENDER` 真实视频输出的实际磁盘偏差未实测（公式覆盖 mp4/webm/png/jpeg/jpg 与 cache/temp/intermediate/safety，但本次只用受控 stub 验证解析与拒绝）。不得将预算解析通过写成真实渲染验证通过。

## 4. 建议的后续治理方向（未在本轮实施）

- 如未来允许管理员级权限与专门基础设施，可评估 OS 级写入隔离/配额或独立受限账户，但本轮未实现且不得在报告中冒充已实现。
- 对当前主项目根高于 3.2GB 的状态，正式高占用操作应暂停或先做等价存储治理/归档清理（需独立审批，不在本任务范围）。
- 任何真实非 G 盘写入测试、正式 render/still 或 Stage36 Wave1 均需独立任务授权；本轮不启动。