#requires -Version 7.0
<#
Builds experiments/Stage36StorageGovernanceFix03/EVIDENCE_MANIFEST.json from the final
working-tree files changed/added relative to the FIX-02 baseline. Hashes raw bytes read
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
$BaselineSha = '70580ee9ead13c2f7da364aece86361b2f9d8748'
$DeliveryRel = 'experiments/Stage36StorageGovernanceFix03'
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
    "$DeliveryRel/README.md" = '任务交付总说明、最终状态、交付索引与测试/存储摘要'
    "$DeliveryRel/BUDGET_BYPASS_FINDINGS.md" = 'F-01/F-02/F-03 预算绕过发现、代码位置、修复措施与剩余边界'
    "$DeliveryRel/REMOTION_BUDGET_MAPPING.md" = 'Remotion render/still/compositions 操作类型到预算模板的强制映射与各入口规则'
    "$DeliveryRel/REMOTION_COMPOSITIONS_BUDGET_CALIBRATION.md" = 'REMOTION_COMPOSITIONS 模板依据 FIX-02 真实运行峰值的校准方法与偏差分析'
    "$DeliveryRel/BUDGET_NEGATIVE_TEST_REPORT.md" = '实际包装器与统一 guard 负向矩阵测试结果、原始输出与分类'
    "$DeliveryRel/REGRESSION_TEST_REPORT.md" = '全量回归测试、真实 PowerShell/Blender/Remotion compositions 回归与失败记录说明'
    "$DeliveryRel/HISTORICAL_PROTECTION_REPORT.md" = '受保护 refs/GAP/package/worktree/清理/存储核验报告'
    "$DeliveryRel/RUNTIME_LIMITATIONS.md" = '保留 FIX-02 技术边界与 FIX-03 新增审批/预算机制限制说明'
    "$DeliveryRel/.gitattributes" = '禁止 Git EOL 转换（* -text），保持证据文件原始磁盘字节用于 SHA-256 校验'
}

function Get-EntryMetadata {
    param([string]$Rel)
    if ($docPurposes.ContainsKey($Rel)) {
        return [ordered]@{purpose = $docPurposes[$Rel]; generated_by = 'agent-authored deliverable for TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03'; verification_status = 'FINAL_DELIVERABLE_DOC'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/tests/governance_tests_results.json") {
        return [ordered]@{purpose = '最终全量回归测试结果 JSON'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 final full run'; verification_status = 'FINAL_REGRESSION_TEST_RESULT'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/tests/governance_tests_run.txt") {
        return [ordered]@{purpose = '最终全量回归测试控制台原始输出'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 final full run stdout/stderr capture'; verification_status = 'FINAL_REGRESSION_TEST_RAW_LOG'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/budget_negative/budget_negative_tests_results.json") {
        return [ordered]@{purpose = '最终预算负向矩阵测试汇总 JSON'; generated_by = 'tools/storage-governance/tests/run-fix03-budget-tests.ps1 final run'; verification_status = 'FINAL_BUDGET_NEGATIVE_TEST_RESULT'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/budget_negative/budget_negative_tests_run.txt") {
        return [ordered]@{purpose = '最终预算负向矩阵测试运行日志'; generated_by = 'tools/storage-governance/tests/run-fix03-budget-tests.ps1 final run'; verification_status = 'FINAL_BUDGET_NEGATIVE_TEST_RAW_LOG'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/budget_negative/cases/*") {
        return [ordered]@{purpose = '单个预算负向/放行用例原始 stdout、stderr、调用参数、解析 JSON 与 guard 事件/运行证据'; generated_by = 'run-fix03-budget-tests.ps1 invoking actual wrapper/guard/preflight entrypoints'; verification_status = 'FINAL_BUDGET_NEGATIVE_CASE_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/tests/runs/*") {
        return [ordered]@{purpose = '受控/真实 guard 运行证据（run.json/events.jsonl/stdout/stderr/run 目录副本）'; generated_by = 'tools/storage-governance/run-guard.ps1 or run-remotion.ps1 via test harness / real compositions run, copied into evidence'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/tests/*") {
        return [ordered]@{purpose = '单个回归测试用例 JSON 输出或断言记录'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 test execution'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/remotion_real_compositions_run/*") {
        return [ordered]@{purpose = '受控真实 Remotion compositions 运行证据副本（run.json/events/stdout/stderr）'; generated_by = 'run-remotion.ps1 -Action compositions with REMOTION_COMPOSITIONS + controlled validation approval; copied into evidence'; verification_status = 'REAL_REMOTION_COMPOSITIONS_CONTROLLED_VALIDATION_EVIDENCE'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/remotion_real_compositions.json") {
        return [ordered]@{purpose = '受控真实 Remotion compositions 关键配置/结果/预算摘要证据'; generated_by = 'captured from FIX-03 controlled real compositions run'; verification_status = 'REAL_REMOTION_COMPOSITIONS_CONTROLLED_VALIDATION_EVIDENCE'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/controlled_validation_approval.json") {
        return [ordered]@{purpose = '预警线高占用操作受控验证审批记录（FIX03-CTRL-COMPOSITIONS-01，validation_scope=controlled_validation）'; generated_by = 'agent-authored approval record authorized by TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03'; verification_status = 'CONTROLLED_VALIDATION_APPROVAL_RECORD'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/remotion_compositions_approval*.json") {
        return [ordered]@{purpose = 'warning-line 高占用受控验证审批记录或负向审批样本'; generated_by = 'agent-authored approval record authorized by TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03'; verification_status = 'CONTROLLED_VALIDATION_APPROVAL_RECORD'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/real_compositions_wrapper_stdout.json") {
        return [ordered]@{purpose = '受控真实 Remotion compositions 成功运行 wrapper stdout 原始捕获 JSON'; generated_by = 'run-remotion.ps1 -Action compositions stdout redirected to JSON via harness'; verification_status = 'REAL_REMOTION_COMPOSITIONS_CONTROLLED_VALIDATION_EVIDENCE'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/real_compositions_wrapper_stderr.txt") {
        return [ordered]@{purpose = '受控真实 Remotion compositions 成功运行 wrapper stderr 原始捕获（空文件）'; generated_by = 'run-remotion.ps1 -Action compositions stderr redirected to file via harness'; verification_status = 'REAL_REMOTION_COMPOSITIONS_CONTROLLED_VALIDATION_EVIDENCE'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/test_attempt_failures/*") {
        return [ordered]@{purpose = '受控真实 compositions 前三次失败尝试的原始失败证据（运行期 warning 终止 / approval 读取缺陷修复过程，未覆盖改写）'; generated_by = 'run-remotion.ps1 -Action compositions failed attempts 01-03 preserved verbatim'; verification_status = 'PRESERVED_FAILED_ATTEMPT_RAW_EVIDENCE'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/historical_protection_check.json") {
        return [ordered]@{purpose = '独立历史保护核验 JSON（本地+远程 refs/GAP/package/worktree/变更范围）'; generated_by = 'tools/storage-governance/tests/check-historical-protection.ps1 -OutputJson'; verification_status = 'HISTORICAL_CHECK_EVIDENCE_AT_AUDIT_TIME'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/storage/final_postcheck.json") {
        return [ordered]@{purpose = '最终真实项目 storage-postcheck 审计快照'; generated_by = 'tools/storage-governance/storage-postcheck.ps1 -Operation final_project_audit -OutputJson'; verification_status = 'FINAL_POSTCHECK_SNAPSHOT'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/storage/before_after_storage.json") {
        return [ordered]@{purpose = '运行前后项目根/Worktree/G盘剩余空间测量'; generated_by = 'agent capture using StorageGuard.Common Measure-Tree/Get-FreeSpaceBytes'; verification_status = 'STORAGE_MEASUREMENT_RECORD'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/cleanup_manifest.json") {
        return [ordered]@{purpose = '本轮自建临时/测试/运行目录清理清单（只清理归属明确对象）'; generated_by = 'agent-generated cleanup record'; verification_status = 'HASHED_CLEANUP_RECORD'; }
    }
    if ($Rel -eq 'tools/storage-governance/README.md') {
        return [ordered]@{purpose = '统一运行入口使用说明（强制预算、Remotion 模板绑定、重定向、监控边界、退出码、直接调用规则）'; generated_by = 'agent-authored tool documentation for FIX-03'; verification_status = 'FINAL_TOOL_DOC'; }
    }
    if ($Rel -eq 'tools/storage-governance/storage-policy.json') {
        return [ordered]@{purpose = '策略 v2.1.0：9 类预算模板、操作模板强制映射、REMOTION_COMPOSITIONS 校准与审批策略'; generated_by = 'agent-authored policy update for FIX-03'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -like 'tools/storage-governance/lib/StorageGuard.*.ps1') {
        return [ordered]@{purpose = '治理公共库/预算/监控实现（预算模板绑定、预算文件解析、渲染公式验证、路径检查、进程树）'; generated_by = 'agent-authored PowerShell library update for FIX-03'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/fixtures/*') {
        return [ordered]@{purpose = '受控测试 stub/夹具脚本（仅用于负向与监控测试，不用于正式制作）'; generated_by = 'agent-authored test stub for FIX-03'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-fix03-budget-tests.ps1') {
        return [ordered]@{purpose = 'FIX-03 预算负向矩阵与实际包装器/统一入口测试 harness'; generated_by = 'agent-authored test harness for FIX-03'; verification_status = 'FINAL_BUDGET_NEGATIVE_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-governance-tests.ps1') {
        return [ordered]@{purpose = '治理回归测试 harness（T01–T39 共 40 条，含真实工具与受控真实 compositions 回归）'; generated_by = 'agent-authored test harness update for FIX-03'; verification_status = 'FINAL_REGRESSION_TEST_HARNESS'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/check-historical-protection.ps1') {
        return [ordered]@{purpose = '独立只读历史保护核验脚本'; generated_by = 'agent-authored read-only verification script for FIX-03'; verification_status = 'VERIFIED_HISTORICAL_PROTECTION_SCRIPT'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/build-evidence-manifest.ps1') {
        return [ordered]@{purpose = '证据 Manifest 生成脚本（原始磁盘字节 + SHA-256）'; generated_by = 'agent-authored manifest builder for FIX-03'; verification_status = 'USED_TO_GENERATE_MANIFEST'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/*') {
        return [ordered]@{purpose = '治理测试辅助脚本'; generated_by = 'agent-authored for FIX-03'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    if ($Rel -like 'tools/storage-governance/*') {
        return [ordered]@{purpose = '统一运行入口脚本/辅助文件'; generated_by = 'agent-authored tooling update for FIX-03'; verification_status = 'VERIFIED_BY_FINAL_TESTS'; }
    }
    return [ordered]@{purpose = '任务交付文件'; generated_by = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03'; verification_status = 'HASHED_TASK_ARTIFACT'; }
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
$regSummary = Read-TestSummary "$DeliveryRel/evidence/tests/governance_tests_results.json"
$negSummary = Read-TestSummary "$DeliveryRel/evidence/budget_negative/budget_negative_tests_results.json"
$combined = [ordered]@{total = 0; passed = 0; failed = 0}
if ($null -ne $regSummary) { $combined.total += $regSummary.total; $combined.passed += $regSummary.passed; $combined.failed += $regSummary.failed }
if ($null -ne $negSummary) { $combined.total += $negSummary.total; $combined.passed += $negSummary.passed; $combined.failed += $negSummary.failed }

$manifest = [ordered]@{
    schema = 'stage36.storage_governance.evidence_manifest.v2'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03'
    repository = 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base'
    baseline_branch = 'audit/stage36-storage-governance-fix-02'
    baseline_sha = $BaselineSha
    task_branch = 'audit/stage36-storage-governance-fix-03'
    generated_at_utc = Get-UtcNowString
    hash_basis = 'SHA-256 over raw on-disk file bytes as read by Get-FileHash; bytes_on_disk = FileInfo.Length; NO LF/CRLF normalization. Delivery .gitattributes uses * -text to prevent EOL conversion.'
    manifest_self_excluded = $true
    manifest_self_path = $ManifestRel
    manifest_self_note = 'EVIDENCE_MANIFEST.json does not list/hash itself (self-referential hash impossible); every other file changed or added by this task relative to baseline is listed. Do not modify any listed file after this manifest is generated; the manifest itself is committed as the final file.'
    file_count = $entries.Count
    total_bytes_on_disk = $totalBytes
    final_test_summary = [ordered]@{
        regression = $regSummary
        budget_negative = $negSummary
        combined_total = $combined.total
        combined_passed = $combined.passed
        combined_failed = $combined.failed
    }
    verification_summary = [ordered]@{
        entry_count = $entries.Count
        status_counts = $statusCounts
        note = 'verification_status describes the evidence role; PASS/FAIL conclusions are defined in README.md and report documents. Historical FIX-02 evidence is unchanged and not re-manifested here.'
    }
    files = @($entries.ToArray())
}
Write-JsonFile -Path $OutputFull -Object $manifest
Write-Output ("manifest_written path={0} file_count={1} total_bytes={2}" -f $ManifestRel, $entries.Count, $totalBytes)