# Stage36 Storage Governance — FIX-04 WP-01 身份认证能力调查与评估

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`
调查时间：2026-12-21（UTC）
调查方式：只读证书存储查询、只读 API/类型可用性检查、进程内临时密钥能力自检（不写磁盘、不创建证书、不导出私钥、不修改系统安全设置）
原始证据：`evidence/identity/identity_capability_investigation.json`

## 1. 结论

**当前 Windows 环境不存在可用的用户个人代码签名证书/受保护私钥。真实用户交互式签名和真实签名审批运行状态均为 `NOT_RUN`。**

- `Cert:\CurrentUser\My`：0 个证书，0 个 `HasPrivateKey=true` 证书。
- `Cert:\LocalMachine\My`：0 个证书。
- `Cert:\CurrentUser\TrustedPublisher`：0 个证书。
- 证书 API（`Get-AuthenticodeSignature`、`Set-AuthenticodeSignature`、`New-SelfSignedCertificate`、`Export-PfxCertificate`、`Get-Certificate`）与 .NET 密码学类型（RSA / ECDSA / X509Certificate2）可用，但这只代表工具能力存在，不代表存在真实用户身份证书。
- 策略有意采用 fail-closed：真实 `storage-policy.json` 的 `budget_policy.approval_policy.trusted_public_keys` 为空数组 `[]`。没有人类用户初始化证书并把公钥钉入策略前，任何真实上下文受控审批都无法通过身份认证，更无法启动目标子进程。

## 2. 调查结果（原始快照摘录）

| 项目 | 结果 | 说明 |
| --- | --- | --- |
| PowerShell / CLR | 7.6.4 / 10.0.10 | Windows 本地环境 |
| 用户 | `lms89` / `DESKTOP-LIUV0SU` | 本地用户 |
| `Cert:\CurrentUser\My` | 0 | 无个人证书 |
| `Cert:\CurrentUser\My` HasPrivateKey | 0 | 无受保护私钥可用 |
| `Cert:\CurrentUser\Root` | 40 | 仅系统根证书 |
| `Cert:\CurrentUser\TrustedPublisher` | 0 | — |
| `Cert:\LocalMachine\My` | 0 | 机器个人存储也为空 |
| `Cert:\LocalMachine\Root` | 40 | 仅系统根证书 |
| `Get-AuthenticodeSignature` / `Set-AuthenticodeSignature` | 可用 | 仅命令行工具可用性检查 |
| `New-SelfSignedCertificate` / `Export-PfxCertificate` | 可用但未调用 | 任务禁止擅自创建证书/导出私钥/修改安全设置 |
| RSA 内存自检 | 通过 | RSA-2048 Create/SignData/VerifyData(SHA256,Pkcs1) 成功，SPKI 294 bytes，密钥对象已 Dispose |
| ECDSA 内存自检 | 通过 | nistP256 SignData/VerifyData(SHA256) 成功，SPKI 91 bytes，密钥对象已 Dispose |

**边界说明：** 内存自检生成的密钥仅用于确认本机 .NET 密码学实现可用，属于临时能力探测，**不是用户身份证书，也没有用于任何审批**。审批正反测试中的临时内存 RSA/ECDSA 密钥只钉入临时测试 fixture 策略，属于受控密码学夹具，不等同于真实用户身份认证。

## 3. 为什么不能由 Agent 自行生成用户证书或私钥

任务明确要求：

- 不得擅自创建用户证书、导出私钥、修改系统安全设置；
- 不得把 Agent 自行生成审批 JSON 视为授权；
- 不得在 Git 仓库或项目目录保存私钥。

因此 FIX-04 只实现“验证已有用户证书/受保护私钥签名”的链路，并保持真实策略 `trusted_public_keys=[]` fail-closed；没有调用 `New-SelfSignedCertificate`，没有生成 PFX/PEM 私钥文件，也没有修改证书存储或信任设置。

## 4. 真实用户授权启用前置条件（需用户本人操作）

当用户希望启用真实签名审批时，必须由用户本人在受控环境完成：

1. 在 `Cert:\CurrentUser\My` 中初始化/安装带受保护私钥的用户代码签名证书（RSA ≥ 2048 或 ECDSA P-256）。
2. 只导出**公钥** SubjectPublicKeyInfo (SPKI) Base64 与 SHA-256 指纹，以及身份 `identity`、`allowed_algorithms`，由人类审核后钉入 `tools/storage-governance/storage-policy.json` 的 `budget_policy.approval_policy.trusted_public_keys`。**绝不把私钥写入策略、Git 或项目文件。**
3. 使用 `tools/storage-governance/sign-controlled-approval.ps1` 交互式读取 `Cert:\CurrentUser\My` 私钥并签名生成审批 JSON 到 G 盘项目根内；脚本不导出私钥，私钥只驻留在进程内存用于 `SignData`。
4. 审批只能用于策略白名单内的受控验证操作（`remotion:compositions`），不能绕过 3.5GB 硬上限。

在上述步骤完成前，真实上下文 signed approval 仍为 `NOT_RUN`，真实策略对所有真实上下文审批保持 fail-closed。