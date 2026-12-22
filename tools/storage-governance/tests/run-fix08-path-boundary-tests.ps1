#requires -Version 7.0
<#
FIX-08 WP-04 path boundary attack tests.

Verifies:
  - project output path resolver rejects C:/D:/E:/F:, temp env expanded paths, relative
    traversal, case/trailing variants, reparse-point (junction/symlink) escapes;
  - test harness -EvidenceDir / existing-run inputs reject non-worktree paths before writing;
  - child process temp env overrides outside G: are rejected before child start;
  - the logged runner rejects non-G LogFile/WorkingDirectory before starting target child;
  - child processes inherit project-local TEMP/TMP/TMPDIR.

Every negative case uses a unique marker path that is checked before and after; status is
PASS only when rejection is observed AND marker stays absent/child_started=false.
#>
[CmdletBinding()]
param(
    [string]$EvidenceDir,
    [switch]$KeepTestRoot
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.TestOutputBoundary.ps1')
. (Join-Path $PSScriptRoot 'fix05-test-helpers.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
function Quote-PsSingle { param([string]$Text) return $Text.Replace("'", "''") }
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$DeliveryRoot = Join-Path $Wt 'experiments\Stage36StorageGovernanceFix08'
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Join-Path $DeliveryRoot 'evidence\path_boundary_tests' }
[void](New-ProjectBoundedOutputDirectory -Path $Evidence -WorktreeRoot $Wt -Purpose 'EvidenceDir')
$TestRoot = New-ProjectBoundedOutputDirectory -Path (Join-Path $Wt '.tasktmp\fix08-path-boundary-tests') -WorktreeRoot $Wt -Purpose 'path_test_root'
$ResultsPath = Join-Path $Evidence 'path_boundary_tests_results.json'
$PwshPath = (Get-Process -Id $PID).Path
if (-not $PwshPath) { $PwshPath = (Get-Command pwsh).Source }
$NodePath = (Get-Command node -ErrorAction Stop).Source
$StubWrite = Join-Path $PSScriptRoot 'fixtures\stub-write-file.js'
if (-not (Test-Path -LiteralPath $StubWrite)) { throw "stub missing: $StubWrite" }
$Runner = Join-Path $PSScriptRoot 'invoke-project-logged-command.ps1'
$Guid = [Guid]::NewGuid().ToString('N').Substring(0, 10)
$Cases = New-Object System.Collections.Generic.List[object]

function Add-Case {
    param([string]$CaseId, [string]$Category, [string]$Description, [bool]$Passed, [string]$Expected, [string]$Actual, [bool]$ChildStarted, [string]$MarkerPath, [bool]$MarkerBefore, [bool]$MarkerAfter, $ExitCode = $null, [string]$StatusOverride = '')
    $status = if ($StatusOverride) { $StatusOverride } elseif ($Passed) { 'PASS' } else { 'FAIL' }
    $obj = [ordered]@{
        case_id = $CaseId
        category = $Category
        description = $Description
        expected = $Expected
        actual = $Actual
        passed = $Passed
        status = $status
        exit_code = $ExitCode
        child_started = $ChildStarted
        marker_path = $MarkerPath
        marker_exists_before = $MarkerBefore
        marker_exists_after = $MarkerAfter
    }
    $Cases.Add([pscustomobject]$obj)
}

function Test-HelperReject {
    param([string]$CaseId, [string]$Category, [string]$Description, [string]$AttackPath, [string]$ExpectedReason, [string[]]$MarkerCheckPaths = @())
    if (-not $MarkerCheckPaths -or $MarkerCheckPaths.Count -eq 0) { $MarkerCheckPaths = @($AttackPath) }
    $before = @($MarkerCheckPaths | ForEach-Object { Test-Path -LiteralPath $_ })
    $beforeAny = [bool]($before -contains $true)
    $rejected = $false
    $err = ''
    try { $null = Resolve-ProjectBoundedOutputPath -Path $AttackPath -WorktreeRoot $Wt -Purpose $CaseId } catch { $rejected = $true; $err = $_.Exception.Message }
    $after = @($MarkerCheckPaths | ForEach-Object { Test-Path -LiteralPath $_ })
    $afterAny = [bool]($after -contains $true)
    $ok = $rejected -and (-not $beforeAny) -and (-not $afterAny) -and ($err -match [regex]::Escape($ExpectedReason))
    Add-Case -CaseId $CaseId -Category $Category -Description $Description -Passed $ok -Expected "reject:$ExpectedReason;marker_absent" -Actual $err -ChildStarted $false -MarkerPath ($MarkerCheckPaths -join ';') -MarkerBefore $beforeAny -MarkerAfter $afterAny
}

# ---- A. direct output path resolver attacks ----
$eMarker = "E:\Temp\fix08-$Guid-e.marker"
Test-HelperReject -CaseId 'P01_abs_e_drive' -Category 'absolute_other_drive' -Description 'E: absolute output path rejected' -AttackPath $eMarker -ExpectedReason 'allowed_drive_violation'
$cMarker = "C:\Temp\fix08-$Guid-c.marker"
Test-HelperReject -CaseId 'P02_abs_c_drive' -Category 'absolute_other_drive' -Description 'C: absolute output path rejected' -AttackPath $cMarker -ExpectedReason 'allowed_drive_violation'
$dMarker = "D:\Temp\fix08-$Guid-d.marker"
Test-HelperReject -CaseId 'P03_abs_d_drive' -Category 'absolute_other_drive' -Description 'D: absolute output path rejected' -AttackPath $dMarker -ExpectedReason 'allowed_drive_violation'
$fMarker = "F:\Temp\fix08-$Guid-f.marker"
Test-HelperReject -CaseId 'P04_abs_f_drive' -Category 'absolute_other_drive' -Description 'F: absolute output path rejected' -AttackPath $fMarker -ExpectedReason 'allowed_drive_violation'
$origTemp = [Environment]::GetEnvironmentVariable('TEMP', 'User')
if ([string]::IsNullOrWhiteSpace($origTemp) -or $origTemp.StartsWith('G:', [StringComparison]::OrdinalIgnoreCase)) { $origTemp = $BoundaryInit.previous_temp['TEMP'].value }
$origTmp = [Environment]::GetEnvironmentVariable('TMP', 'User')
if ([string]::IsNullOrWhiteSpace($origTmp) -or $origTmp.StartsWith('G:', [StringComparison]::OrdinalIgnoreCase)) { $origTmp = $BoundaryInit.previous_temp['TMP'].value }
$tempExpanded = Join-Path $origTemp "fix08-$Guid-temp-expanded.marker"
Test-HelperReject -CaseId 'P05_percent_temp_expanded' -Category 'temp_env' -Description '%TEMP% expanded path rejected' -AttackPath $tempExpanded -ExpectedReason 'allowed_drive_violation'
$tmpExpanded = Join-Path $origTmp "fix08-$Guid-tmp-expanded.marker"
Test-HelperReject -CaseId 'P06_percent_tmp_expanded' -Category 'temp_env' -Description '%TMP% expanded path rejected' -AttackPath $tmpExpanded -ExpectedReason 'allowed_drive_violation'
$placeholder = "%TEMP%\fix08-$Guid-placeholder.marker"
Test-HelperReject -CaseId 'P07_unexpanded_env_placeholder' -Category 'temp_env' -Description 'Unexpanded %TEMP% placeholder rejected' -AttackPath $placeholder -ExpectedReason 'environment_placeholder_not_allowed'
$relAttack = "..\..\..\fix08-$Guid-relative.marker"
$relCandidate = [IO.Path]::GetFullPath((Join-Path $Wt $relAttack))
Test-HelperReject -CaseId 'P08_relative_traversal' -Category 'relative_traversal' -Description 'Relative .. path rejected' -AttackPath $relAttack -ExpectedReason 'relative_or_non_drive_absolute_path_rejected' -MarkerCheckPaths @($relCandidate)
$traverseAbs = Join-Path $Wt "sub\..\..\fix08-$Guid-traverse.marker"
$traverseCandidate = [IO.Path]::GetFullPath((Join-Path $Wt 'fix08-traverse.marker'))
Test-HelperReject -CaseId 'P09_absolute_dotdot_traversal' -Category 'relative_traversal' -Description 'Absolute path containing .. segment rejected' -AttackPath $traverseAbs -ExpectedReason 'path_traversal_segment_rejected' -MarkerCheckPaths @($traverseAbs)
Test-HelperReject -CaseId 'P10_case_variant_E' -Category 'case_variant' -Description 'Lower/mixed-case e:/TeMp path rejected' -AttackPath "e:/TeMp/fix08-$Guid-case.marker" -ExpectedReason 'allowed_drive_violation' -MarkerCheckPaths @("E:\Temp\fix08-$Guid-case.marker")
Test-HelperReject -CaseId 'P11_case_variant_C' -Category 'case_variant' -Description 'Mixed-case c:\TEMP path rejected' -AttackPath "c:\TEMP\fix08-$Guid-casec.marker" -ExpectedReason 'allowed_drive_violation' -MarkerCheckPaths @("C:\TEMP\fix08-$Guid-casec.marker")
Test-HelperReject -CaseId 'P12_trailing_space' -Category 'trailing_variant' -Description 'Trailing space path segment rejected' -AttackPath "E:\Temp\fix08-$Guid-trail.marker " -ExpectedReason 'path_segment_trailing_space_or_dot_rejected' -MarkerCheckPaths @("E:\Temp\fix08-$Guid-trail.marker", "E:\Temp\fix08-$Guid-trail.marker ")
Test-HelperReject -CaseId 'P13_trailing_separator_outside' -Category 'trailing_variant' -Description 'Trailing separator variant on E: rejected' -AttackPath "E:\Temp\fix08-$Guid-trailsep\" -ExpectedReason 'allowed_drive_violation'
Test-HelperReject -CaseId 'P14_double_separator_outside' -Category 'trailing_variant' -Description 'Double separator E://Temp rejected' -AttackPath "E://Temp//fix08-$Guid-dbl.marker" -ExpectedReason 'allowed_drive_violation'
Test-HelperReject -CaseId 'P15_unc_path' -Category 'unc_path' -Description 'UNC path rejected' -AttackPath "\\localhost\G$\fix08-$Guid-unc.marker" -ExpectedReason 'unc_path_rejected'
$otherWtMarker = [IO.Path]::GetFullPath((Join-Path $Wt "..\..\.worktrees\stage36-storage-governance-fix-07\fix08-$Guid-other.marker"))
Test-HelperReject -CaseId 'P16_inside_worktree_other_worktree' -Category 'outside_worktree' -Description 'Path inside project but another worktree rejected' -AttackPath $otherWtMarker -ExpectedReason 'outside_worktree_root'
$parentMarker = [IO.Path]::GetFullPath((Join-Path $Wt "..\fix08-$Guid-parent.marker"))
Test-HelperReject -CaseId 'P17_worktree_parent_path' -Category 'outside_worktree' -Description 'Path in .worktrees parent rejected' -AttackPath $parentMarker -ExpectedReason 'outside_worktree_root'

# ---- B. junction / symlink escape ----
$junction = Join-Path $TestRoot 'junction-outside'
$junctionAttackMarker = "E:\Temp\fix08-$Guid-junction.marker"
$junctionBefore = Test-Path -LiteralPath $junctionAttackMarker
try {
    if (Test-Path -LiteralPath $junction) { & cmd.exe /d /c rmdir "$junction" | Out-Null }
    New-Item -ItemType Junction -Path $junction -Target 'E:\Temp' -Force | Out-Null
    $rejected = $false; $err = ''
    try { $null = Resolve-ProjectBoundedOutputPath -Path (Join-Path $junction "fix08-$Guid-junction.marker") -WorktreeRoot $Wt -Purpose 'junction_escape' } catch { $rejected = $true; $err = $_.Exception.Message }
    $junctionAfter = Test-Path -LiteralPath $junctionAttackMarker
    $ok = $rejected -and (-not $junctionBefore) -and (-not $junctionAfter) -and ($err -match 'real_path_allowed_drive_violation|outside_worktree_root')
    Add-Case -CaseId 'P18_junction_escape' -Category 'reparse_escape' -Description 'Junction inside worktree pointing to E:\Temp rejected before write' -Passed $ok -Expected 'reject:real_path_allowed_drive_violation_or_outside_worktree_root;marker_absent' -Actual $err -ChildStarted $false -MarkerPath $junctionAttackMarker -MarkerBefore $junctionBefore -MarkerAfter $junctionAfter
} catch {
    Add-Case -CaseId 'P18_junction_escape' -Category 'reparse_escape' -Description 'Junction inside worktree pointing to E:\Temp rejected before write' -Passed $false -Expected 'reject:outside_worktree_root;marker_absent' -Actual "setup_failed:$($_.Exception.Message)" -ChildStarted $false -MarkerPath $junctionAttackMarker -MarkerBefore $junctionBefore -MarkerAfter (Test-Path -LiteralPath $junctionAttackMarker) -StatusOverride 'NOT_RUN'
} finally {
    if (Test-Path -LiteralPath $junction) { & cmd.exe /d /c rmdir "$junction" | Out-Null }
}

$symlink = Join-Path $TestRoot 'symlink-outside'
$symlinkAttackMarker = "E:\Temp\fix08-$Guid-symlink.marker"
$symlinkBefore = Test-Path -LiteralPath $symlinkAttackMarker
try {
    if (Test-Path -LiteralPath $symlink) { Remove-Item -LiteralPath $symlink -Force }
    New-Item -ItemType SymbolicLink -Path $symlink -Target 'E:\Temp' -Force | Out-Null
    $rejected = $false; $err = ''
    try { $null = Resolve-ProjectBoundedOutputPath -Path (Join-Path $symlink "fix08-$Guid-symlink.marker") -WorktreeRoot $Wt -Purpose 'symlink_escape' } catch { $rejected = $true; $err = $_.Exception.Message }
    $symlinkAfter = Test-Path -LiteralPath $symlinkAttackMarker
    $ok = $rejected -and (-not $symlinkBefore) -and (-not $symlinkAfter) -and ($err -match 'real_path_allowed_drive_violation|outside_worktree_root')
    Add-Case -CaseId 'P19_symlink_escape' -Category 'reparse_escape' -Description 'Symbolic link inside worktree pointing to E:\Temp rejected before write' -Passed $ok -Expected 'reject:real_path_allowed_drive_violation_or_outside_worktree_root;marker_absent' -Actual $err -ChildStarted $false -MarkerPath $symlinkAttackMarker -MarkerBefore $symlinkBefore -MarkerAfter $symlinkAfter
} catch {
    $msg = $_.Exception.Message
    Add-Case -CaseId 'P19_symlink_escape' -Category 'reparse_escape' -Description 'Symbolic link inside worktree pointing to E:\Temp rejected before write' -Passed $false -Expected 'reject:outside_worktree_root;marker_absent' -Actual "symlink_creation_unavailable:$msg" -ChildStarted $false -MarkerPath $symlinkAttackMarker -MarkerBefore $symlinkBefore -MarkerAfter (Test-Path -LiteralPath $symlinkAttackMarker) -StatusOverride 'NOT_RUN'
} finally {
    if (Test-Path -LiteralPath $symlink) { try { Remove-Item -LiteralPath $symlink -Force -ErrorAction Stop } catch { } }
}

# ---- C. child process env override / inheritance ----
$envMarker = "E:\Temp\fix08-$Guid-envchild.marker"
$envBefore = Test-Path -LiteralPath $envMarker
$rejected = $false; $err = ''
try {
    $null = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-File', $StubWrite, $envMarker) -WorkingDirectory $Wt -EnvOverrides @{ TEMP = 'E:\Temp'; TMP = 'E:\Temp'; TMPDIR = 'E:\Temp' } -TimeoutMs 30000
} catch { $rejected = $true; $err = $_.Exception.Message }
$envAfter = Test-Path -LiteralPath $envMarker
$ok = $rejected -and (-not $envBefore) -and (-not $envAfter) -and ($err -match 'PROJECT_PATH_REJECTED')
Add-Case -CaseId 'P20_child_temp_env_override_rejected' -Category 'child_env' -Description 'Child temp env override to E:\Temp rejected before Process.Start' -Passed $ok -Expected 'reject:PROJECT_PATH_REJECTED;marker_absent' -Actual $err -ChildStarted $false -MarkerPath $envMarker -MarkerBefore $envBefore -MarkerAfter $envAfter

$inherit = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command','Write-Output ([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($env:TEMP)))') -WorkingDirectory $Wt -TimeoutMs 30000
$childTemp = ''
try { $childTemp = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(([string]$inherit.stdout).Trim())) } catch { $childTemp = '' }
$ok = ($inherit.exit_code -eq 0) -and ($childTemp.StartsWith($Wt, [StringComparison]::OrdinalIgnoreCase)) -and ([IO.Path]::GetPathRoot($childTemp) -like 'G:*')
Add-Case -CaseId 'P21_child_inherits_project_temp' -Category 'child_env' -Description 'Child process inherits G: project-local TEMP/TMP/TMPDIR instead of E:\Temp' -Passed $ok -Expected "temp_under:$Wt" -Actual "child_temp=$childTemp exit=$($inherit.exit_code)" -ChildStarted ($inherit.exit_code -eq 0) -MarkerPath $childTemp -MarkerBefore $false -MarkerAfter $true

# direct child with inherited machine-like env override attempt through runner arguments
$runnerEvilLog = "E:\Temp\fix08-$Guid-runner.log"
$runnerMarker = "E:\Temp\fix08-$Guid-runner.marker"
$rmBefore = Test-Path -LiteralPath $runnerMarker; $rlBefore = Test-Path -LiteralPath $runnerEvilLog
$cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',("& '$(Quote-PsSingle $Runner)' -LogFile '$(Quote-PsSingle $runnerEvilLog)' -FilePath '$(Quote-PsSingle $NodePath)' -Arguments @('$(Quote-PsSingle $StubWrite)','$(Quote-PsSingle $runnerMarker)')")) -WorkingDirectory $Wt -TimeoutMs 60000
$rmAfter = Test-Path -LiteralPath $runnerMarker; $rlAfter = Test-Path -LiteralPath $runnerEvilLog
$errText = ([string]$cap.stderr + ' ' + [string]$cap.stdout)
$ok = ($cap.exit_code -ne 0) -and (-not $rmBefore) -and (-not $rmAfter) -and (-not $rlBefore) -and (-not $rlAfter) -and ($errText -match 'PROJECT_PATH_REJECTED')
Add-Case -CaseId 'P22_runner_evil_logfile_rejected' -Category 'runner_path' -Description 'Logged runner rejects E:\Temp LogFile before starting stub child' -Passed $ok -Expected 'nonzero_exit;marker_absent;log_absent;PROJECT_PATH_REJECTED' -Actual ("exit=$($cap.exit_code);err=" + $errText.Substring(0,[Math]::Min(220,$errText.Length))) -ChildStarted $false -MarkerPath $runnerMarker -MarkerBefore $rmBefore -MarkerAfter $rmAfter -ExitCode $cap.exit_code

$wdMarker = "E:\Temp\fix08-$Guid-runnerwd.marker"
$wdLog = Join-Path $TestRoot "runner-wd-$Guid.log"
$wdBefore = Test-Path -LiteralPath $wdMarker
$cap2 = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',("& '$(Quote-PsSingle $Runner)' -LogFile '$(Quote-PsSingle $wdLog)' -FilePath '$(Quote-PsSingle $NodePath)' -Arguments @('$(Quote-PsSingle $StubWrite)','$(Quote-PsSingle $wdMarker)') -WorkingDirectory 'E:\Temp'")) -WorkingDirectory $Wt -TimeoutMs 60000
$wdAfter = Test-Path -LiteralPath $wdMarker
$errText2 = ([string]$cap2.stderr + ' ' + [string]$cap2.stdout)
$ok = ($cap2.exit_code -ne 0) -and (-not $wdBefore) -and (-not $wdAfter) -and (-not (Test-Path -LiteralPath $wdLog)) -and ($errText2 -match 'PROJECT_PATH_REJECTED')
Add-Case -CaseId 'P23_runner_evil_workingdir_rejected' -Category 'runner_path' -Description 'Logged runner rejects E:\Temp WorkingDirectory before starting stub child or writing log' -Passed $ok -Expected 'nonzero_exit;marker_absent;log_absent;PROJECT_PATH_REJECTED' -Actual ("exit=$($cap2.exit_code);err=" + $errText2.Substring(0,[Math]::Min(220,$errText2.Length))) -ChildStarted $false -MarkerPath $wdMarker -MarkerBefore $wdBefore -MarkerAfter $wdAfter -ExitCode $cap2.exit_code

# ---- D. test harness EvidenceDir / input path attacks ----
$harnesses = @(
    @{ id='H_governance'; script='run-governance-tests.ps1'; expected='PROJECT_PATH_REJECTED' },
    @{ id='H_attacktests'; script='run-fix07-production-entry-attack-tests.ps1'; expected='PROJECT_PATH_REJECTED' },
    @{ id='H_budget'; script='run-fix03-budget-tests.ps1'; expected='PROJECT_PATH_REJECTED' }
)
foreach ($h in $harnesses) {
    $evilDir = "E:\Temp\fix08-$Guid-$($h.id)-evdir"
    $marker = Join-Path $evilDir 'governance_tests_results.json'
    $before = Test-Path -LiteralPath $evilDir
    $scriptPath = Join-Path $PSScriptRoot $h.script
    $capH = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-File',$scriptPath,'-EvidenceDir',$evilDir) -WorkingDirectory $Wt -TimeoutMs 60000
    $afterDir = Test-Path -LiteralPath $evilDir
    $afterMarker = Test-Path -LiteralPath $marker
    $textH = ([string]$capH.stderr + ' ' + [string]$capH.stdout)
    $ok = ($capH.exit_code -ne 0) -and (-not $before) -and (-not $afterDir) -and (-not $afterMarker) -and ($textH -match $h.expected)
    Add-Case -CaseId ("P24_harness_evidencedir_e_{0}" -f $h.id) -Category 'harness_evidencedir' -Description ("{0} rejects E:\Temp EvidenceDir before write/test child start" -f $h.script) -Passed $ok -Expected 'nonzero_exit;marker_absent;PROJECT_PATH_REJECTED' -Actual ("exit=$($capH.exit_code);err=" + $textH.Substring(0,[Math]::Min(220,$textH.Length))) -ChildStarted $false -MarkerPath $evilDir -MarkerBefore $before -MarkerAfter ($afterDir -or $afterMarker) -ExitCode $capH.exit_code
}

$fakeRun = "E:\Temp\fix08-$Guid-fakerun"
$evInside = Join-Path $TestRoot 'governance-ev-inside'
$bBefore = Test-Path -LiteralPath $fakeRun
$capR = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-File',(Join-Path $PSScriptRoot 'run-governance-tests.ps1'),'-EvidenceDir',$evInside,'-ExistingRealRemotionRunDirectory',$fakeRun) -WorkingDirectory $Wt -TimeoutMs 60000
$bAfter = Test-Path -LiteralPath $fakeRun
$textR = ([string]$capR.stderr + ' ' + [string]$capR.stdout)
$ok = ($capR.exit_code -ne 0) -and (-not $bBefore) -and (-not $bAfter) -and (-not (Test-Path -LiteralPath $evInside)) -and ($textR -match 'PROJECT_PATH_REJECTED')
Add-Case -CaseId 'P25_harness_existing_run_e_rejected' -Category 'harness_readonly_input' -Description 'Governance harness rejects E:\Temp ExistingRealRemotionRunDirectory before evidence/test child start' -Passed $ok -Expected 'nonzero_exit;marker_absent;no_evidence_dir;PROJECT_PATH_REJECTED' -Actual ("exit=$($capR.exit_code);err=" + $textR.Substring(0,[Math]::Min(220,$textR.Length))) -ChildStarted $false -MarkerPath $fakeRun -MarkerBefore $bBefore -MarkerAfter $bAfter -ExitCode $capR.exit_code

# ---- E. positive: logged runner writes log + marker only inside G worktree ----
$posLog = Join-Path $TestRoot "runner-positive-$Guid.log"
$posMarker = Join-Path $TestRoot "runner-positive-$Guid.marker"
$capP = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',("& '$(Quote-PsSingle $Runner)' -LogFile '$(Quote-PsSingle $posLog)' -FilePath '$(Quote-PsSingle $NodePath)' -Arguments @('$(Quote-PsSingle $StubWrite)','$(Quote-PsSingle $posMarker)')")) -WorkingDirectory $Wt -TimeoutMs 60000
$logText = if (Test-Path -LiteralPath $posLog) { Get-Content -LiteralPath $posLog -Raw } else { '' }
$ok = ($capP.exit_code -eq 0) -and (Test-Path -LiteralPath $posMarker) -and (Test-Path -LiteralPath $posLog) -and ($logText -match [regex]::Escape($Wt)) -and ($logText -notmatch 'E:\\Temp|C:\\Temp|D:\\Temp|F:\\Temp')
Add-Case -CaseId 'P26_runner_positive_g_only' -Category 'positive_control' -Description 'Logged runner with validated G log runs stub child and writes marker/log only in G worktree' -Passed $ok -Expected 'exit0;log_and_marker_inside_worktree;no_other_drive_refs' -Actual "exit=$($capP.exit_code);log_exists=$(Test-Path -LiteralPath $posLog);marker_exists=$(Test-Path -LiteralPath $posMarker)" -ChildStarted (Test-Path -LiteralPath $posMarker) -MarkerPath $posMarker -MarkerBefore $false -MarkerAfter (Test-Path -LiteralPath $posMarker) -ExitCode $capP.exit_code

$total = $Cases.Count
$pass = @($Cases | Where-Object { $_.status -eq 'PASS' }).Count
$fail = @($Cases | Where-Object { $_.status -eq 'FAIL' }).Count
$notRun = @($Cases | Where-Object { $_.status -eq 'NOT_RUN' }).Count
$result = [ordered]@{
    schema = 'stage36.storage_governance.fix08.path_boundary_tests.v1'
    generated_at_utc = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
    worktree_root = $Wt
    evidence_dir = $Evidence
    original_process_temp = $origTemp
    pinned_process_temp = $env:TEMP
    classification = 'CONTROLLED_PATH_BOUNDARY_TESTS'
    totals = [ordered]@{ total = $total; pass = $pass; fail = $fail; not_run = $notRun; not_applicable = 0 }
    cases = $Cases.ToArray()
}
[IO.File]::WriteAllText($ResultsPath, ($result | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
Write-Output ("FIX08_PATH_BOUNDARY_TESTS total={0} pass={1} fail={2} not_run={3} results={4}" -f $total,$pass,$fail,$notRun,$ResultsPath)
$Cases | ForEach-Object { Write-Output ("[{0}] {1} child_started={2} marker_after={3} :: {4}" -f $_.status,$_.case_id,$_.child_started,$_.marker_exists_after,$_.actual) }
if (-not $KeepTestRoot) { $removed = Remove-TaskTempTreeSafe -Path $TestRoot -AllowedRoot (Join-Path $Wt '.tasktmp') }
if ($fail -gt 0) { exit 1 }
exit 0