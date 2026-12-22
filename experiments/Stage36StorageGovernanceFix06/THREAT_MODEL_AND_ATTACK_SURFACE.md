# 安全边界与威胁模型（FIX-06）

## 1. 资产

1. 治理策略：`allowed_drive`、容量硬上限/预警阈值、预算模板、运行路径、允许操作、`maximum_run_directory_bytes_limit`、安全余量。
2. 用户授权签名及绑定字段：任务、操作、命令哈希、参数哈希、预算、有效期、nonce、公钥指纹。
3. 共享审批消费账本：`ledger_id`、`journal_genesis_hash`、消费记录、marking、外部锚点与 witness。
4. 历史证据与归档分支：main、Stage24/25/35 归档、FIX-01～FIX-05 审计分支、GAPS、package 文件。

## 2. 参与者与信任假设

| 参与者 | 能力 | 信任假设 |
|---|---|---|
| 普通 Agent（当前任务执行者） | 可读写项目目录（G 盘）、可运行项目脚本、与用户共享 Windows 账户、可改 CLI/环境变量、可删除项目内文件 | **不可信**；必须阻止其自改规则、伪造用户授权、静默重置账本 |
| 真实用户 | 可在交互式桌面会话中查看确认信息并进行 Windows Hello/TPM/硬件密钥验证 | 授权来源；但当前环境尚未接入/验证真实 provider |
| 管理员 / SYSTEM | 可修改 ProgramData、ACL、系统服务、进程内存 | 本任务不防御拥有管理员权限的攻击者；依赖其 provision 外部锚点 |
| OS 内核 / 硬件 | TPM、文件系统、ACL | 基础信任根；未验证恶意内核/固件 |

## 3. 攻击面与缓解

### 3.1 用户授权链路（WP-01）

| 攻击面 | 攻击方式 | 缓解/状态 |
|---|---|---|
| 同账号 Agent 静默调用签名接口 | 直接执行 `sign-controlled-approval.ps1` 读取 `Cert:\CurrentUser\My` | 先检查交互会话（`UserInteractive`、stdio 非重定向、SESSIONNAME 非 SERVICES）；当前真实 provider 不可用即 fail-closed；`REAL_USER_AUTHENTICATION=NOT_RUN` |
| 参数自动确认 | 传入 `-AutoConfirm` 等未知参数 | 参数绑定直接拒绝（U02） |
| 环境变量自动确认 | 设置 `STAGE36_APPROVAL_*` 绕过变量 | 白名单外全部显式拒绝（U03） |
| 预生成确认文件 / 自动化输入 | 构造确认 JSON 或重定向 stdin | 不读取确认文件；重定向 stdio 被拒绝；挑战哈希需控制台输入（U01/U04） |
| 授权宽泛/模糊 | 只显示“是否继续” | 展示操作、预算、命令哈希、参数哈希、容量、nonce、有效期和完整挑战哈希 |
| 确认内容与实际操作不一致 | 替换操作、命令哈希、参数哈希、容量预算、task/policy/approval/nonce | 14 字段绑定 + 挑战哈希校验；逐项拒绝（U05–U08） |
| PIN/硬件验证失败或 provider 不可用 | 无硬件、失败手势、无交互会话 | 拒绝（U09/U10）；不生成有效签名 |
| 自动创建/导出私钥 | Agent 生成证书并导出私钥 | FIX-06 不自动创建/导出私钥；真实密钥 provision 需用户外部完成 |
| 测试证书冒充真实用户 | 用受控测试证书跑通正向并行 | 测试结果标记 `CONTROLLED_TEST_FIXTURE_NOT_REAL_USER_AUTH`；`REAL_USER_AUTHENTICATION` 保持 `NOT_RUN` |

### 3.2 策略信任根（WP-02）

| 攻击面 | 攻击方式 | 缓解/状态 |
|---|---|---|
| 修改项目内策略 | 修改 `storage-policy.json` 的 drive/预算/模板/操作/运行路径 | 真实上下文不读取项目内策略；只读固定 ProgramData 外部策略 |
| `PolicyPath` 覆盖 | CLI 传入策略路径 | 真实上下文直接 `policy_path_override_rejected_fail_closed`（P08/P10） |
| 环境变量覆盖 | 设置 `STAGE36_STORAGE_POLICY_PATH` 等 | `policy_env_override_rejected_fail_closed`（P09） |
| 工作目录切换 | 从其他目录启动或伪造相对路径 | 策略路径不依赖工作目录，固定使用 `CommonApplicationData` 绝对路径 |
| 任意字节篡改 | 修改空格/注释/字段值/替换整个文件 | 外部签名覆盖策略原始字节 SHA-256；任一字节变化均拒绝（P01–P07） |
| 签名缺失/损坏/不可信密钥 | 删除 `.sig`、改签名、换 key | 验签失败/密钥不可信 fail-closed（P11–P13） |
| 外部信任锚不可用 | 删除/损坏信任根或策略 | fail-closed（P14–P16）；不在 C 盘自动创建 |
| 内嵌信任根替代外部锚 | 在策略 `approval_policy.trusted_public_keys` 中塞入 key | 结构校验明确禁止（`approval_policy.inline_trusted_public_keys_forbidden`） |

### 3.3 共享审批账本（WP-03）

| 攻击面 | 攻击方式 | 缓解/状态 |
|---|---|---|
| 删除账本后初始化 | 删除 `.storage-governance-shared/approval-ledger` 再运行初始化 | 外部签名锚点仍存在，初始化拒绝；旧审批用账本缺失 fail-closed（A） |
| 删除消费记录 | 清空 journal/删除 marking 后用已用 `approval_id` | 外部 witness 的 sequence/last_hash 高于 journal，检测回滚（B） |
| 替换 ledger_id / 新空账本 | 新建 `ledger_id` 使用旧 nonce | 外部锚点绑定原 `ledger_id` + genesis，身份不匹配拒绝（C） |
| 跨 Worktree 复制旧账本 | 复制旧快照恢复历史审批 | witness 回滚检测（D） |
| 环境/CLI 换路径 | 设置环境变量或传额外参数指向其他目录 | 固定共享路径生效；未知参数拒绝；evil 目录无写入（E） |
| 并发初始化 | 同时启动多个初始化进程/线程 | 账本互斥锁下仅一次初始化成功，其余保留已有账本；生产脚本当前全部 fail-closed（F/F2） |
| 锚点丢失 | 删除外部账本锚点期待自动生成新锚点 | 运行与初始化均 fail-closed，不自动生成（G） |
| 账本损坏/状态不一致 | 破坏 journal/meta/witness | 所有授权操作 fail-closed（H） |
| 原子消费/并发重放 | 两进程同时用同一审批 | 保留 FIX-05 跨进程互斥、原子 journal 追加与 marking 检查 |
| 重放/回滚检测接口失败 | 锚点或 witness 不可读 | fail-closed，不降级到旧 FIX-05 仅项目内账本逻辑 |

### 3.4 入口与存储边界

- 统一入口 `run-guard.ps1` / `run-remotion.ps1` 真实上下文先校验外部策略/信任根，失败时在 `child_started=false` 状态下退出。
- 项目任务文件只允许写入 G 盘项目根内；测试临时目录、证据、策略夹具和 runtime 全部位于 G 盘 Worktree/项目根内。
- 不使用系统 TEMP、AppData、外部 npm cache 存放项目任务数据；不执行 `npm ci`、不重装依赖、不执行正式 Remotion render/still。
- 未修改 main、Stage24/25/35 归档、FIX-01～FIX-05 历史提交、GAPS、package 文件。

## 4. 剩余安全边界与未验证事项

1. **真实用户认证尚未完成**：`REAL_USER_AUTHENTICATION = NOT_RUN`。当前仅实现架构、交互边界和受控测试；真实 Windows Hello/TPM/硬件密钥 provider 未集成，生产签名 fail-closed。
2. **真实外部信任锚未 provision**：ProgramData 目录及文件可能尚不存在；真实 ACL owner 校验正向路径未验证。当前普通用户直接运行真实入口会 fail-closed。
3. **可用性 DoS**：同账号 Agent 可删除项目内账本（不能伪造历史消费）；删除后系统 fail-closed 不自动重建，需人工恢复。
4. **管理员/内核威胁**：管理员可修改 ProgramData 锚点、ACL、系统时间、替换脚本或进程内存；本任务不提供对管理员级攻击的防护，也不提供远端不可变日志。
5. **受控夹具模式**：`ControlledFixture` 允许测试夹具读取 G 盘测试策略和测试密钥；它通过显式参数开启，真实调用方不得使用。受控测试 PASS 不代表真实机器或真实用户认证 PASS。
6. **Windows 时间与 TPM 状态**：审批有效期依赖系统时钟；系统时钟被管理员大幅篡改不在本机边界防护内。
7. **策略/密钥生命周期**：真实签名密钥的生成、保管、轮换、撤销、备份和 PC 隔离尚未在本次交付中实机执行，需后续独立操作和审核。