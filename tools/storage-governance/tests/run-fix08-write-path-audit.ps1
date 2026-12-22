#requires -Version 7.0
<#
FIX-08 WP-02 write-path audit scanner (read-only except its own JSON evidence inside G:).

Scans:
  1. tools/storage-governance/** scripts: every write-like callsite with file/line/category/text.
  2. main project working tree scripts (.ps1/.cmd/.bat/.js/.mjs/.cjs/.json/.yml/.yaml),
     excluding .git/.worktrees/node_modules/evidence logs: aggregates JS write APIs and
     individually reports any non-G/temp-env/absolute-other-drive risk lines.

Text scanning is only the inventory step; classification and runtime validation are done
by WP-03/WP-04 tests and documented in WRITE_PATH_AUDIT.md.
#>
[CmdletBinding()]
param(
    [string]$EvidenceDir
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.TestOutputBoundary.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$ProjectRoot = $BoundaryInit.project_root
$DeliveryRoot = Join-Path $Wt 'experiments\Stage36StorageGovernanceFix08'
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Join-Path $DeliveryRoot 'evidence\write_path_audit' }
[void](New-ProjectBoundedOutputDirectory -Path $Evidence -WorktreeRoot $Wt -Purpose 'EvidenceDir')
$OutPath = Join-Path $Evidence 'write_path_audit.json'
$ToolsRoot = Join-Path $Wt 'tools\storage-governance'

$Patterns = [ordered]@{
    other_drive_temp_env = 'E:\\Temp|E:/Temp|C:\\Temp|C:/Temp|D:\\Temp|D:/Temp|F:\\Temp|F:/Temp|\$env:TEMP|\$env:TMP|%TEMP%|%TMP%|GetTempPath|Path\.GetTempPath|os\.tmpdir|tmpdir\(|mkdtemp'
    ps_write = 'Out-File|Set-Content|Add-Content|Tee-Object|Start-Transcript|WriteAllText|AppendAllText|Write-Utf8NoBom|Write-JsonFile|New-Item|Copy-Item|Move-Item|Remove-Item|Start-Process|RedirectStandardOutput|RedirectStandardError'
    js_write = 'createWriteStream|writeFileSync|writeFile\(|mkdtempSync|mkdirSync|copyFileSync|appendFileSync|fs\.writeFile'
    cache_env = 'npm_config_cache|REMOTION_TEMP_DIR|XDG_CACHE_HOME|SetEnvironmentVariable'
}

function Get-LineCategory {
    param([string]$Line)
    $cats = @()
    foreach ($cat in $Patterns.Keys) { if ($Line -match $Patterns[$cat]) { $cats += $cat } }
    return ,$cats
}

# ---- 1. governance scope ----
$govFiles = Get-ChildItem -LiteralPath $ToolsRoot -Recurse -File -Include *.ps1,*.js,*.mjs,*.cjs,*.json,*.yml,*.yaml -ErrorAction Stop
$govWritePoints = New-Object System.Collections.Generic.List[object]
$govTempHits = New-Object System.Collections.Generic.List[object]
foreach ($f in $govFiles) {
    $rel = $f.FullName.Substring($Wt.Length + 1).Replace('\', '/')
    $lines = @(Get-Content -LiteralPath $f.FullName -ErrorAction SilentlyContinue)
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = [string]$lines[$i]
        $cats = Get-LineCategory -Line $line
        if ($cats.Count -eq 0) { continue }
        $trim = $line.Trim()
        if ($trim.Length -gt 320) { $trim = $trim.Substring(0, 320) }
        $entry = [pscustomobject]@{ file = $rel; line = ($i + 1); categories = $cats; text = $trim }
        if ($cats -contains 'ps_write' -or $cats -contains 'js_write' -or $cats -contains 'cache_env') { $govWritePoints.Add($entry) }
        if ($cats -contains 'other_drive_temp_env') {
            $classification = 'UNEXPECTED_RISK_REVIEW'
            if ($rel -like 'tools/storage-governance/tests/run-fix08-*') {
                $classification = 'EXPECTED_NEGATIVE_TEST_OR_AUDIT_LITERAL'
            } elseif ($rel -eq 'tools/storage-governance/lib/StorageGuard.Common.ps1' -and $trim -match "'\$\{TEMP\}'|'\$\{TMP\}'") {
                $classification = 'EXPECTED_PRODUCTION_POLICY_PLACEHOLDER_TRUSTED_SIGNED_POLICY_ONLY'
            } elseif ($trim.StartsWith('#')) {
                $classification = 'EXPECTED_COMMENT_DOCUMENTATION_ONLY'
            } elseif ($rel -eq 'tools/storage-governance/tests/invoke-project-logged-command.ps1' -and ($i + 1) -le 20) {
                $classification = 'EXPECTED_COMMENT_DOCUMENTATION_ONLY'
            }
            $govTempHits.Add([pscustomobject]@{ file = $rel; line = ($i + 1); classification = $classification; text = $trim })
        }
    }
}

# ---- 2. main project working-tree scope ----
$exts = @('.ps1', '.cmd', '.bat', '.js', '.mjs', '.cjs', '.json', '.yml', '.yaml')
$projFiles = Get-ChildItem -LiteralPath $ProjectRoot -Recurse -File -Force -ErrorAction SilentlyContinue | Where-Object {
    $exts -contains $_.Extension.ToLowerInvariant() -and
    $_.FullName -notmatch '\\\.git\\|\\\.worktrees\\|\\node_modules\\|\\experiments\\Stage36[^\\]*\\evidence\\|\\experiments\\Stage36StorageGovernanceFix08\\'
}
$catCounts = [ordered]@{ other_drive_temp_env = 0; ps_write = 0; js_write = 0; cache_env = 0 }
$projRiskHits = New-Object System.Collections.Generic.List[object]
$projWriteSamples = New-Object System.Collections.Generic.List[object]
foreach ($f in $projFiles) {
    $rel = $f.FullName.Substring($ProjectRoot.Length + 1).Replace('\', '/')
    $lines = @(Get-Content -LiteralPath $f.FullName -ErrorAction SilentlyContinue)
    $fileHasWrite = $false
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = [string]$lines[$i]
        $cats = Get-LineCategory -Line $line
        if ($cats.Count -eq 0) { continue }
        $trim = $line.Trim(); if ($trim.Length -gt 320) { $trim = $trim.Substring(0, 320) }
        $fileHasWrite = $true
        foreach ($c in $cats) { $catCounts[$c] = [int]$catCounts[$c] + 1 }
        if ($cats -contains 'other_drive_temp_env') {
            $projRiskHits.Add([pscustomobject]@{ file = $rel; line = ($i + 1); categories = $cats; text = $trim; classification = 'LEGACY_PREEXISTING_TEMP_API_RISK_NOT_IN_FIX08_BASELINE_BRANCH' })
        }
        if ($projWriteSamples.Count -lt 120 -and ($cats -contains 'js_write' -or $cats -contains 'ps_write')) {
            $projWriteSamples.Add([pscustomobject]@{ file = $rel; line = ($i + 1); categories = $cats; text = $trim })
        }
    }
}

# Track which files hit each category in project scope
$projFileCatDetail = @{}
foreach ($f in $projFiles) {
    $rel = $f.FullName.Substring($ProjectRoot.Length + 1).Replace('\', '/')
    $lines = @(Get-Content -LiteralPath $f.FullName -ErrorAction SilentlyContinue)
    foreach ($line in $lines) {
        $cats = Get-LineCategory -Line ([string]$line)
        if ($cats.Count -eq 0) { continue }
        if (-not $projFileCatDetail.ContainsKey($rel)) { $projFileCatDetail[$rel] = @() }
        foreach ($c in $cats) { if ($projFileCatDetail[$rel] -notcontains $c) { $projFileCatDetail[$rel] += $c } }
    }
}
$projFileSummaries = @($projFileCatDetail.Keys | Sort-Object | ForEach-Object {
    [pscustomobject]@{ file = $_; categories = @($projFileCatDetail[$_] | Sort-Object) }
})

$summary = [ordered]@{
    governance_files_scanned = $govFiles.Count
    governance_write_points = $govWritePoints.Count
    governance_temp_hits = $govTempHits.Count
    governance_unexpected_temp_hits = @($govTempHits | Where-Object { $_.classification -eq 'UNEXPECTED_RISK_REVIEW' }).Count
    governance_hit_classifications = [ordered]@{
        expected_negative_test_or_audit_literal = @($govTempHits | Where-Object { $_.classification -eq 'EXPECTED_NEGATIVE_TEST_OR_AUDIT_LITERAL' }).Count
        expected_production_policy_placeholder = @($govTempHits | Where-Object { $_.classification -eq 'EXPECTED_PRODUCTION_POLICY_PLACEHOLDER_TRUSTED_SIGNED_POLICY_ONLY' }).Count
        expected_comment_documentation = @($govTempHits | Where-Object { $_.classification -eq 'EXPECTED_COMMENT_DOCUMENTATION_ONLY' }).Count
        unexpected_risk_review = @($govTempHits | Where-Object { $_.classification -eq 'UNEXPECTED_RISK_REVIEW' }).Count
    }
    project_files_scanned = $projFiles.Count
    project_write_files = $projFileSummaries.Count
    project_category_line_counts = $catCounts
    project_temp_risk_hits = $projRiskHits.Count
    project_temp_risk_files = @($projRiskHits | Select-Object -ExpandProperty file -Unique).Count
}
$result = [ordered]@{
    schema = 'stage36.storage_governance.fix08.write_path_audit.v1'
    generated_at_utc = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
    worktree_root = $Wt
    project_root_scanned = $ProjectRoot
    runtime_environment = [ordered]@{
        process_temp_initial = $BoundaryInit.previous_temp['TEMP'].value
        process_tmp_initial = $BoundaryInit.previous_temp['TMP'].value
        pinned_test_temp = $BoundaryInit.temp_root
        note = 'Machine process TEMP/TMP is E:\Temp; test boundary pins project test children to G: worktree .tasktmp\process-temp.'
    }
    summary = $summary
    governance_write_points = $govWritePoints.ToArray()
    governance_temp_hits = $govTempHits.ToArray()
    project_category_counts = $catCounts
    project_temp_risk_hits = $projRiskHits.ToArray()
    project_write_file_summaries = $projFileSummaries
    project_write_samples = $projWriteSamples.ToArray()
}
[IO.File]::WriteAllText($OutPath, ($result | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
Write-Output ("FIX08_WRITE_PATH_AUDIT files_governance={0} write_points={1} governance_temp_hits={2} unexpected={3} project_files={4} project_write_files={5} project_temp_risk_hits={6} out={7}" -f $summary.governance_files_scanned,$summary.governance_write_points,$summary.governance_temp_hits,$summary.governance_unexpected_temp_hits,$summary.project_files_scanned,$summary.project_write_files,$summary.project_temp_risk_hits,$OutPath)
exit 0