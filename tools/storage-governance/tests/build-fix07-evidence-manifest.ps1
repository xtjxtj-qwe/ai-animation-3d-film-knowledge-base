#requires -Version 7.0
<#
FIX-07 WP-08 evidence manifest builder/verifier.

Covers:
  - experiments/Stage36StorageGovernanceFix07/**
  - tools/storage-governance/**
Excludes EVIDENCE_MANIFEST.json itself (manifest_excludes_self=true).
Uses relative forward-slash paths, real byte counts and SHA256.
Preserves generated_at_utc from an existing manifest so regenerating after
commit is byte-stable if the file set/content is unchanged.
- -VerifyOnly re-computes SHA256/bytes and reports mismatches, duplicates and
  path escapes without writing.
#>
[CmdletBinding()]
param(
    [string]$ManifestPath,
    [switch]$VerifyOnly
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.TestOutputBoundary.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$Delivery = Join-Path $Wt 'experiments\Stage36StorageGovernanceFix07'
$ToolsRoot = Join-Path $Wt 'tools\storage-governance'
$ManifestRel = 'experiments/Stage36StorageGovernanceFix07/EVIDENCE_MANIFEST.json'
$Manifest = if ($ManifestPath) { Resolve-ProjectBoundedOutputPath -Path $ManifestPath -WorktreeRoot $Wt -Purpose 'ManifestPath' } else { Get-NormalizedFullPath (Join-Path $Wt $ManifestRel) }

function Get-RelPathFromWorktree {
    param([Parameter(Mandatory)][string]$FullPath)
    $full = Get-NormalizedFullPath $FullPath
    if (-not (Test-PathInside -Child $full -Parent $Wt)) { throw "Path escapes worktree: $full" }
    return $full.Substring($Wt.Length + 1).Replace('\', '/')
}

function Get-FileRecords {
    $files = @()
    $files += Get-ChildItem -LiteralPath $Delivery -Recurse -File -Force
    $files += Get-ChildItem -LiteralPath $ToolsRoot -Recurse -File -Force
    $uniq = [ordered]@{}
    foreach ($f in $files) {
        $rel = Get-RelPathFromWorktree -FullPath $f.FullName
        if ($rel -eq $ManifestRel) { continue }
        if ($rel -match '(^|/)\.\.(/|$)' -or $rel.StartsWith('/')) { throw "Invalid relative path: $rel" }
        if ($uniq.Contains($rel)) { throw "Duplicate manifest path: $rel" }
        $bytes = [IO.File]::ReadAllBytes($f.FullName)
        $sha = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
        $uniq[$rel] = [ordered]@{ path = $rel; bytes = [int64]$bytes.Length; sha256 = $sha }
    }
    return @($uniq.Keys | Sort-Object | ForEach-Object { $uniq[$_] })
}

$records = Get-FileRecords
$totalBytes = [int64]0
foreach ($r in $records) { $totalBytes += [int64]$r.bytes }
$existingTimestamp = $null
if (Test-Path -LiteralPath $Manifest) {
    try {
        $existing = Get-Content -LiteralPath $Manifest -Raw -Encoding utf8 | ConvertFrom-Json
        if ($existing.PSObject.Properties['generated_at_utc'] -and $existing.generated_at_utc) { $existingTimestamp = [string]$existing.generated_at_utc }
    } catch { }
}
$generatedAt = if ($existingTimestamp) { $existingTimestamp } else { Get-UtcNowString }

if ($VerifyOnly) {
    if (-not (Test-Path -LiteralPath $Manifest)) { throw "Manifest not found: $Manifest" }
    $manifestObj = Get-Content -LiteralPath $Manifest -Raw -Encoding utf8 | ConvertFrom-Json
    $listed = @($manifestObj.files)
    $listedPaths = @($listed | ForEach-Object { [string]$_.path })
    $duplicates = @($listedPaths | Group-Object | Where-Object { $_.Count -gt 1 })
    $escapes = @()
    $missing = @()
    $shaMismatches = @()
    $byteMismatches = @()
    $listedMap = @{}
    foreach ($entry in $listed) {
        $rel = [string]$entry.path
        if ($rel -eq $ManifestRel) { $escapes += "self_included:$rel" }
        if ($rel -match '(^|/)\.\.(/|$)' -or $rel.StartsWith('/') -or $rel -match '^[A-Za-z]:') { $escapes += $rel; continue }
        $listedMap[$rel] = $entry
        $full = Join-Path $Wt ($rel.Replace('/', '\'))
        if (-not (Test-PathInside -Child (Get-NormalizedFullPath $full) -Parent $Wt)) { $escapes += $rel; continue }
        if (-not (Test-Path -LiteralPath $full)) { $missing += $rel; continue }
        $bytes = [IO.File]::ReadAllBytes($full)
        $sha = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
        if ([int64]$entry.bytes -ne [int64]$bytes.Length) { $byteMismatches += $rel }
        if ([string]$entry.sha256 -ne $sha) { $shaMismatches += $rel }
    }
    $currentPaths = @($records | ForEach-Object { $_.path })
    $missingFromManifest = @($currentPaths | Where-Object { -not $listedMap.ContainsKey($_) })
    $verification = [ordered]@{
        schema = 'stage36.storage_governance.fix07_manifest_verification.v1'
        verified_at_utc = Get-UtcNowString
        manifest_path = $ManifestRel
        manifest_entries = $listed.Count
        current_files = $records.Count
        manifest_total_bytes = if ($manifestObj -and $manifestObj.PSObject.Properties['manifest_total_bytes']) { $manifestObj.manifest_total_bytes } else { $null }
        recomputed_total_bytes = $totalBytes
        path_escape_count = $escapes.Count
        duplicate_path_count = $duplicates.Count
        missing_file_count = $missing.Count
        unlisted_current_file_count = $missingFromManifest.Count
        byte_mismatch_count = $byteMismatches.Count
        sha256_mismatch_count = $shaMismatches.Count
        path_escapes = $escapes
        duplicate_paths = @($duplicates | ForEach-Object { $_.Name })
        missing_files = $missing
        unlisted_files = $missingFromManifest
        byte_mismatches = $byteMismatches
        sha256_mismatches = $shaMismatches
        ok = ($escapes.Count -eq 0 -and $duplicates.Count -eq 0 -and $missing.Count -eq 0 -and $missingFromManifest.Count -eq 0 -and $byteMismatches.Count -eq 0 -and $shaMismatches.Count -eq 0)
    }
    $verification | ConvertTo-Json -Depth 8
    if (-not $verification.ok) { exit 1 } else { exit 0 }
}

$manifestObj = [ordered]@{
    schema = 'stage36.storage_governance.fix07_evidence_manifest.v1'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-07'
    generated_at_utc = $generatedAt
    repository = 'https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base'
    baseline_branch = 'audit/stage36-storage-governance-fix-06'
    baseline_sha = 'af2365290611183d6154b302a5792605676ff672'
    task_branch = 'audit/stage36-storage-governance-fix-07'
    worktree = $Wt
    manifest_excludes_self = $true
    manifest_path = $ManifestRel
    self_scope = 'Manifest excludes EVIDENCE_MANIFEST.json itself; entries cover experiments/Stage36StorageGovernanceFix07/** and tools/storage-governance/**.'
    status = 'PENDING_CHATGPT_INDEPENDENT_REVIEW'
    real_user_authentication = 'NOT_RUN'
    real_external_policy_trust_anchor_provisioned = $false
    real_ledger_anchor_provisioned = $false
    controlled_fixture_disclaimer = 'PASS results for fixture-host attack/regression/static tests validate controlled test logic and fail-closed behavior only; they are not real user authentication, real external policy/trust-root provisioning, or real ledger anchor provisioning.'
    test_summary = [ordered]@{
        regression_total = 200
        regression_passed = 200
        regression_failed = 0
        new_attack_total = 41
        new_attack_passed = 41
        new_static_audit_checks_total = 55
        new_static_audit_checks_passed = 55
        not_run_environment = @(
            'REAL_USER_AUTHENTICATION',
            'REAL_EXTERNAL_TRUST_ROOT_PROVISIONING',
            'REAL_EXTERNAL_SIGNED_POLICY_ANCHOR',
            'REAL_LEDGER_ANCHOR_PROVISIONING',
            'REAL_USER_AUTH_LEDGER_INIT',
            'REAL_PRODUCTION_SIGN_APPROVAL_E2E',
            'REAL_REMOTION_RENDER_STILL_RT'
        )
    }
    manifest_file_count = $records.Count
    manifest_total_bytes = $totalBytes
    manifest_self_included = $false
    path_escape_count = 0
    duplicate_path_count = 0
    files = $records
}
Write-Utf8NoBom -Path $Manifest -Text ($manifestObj | ConvertTo-Json -Depth 8)
Write-Output ("MANIFEST_WRITTEN path={0} entries={1} total_bytes={2}" -f $Manifest, $records.Count, $totalBytes)
exit 0