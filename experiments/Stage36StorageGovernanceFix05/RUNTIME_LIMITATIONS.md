# 运行时边界与未执行项说明（FIX-05）

本文件保留所有不能被误标为 PASS 的真实边界。

## 1. 真实用户信任根与真实身份认证

- `REAL_USER_TRUST_ROOT_PROVISIONING`：**BLOCKED / NOT_RUN**。
  - 当前 `Cert:\CurrentUser\My` 与 `Cert:\LocalMachine\My` 都是 0 证书/0 含私钥证书。
  - 固定外部信任根 `C:\ProgramData\Stage36StorageGovernance\trusted-public-keys.json` 与目录均不存在。
  - Agent 非管理员、非提权；不能伪造用户本人控制的外部信任根；本任务未向 C 盘写入、未创建/导出/提交用户私钥。
  - 用户初始化步骤见 `TRUST_ROOT_DESIGN_AND_ENVIRONMENT_INVESTIGATION_REPORT.md`。
- `REAL_USER_IDENTITY_AUTHENTICATION`：**NOT_RUN**。
- `CONTROLLED_CRYPTOGRAPHIC_FIXTURE`：**PASS（仅测试夹具）**。受控测试使用临时 RSA/ECDSA 密钥与 G 盘 fixture 信任根文件，身份标记为 controlled fixture；不构成真实用户授权，也不能描述为“用户审批已可用”。
- `ControlledFixture` 是测试/夹具模式开关：真实上下文（不传该开关）固定读取机器保护外部信任根并 fail-closed（T06/T07a/T09）。生产/正式操作不得使用 `ControlledFixture` 或 `-TrustRootFile`；独立审核应仅把受控夹具结果视为逻辑验证。

## 2. 真实 Remotion 与正式渲染

- `REAL_REMOTION_COMPOSITIONS`：**NOT_RUN**。
  - 原因 1：没有真实外部信任根/用户签名审批，真实上下文会 fail-closed；
  - 原因 2：项目根当前约 3.43GB，已超 3.2GB 预警线；`REMOTION_COMPOSITIONS` 投影 67,108,864 + 16,777,216 = 83,886,080 B 会使项目根超过 3.5GB 硬上限，预检应在写入前阻断（T07b/N21l 已验证 fail-closed，child_started=false）；
  - 因此没有执行真实 compositions、render 或 still。FIX-05 只运行了受控 node stub 与历史只读 FIX-03 真实证据（T10）。
- 正式 Remotion render/still：`NOT_RUN`；没有制作新视频、没有运行 `npm ci`、没有修改 `package.json`/`package-lock.json`、没有重装依赖。

## 3. 预算、监控与操作系统边界

| 边界 | 状态 | 说明 |
|---|---|---|
| Remotion render/still 预算强制 | PASS（受控入口与 64 项预算测试） | `remotion:render` / `remotion:still` 必须 `REMOTION_RENDER`；缺参数/非法参数/模板文件不匹配在子进程启动前拒绝，`child_started=false` |
| Remotion compositions 预算强制 | PASS（受控入口与 64 项预算测试） | 移除默认 `READ_ONLY`；必须显式 `REMOTION_COMPOSITIONS` 或等价校准模板；受控 stub 放行与负向均通过 |
| 运行目录签名上限 | PASS（受控测试） | 预检+运行期监控+进程树终止+终止后复查；R01–R08 验证真实文件写入/超限/ACL 失败/存活检测/CLI 覆盖拒绝 |
| `CROSS_DISK_RUNTIME_MONITORING` | **PARTIAL** | 轮询扫描与事件记录能检测 G 盘外关注根变化，但不是内核/OS 级拦截；历史 FIX-03/04 已披露限制继续保留 |
| `OS_LEVEL_HARD_LIMIT` | **NOT_IMPLEMENTED** | 3.5GB 是治理预检与运行期轮询检测阈值，不是文件系统配额/硬配额 |
| 真实非 G 盘写入测试 | **NOT_RUN** | 没有向 C/D/E/F 盘写入项目文件或测试临时文件；仅只读扫描与已有环境调查 |
| `DEPENDENCY_REINSTALLATION` | **NOT_RUN** | 明确未执行 `npm ci` |
| `STAGE36_WAVE1` | **NOT_AUTHORIZED** | 本任务不启动正式课程、不创建 Wave1 开发分支、不归档 |

## 4. 信任根机制边界

- Windows ACL 基于 `C:\ProgramData` 的 owner（SYSTEM/Administrators）与写权限限制；标准权限 Agent 不能仅靠修改项目文件替换公钥。它依赖 Windows 账户/提权边界，不等价于硬件密钥或远程不可篡改的信任服务。
- DPAPI CurrentUser 能力测试可被同用户 Agent 调用，不能作为隔离信任根，因此未用于本次信任根。
- 受控测试夹具文件位于 G 盘项目根内的临时项目（测试结束已清理）；真实共享账本目录在真实主项目根未自动创建，缺失时 fail-closed。
- 外部信任根 JSON 的 `public_key_fingerprint` 必须与 SPKI 公钥一致；旧 `fingerprint_sha256` 只能触发拒绝（T03），不存在兼容放行。

## 5. 共享主机/环境注意事项

- 运行测试时在单次命令进程内补充 Git/node PATH 以执行 Git 检查与 node stub；没有修改系统/用户 PATH。
- FIX-05 worktree 使用 `--no-checkout` + sparse-checkout（只选 `00_Overview`、`experiments/Stage36StorageGovernanceFix05`、`tools`），以在项目根已超 3.2GB 预警线的情况下避免完整 checkout 约 +108MB 使根超 3.5GB 硬上限。历史 package 文件不在 sparse 工作树磁盘上，但通过不可变 `HEAD:<path>` blob 与 diff/porcelain 双重核验未修改。
- 所有测试临时目录、日志、缓存和 worktree 都位于 G 盘项目根内；测试结束已清理 `.tasktmp` 和 `.storage-governance-runtime`，未覆盖 FIX-02/03/04 历史证据。