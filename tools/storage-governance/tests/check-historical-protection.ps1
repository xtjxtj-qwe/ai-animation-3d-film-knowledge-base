#requires -Version 7.0
<#
Read-only historical protection verification for TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05.
Checks local and remote protected refs (including FIX-04 baseline), GAPS.md blob,
tracked package.json/package-lock.json, worktree locations, tracked/untracked diff scope,
FIX-01, FIX-02, FIX-03 and FIX-04 worktree cleanliness, 4 tracked package files, and storage metrics.
No file is modified by this script except the optional -OutputJson inside the G: project root.
#>
[CmdletBinding()]
param(
    [string]$OutputJson = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$BaselineSha = '5140d0d947ee20fd342c4cebabc8418a38cbbe9c'
$ExpectedRefs = [ordered]@{
    'main' = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f'
    'archive/stage24-bridge-foundation-01' = '7d619ea0531f01777b3410d651f2c0c25429edde'
    'archive/stage25-bridge-foundation-01' = '0deb0e13a17fe498653f23408901c6418c5f27a3'
    'archive/stage35-ero-07' = '0047d59087b8266cf361a6a3bf7d58ee4e126fc0'
    'audit/stage36-dependency-installation-01' = 'd53ea8a509607fd9280450e5d02b03e126282249'
    'audit/stage36-storage-governance-fix-01' = '72ff78b586df5acc10b9a6ad9d3434c127c0fde1'
    'audit/stage36-storage-governance-fix-02' = '70580ee9ead13c2f7da364aece86361b2f9d8748'
    'audit/stage36-storage-governance-fix-03' = '5808bd7f702c98cbeb4c8938125a445f212261c3'
    'audit/stage36-storage-governance-fix-04' = '5140d0d947ee20fd342c4cebabc8418a38cbbe9c'
}
$ExpectedGapBlob = '52e0a76c14e92b07e28a952386e2eae87e7d181f'
$ExpectedClosedTokenCount = 5

function Get-GitTrimmed {
    param([string]$RepoPath, [string[]]$GitArgs)
    $out = & git -C $RepoPath @GitArgs 2>$null
    return (@($out) -join "`n").Trim()
}

$checks = New-Object System.Collections.Generic.List[object]
function Add-Check {
    param([string]$Id, [bool]$Passed, [string]$Detail)
    $checks.Add([ordered]@{id = $Id; passed = $Passed; detail = $Detail})
}

# 1. local protected refs
$localRefs = [ordered]@{}
foreach ($refName in $ExpectedRefs.Keys) {
    $actual = Get-GitTrimmed -RepoPath $MainRoot -GitArgs @('rev-parse', '--verify', $refName)
    $expected = $ExpectedRefs[$refName]
    $ok = ($actual -eq $expected)
    $localRefs[$refName] = [ordered]@{expected = $expected; actual = $actual; match = $ok}
    Add-Check "local_ref_$refName" $ok "expected=$expected actual=$actual"
}

# 2. remote protected refs (origin)
$remoteRefs = [ordered]@{}
$remoteError = $null
$remoteLines = @()
for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
        $remoteLines = @(& git -C $MainRoot ls-remote --heads origin 2>$null)
        if ($remoteLines.Count -gt 0) { $remoteError = $null; break }
    } catch {
        $remoteError = $_.Exception.Message
    }
    Start-Sleep -Seconds 2
}
if ($remoteLines.Count -eq 0 -and $null -eq $remoteError) { $remoteError = 'empty git ls-remote output' }
$remoteMap = @{}
foreach ($line in $remoteLines) {
    if ($line -match '^([0-9a-fA-F]{40})\s+refs/heads/(.+)$') {
        $remoteMap[$Matches[2].Trim()] = $Matches[1].ToLowerInvariant()
    }
}
$remoteAllMatch = ($null -eq $remoteError)
foreach ($refName in $ExpectedRefs.Keys) {
    $actual = if ($remoteMap.ContainsKey($refName)) { $remoteMap[$refName] } else { $null }
    $expected = $ExpectedRefs[$refName]
    $ok = ($actual -eq $expected)
    if (-not $ok) { $remoteAllMatch = $false }
    $remoteRefs[$refName] = [ordered]@{expected = $expected; actual = $actual; match = $ok}
}
Add-Check 'remote_refs_origin' $remoteAllMatch "error=$remoteError"

# 3. GAPS.md blob and CLOSED token count unchanged
$baselineGap = Get-GitTrimmed -RepoPath $MainRoot -GitArgs @('rev-parse', "${BaselineSha}:00_Overview/GAPS.md")
$currentGap = Get-GitTrimmed -RepoPath $Wt -GitArgs @('hash-object', '00_Overview/GAPS.md')
$gapText = Get-Content -LiteralPath (Join-Path $Wt '00_Overview/GAPS.md') -Raw -Encoding utf8
$closedCount = ([regex]::Matches($gapText, '(?m)\bCLOSED\b')).Count
Add-Check 'gaps_blob_unchanged' ($baselineGap -eq $ExpectedGapBlob -and $currentGap -eq $baselineGap) "baseline=$baselineGap current=$currentGap"
Add-Check 'gaps_closed_token_count' ($closedCount -eq $ExpectedClosedTokenCount) "expected=$ExpectedClosedTokenCount actual=$closedCount"

# 4. package.json / package-lock.json unchanged
$pkgFiles = @(& git -C $Wt ls-files -- ':(glob)**/package.json' ':(glob)**/package-lock.json' 2>$null | Where-Object { $_ -and $_.Trim() -ne '' } | Select-Object -Unique)
$pkgDiff = @()
if ($pkgFiles.Count -gt 0) {
    $pkgDiff = @(& git -C $Wt diff --name-only $BaselineSha -- @pkgFiles 2>$null | Where-Object { $_ -and $_.Trim() -ne '' })
}
$pkgPorcelain = @(& git -C $Wt status --porcelain -- ':(glob)**/package.json' ':(glob)**/package-lock.json' 2>$null | Where-Object { $_ -and $_.Trim() -ne '' })
$pkgHashes = @()
foreach ($pf in $pkgFiles) {
    $baseHash = Get-GitTrimmed -RepoPath $MainRoot -GitArgs @('rev-parse', "${BaselineSha}:$pf")
    # Sparse checkout in this worktree may omit non-selected package paths; compare
    # the immutable HEAD tree blob (and rely on diff/porcelain above for worktree/index).
    $curHash = Get-GitTrimmed -RepoPath $Wt -GitArgs @('rev-parse', "HEAD:$pf")
    $worktreePresent = Test-Path -LiteralPath (Join-Path $Wt ($pf -replace '/', '\'))
    $pkgHashes += [ordered]@{path = $pf; baseline_blob = $baseHash; current_blob = $curHash; comparison_source = 'HEAD_tree_blob_sparse_worktree_safe'; worktree_file_present = $worktreePresent; match = ($baseHash -eq $curHash)}
}
$pkgAllMatch = ($pkgDiff.Count -eq 0 -and $pkgPorcelain.Count -eq 0 -and @($pkgHashes | Where-Object { -not $_.match }).Count -eq 0)
Add-Check 'package_json_and_lock_unchanged' $pkgAllMatch "tracked_count=$($pkgFiles.Count) baseline_diff=$($pkgDiff.Count) porcelain=$($pkgPorcelain.Count)"
Add-Check 'package_tracked_count_is_4' ($pkgFiles.Count -eq 4) "expected=4 actual=$($pkgFiles.Count)"

# 5. worktrees all inside G project root
$wtListOut = @(& git -C $Wt worktree list --porcelain 2>$null)
$wtPaths = @()
foreach ($line in $wtListOut) { if ($line -like 'worktree *') { $wtPaths += ($line.Substring(9).Trim()) } }
$outsideWorktrees = @($wtPaths | Where-Object { -not (Test-PathInside -Child (Get-NormalizedFullPath $_) -Parent $MainRoot) })
Add-Check 'worktrees_inside_g_project_root' ($outsideWorktrees.Count -eq 0) "total=$($wtPaths.Count) outside=$($outsideWorktrees.Count)"
$worktreeSizes = @()
foreach ($wp in $wtPaths) {
    $wm = Measure-Tree -Path $wp
    $worktreeSizes += [ordered]@{path = $wp; bytes = [int64]$wm.bytes; files = [int64]$wm.files}
}

# 6. tracked/untracked changes limited to allowed directories
$diffPaths = @(& git -C $Wt diff --name-only $BaselineSha 2>$null | Where-Object { $_ -and $_.Trim() -ne '' } | ForEach-Object { ([string]$_).Replace('\', '/') })
$untrackedPaths = @(& git -C $Wt ls-files --others --exclude-standard 2>$null | Where-Object { $_ -and $_.Trim() -ne '' } | ForEach-Object { ([string]$_).Replace('\', '/') })
$statusPaths = @($diffPaths + $untrackedPaths | Select-Object -Unique)
$allChangedPaths = @($diffPaths + $untrackedPaths | Select-Object -Unique)
$disallowedPaths = @($allChangedPaths | Where-Object { -not ($_.StartsWith('tools/storage-governance/') -or $_.StartsWith('experiments/Stage36StorageGovernanceFix05/')) })
Add-Check 'changes_limited_to_allowed_directories' ($disallowedPaths.Count -eq 0) "changed_paths=$($allChangedPaths.Count) disallowed=$($disallowedPaths -join ',')"

# 7. previous worktrees remain present and clean (protected FIX-01 and FIX-02 evidence)
$prev01 = Join-Path $MainRoot '.worktrees\stage36-storage-governance-fix-01'
$prev01Exists = Test-Path -LiteralPath $prev01
$prev01Status = @()
if ($prev01Exists) { $prev01Status = @(& git -C $prev01 status --porcelain 2>$null | Where-Object { $_ -and $_.Trim() -ne '' }) } else { $prev01Status = @('missing') }
$prev01Clean = ($prev01Exists -and @($prev01Status).Count -eq 0)
Add-Check 'previous_fix01_worktree_clean' $prev01Clean "exists=$prev01Exists dirty_entries=$(@($prev01Status).Count)"
$prev02 = Join-Path $MainRoot '.worktrees\stage36-storage-governance-fix-02'
$prev02Exists = Test-Path -LiteralPath $prev02
$prev02Status = @()
if ($prev02Exists) { $prev02Status = @(& git -C $prev02 status --porcelain 2>$null | Where-Object { $_ -and $_.Trim() -ne '' }) } else { $prev02Status = @('missing') }
$prev02Clean = ($prev02Exists -and @($prev02Status).Count -eq 0)
Add-Check 'previous_fix02_worktree_clean' $prev02Clean "exists=$prev02Exists dirty_entries=$(@($prev02Status).Count)"
$prev03 = Join-Path $MainRoot '.worktrees\stage36-storage-governance-fix-03'
$prev03Exists = Test-Path -LiteralPath $prev03
$prev03Status = @()
if ($prev03Exists) { $prev03Status = @(& git -C $prev03 status --porcelain 2>$null | Where-Object { $_ -and $_.Trim() -ne '' }) } else { $prev03Status = @('missing') }
$prev03Clean = ($prev03Exists -and @($prev03Status).Count -eq 0)
Add-Check 'previous_fix03_worktree_clean' $prev03Clean "exists=$prev03Exists dirty_entries=$(@($prev03Status).Count)"
$prev04 = Join-Path $MainRoot '.worktrees\stage36-storage-governance-fix-04'
$prev04Exists = Test-Path -LiteralPath $prev04
$prev04Status = @()
if ($prev04Exists) { $prev04Status = @(& git -C $prev04 status --porcelain 2>$null | Where-Object { $_ -and $_.Trim() -ne '' }) } else { $prev04Status = @('missing') }
$prev04Clean = ($prev04Exists -and @($prev04Status).Count -eq 0)
Add-Check 'previous_fix04_worktree_clean' $prev04Clean "exists=$prev04Exists dirty_entries=$(@($prev04Status).Count)"

# 8. storage metrics
$rootSize = Measure-Tree -Path $MainRoot
$wtSize = Measure-Tree -Path $Wt
$gFree = Get-FreeSpaceBytes -DriveOrRoot 'G:'
Add-Check 'project_root_below_hard_limit' ([int64]$rootSize.bytes -lt 3500000000) "bytes=$($rootSize.bytes)"
Add-Check 'g_free_above_minimum' ($gFree -ge 10000000000) "bytes=$gFree"

$passedCount = @($checks | Where-Object { $_.passed }).Count
$failedCount = @($checks | Where-Object { -not $_.passed }).Count
$result = [ordered]@{
    schema = 'stage36.storage_governance.historical_protection_check.v1'
    checked_at_utc = Get-UtcNowString
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
    repository = 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base'
    baseline_branch = 'audit/stage36-storage-governance-fix-04'
    baseline_sha = $BaselineSha
    task_branch = 'audit/stage36-storage-governance-fix-05'
    worktree = $Wt
    project_root = $MainRoot
    local_refs = $localRefs
    remote_refs_origin = $remoteRefs
    remote_error = $remoteError
    gaps_md = [ordered]@{baseline_blob_sha = $baselineGap; current_blob_sha = $currentGap; closed_token_count = $closedCount; expected_closed_token_count = $ExpectedClosedTokenCount}
    package_files = [ordered]@{tracked_count = $pkgFiles.Count; tracked_files = $pkgFiles; baseline_diff = $pkgDiff; porcelain_status = $pkgPorcelain; hashes = $pkgHashes}
    worktrees = [ordered]@{paths = $wtPaths; outside_project_root = $outsideWorktrees}
    change_scope = [ordered]@{tracked_diff_paths = $diffPaths; untracked_paths = $untrackedPaths; status_paths = $statusPaths; all_changed_paths_count = $allChangedPaths.Count; disallowed_paths = $disallowedPaths}
    previous_fix01 = [ordered]@{worktree = $prev01; exists = $prev01Exists; clean = $prev01Clean; dirty_entries = $prev01Status.Count}
    previous_fix02 = [ordered]@{worktree = $prev02; exists = $prev02Exists; clean = $prev02Clean; dirty_entries = @($prev02Status).Count}
    previous_fix03 = [ordered]@{worktree = $prev03; exists = $prev03Exists; clean = $prev03Clean; dirty_entries = @($prev03Status).Count}
    previous_fix04 = [ordered]@{worktree = $prev04; exists = $prev04Exists; clean = $prev04Clean; dirty_entries = @($prev04Status).Count}
    storage = [ordered]@{project_root_bytes = [int64]$rootSize.bytes; project_root_files = [int64]$rootSize.files; worktree_bytes = [int64]$wtSize.bytes; worktree_files = [int64]$wtSize.files; g_free_bytes = $gFree; project_root_hard_limit_bytes = 3500000000; project_root_warning_bytes = 3200000000; g_free_min_bytes = 10000000000; worktree_sizes = $worktreeSizes}
    checks = @($checks.ToArray())
    summary = [ordered]@{total_checks = $checks.Count; passed = $passedCount; failed = $failedCount; all_checks_passed = ($failedCount -eq 0)}
}
if (-not [string]::IsNullOrWhiteSpace($OutputJson)) {
    $outFull = Get-NormalizedFullPath $OutputJson
    if (-not (Test-AllowedDrive -Path $outFull -AllowedDrive 'G:') -or -not (Test-PathInside -Child $outFull -Parent $MainRoot)) {
        throw "OutputJson must be inside G: project root: $outFull"
    }
    Write-JsonFile -Path $outFull -Object $result
}
$result | ConvertTo-Json -Depth 12
if ($failedCount -gt 0) { exit 1 }
exit 0