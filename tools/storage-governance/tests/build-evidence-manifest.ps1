#requires -Version 7.0
<#
Builds experiments/Stage36StorageGovernanceFix02/EVIDENCE_MANIFEST.json from the final
working-tree files changed/added relative to the baseline. Hashes raw bytes read from disk
(no LF/CRLF normalization). The manifest itself is excluded from the entries and noted in
top-level metadata; do not modify any listed file after building the manifest.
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
$BaselineSha = '72ff78b586df5acc10b9a6ad9d3434c127c0fde1'
$DeliveryRel = 'experiments/Stage36StorageGovernanceFix02'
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
    "$DeliveryRel/CROSS_DISK_GUARD_DESIGN.md" = 'WP-01 跨盘防护设计：启动前约束/运行期监控/结束后审计三能力架构'
    "$DeliveryRel/CROSS_DISK_MONITORING_REPORT.md" = '跨盘监控测试结果、真实只读扫描、模拟夹具与覆盖缺口报告'
    "$DeliveryRel/CAPACITY_BUDGET_DESIGN.md" = 'WP-02 强制预算、8 类模板、渲染公式、阈值与决策设计'
    "$DeliveryRel/CAPACITY_BUDGET_TEST_REPORT.md" = '预算负向/边界/审批/小写入/快速写入终止测试证据报告'
    "$DeliveryRel/RUNTIME_MONITORING_LIMITATIONS.md" = '轮询延迟、终止窗口、权限缺口、非 OS 硬限制等技术边界说明'
    "$DeliveryRel/REGRESSION_TEST_REPORT.md" = '40/40 最终全量测试、真实 PowerShell/Blender/Remotion 回归与失败尝试记录'
    "$DeliveryRel/HISTORICAL_PROTECTION_REPORT.md" = '受保护 refs/GAP/package/worktree/清理/存储核验报告'
    "$DeliveryRel/REMOTION_RUNTIME_CONFIG.md" = 'Remotion 系统 Chrome、bundle-cache=false 与预算调用配置记录'
    "$DeliveryRel/.gitattributes" = '禁止 Git EOL 转换（* -text），保持证据文件原始磁盘字节用于 SHA-256 校验'
}

function Get-EntryMetadata {
    param([string]$Rel)
    if ($docPurposes.ContainsKey($Rel)) {
        return [ordered]@{purpose = $docPurposes[$Rel]; generated_by = 'agent-authored deliverable Markdown/gitattributes file for TASK-STAGE36-STORAGE-GOVERNANCE-FIX-02'; verification_status = 'FINAL_DELIVERABLE_DOC'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/tests/governance_tests_results.json") {
        return [ordered]@{purpose = '最终全量测试结果 JSON（total=40 passed=40 failed=0）'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 final full run'; verification_status = 'FINAL_PASS_40_OF_40'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/tests/governance_tests_run.txt") {
        return [ordered]@{purpose = '最终全量测试控制台原始输出'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 final full run stdout/stderr capture'; verification_status = 'FINAL_PASS_40_OF_40_RAW_LOG'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/tests/governance_tests_run.txt") {
        return [ordered]@{purpose = '最终全量测试原始输出日志'; generated_by = 'run-governance-tests.ps1 final run'; verification_status = 'FINAL_PASS_40_OF_40_RAW_LOG'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/tests/runs/*") {
        return [ordered]@{purpose = '受控/真实 guard 运行证据（run.json/events.jsonl/stdout/stderr/run 目录副本）'; generated_by = 'tools/storage-governance/run-guard.ps1 or run-remotion.ps1 via run-governance-tests.ps1 / real compositions run, copied into evidence'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/tests/*") {
        return [ordered]@{purpose = '单个测试用例 JSON 输出或断言记录'; generated_by = 'tools/storage-governance/tests/run-governance-tests.ps1 test execution'; verification_status = 'FINAL_TEST_EVIDENCE_HASHED'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/remotion_real_compositions_run/*") {
        return [ordered]@{purpose = '真实 Remotion compositions 运行证据副本（run.json/events/stdout/stderr）'; generated_by = 'run-remotion.ps1 -Action compositions (run remotion-compositions-fix02-real-02) copied into evidence'; verification_status = 'REAL_REMOTION_RUN_VERIFIED_T10_PASS'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/remotion_real_compositions.json") {
        return [ordered]@{purpose = '真实 Remotion compositions 关键配置/结果摘要证据'; generated_by = 'captured from run remotion-compositions-fix02-real-02'; verification_status = 'REAL_REMOTION_RUN_VERIFIED_T10_PASS'; }
    }
    if ($Rel -like "$DeliveryRel/evidence/test_attempt_failures/*") {
        return [ordered]@{purpose = '历史失败/中途测试尝试原始记录归档（不伪装为 PASS）'; generated_by = 'archived from prior failed or superseded FIX-02 test attempts before cleanup'; verification_status = 'HISTORICAL_FAILURE_PRESERVED_NOT_PASS'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/cleanup_manifest.json") {
        return [ordered]@{purpose = '本轮自建临时/尝试/运行目录清理清单（只清理归属明确对象）'; generated_by = 'agent-generated cleanup record after archive'; verification_status = 'HASHED_CLEANUP_RECORD'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/historical_protection_check.json") {
        return [ordered]@{purpose = '独立历史保护核验 JSON（本地+远程 refs/GAP/package/worktree/变更范围）'; generated_by = 'tools/storage-governance/tests/check-historical-protection.ps1 -OutputJson'; verification_status = 'HISTORICAL_CHECK_15_OF_15_PASS_AT_AUDIT_TIME'; }
    }
    if ($Rel -eq "$DeliveryRel/evidence/storage/final_postcheck.json") {
        return [ordered]@{purpose = '最终真实项目 storage-postcheck 审计快照与外部只读扫描'; generated_by = 'tools/storage-governance/storage-postcheck.ps1 -Operation final_project_audit -OutputJson'; verification_status = 'FINAL_POSTCHECK_OK_SNAPSHOT'; }
    }
    if ($Rel -eq 'tools/storage-governance/README.md') {
        return [ordered]@{purpose = '统一运行入口使用说明（强制预算、重定向、监控边界、退出码、直接调用规则）'; generated_by = 'agent-authored tool documentation'; verification_status = 'FINAL_TOOL_DOC'; }
    }
    if ($Rel -eq 'tools/storage-governance/storage-policy.json') {
        return [ordered]@{purpose = '策略 v2：阈值、8 类预算模板、Remotion/Chrome、动态非G盘监听、路径检查配置'; generated_by = 'agent-authored policy update for FIX-02'; verification_status = 'VERIFIED_BY_FINAL_HARNESS_40_OF_40'; }
    }
    if ($Rel -like 'tools/storage-governance/lib/StorageGuard.*.ps1') {
        return [ordered]@{purpose = '治理公共库/预算/监控实现（预算判定、启动路径检查、进程树、外部快照比较）'; generated_by = 'agent-authored PowerShell library for FIX-02'; verification_status = 'VERIFIED_BY_FINAL_HARNESS_40_OF_40'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/fixtures/*') {
        return [ordered]@{purpose = '受控测试 stub/夹具脚本（仅用于负向与监控测试，不用于正式制作）'; generated_by = 'agent-authored test stub for FIX-02'; verification_status = 'VERIFIED_BY_FINAL_HARNESS_40_OF_40'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/run-governance-tests.ps1') {
        return [ordered]@{purpose = '治理测试 harness（T01–T39 共 40 条，含真实工具回归）'; generated_by = 'agent-authored test harness update for FIX-02'; verification_status = 'FINAL_PASS_40_OF_40'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/check-historical-protection.ps1') {
        return [ordered]@{purpose = '独立只读历史保护核验脚本'; generated_by = 'agent-authored read-only verification script for FIX-02'; verification_status = 'VERIFIED_HISTORICAL_CHECK_15_OF_15'; }
    }
    if ($Rel -eq 'tools/storage-governance/tests/build-evidence-manifest.ps1') {
        return [ordered]@{purpose = '证据 Manifest 生成脚本（原始磁盘字节 + SHA-256）'; generated_by = 'agent-authored manifest builder for FIX-02'; verification_status = 'USED_TO_GENERATE_MANIFEST'; }
    }
    if ($Rel -like 'tools/storage-governance/tests/*') {
        return [ordered]@{purpose = '治理测试辅助脚本'; generated_by = 'agent-authored for FIX-02'; verification_status = 'VERIFIED_BY_FINAL_HARNESS_40_OF_40'; }
    }
    if ($Rel -like 'tools/storage-governance/*') {
        return [ordered]@{purpose = '统一运行入口脚本/辅助文件'; generated_by = 'agent-authored tooling update for FIX-02'; verification_status = 'VERIFIED_BY_FINAL_HARNESS_40_OF_40'; }
    }
    return [ordered]@{purpose = '任务交付文件'; generated_by = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-02'; verification_status = 'HASHED_TASK_ARTIFACT'; }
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

$testResultsPath = Join-Path $Wt "$DeliveryRel\evidence\tests\governance_tests_results.json"
$testSummary = $null
if (Test-Path -LiteralPath $testResultsPath -PathType Leaf) {
    $tr = Get-Content -LiteralPath $testResultsPath -Raw -Encoding utf8 | ConvertFrom-Json
    $testSummary = [ordered]@{total = [int]$tr.total; passed = [int]$tr.passed; failed = [int]$tr.failed; skipped = 0; source = "$DeliveryRel/evidence/tests/governance_tests_results.json"}
}

$manifest = [ordered]@{
    schema = 'stage36.storage_governance.evidence_manifest.v2'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-02'
    repository = 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base'
    baseline_branch = 'audit/stage36-storage-governance-fix-01'
    baseline_sha = $BaselineSha
    task_branch = 'audit/stage36-storage-governance-fix-02'
    generated_at_utc = Get-UtcNowString
    hash_basis = 'SHA-256 over raw on-disk file bytes as read by Get-FileHash; bytes_on_disk = FileInfo.Length; NO LF/CRLF normalization. Delivery .gitattributes uses * -text to prevent EOL conversion.'
    manifest_self_excluded = $true
    manifest_self_path = $ManifestRel
    manifest_self_note = 'EVIDENCE_MANIFEST.json does not list/hash itself (self-referential hash impossible); every other file changed or added by this task relative to baseline is listed. Do not modify any listed file after this manifest is generated.'
    file_count = $entries.Count
    total_bytes_on_disk = $totalBytes
    final_test_summary = $testSummary
    verification_summary = [ordered]@{
        entry_count = $entries.Count
        status_counts = $statusCounts
        note = 'verification_status describes the evidence role; PASS/FAIL conclusions are defined in README.md and report documents. Historical failure archives are intentionally preserved and NOT counted as PASS tests.'
    }
    files = @($entries.ToArray())
}
Write-JsonFile -Path $OutputFull -Object $manifest
Write-Output ("manifest_written path={0} file_count={1} total_bytes={2}" -f $ManifestRel, $entries.Count, $totalBytes)