# WP-01 外部可信公钥信任根：环境调查与设计报告

- 任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05`
- 采集时间（UTC）：2026-12-21T17:19:45Z（见 `evidence/environment/identity_trust_root_investigation.json`）
- 结论：**真实用户信任根当前为 `BLOCKED / NOT_RUN`**。本任务没有用户本人控制的外部可信配置，因此真实上下文（`ControlledFixture=false`）一律 fail-closed；没有用 Agent 自建密钥冒充用户身份，也没有创建或提交任何用户私钥。

## 1. 环境只读调查结果

原始 JSON：`evidence/environment/identity_trust_root_investigation.json`。

| 项目 | 实测结果 |
|---|---|
| PowerShell / OS | 7.6.4 / Microsoft Windows NT 10.0.19045.0 |
| 当前用户 / 主机 | `DESKTOP-LIUV0SU\lms89` / `DESKTOP-LIUV0SU` |
| 管理员 / 提权 | 否 / 否（非提权标准用户令牌） |
| `Cert:\CurrentUser\My` | 可访问，证书数 0，含私钥证书数 0 |
| `Cert:\LocalMachine\My` | 可访问，证书数 0，含私钥证书数 0 |
| `Cert:\CurrentUser\TrustedPublisher` | 可访问，证书数 0 |
| 数字签名/验签接口 | `Get-AuthenticodeSignature`、`Set-AuthenticodeSignature`、`New-SelfSignedCertificate`、`Get-PfxCertificate` 与 Certificate Provider 均存在 |
| .NET 密码学 | RSA、X509 类型可用；受保护数据 API 存在 |
| DPAPI CurrentUser | 用户内 roundtrip 能力可用；仅能力测试，未落盘秘密。**同用户进程（包括 Agent）都能调用，不能单独作为 Agent 隔离信任根** |
| 固定外部信任根路径 | `<CommonApplicationData>\Stage36StorageGovernance\trusted-public-keys.json`，即 `C:\ProgramData\Stage36StorageGovernance\trusted-public-keys.json` |
| 该路径/目录是否存在 | 均不存在 |
| `C:\ProgramData` ACL | owner `NT AUTHORITY\SYSTEM`；Administrators/SYSTEM FullControl；普通用户不是所有者 |
| 项目根 ACL | owner `DESKTOP-LIUV0SU\lms89`；Authenticated Users/Users 有 Modify/Write 继承权限——项目内文件可被当前用户/Agent 修改，不能作为信任根 |

本次调查没有在 C 盘创建、复制、导出或写入任何文件；`evidence/environment/identity_trust_root_investigation.json` 仅记录只读查询结果。

### 为什么不能继续使用 `storage-policy.json` 或项目内自签名 JSON

- 项目根由普通用户 `lms89` 拥有且 Agent 可写，Agent 可以修改 `storage-policy.json` 或其引用的任何项目内文件。
- `storage-policy.json` 中出现 `approval_policy.trusted_public_keys` 会被直接拒绝（T01，fail-closed）。
- 真实上下文只读取固定 OS KnownFolder `CommonApplicationData` 下的外部文件；不接受 `-TrustRootFile` 参数（T06，exit 5）。
- 受控测试夹具的信任根文件仅用于 `ControlledFixture` 测试，文件内标记为 fixture，**不构成用户授权或真实身份认证**。

## 2. 信任根设计与安全约束

实现位置：

- `tools/storage-governance/lib/StorageGuard.Approval.ps1`
  - `Read-ApprovalTrustRoot`
  - `Test-ApprovalTrustRootAcl`
  - `Get-ApprovalPublicKeyFingerprint`
- `tools/storage-governance/lib/StorageGuard.Common.ps1`（上下文/路径校验）
- `tools/storage-governance/storage-policy.json`（v4.0.0，`approval_policy.protocol_version=fix05-1`）
- `tools/storage-governance/sign-controlled-approval.ps1`（只读现有证书私钥，不创建证书、不导出私钥）

真实上下文解析规则：

1. 信任根路径固定为 `<CommonApplicationData>\Stage36StorageGovernance\trusted-public-keys.json`，不是项目内路径，不能由命令行参数覆盖（`TrustRootFile` 仅允许 `ControlledFixture` 且必须在 G 盘检测到的项目根内部）。
2. 文件必须存在、是普通文件、不是 reparse point。
3. 真实上下文检查 ACL：owner 必须是 Administrators 或 SYSTEM；broad 用户身份（Authenticated Users/Users/Everyone 等）不能有写/创建/删除权限；不满足则 `approval_external_trust_root_acl_invalid_fail_closed`。
4. JSON 必须是指定 schema `stage36.storage_governance.approval_trust_root.v1`、`root_version=1`，顶层只允许 `schema/root_version/provisioned_by/created_at_utc/trusted_public_keys`。
5. 每个 key entry 必须包含 `identity`、`public_key_fingerprint`、`public_key_spki_base64`、`status`、`allowed_algorithms`；可选 `not_before_utc/not_after_utc/note`。
6. 只接受 `public_key_fingerprint`；若出现 legacy `fingerprint_sha256` 字段，直接拒绝（T03）。
7. `public_key_spki_base64` 必须能解析为有效公钥；声明的 `public_key_fingerprint` 必须等于对 SPKI 原始字节计算的 SHA-256 小写 hex（T04 不匹配则拒绝）。
8. 算法只允许 `RSA-SHA256-PKCS1` 或 `ECDSA-P256-SHA256`；`status` 只允许 `trusted/revoked`；只有 `trusted` 且算法匹配的 key 可用于验签。
9. 文件缺失、不可读、JSON 无效、字段多余/缺失、key 被撤销、指纹不匹配、ACL 不合法，全部 fail-closed，不会退回到项目内公钥或默认空信任根。

信任根 JSON 结构（示例中的公钥/指纹必须由用户自己的证书导出，不能使用 Agent 生成的替换值）：

```json
{
  "schema": "stage36.storage_governance.approval_trust_root.v1",
  "root_version": 1,
  "provisioned_by": "USER_INTERACTIVE_INITIALIZATION",
  "created_at_utc": "2026-12-22T00:00:00Z",
  "trusted_public_keys": [
    {
      "identity": "DESKTOP-LIUV0SU\\lms89",
      "public_key_fingerprint": "<64-hex SHA-256 of SPKI DER bytes>",
      "public_key_spki_base64": "<base64 SPKI DER>",
      "status": "trusted",
      "allowed_algorithms": ["RSA-SHA256-PKCS1"]
    }
  ]
}
```

> 指纹口径：与 `Get-ApprovalPublicKeyFingerprint` 一致，对公钥 SPKI DER 原始字节取 SHA-256，小写十六进制。

## 3. 用户本人初始化步骤（需要用户独立交互，不由 Agent 代做）

当前环境没有用户代码签名证书、没有外部信任根文件，因此以下步骤必须由用户在**独立的提权/交互式会话**中完成；本任务只输出说明，不执行。

1. **准备用户身份证书（推荐在 Windows 证书存储中，不导出私钥）**
   - 在用户自己的交互会话中，检查/创建用户代码签名证书（例如放到 `Cert:\CurrentUser\My`，由用户确认主体与用途），并确认 `HasPrivateKey=true`。
   - 只导出**公钥 SPKI**（或从证书公钥计算 SPKI base64）和 SHA-256 指纹；**不要导出、提交或发给 Agent 私钥**。
2. **创建机器保护目录与信任根文件**
   - 在管理员提权 PowerShell 中创建 `C:\ProgramData\Stage36StorageGovernance\` 与 `trusted-public-keys.json`。
   - 将文件 owner 设为 `NT AUTHORITY\SYSTEM` 或 `BUILTIN\Administrators`，禁用普通用户/Users/Authenticated Users 写入权限，仅保留 Administrators/SYSTEM 的修改权限和必要的只读访问（具体 ACL 以满足 `Test-ApprovalTrustRootAcl` 为准）。
   - 确认目录和文件均不是 junction/symlink/reparse point。
3. **写入信任根 JSON**
   - 使用上一节 schema，把用户证书的 `identity`、`public_key_fingerprint`、`public_key_spki_base64`、`status=trusted`、支持算法写入 `trusted_public_keys`。
   - 检查文件在 C 盘外部路径存在且普通用户无法修改；不要把它复制到项目目录。
4. **完成真实审批前置检查（由用户验证）**
   - 在真实上下文（不传 `-ControlledFixture`、不传 `-TrustRootFile`）调用只读 preflight/guard，确认不再返回 `approval_external_trust_root_missing_fail_closed` 或 ACL 错误。
   - 真实审批仍受 policy `real_context_allowed_operations` 白名单和硬上限约束；当前项目根已超过 3.2GB 预警线，投影到 3.5GB 硬上限会先阻断。
5. **签名受控操作**
   - 用户使用 `tools/storage-governance/sign-controlled-approval.ps1`，传入 `-CertificateThumbprint`（只读取 `Cert:\CurrentUser\My` 中已有私钥）及审批字段，生成签名审批 JSON；脚本不会创建证书、导入证书或输出私钥。
   - 签名的 `maximum_project_size_bytes` 与 `maximum_run_directory_bytes` 将进入运行期/预检强制检查；不得由命令行覆盖。

## 4. 验证与状态

- 受控密码学夹具测试：`evidence/trust_root_tests/trust_root_tests_results.json`，10/10 PASS（T01–T09，仅证明代码在 fail-closed、ACL 检查、字段校验、G 盘边界、真实上下文缺失路径上的行为；**不是用户身份认证通过**）。
- 真实上下文 resolver：T07a 返回 `approval_external_trust_root_missing_fail_closed`；T07b 在 3.43GB 项目根下先被 3.5GB 硬上限阻断（exit 2，`child_started=false`）。
- **REAL_USER_TRUST_ROOT_PROVISIONING：BLOCKED / NOT_RUN**（本环境无用户外部可信配置，本任务未创建 C 盘内容，未伪造用户身份）。
- 已知边界：Windows ACL 防护依赖用户/系统权限模型；同一管理员用户在提权会话中可修改机器配置，因此它不是硬件级不可伪造身份。当前要求是：普通权限 Agent 不能仅通过项目文件替换信任公钥，且缺少外部信任根时真实上下文必须 fail-closed。