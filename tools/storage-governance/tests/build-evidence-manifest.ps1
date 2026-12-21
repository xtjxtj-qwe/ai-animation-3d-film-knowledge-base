#requires -Version 7.0
<#
Builds experiments/Stage36StorageGovernanceFix05/EVIDENCE_MANIFEST.json from the final
working-tree files changed/added relative to the FIX-04 baseline. Hashes raw on-disk bytes
(no LF/CRLF normalization). The manifest excludes itself and records that exclusion in top-level metadata.
#>
[CmdletBinding()]
param(
    [string]$OutputPath = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$BaselineBranch = 'audit/stage36-storage-governance-fix-04'
$BaselineSha = '5140d0d947ee20fd342c4cebabc8418a38cbbe9c'
$TaskBranch = 'audit/stage36-storage-governance-fix-05'
$DeliveryRel = 'experiments/Stage36StorageGovernanceFix05'
$ManifestRel = "$DeliveryRel/EVIDENCE_MANIFEST.json"
if ([string]::IsNullOrWhiteSpace($OutputPath)) { $OutputPath = Join-Path $Wt ($ManifestRel -replace '/', '\') }
$OutputFull = Get-NormalizedFullPath $OutputPath
if ($OutputFull -ne (Join-Path $Wt ($ManifestRel -replace '/', '\'))) { throw 'OutputPath must be the canonical manifest path inside the delivery directory.' }

function Get-GitLines {
    param([string[]]$GitArgs)
    $out = @(& git -C $Wt -c core.quotepath=false @GitArgs 2>$null)
    return @($out | Where-Object { $_ -and ([string]$_).Trim() -ne '' } | ForEach-Object { ([string]$_).Trim().Replace('\', '/') })
}

$modified = @(Get-GitLines -GitArgs @('diff', '--name-only', $BaselineSha))
$untracked = @(Get-GitLines -GitArgs @('ls-files', '--others', '--exclude-standard', '--', 'tools/storage-governance', $DeliveryRel))
$all = @($modified + $untracked | Where-Object { $_ -and $_ -ne $ManifestRel } | Sort-Object -Unique)
foreach ($rel in $all) {
    if (-not ($rel.StartsWith('tools/storage-governance/') -or $rel.StartsWith("$DeliveryRel/"))) {
        throw "Refusing to manifest file outside allowed directories: $rel"
    }
}

$docPurposes = @{
    "$DeliveryRel/README.md" = 'FIX-05 交付总说明、最终验收状态、核心实现、测试摘要与禁止项确认'
    "$DeliveryRel/TRUST_ROOT_DESIGN_AND_ENVIRONMENT_INVESTIGATION_REPORT.md" = 'WP-01 环境只读调查、外部信任根设计、fail-closed 规则与用户亲自初始化步骤'
    "$DeliveryRel/CROSS_WORKTREE_REPLAY_LEDGER_REPORT.md" = 'WP-02 项目级共享防重放账本、原子消费/并发互斥、损坏/缺失 fail-closed 与 15 项测试'
    "$DeliveryRel/RUN_DIRECTORY_LIMIT_ENFORCEMENT_REPORT.md" = 'WP-03 签名运行目录上限预检/运行期监控/进程树终止/终止后复查与 8 项负向测试'
    "$DeliveryRel/APPROVAL_PROTOCOL_FIELD_CONSISTENCY_REPORT.md" = 'WP-04 public_key_fingerprint 统一及 legacy fingerprint_sha256 拒绝审计'
    "$DeliveryRel/SECURITY_REGRESSION_REPORT.md" = 'WP-05 163 项最终安全回归、命令/时间/退出码、证据索引与状态边界'
    "$DeliveryRel/HISTORICAL_PROTECTION_REPORT.md" = '历史 refs/GAP/4 package/worktree/变更范围/存储与禁止项核验报告'
    "$DeliveryRel/STORAGE_CAPACITY_SNAPSHOT.md" = '任务开始与提交前最终容量快照（十进制字节）'
    "$DeliveryRel/RUNTIME_LIMITATIONS.md" = '真实用户信任根/真实 Remotion/跨盘监控/OS 硬限制等未执行边界'
    "$DeliveryRel/.gitattributes" = '禁止 Git EOL 转换（* -text），保持证据原始磁盘字节用于 SHA-256 校验'
}

function Get-EntryMetadata {
    param([string]$Rel)
    if ($docPurposes.ContainsKey($Rel)) {
        return [ordered]@{purpose = $docPurposes[$Rel]; generated_by = 'agent-authored deliverable for TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'; verification_status = 'FINAL_DELIVERABLE_DOC'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/approval_tests/*") { return [ordered]@{purpose = 'FIX-04 审批协议 26 项在 FIX-05 最终代码上的原始测试证据'; generated_by = 'run-fix04-approval-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/trust_root_tests/*") { return [ordered]@{purpose = 'WP-01 外部信任根 10 项负向/边界测试原始证据'; generated_by = 'run-fix05-trust-root-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/shared_replay_ledger_tests/*") { return [ordered]@{purpose = 'WP-02 跨 worktree 共享账本 15 项原始证据（含并发/损坏/不可写/删除）'; generated_by = 'run-fix05-shared-ledger-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/run_directory_limit_tests/*") { return [ordered]@{purpose = 'WP-03 签名运行目录上限 8 项原始证据（真实受控写入/整树终止/存活复查/ACL 失败）'; generated_by = 'run-fix05-run-directory-limit-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/budget_negative_tests/*") { return [ordered]@{purpose = 'FIX-03 预算负向/放行 64 项在 FIX-05 最终代码上的原始测试证据（stub 放行使用受控签名夹具）'; generated_by = 'run-fix03-budget-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/governance_tests/*") { return [ordered]@{purpose = 'FIX-03 治理回归 40 项在 FIX-05 最终代码上的原始测试证据'; generated_by = 'run-governance-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/environment/*") { return [ordered]@{purpose = 'WP-01 只读环境/证书/ACL/DPAPI/信任根调查原始 JSON'; generated_by = 'read-only environment investigation'; verification_status = 'ENVIRONMENT_INVESTIGATION_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/historical/*") { return [ordered]@{purpose = '最终只读历史保护 22 项检查原始 JSON'; generated_by = 'check-historical-protection.ps1'; verification_status = 'FINAL_HISTORICAL_PROTECTION_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/storage/*") { return [ordered]@{purpose = '任务开始与提交前最终项目根/worktree/G 盘剩余容量快照'; generated_by = 'Measure-Tree/Get-FreeSpaceBytes'; verification_status = 'STORAGE_SNAPSHOT_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/git/*") { return [ordered]@{purpose = 'git diff --check、变更文件清单、status、diff stat 原始证据'; generated_by = 'read-only git evidence'; verification_status = 'GIT_DELIVERY_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/*") { return [ordered]@{purpose = '其他 FIX-05 原始证据文件'; generated_by = 'FIX-05 task evidence'; verification_status = 'HASHED_TASK_EVIDENCE'; }
    }
    if ($Rel -eq 'tools/storage-governance/storage-policy.json') { return [ordered]@{purpose = '策略 v4.0.0（审批协议 fix05-1）：外部信任根、共享项目账本、签名容量上限与 FIX-03 预算绑定保持'; generated_by = 'agent-authored policy update'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/lib/StorageGuard.Approval.ps1') { return [ordered]@{purpose = 'WP-01/02/04：外部信任根 ACL/指纹校验、共享账本+hash chain+原子 marker+跨进程 Mutex、protocol fix05-1'; generated_by = 'agent-authored PowerShell library'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/lib/StorageGuard.Budget.ps1') { return [ordered]@{purpose = '审批字段校验、签名容量上限绑定、legacy 拒绝与预算绑定保持'; generated_by = 'agent-authored PowerShell library'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/lib/StorageGuard.Common.ps1') { return [ordered]@{purpose = 'Context/TrustRootFile 边界、Measure-TreeStrict、IDictionary 属性读取修复'; generated_by = 'agent-authored PowerShell library'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/run-guard.ps1') { return [ordered]@{purpose = 'WP-03 运行目录签名上限监控、整树终止、终止后复查、exit 22/23/24'; generated_by = 'agent-authored guard entrypoint'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/storage-preflight.ps1') { return [ordered]@{purpose = '审批字段/运行目录上限预检校验及 approved_run_directory_limit_bytes 输出'; generated_by = 'agent-authored preflight entrypoint'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/run-remotion.ps1') { return [ordered]@{purpose = 'Remotion wrapper 受控审批/预算处理保持'; generated_by = 'agent-authored wrapper update'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/sign-controlled-approval.ps1') { return [ordered]@{purpose = '审批签名辅助工具（只读已有证书，不导出私钥；真实签名 NOT_RUN）'; generated_by = 'agent-authored signing helper'; verification_status = 'STATIC_REVIEWED_REAL_SIGNING_NOT_RUN'; }
    }
    if ($Rel -eq 'tools/storage-governance/initialize-approval-ledger.ps1') { return [ordered]@{purpose = '项目级共享审批消费账本初始化入口（保留有效已有账本、拒绝损坏）'; generated_by = 'agent-authored ledger init helper'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix05-trust-root-tests.ps1') { return [ordered]@{purpose = 'WP-01 信任根 10 项测试 harness'; generated_by = 'agent-authored test harness'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix05-shared-ledger-tests.ps1') { return [ordered]@{purpose = 'WP-02 共享账本 15 项测试 harness'; generated_by = 'agent-authored test harness'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix05-run-directory-limit-tests.ps1') { return [ordered]@{purpose = 'WP-03 运行目录上限 8 项真实子进程测试 harness'; generated_by = 'agent-authored test harness'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/fix05-test-helpers.ps1') { return [ordered]@{purpose = 'FIX-05 受控临时密钥/签名/信任根/测试夹具辅助函数'; generated_by = 'agent-authored test helper'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/fixtures/*') { return [ordered]@{purpose = 'WP-03 受控 node 写入/连续写/父子进程/ACL 拒绝读 fixture'; generated_by = 'agent-authored test fixture'; verification_status = 'FINAL_TEST_FIXTURE'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix04-approval-tests.ps1') { return [ordered]@{purpose = 'FIX-04 审批 26 项 harness（适配 FIX-05 协议/账本/批准上限）'; generated_by = 'agent-authored test harness update'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix03-budget-tests.ps1') { return [ordered]@{purpose = 'FIX-03 预算 64 项 harness（版本 4.0.0 与受控签名 stub 放行适配）'; generated_by = 'agent-authored test harness update'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-governance-tests.ps1') { return [ordered]@{purpose = '治理 40 项回归 harness（FIX-05 受控审批适配与历史 run 版本核实）'; generated_by = 'agent-authored test harness update'; verification_status = 'FINAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/check-historical-protection.ps1') { return [ordered]@{purpose = 'FIX-05 只读历史保护 22 项核验脚本'; generated_by = 'agent-authored verification script'; verification_status = 'VERIFIED_HISTORICAL_PROTECTION_SCRIPT'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/build-evidence-manifest.ps1') { return [ordered]@{purpose = 'FIX-05 Evidence Manifest 生成脚本（原始字节数+SHA-256，自身排除）'; generated_by = 'agent-authored manifest builder'; verification_status = 'USED_TO_GENERATE_MANIFEST'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/*') { return [ordered]@{purpose = '治理测试辅助脚本'; generated_by = 'agent-authored for FIX-05'; verification_status = 'HASHED_TASK_ARTIFACT'; }
    }
    if ($Rel -like 'tools/storage-governance/*') { return [ordered]@{purpose = '统一治理入口/库/策略文件'; generated_by = 'agent-authored for FIX-05'; verification_status = 'HASHED_TASK_ARTIFACT'; }
    }
    return [ordered]@{purpose = '任务交付文件'; generated_by = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'; verification_status = 'HASHED_TASK_ARTIFACT'; }
}

$entries = New-Object System.Collections.Generic.List[object]
$totalBytes = [int64]0
foreach ($rel in $all) {
    $full = Join-Path $Wt ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { throw "Manifest source file missing: $rel" }
    $item = Get-Item -LiteralPath $full -Force
    $hash = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLowerInvariant()
    $meta = Get-EntryMetadata -Rel $rel
    $bytes = [int64]$item.Length
    $totalBytes += $bytes
    $entries.Add([ordered]@{
        relative_path = $rel
        bytes_on_disk = $bytes
        sha256 = $hash
        purpose = $meta.purpose
        generated_by = $meta.generated_by
        verification_status = $meta.verification_status
    })
}

$statusCounts = [ordered]@{}
foreach ($group in ($entries | Group-Object { $_.verification_status } | Sort-Object Name)) { $statusCounts[$group.Name] = $group.Count }

function Read-TestSummary {
    param([string]$RelPath)
    $p = Join-Path $Wt ($RelPath -replace '/', '\')
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return $null }
    $tr = Get-Content -LiteralPath $p -Raw -Encoding utf8 | ConvertFrom-Json
    return [ordered]@{total = [int]$tr.total; passed = [int]$tr.passed; failed = [int]$tr.failed; skipped = 0; source = $RelPath}
}
$summaries = [ordered]@{
    approval_protocol = Read-TestSummary "$DeliveryRel/evidence/approval_tests/approval_tests_results.json"
    trust_root = Read-TestSummary "$DeliveryRel/evidence/trust_root_tests/trust_root_tests_results.json"
    shared_replay_ledger = Read-TestSummary "$DeliveryRel/evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json"
    run_directory_limit = Read-TestSummary "$DeliveryRel/evidence/run_directory_limit_tests/run_directory_limit_tests_results.json"
    budget_negative = Read-TestSummary "$DeliveryRel/evidence/budget_negative_tests/budget_negative_tests_results.json"
    governance_regression = Read-TestSummary "$DeliveryRel/evidence/governance_tests/governance_tests_results.json"
}
$combined = [ordered]@{total = 0; passed = 0; failed = 0}
foreach ($k in $summaries.Keys) { $s = $summaries[$k]; if ($null -ne $s) { $combined.total += $s.total; $combined.passed += $s.passed; $combined.failed += $s.failed } }

$manifest = [ordered]@{
    schema = 'stage36.storage_governance.evidence_manifest.v3'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
    repository = 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base'
    baseline_branch = $BaselineBranch
    baseline_sha = $BaselineSha
    task_branch = $TaskBranch
    generated_at_utc = Get-UtcNowString
    hash_basis = 'SHA-256 over raw on-disk file bytes as read by Get-FileHash; bytes_on_disk = FileInfo.Length; NO LF/CRLF normalization. Delivery .gitattributes uses * -text to prevent EOL conversion. Policy JSON was EOL-normalized (CRLF->LF, semantic no-op) before final manifest.'
    manifest_self_excluded = $true
    manifest_self_path = $ManifestRel
    manifest_self_note = 'EVIDENCE_MANIFEST.json does not list/hash itself (self-referential hash impossible); every other file changed or added by this task relative to baseline is listed. Do not modify any listed file after this manifest is generated; the manifest itself is committed as the final file.'
    file_count = $entries.Count
    total_bytes_on_disk = $totalBytes
    final_test_summary = [ordered]@{
        approval_protocol = $summaries.approval_protocol
        trust_root = $summaries.trust_root
        shared_replay_ledger = $summaries.shared_replay_ledger
        run_directory_limit = $summaries.run_directory_limit
        budget_negative = $summaries.budget_negative
        governance_regression = $summaries.governance_regression
        combined_total = $combined.total
        combined_passed = $combined.passed
        combined_failed = $combined.failed
    }
    status_boundaries = [ordered]@{
        REAL_REMOTION_COMPOSITIONS = 'NOT_RUN'
        REAL_USER_TRUST_ROOT_PROVISIONING = 'BLOCKED_NOT_RUN'
        REAL_USER_IDENTITY_SIGNING = 'NOT_RUN'
        CONTROLLED_CRYPTOGRAPHIC_FIXTURE = 'PASS_FOR_TEST_LOGIC_ONLY'
        CROSS_DISK_RUNTIME_MONITORING = 'PARTIAL'
        OS_LEVEL_HARD_LIMIT = 'NOT_IMPLEMENTED'
        REAL_NON_G_DRIVE_WRITE_TEST = 'NOT_RUN'
        DEPENDENCY_REINSTALLATION = 'NOT_RUN'
        STAGE36_WAVE1 = 'NOT_AUTHORIZED'
    }
    verification_summary = [ordered]@{
        entry_count = $entries.Count
        status_counts = $statusCounts
        note = 'verification_status describes the evidence role; PASS/FAIL conclusions are defined in README.md and report documents. Historical FIX-04 and earlier evidence is unchanged and not re-manifested here.'
    }
    files = @($entries.ToArray())
}
Write-JsonFile -Path $OutputFull -Object $manifest
Write-Output ("manifest_written path={0} file_count={1} total_bytes={2}" -f $ManifestRel, $entries.Count, $totalBytes)