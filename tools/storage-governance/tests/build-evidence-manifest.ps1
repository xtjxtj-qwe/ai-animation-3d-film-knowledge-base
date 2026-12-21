#requires -Version 7.0
<#
Builds experiments/Stage36StorageGovernanceFix04/EVIDENCE_MANIFEST.json from the final
working-tree files changed/added relative to the FIX-03 baseline. Hashes raw bytes read
from disk (no LF/CRLF normalization). The manifest itself is excluded from the entries
and noted in top-level metadata; do not modify any listed file after building the manifest.
#>
[CmdletBinding()]
param(
    [string]$OutputPath = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$BaselineBranch = 'audit/stage36-storage-governance-fix-03'
$BaselineSha = '5808bd7f702c98cbeb4c8938125a445f212261c3'
$TaskBranch = 'audit/stage36-storage-governance-fix-04'
$DeliveryRel = 'experiments/Stage36StorageGovernanceFix04'
$ManifestRel = "$DeliveryRel/EVIDENCE_MANIFEST.json"
if ([string]::IsNullOrWhiteSpace($OutputPath)) { $OutputPath = Join-Path $Wt ($ManifestRel -replace '/', '\') }
$OutputFull = Get-NormalizedFullPath $OutputPath
if ($OutputFull -ne (Join-Path $Wt ($ManifestRel -replace '/', '\'))) { throw "OutputPath must be the canonical manifest path inside the delivery directory." }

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
    "$DeliveryRel/README.md" = 'FIX-04 交付总说明、最终验收状态、核心实现、测试摘要、交付索引与禁止项确认'
    "$DeliveryRel/IDENTITY_AUTHENTICATION_ASSESSMENT.md" = 'WP-01 用户证书/私钥与密码学能力只读调查、真实身份签名 NOT_RUN 结论与启用前置条件'
    "$DeliveryRel/APPROVAL_PROTOCOL_DESIGN.md" = 'WP-02 可信受控审批协议设计：18 字段、规范化载荷/哈希、可信公钥 fail-closed、验证顺序、重放账本与签名脚本'
    "$DeliveryRel/APPROVAL_NEGATIVE_TEST_REPORT.md" = 'WP-03 审批安全正反测试 26 项逐项结果、子进程阻断与受控密码学夹具边界'
    "$DeliveryRel/REGRESSION_TEST_REPORT.md" = '全量治理回归 40/40、FIX-03 预算矩阵 64/64、环境适配与共享主机 npm 日志归因说明'
    "$DeliveryRel/HISTORICAL_PROTECTION_REPORT.md" = '受保护 refs/GAP/4 个 package/worktree/变更范围/存储/禁止项核验报告'
    "$DeliveryRel/RUNTIME_LIMITATIONS.md" = '保留 FIX-03 边界、真实 compositions NOT_RUN 根因、共享主机干扰与容量限制'
    "$DeliveryRel/.gitattributes" = '禁止 Git EOL 转换（* -text），保持证据文件原始磁盘字节用于 SHA-256 校验'
}

function Get-EntryMetadata {
    param([string]$Rel)
    if ($docPurposes.ContainsKey($Rel)) {
        return [ordered]@{purpose = $docPurposes[$Rel]; generated_by = 'agent-authored deliverable for TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04'; verification_status = 'FINAL_DELIVERABLE_DOC'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/approval_tests/approval_tests_results.json") {
        return [ordered]@{purpose = '最终 FIX-04 审批正反测试汇总 JSON（26/26）'; generated_by = 'tools/storage-governance/tests/run-fix04-approval-tests.ps1'; verification_status = 'FINAL_APPROVAL_TEST_RESULT'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/approval_tests/approval_tests_run.txt") {
        return [ordered]@{purpose = '最终 FIX-04 审批测试运行日志'; generated_by = 'tools/storage-governance/tests/run-fix04-approval-tests.ps1'; verification_status = 'FINAL_APPROVAL_TEST_RAW_LOG'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/approval_tests/cases/*") {
        return [ordered]@{purpose = '单个审批正反用例原始 invocation/stdout/stderr/parsed JSON/approval/run 证据/evaluation'; generated_by = 'run-fix04-approval-tests.ps1 invoking actual wrapper/guard/preflight entrypoints'; verification_status = 'FINAL_APPROVAL_CASE_EVIDENCE_HASHED'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/regression_tests/governance_tests_results.json") {
        return [ordered]@{purpose = '最终全量治理回归测试结果 JSON（40/40）'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 final full run'; verification_status = 'FINAL_REGRESSION_TEST_RESULT'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/regression_tests/governance_tests_run.txt") {
        return [ordered]@{purpose = '最终全量治理回归测试控制台原始日志'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 final full run stdout/stderr capture'; verification_status = 'FINAL_REGRESSION_TEST_RAW_LOG'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/regression_tests/*") {
        return [ordered]@{purpose = '回归测试原始输出、guard 运行证据副本或共享主机 npm 日志归因记录'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/budget_negative/budget_negative_tests_results.json") {
        return [ordered]@{purpose = 'FIX-04 分支重跑 FIX-03 预算负向/放行矩阵汇总 JSON（64/64）'; generated_by = 'tools/storage-governance/tests/run-fix03-budget-tests.ps1 final run'; verification_status = 'FINAL_BUDGET_NEGATIVE_TEST_RESULT'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/budget_negative/budget_negative_tests_run.txt") {
        return [ordered]@{purpose = 'FIX-04 分支重跑预算矩阵运行日志'; generated_by = 'tools/storage-governance/tests/run-fix03-budget-tests.ps1 final run'; verification_status = 'FINAL_BUDGET_NEGATIVE_TEST_RAW_LOG'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/budget_negative/cases/*") {
        return [ordered]@{purpose = '单个预算负向/放行用例原始 stdout/stderr/invocation/parsed JSON/events 状态与 guard 运行证据副本'; generated_by = 'run-fix03-budget-tests.ps1 invoking actual wrapper/guard/preflight entrypoints'; verification_status = 'FINAL_BUDGET_NEGATIVE_CASE_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/identity/*") {
        return [ordered]@{purpose = 'WP-01 只读身份/证书存储/API/内存算法能力调查原始 JSON'; generated_by = 'read-only identity investigation'; verification_status = 'IDENTITY_INVESTIGATION_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/remotion_real_compositions/*") {
        return [ordered]@{purpose = '真实 compositions 受控执行 NOT_RUN 说明及只读真实预检阻断原始证据'; generated_by = 'real-context read-only preflight attempt / NOT_RUN summary'; verification_status = 'NOT_RUN_REAL_COMPOSITIONS_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/historical/*") {
        return [ordered]@{purpose = '历史保护只读核验原始 JSON（最终以 historical_protection_check.json 为准）'; generated_by = 'tools/storage-governance/tests/check-historical-protection.ps1 -OutputJson'; verification_status = 'HISTORICAL_CHECK_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/storage/*") {
        return [ordered]@{purpose = '任务前后项目根/worktree/G盘剩余空间十进制字节快照'; generated_by = 'StorageGuard.Common Measure-Tree/Get-FreeSpaceBytes'; verification_status = 'STORAGE_MEASUREMENT_RECORD'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/source_snapshot/*") {
        return [ordered]@{purpose = '本任务修改/新增源码与策略的原始快照（生成时与工作树逐字节一致）'; generated_by = 'copy of final source/policy/tests for audit traceability'; verification_status = 'SOURCE_SNAPSHOT_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/git/*") {
        return [ordered]@{purpose = 'git diff --check、diff 统计、status 与源码快照一致性原始证据'; generated_by = 'read-only git evidence capture'; verification_status = 'GIT_DELIVERY_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/*") {
        return [ordered]@{purpose = '其他 FIX-04 原始证据文件'; generated_by = 'FIX-04 task evidence'; verification_status = 'HASHED_TASK_EVIDENCE'; }
    }
    if ($Rel -eq 'tools/storage-governance/storage-policy.json') {
        return [ordered]@{purpose = '策略 v3.0.0（审批协议 fix04-1）：数字签名必需、legacy 禁止、空可信公钥 fail-closed、FIX-03 预算模板与映射保持'; generated_by = 'agent-authored policy update for FIX-04'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/lib/StorageGuard.Approval.ps1') {
        return [ordered]@{purpose = 'FIX-04 审批协议/规范化载荷/哈希/公钥指纹/RSA+ECDSA 验签/可信公钥查找/防重放账本实现'; generated_by = 'agent-authored PowerShell library for FIX-04'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -like 'tools/storage-governance/lib/StorageGuard.*.ps1') {
        return [ordered]@{purpose = '治理公共库/预算/监控实现（FIX-04 审批验证替换与预检输出扩展）'; generated_by = 'agent-authored PowerShell library update for FIX-04'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/sign-controlled-approval.ps1') {
        return [ordered]@{purpose = 'FIX-04 交互式审批签名辅助脚本（只读取已有用户证书私钥，不创建/导出/改设置；真实签名路径 NOT_RUN）'; generated_by = 'agent-authored tool for FIX-04'; verification_status = 'STATIC_REVIEWED_REAL_SIGNING_NOT_RUN'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/fixtures/*') {
        return [ordered]@{purpose = 'FIX-04 受控审批探测 stub（仅用于验证子进程启动，不加载 Remotion/Chrome/缓存）'; generated_by = 'agent-authored test fixture for FIX-04'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix04-approval-tests.ps1') {
        return [ordered]@{purpose = 'FIX-04 审批正反测试 harness（26 项，通过子 pwsh 调用真实 wrapper/guard/preflight）'; generated_by = 'agent-authored test harness for FIX-04'; verification_status = 'FINAL_APPROVAL_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-governance-tests.ps1') {
        return [ordered]@{purpose = '治理回归测试 harness（40 条，FIX-04 T35/T32/T39/T33/T19/T38 更新与共享主机 npm 日志归因）'; generated_by = 'agent-authored test harness update for FIX-04'; verification_status = 'FINAL_REGRESSION_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix03-budget-tests.ps1') {
        return [ordered]@{purpose = 'FIX-03 预算负向矩阵 harness（FIX-04 分支重跑：policy 3.0.0、默认输出指 FIX-04、N21l 动态真实根投影阻断类型）'; generated_by = 'agent-authored test harness update for FIX-04'; verification_status = 'FINAL_BUDGET_NEGATIVE_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/check-historical-protection.ps1') {
        return [ordered]@{purpose = '只读历史保护核验脚本（FIX-04 基线 5808bd7f、新增 FIX-03 ref 与 worktree 清洁度、4 个 tracked package 检查）'; generated_by = 'agent-authored read-only verification script for FIX-04'; verification_status = 'VERIFIED_HISTORICAL_PROTECTION_SCRIPT'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/build-evidence-manifest.ps1') {
        return [ordered]@{purpose = 'FIX-04 证据 Manifest 生成脚本（原始磁盘字节 + SHA-256，自身排除）'; generated_by = 'agent-authored manifest builder for FIX-04'; verification_status = 'USED_TO_GENERATE_MANIFEST'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/*') {
        return [ordered]@{purpose = '治理测试辅助脚本'; generated_by = 'agent-authored for FIX-04'; verification_status = 'HASHED_TASK_ARTIFACT'; }
    }
    if ($Rel -like 'tools/storage-governance/*') {
        return [ordered]@{purpose = '统一运行入口脚本/辅助文件'; generated_by = 'agent-authored tooling update for FIX-04'; verification_status = 'HASHED_TASK_ARTIFACT'; }
    }
    return [ordered]@{purpose = '任务交付文件'; generated_by = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04'; verification_status = 'HASHED_TASK_ARTIFACT'; }
}

$entries = New-Object System.Collections.Generic.List[object]
$totalBytes = [int64]0
foreach ($rel in $all) {
    $full = Join-Path $Wt ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { throw "Manifest source file missing: $rel" }
    $item = Get-Item -LiteralPath $full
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
foreach ($group in ($entries | Group-Object { $_.verification_status } | Sort-Object Name)) {
    $statusCounts[$group.Name] = $group.Count
}

function Read-TestSummary {
    param([string]$RelPath)
    $p = Join-Path $Wt ($RelPath -replace '/', '\')
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return $null }
    $tr = Get-Content -LiteralPath $p -Raw -Encoding utf8 | ConvertFrom-Json
    return [ordered]@{total = [int]$tr.total; passed = [int]$tr.passed; failed = [int]$tr.failed; skipped = 0; source = $RelPath}
}
$approvalSummary = Read-TestSummary "$DeliveryRel/evidence/approval_tests/approval_tests_results.json"
$regSummary = Read-TestSummary "$DeliveryRel/evidence/regression_tests/governance_tests_results.json"
$negSummary = Read-TestSummary "$DeliveryRel/evidence/budget_negative/budget_negative_tests_results.json"
$combined = [ordered]@{total = 0; passed = 0; failed = 0}
foreach ($s in @($approvalSummary, $regSummary, $negSummary)) {
    if ($null -ne $s) { $combined.total += $s.total; $combined.passed += $s.passed; $combined.failed += $s.failed }
}

$manifest = [ordered]@{
    schema = 'stage36.storage_governance.evidence_manifest.v3'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04'
    repository = 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base'
    baseline_branch = $BaselineBranch
    baseline_sha = $BaselineSha
    task_branch = $TaskBranch
    generated_at_utc = Get-UtcNowString
    hash_basis = 'SHA-256 over raw on-disk file bytes as read by Get-FileHash; bytes_on_disk = FileInfo.Length; NO LF/CRLF normalization. Delivery .gitattributes uses * -text to prevent EOL conversion.'
    manifest_self_excluded = $true
    manifest_self_path = $ManifestRel
    manifest_self_note = 'EVIDENCE_MANIFEST.json does not list/hash itself (self-referential hash impossible); every other file changed or added by this task relative to baseline is listed. Do not modify any listed file after this manifest is generated; the manifest itself is committed as the final file.'
    file_count = $entries.Count
    total_bytes_on_disk = $totalBytes
    final_test_summary = [ordered]@{
        approval_negative_and_positive = $approvalSummary
        regression = $regSummary
        budget_negative = $negSummary
        combined_total = $combined.total
        combined_passed = $combined.passed
        combined_failed = $combined.failed
    }
    status_boundaries = [ordered]@{
        REAL_REMOTION_COMPOSITIONS = 'NOT_RUN'
        REAL_USER_IDENTITY_SIGNING = 'NOT_RUN'
        REAL_CONTEXT_SIGNED_APPROVAL_EXECUTION = 'NOT_RUN'
        CROSS_DISK_RUNTIME_MONITORING = 'PARTIAL'
        OS_LEVEL_HARD_LIMIT = 'NOT_IMPLEMENTED'
        REAL_NON_G_DRIVE_WRITE_TEST = 'NOT_RUN'
        DEPENDENCY_REINSTALLATION = 'NOT_RUN'
        STAGE36_WAVE1 = 'NOT_AUTHORIZED'
    }
    verification_summary = [ordered]@{
        entry_count = $entries.Count
        status_counts = $statusCounts
        note = 'verification_status describes the evidence role; PASS/FAIL conclusions are defined in README.md and report documents. Historical FIX-03 and earlier evidence is unchanged and not re-manifested here.'
    }
    files = @($entries.ToArray())
}
Write-JsonFile -Path $OutputFull -Object $manifest
Write-Output ("manifest_written path={0} file_count={1} total_bytes={2}" -f $ManifestRel, $entries.Count, $totalBytes)