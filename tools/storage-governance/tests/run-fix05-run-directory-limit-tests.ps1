#requires -Version 7.0
<#
FIX-05 WP-03 tests: validated signed approval maximum_run_directory_bytes is
actually enforced during runtime monitoring with real child processes and real
process-tree termination. Controlled fixtures only; no real Remotion render is run.
#>
[CmdletBinding()]
param([string]$EvidenceDir, [switch]$KeepTestRoot)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'fix05-test-helpers.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$Tools = Join-Path $Wt 'tools\storage-governance'
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix05')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\run_directory_limit_tests') }
$Guard = Join-Path $Tools 'tests\fixture-host\run-guard-fixture.ps1'
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$FixturesDir = Join-Path $Tools 'tests\fixtures'
$StubFill = Get-NormalizedFullPath (Join-Path $FixturesDir 'stub-fill-rundir-to-limit.js')
$StubContinuous = Get-NormalizedFullPath (Join-Path $FixturesDir 'stub-continuous-writer.js')
$StubParentWriter = Get-NormalizedFullPath (Join-Path $FixturesDir 'stub-parent-spawns-runwriter.js')
$StubDenyRead = Get-NormalizedFullPath (Join-Path $FixturesDir 'stub-deny-rundir-cache-read.js')
$TestRoot = Join-Path $Wt '.tasktmp\fix05-run-directory-limit-tests'
$CasesDir = Join-Path $Evidence 'cases'
$LogPath = Join-Path $Evidence 'run_directory_limit_tests_run.txt'
$PwshPath = (Get-Process -Id $PID).Path
$UserName = [Security.Principal.WindowsIdentity]::GetCurrent().Name

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $CasesDir) { Remove-Item -LiteralPath $CasesDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $CasesDir | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
if (Test-Path -LiteralPath $LogPath) { Remove-Item -LiteralPath $LogPath -Force }
$HarnessStart = [DateTime]::UtcNow

function Quote-PsSingle { param([AllowEmptyString()][string]$Value) return $Value.Replace("'", "''") }
function Log([string]$Message) {
    $line = "[$(Get-UtcNowString)] $Message"
    [IO.File]::AppendAllText($LogPath, $line + "`n", [Text.UTF8Encoding]::new($false))
    Write-Output $line
}

$testKey = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-fix05-rundir-limit-approver'
$Limit = [int64]83886080  # policy REMOTION_COMPOSITIONS minimum total expected+safety = default expected 67,108,864 + safety 16,777,216
$results = New-Object System.Collections.Generic.List[object]

function New-LimitFixture {
    param([string]$CaseId)
    $root = Join-Path $TestRoot $CaseId
    $project = Join-Path $root 'project'
    New-Item -ItemType Directory -Force -Path $project | Out-Null
    Write-Utf8NoBom -Path (Join-Path $project 'fixture-marker.txt') -Text "FIX-05 run directory limit fixture $CaseId`n"
    # Ledger is created before final size measurement.
    $policyPath = Join-Path $root 'policy.json'
    $p = New-Fix05PolicyFile -Path $policyPath -SourcePolicyPath $PolicyMainPath -Mutate {
        param($obj)
        $obj.budgets.project_root_warning_bytes = 100000
        $obj.budgets.project_root_hard_limit_bytes = 3500000000
        $obj.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $obj.budgets.g_free_min_bytes = 1000000000
    }
    $trustPath = Join-Path $root 'external-trust-root-fixture.json'
    Write-Fix05TrustRootFile -Path $trustPath -Keys @($testKey)
    $ctxInit = [pscustomobject]@{ProjectRoot=(Get-NormalizedFullPath $project); DetectedProjectRoot=$MainRoot; AllowedDrive='G:'; Policy=$p; ControlledFixture=$true; TrustRootFile=$trustPath}
    $init = Initialize-ApprovalReplayLedger -Context $ctxInit -InitializedBy 'controlled_cryptographic_fixture' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $testKey)
    if (-not [bool]$init.initialized -or [string]::IsNullOrWhiteSpace([string]$init.ledger_dir)) { throw "ledger init failed: $($init | ConvertTo-Json -Compress)" }
    # Re-write policy with warning just below projected additions; fixture current root is small.
    $size = [int64](Measure-Tree -Path $project).bytes
    $p2 = New-Fix05PolicyFile -Path $policyPath -SourcePolicyPath $PolicyMainPath -Mutate {
        param($obj)
        $obj.budgets.project_root_warning_bytes = [int64]($size + 1000)
        $obj.budgets.project_root_hard_limit_bytes = 3500000000
        $obj.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $obj.budgets.g_free_min_bytes = 1000000000
    }
    $runtime = Join-Path $project '.storage-governance-runtime'
    return [pscustomobject]@{case_id=$CaseId; root=$root; project=$project; policy_path=$policyPath; trust_path=$trustPath; runtime=$runtime; ledger_dir=$init.ledger_dir; initial_size=$size; policy=$p2}
}

function New-LimitApproval {
    param($Fixture, [string]$ApprovalId, [string[]]$StubArguments, [int64]$MaximumRunDirectoryBytes = $Limit, [int64]$MaximumProjectSizeBytes = 340000000, [switch]$RemoveRunDirField)
    $fullArgs = @($StubArguments[0]) + @($StubArguments | Select-Object -Skip 1)
    $a = New-Fix05SignedApproval -Key $testKey -ApprovalId $ApprovalId -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullArgs -MaximumProjectSizeBytes $MaximumProjectSizeBytes -MaximumRunDirectoryBytes $MaximumRunDirectoryBytes -Nonce ([Guid]::NewGuid().ToString('N'))
    if ($RemoveRunDirField) { $a.Remove('maximum_run_directory_bytes') }
    $path = Join-Path $Fixture.root ("approval-$ApprovalId.json")
    Write-JsonFile -Path $path -Object $a
    return [pscustomobject]@{path=$path; args=$fullArgs}
}

function Save-LimitCase {
    param([string]$CaseId, [string]$Description, $Fixture, [string[]]$CommandArgs, $Cap, $RunJson, [string]$EventsText, [string[]]$Failures, [string[]]$Checks, $Extra = $null)
    $caseDir = Join-Path $CasesDir $CaseId
    New-Item -ItemType Directory -Force -Path $caseDir | Out-Null
    Write-JsonFile -Path (Join-Path $caseDir 'invocation.json') -Object ([ordered]@{case_id=$CaseId;mode='direct-guard-controlled-fixture';executable=$PwshPath;arguments=@($CommandArgs);working_directory=$Wt;fixture_project=$Fixture.project;runtime=$Fixture.runtime;started_utc=Get-UtcNowString;ended_utc=Get-UtcNowString})
    [IO.File]::WriteAllText((Join-Path $caseDir 'stdout.txt'), [string]$Cap.stdout, [Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText((Join-Path $caseDir 'stderr.txt'), [string]$Cap.stderr, [Text.UTF8Encoding]::new($false))
    if ($null -ne $RunJson) { Write-JsonFile -Path (Join-Path $caseDir 'run.json') -Object $RunJson }
    if ($EventsText) { [IO.File]::WriteAllText((Join-Path $caseDir 'events.jsonl'), $EventsText, [Text.UTF8Encoding]::new($false)) }
    $passed = ($Failures.Count -eq 0)
    $eval = [ordered]@{
        schema='stage36.storage_governance.fix05_run_directory_limit_case.v1'; case_id=$CaseId; description=$Description
        status=if($passed){'PASS'}else{'FAIL'}; passed=$passed; exit_code=$Cap.exit_code; duration_ms=$Cap.duration_ms; timed_out=$Cap.timed_out
        checks=@($Checks); failures=@($Failures); extra=$Extra; recorded_at_utc=Get-UtcNowString
    }
    Write-JsonFile -Path (Join-Path $caseDir 'evaluation.json') -Object $eval
    $results.Add($eval)
    Log ("$CaseId => $($eval.status) exit=$($Cap.exit_code) duration_ms=$($Cap.duration_ms)" + $(if($Failures.Count){' :: ' + ($Failures -join '; ')}else{''}))
}

function Add-Check {
    param($CheckList, $FailureList, [string]$Name, [bool]$Condition, [string]$Detail = '')
    $CheckList.Add("${Name}=$Condition")
    if (-not $Condition) { $FailureList.Add("${Name} failed ${Detail}".Trim()) }
}

function Copy-AndCleanup {
    param($Fixture, [int[]]$KillPids = @(), [switch]$RestoreAclTarget)
    if ($RestoreAclTarget -and $Fixture.acl_restore_dir -and (Test-Path -LiteralPath $Fixture.acl_restore_dir)) {
        try {
            & icacls.exe $Fixture.acl_restore_dir /remove:d $UserName 2>$null | Out-Null
            & icacls.exe $Fixture.acl_restore_dir /reset 2>$null | Out-Null
            Log "acl_restored path=$($Fixture.acl_restore_dir) identity=$UserName"
        } catch { Log "acl_restore_error $($_.Exception.Message)" }
    }
    foreach ($kp in @($KillPids)) {
        if ($kp -and $kp -gt 0) {
            try { & taskkill.exe /PID $kp /T /F 2>$null | Out-Null } catch { }
        }
    }
    Start-Sleep -Milliseconds 100
    try { if (Test-Path -LiteralPath $Fixture.root) { Remove-Item -LiteralPath $Fixture.root -Recurse -Force -ErrorAction SilentlyContinue } } catch { Log "cleanup_error $($_.Exception.Message)" }
}

function Get-RunFileInfo {
    param($Fixture, [string]$RunId)
    $runDir = Join-Path $Fixture.runtime ("runs\$RunId")
    $runJsonPath = Join-Path $runDir 'run.json'
    $eventsPath = Join-Path $runDir 'logs\events.jsonl'
    $rj = $null; $et = ''
    if (Test-Path -LiteralPath $runJsonPath) { try { $rj = Get-Content -LiteralPath $runJsonPath -Raw -Encoding utf8 | ConvertFrom-Json -Depth 30 } catch { } }
    if (Test-Path -LiteralPath $eventsPath) { try { $et = [IO.File]::ReadAllText($eventsPath, [Text.Encoding]::UTF8) } catch { } }
    return [pscustomobject]@{run_dir=$runDir; run_json=$rj; events_text=$et}
}

try {
    # R01: signed run-directory limit reached -> termination of real child process.
    $runId = 'fix05-r01-fill-to-limit'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R01-FILL-LIMIT' -StubArguments @($StubFill, $runDir, "$Limit", '60000')
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 45; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -TimeoutMs 120000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    Add-Check $checks $fails 'exit_code_is_23' ($cap.exit_code -eq 23) "actual=$($cap.exit_code)"
    Add-Check $checks $fails 'run_json_exists' ($null -ne $rj)
    if ($null -ne $rj) {
        Add-Check $checks $fails 'status_blocked_approved_run_directory_limit' ([string]$rj.status -eq 'BLOCKED_APPROVED_RUN_DIRECTORY_LIMIT') "actual=$($rj.status)"
        Add-Check $checks $fails 'child_started_true' ([bool]$rj.child_started -eq $true)
        Add-Check $checks $fails 'approved_limit_equals_signed_value' ([int64]$rj.approved_run_directory_limit_bytes -eq $Limit) "actual=$($rj.approved_run_directory_limit_bytes)"
        $tr = $rj.run_directory_limit_enforcement.termination_record
        Add-Check $checks $fails 'termination_reason_correct' ([string]$tr.reason -eq 'APPROVED_RUN_DIRECTORY_LIMIT') "actual=$($tr.reason)"
        Add-Check $checks $fails 'run_dir_at_detection_ge_limit' ([int64]$tr.run_dir_bytes_at_detection -ge $Limit) "actual=$($tr.run_dir_bytes_at_detection)"
        Add-Check $checks $fails 'run_dir_before_limit_lt_limit' ([int64]$tr.run_dir_bytes_before_limit -lt $Limit) "actual=$($tr.run_dir_bytes_before_limit)"
        Add-Check $checks $fails 'process_tree_recheck_performed' ([bool]$tr.process_tree_recheck_performed -eq $true)
        Add-Check $checks $fails 'all_target_processes_terminated' ([bool]$tr.all_target_processes_terminated -eq $true)
        $childPid = [int]$rj.child_pid
        Start-Sleep -Milliseconds 150
        $alive = $null -ne (Get-Process -Id $childPid -ErrorAction SilentlyContinue)
        Add-Check $checks $fails 'child_dead_after_termination' (-not $alive) "pid=$childPid"
        $checks.Add("timing:detected=$($tr.detected_at_utc);started=$($tr.termination_started_at_utc);terminated=$($tr.terminated_at_utc);duration_ms=$($tr.termination_duration_ms)")
    }
    Save-LimitCase -CaseId 'R01_fill_to_signed_limit_rejected_and_terminated' -Description 'child fills run directory to signed approved limit (>= comparison); guard detects, terminates real node process tree, rechecks post-termination liveness; exit 23' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray()
    Copy-AndCleanup -Fixture $f

    # R02: continuous rapid writes exceed signed limit -> terminated while writing.
    $runId = 'fix05-r02-continuous-writer'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R02-CONTINUOUS' -StubArguments @($StubContinuous, $runDir, "$Limit", '60000')
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 45; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -TimeoutMs 120000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    Add-Check $checks $fails 'exit_code_is_23' ($cap.exit_code -eq 23) "actual=$($cap.exit_code)"
    if ($null -ne $rj) {
        Add-Check $checks $fails 'status_blocked_approved_run_directory_limit' ([string]$rj.status -eq 'BLOCKED_APPROVED_RUN_DIRECTORY_LIMIT') "actual=$($rj.status)"
        Add-Check $checks $fails 'child_started_true' ([bool]$rj.child_started -eq $true)
        $tr = $rj.run_directory_limit_enforcement.termination_record
        Add-Check $checks $fails 'run_dir_at_detection_ge_limit' ([int64]$tr.run_dir_bytes_at_detection -ge $Limit) "actual=$($tr.run_dir_bytes_at_detection)"
        Add-Check $checks $fails 'run_dir_before_limit_lt_limit' ([int64]$tr.run_dir_bytes_before_limit -lt $Limit) "actual=$($tr.run_dir_bytes_before_limit)"
        Add-Check $checks $fails 'all_target_processes_terminated' ([bool]$tr.all_target_processes_terminated -eq $true)
        $childPid = [int]$rj.child_pid; Start-Sleep -Milliseconds 150
        $alive = $null -ne (Get-Process -Id $childPid -ErrorAction SilentlyContinue)
        Add-Check $checks $fails 'child_dead_after_termination' (-not $alive) "pid=$childPid"
        $checks.Add("detection_bytes=$($tr.run_dir_bytes_at_detection);before_tick_bytes=$($tr.run_dir_bytes_before_limit);ticks=$($rj.monitor_ticks)")
    } else { $fails.Add('run.json missing') }
    Save-LimitCase -CaseId 'R02_continuous_rapid_writes_exceed_limit_rejected_and_terminated' -Description 'child rapidly appends 1MiB chunks every 60ms past signed limit; guard detects while child is writing, terminates it and confirms post-termination liveness' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray()
    Copy-AndCleanup -Fixture $f

    # R03: child creates child process -> whole process tree terminated.
    $runId = 'fix05-r03-parent-child-writer'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $pidFile = Join-Path $runDir 'descendant-pid.txt'
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R03-PARENT-CHILD' -StubArguments @($StubParentWriter, $runDir, "$Limit", $pidFile)
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 45; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -TimeoutMs 120000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    $descPid = 0
    if (Test-Path -LiteralPath $pidFile) { try { $descPid = [int]((Get-Content -LiteralPath $pidFile -Raw).Trim()) } catch { } }
    Add-Check $checks $fails 'exit_code_is_23' ($cap.exit_code -eq 23) "actual=$($cap.exit_code)"
    Add-Check $checks $fails 'descendant_pid_recorded' ($descPid -gt 0) "descPid=$descPid"
    if ($null -ne $rj) {
        $tr = $rj.run_directory_limit_enforcement.termination_record
        Add-Check $checks $fails 'status_blocked_approved_run_directory_limit' ([string]$rj.status -eq 'BLOCKED_APPROVED_RUN_DIRECTORY_LIMIT') "actual=$($rj.status)"
        Add-Check $checks $fails 'child_started_true' ([bool]$rj.child_started -eq $true)
        $rootPid = [int]$rj.child_pid
        $targets = @($tr.descendant_pids_targeted | ForEach-Object { [int]$_ })
        Add-Check $checks $fails 'descendant_pid_was_targeted' ($targets -contains $descPid) "targets=$($targets -join ',') desc=$descPid"
        Add-Check $checks $fails 'all_target_processes_terminated' ([bool]$tr.all_target_processes_terminated -eq $true)
        Add-Check $checks $fails 'run_dir_at_detection_ge_limit' ([int64]$tr.run_dir_bytes_at_detection -ge $Limit) "actual=$($tr.run_dir_bytes_at_detection)"
        Start-Sleep -Milliseconds 200
        $rootAlive = $null -ne (Get-Process -Id $rootPid -ErrorAction SilentlyContinue)
        $descAlive = ($descPid -gt 0) -and ($null -ne (Get-Process -Id $descPid -ErrorAction SilentlyContinue))
        Add-Check $checks $fails 'root_dead_after_termination' (-not $rootAlive) "pid=$rootPid"
        Add-Check $checks $fails 'descendant_dead_after_termination' (-not $descAlive) "descPid=$descPid"
        $checks.Add("root_pid=$rootPid;descendant_pid=$descPid;descendant_targets=$($targets -join ',')")
    } else { $fails.Add('run.json missing') }
    Save-LimitCase -CaseId 'R03_parent_spawns_child_writer_whole_tree_terminated' -Description 'child node process spawns descendant node writer that exceeds signed run-dir limit; guard targets descendant PID, kills whole tree, post-check confirms both root and descendant dead' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray() -Extra ([ordered]@{descendant_pid=$descPid})
    Copy-AndCleanup -Fixture $f -KillPids @($descPid)

    # R04: fault injection makes termination incomplete -> guard must NOT report PASS; exit 24 and survivor recorded. Harness then kills the proven-surviving test child.
    $runId = 'fix05-r04-termination-incomplete'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R04-FAULT-INJECTION' -StubArguments @($StubFill, $runDir, "$Limit", '60000')
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    # Start guard through a script file with file-redirected stdout/stderr: the intentionally surviving child must stay alive for external post-guard liveness observation, and must not hold a harness pipe open.
    $r04GuardLog = Join-Path $TestRoot 'r04-guard-output.txt'
    $r04GuardErr = Join-Path $TestRoot 'r04-guard-error.txt'
    $r04InnerScript = Join-Path $TestRoot 'r04-inner-guard.ps1'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -ControlledFixtureTerminationFailureInjection -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30; exit `$LASTEXITCODE"
    Write-Utf8NoBom -Path $r04InnerScript -Text $cmd
    $r04Sw = [Diagnostics.Stopwatch]::StartNew()
    $r04Proc = Start-Process -FilePath $PwshPath -ArgumentList @('-NoProfile','-File',$r04InnerScript) -WorkingDirectory $Wt -RedirectStandardOutput $r04GuardLog -RedirectStandardError $r04GuardErr -PassThru -NoNewWindow
    $r04Exited = $r04Proc.WaitForExit(120000)
    $r04Sw.Stop()
    $r04ExitCode = -1
    if ($r04Exited) { try { $r04ExitCode = [int]$r04Proc.ExitCode } catch { $r04ExitCode = -1 } } else { try { $r04Proc.Kill($true) } catch { } }
    try { $r04Proc.Dispose() } catch { }
    $cap = [pscustomobject]@{exit_code=$r04ExitCode; timed_out=(-not $r04Exited); duration_ms=[math]::Round($r04Sw.Elapsed.TotalMilliseconds,1); stdout=''; stderr=''}
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    $survivorPid = 0
    Add-Check $checks $fails 'exit_code_is_24' ($cap.exit_code -eq 24) "actual=$($cap.exit_code)"
    if ($null -ne $rj) {
        $survivorPid = [int]$rj.child_pid
        $tr = $rj.run_directory_limit_enforcement.termination_record
        Add-Check $checks $fails 'status_termination_incomplete_child_alive' ([string]$rj.status -eq 'TERMINATION_INCOMPLETE_CHILD_ALIVE') "actual=$($rj.status)"
        Add-Check $checks $fails 'fault_injection_used_true' ([bool]$tr.fault_injection_used -eq $true)
        Add-Check $checks $fails 'all_target_processes_terminated_false' ([bool]$tr.all_target_processes_terminated -eq $false)
        $alivePids = @($tr.process_ids_alive_after_termination | ForEach-Object { [int]$_ })
        Add-Check $checks $fails 'survivor_pid_recorded_in_recheck' ($alivePids -contains $survivorPid) "alive=$($alivePids -join ',') child=$survivorPid"
        $aliveNow = $null -ne (Get-Process -Id $survivorPid -ErrorAction SilentlyContinue)
        Add-Check $checks $fails 'survivor_really_alive_after_guard' ($aliveNow -eq $true) "pid=$survivorPid"
        Add-Check $checks $fails 'run_dir_at_detection_ge_limit' ([int64]$tr.run_dir_bytes_at_detection -ge $Limit) "actual=$($tr.run_dir_bytes_at_detection)"
    } else { $fails.Add('run.json missing') }
    Save-LimitCase -CaseId 'R04_post_termination_survivor_detected_fail_closed' -Description 'controlled fault injection skips OS kill after limit detection; guard recheck observes live child, does not PASS, records survivor and exits 24; harness kills the proven-surviving test process afterwards' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray() -Extra ([ordered]@{survivor_pid=$survivorPid;fault_injection='ControlledFixtureTerminationFailureInjection';harness_cleanup_kills_survivor=$true})
    Copy-AndCleanup -Fixture $f -KillPids @($survivorPid)
    Start-Sleep -Milliseconds 300
    $stillAfter = if ($survivorPid -gt 0) { $null -ne (Get-Process -Id $survivorPid -ErrorAction SilentlyContinue) } else { $false }
    Log "R04 harness_cleanup survivor_pid=$survivorPid alive_after_cleanup=$stillAfter"
    if (Test-Path -LiteralPath $r04GuardLog) {
        try {
            $r04CaseDir = Join-Path $CasesDir 'R04_post_termination_survivor_detected_fail_closed'
            New-Item -ItemType Directory -Force -Path $r04CaseDir | Out-Null
            Copy-Item -LiteralPath $r04GuardLog -Destination (Join-Path $r04CaseDir 'guard_output.txt') -Force
            Log "R04 guard_output_saved bytes=$((Get-Item -LiteralPath (Join-Path $r04CaseDir 'guard_output.txt')).Length)"
        } catch { Log "R04 guard_output_copy_error $($_.Exception.Message)" }
    }

    # R05: runtime monitoring read failure via ACL deny on run directory cache -> MONITORING_ERROR fail-closed.
    $runId = 'fix05-r05-monitor-read-failure'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $cacheDir = Join-Path $runDir 'cache'
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R05-MONITOR-READ-FAIL' -StubArguments @($StubDenyRead, $cacheDir, $UserName, '600')
    $denyRule = [System.Security.AccessControl.FileSystemAccessRule]::new($UserName, [System.Security.AccessControl.FileSystemRights]::ReadData -bor [System.Security.AccessControl.FileSystemRights]::ListDirectory, ([System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit), [System.Security.AccessControl.PropagationFlags]::None, [System.Security.AccessControl.AccessControlType]::Deny)
    $f | Add-Member -NotePropertyName acl_restore_dir -NotePropertyValue $cacheDir -Force
    $f | Add-Member -NotePropertyName acl_deny_rule -NotePropertyValue $denyRule -Force
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -TimeoutMs 120000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    Add-Check $checks $fails 'exit_code_is_22' ($cap.exit_code -eq 22) "actual=$($cap.exit_code)"
    if ($null -ne $rj) {
        Add-Check $checks $fails 'status_monitoring_error' ([string]$rj.status -eq 'MONITORING_ERROR') "actual=$($rj.status)"
        Add-Check $checks $fails 'child_started_true' ([bool]$rj.child_started -eq $true)
        Add-Check $checks $fails 'termination_reason_monitoring_error' ([string]$rj.run_directory_limit_enforcement.termination_reason -eq 'MONITORING_ERROR') "actual=$($rj.run_directory_limit_enforcement.termination_reason)"
        Add-Check $checks $fails 'strict_final_measure_ok_false' ([bool]$rj.run_directory_limit_enforcement.final_run_dir_strict_measure_ok -eq $false)
        $tr = $rj.run_directory_limit_enforcement.termination_record
        if ($tr) { Add-Check $checks $fails 'termination_record_reason_monitoring_error' ([string]$tr.reason -eq 'MONITORING_ERROR') "actual=$($tr.reason)" }
        $eventsHasReadFailure = ($info.events_text -match 'run_directory_strict_measure_failed' -or $info.events_text -match 'run_dir_strict_measure_ok":false')
        Add-Check $checks $fails 'events_record_strict_read_failure' $eventsHasReadFailure
        $childPid = [int]$rj.child_pid; Start-Sleep -Milliseconds 150
        $alive = $null -ne (Get-Process -Id $childPid -ErrorAction SilentlyContinue)
        Add-Check $checks $fails 'child_dead_after_termination' (-not $alive) "pid=$childPid"
    } else { $fails.Add('run.json missing') }
    Save-LimitCase -CaseId 'R05_monitoring_read_failure_fail_closed' -Description 'child denies read ACL on run-directory cache subdir; guard strict Measure-TreeStrict fails, records monitoring error, terminates child, exits MONITORING_ERROR 22 (not PASS); ACL restored by harness' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray() -Extra ([ordered]@{acl_deny_restored_by_harness=$true})
    Copy-AndCleanup -Fixture $f -RestoreAclTarget

    # R06: approval missing maximum_run_directory_bytes field -> preflight rejects before child start.
    $runId = 'fix05-r06-missing-limit-field'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R06-MISSING-FIELD' -StubArguments @($StubFill, $runDir, "$Limit", '60000') -RemoveRunDirField
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -RecordBlocked -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -TimeoutMs 90000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    Add-Check $checks $fails 'exit_code_is_3' ($cap.exit_code -eq 3) "actual=$($cap.exit_code)"
    Add-Check $checks $fails 'stdout_contains_missing_field' ($cap.stdout -match 'approval_missing_field_maximum_run_directory_bytes')
    Add-Check $checks $fails 'child_started_false_in_stdout' ($cap.stdout -match '"child_started":\s*false')
    Add-Check $checks $fails 'run_directory_not_created' (-not (Test-Path -LiteralPath $runDir))
    Save-LimitCase -CaseId 'R06_approval_missing_run_directory_limit_field_blocked' -Description 'signed approval JSON missing maximum_run_directory_bytes is rejected by preflight; child not started; no run dir created' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray()
    Copy-AndCleanup -Fixture $f

    # R07: approval run-directory limit below template expected total -> preflight rejects before child start.
    $runId = 'fix05-r07-limit-below-template'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R07-BELOW-TEMPLATE' -StubArguments @($StubFill, $runDir, "$Limit", '60000') -MaximumRunDirectoryBytes 50000000
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -RecordBlocked -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -TimeoutMs 90000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $rj = $info.run_json; $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    Add-Check $checks $fails 'exit_code_is_3' ($cap.exit_code -eq 3) "actual=$($cap.exit_code)"
    Add-Check $checks $fails 'stdout_contains_below_template_total' ($cap.stdout -match 'approval_maximum_run_directory_bytes_below_budget_expected_total')
    Add-Check $checks $fails 'child_started_false_in_stdout' ($cap.stdout -match '"child_started":\s*false')
    Add-Check $checks $fails 'run_directory_not_created' (-not (Test-Path -LiteralPath $runDir))
    Save-LimitCase -CaseId 'R07_approval_limit_below_budget_template_expected_blocked' -Description 'approval maximum_run_directory_bytes=50,000,000 below REMOTION_COMPOSITIONS expected+safety total 83,886,080 rejected in preflight; child not started; no run dir created' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $rj -EventsText $info.events_text -Failures $fails.ToArray() -Checks $checks.ToArray()
    Copy-AndCleanup -Fixture $f

    # R08: CLI attempt to override signed limit with an unknown parameter -> rejected by PowerShell parameter binding, no child.
    $runId = 'fix05-r08-cli-override-attempt'
    $f = New-LimitFixture -CaseId $runId
    $runDir = Join-Path $f.runtime ("runs\$runId")
    $ap = New-LimitApproval -Fixture $f -ApprovalId 'FIX05-R08-CLI-OVERRIDE' -StubArguments @($StubFill, $runDir, "$Limit", '60000')
    $marker = Join-Path $f.project 'probe-marker-r08.json'
    $argExpr = '@(' + ((@($ap.args) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $f.project)' -ProjectRoot '$(Quote-PsSingle $f.project)' -RuntimeRoot '$(Quote-PsSingle $f.runtime)' -ControlledFixture -TrustRootFile '$(Quote-PsSingle $f.trust_path)' -PolicyPath '$(Quote-PsSingle $f.policy_path)' -RunId '$(Quote-PsSingle $runId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $ap.path)' -MaximumRunDirectoryBytes 999999999 -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20; if (-not `$?) { exit 1 }; exit `$LASTEXITCODE"
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments @('-NoProfile','-Command',$cmd) -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER=$marker} -TimeoutMs 90000
    $info = Get-RunFileInfo -Fixture $f -RunId $runId
    $checks = New-Object System.Collections.Generic.List[string]; $fails = New-Object System.Collections.Generic.List[string]
    $combined = ([string]$cap.stdout + "`n" + [string]$cap.stderr)
    Add-Check $checks $fails 'nonzero_exit' ($cap.exit_code -ne 0) "actual=$($cap.exit_code)"
    Add-Check $checks $fails 'unknown_parameter_rejected' ($combined -match 'MaximumRunDirectoryBytes' -and ($combined -match 'parameter' -or $combined -match 'Parameter'))
    Add-Check $checks $fails 'run_directory_not_created' (-not (Test-Path -LiteralPath $runDir))
    Add-Check $checks $fails 'no_child_marker' (-not (Test-Path -LiteralPath $marker))
    $guardText = [IO.File]::ReadAllText($Guard)
    Add-Check $checks $fails 'guard_has_no_run_dir_limit_cli_parameter' (-not ($guardText -match '\$MaximumRunDirectoryBytes\s*[,)]'))
    Save-LimitCase -CaseId 'R08_cli_attempt_to_override_signed_limit_rejected' -Description 'run-guard has no run-directory-limit override parameter; passing -MaximumRunDirectoryBytes 999999999 fails PowerShell parameter binding before script execution; no run dir and no child marker' -Fixture $f -CommandArgs @($cmd) -Cap $cap -RunJson $null -EventsText '' -Failures $fails.ToArray() -Checks $checks.ToArray()
    Copy-AndCleanup -Fixture $f
} catch {
    $errDir = Join-Path $CasesDir 'harness_exception'; New-Item -ItemType Directory -Force -Path $errDir | Out-Null
    $errObj = [ordered]@{schema='stage36.storage_governance.fix05_run_directory_limit_case.v1';case_id='harness_exception';status='FAIL';passed=$false;error=$_.Exception.Message;stack=$_.ScriptStackTrace;recorded_at_utc=Get-UtcNowString}
    Write-JsonFile -Path (Join-Path $errDir 'evaluation.json') -Object $errObj; $results.Add($errObj); Log "HARNESS_EXCEPTION $($_.Exception.Message)"
} finally {
    try { if ($null -ne $testKey -and $null -ne $testKey.PrivateKey) { $testKey.PrivateKey.Dispose() } } catch { }
}

$passedCount = @($results | Where-Object { $_.passed -eq $true }).Count
$failedCount = @($results | Where-Object { $_.passed -eq $false }).Count
$totalCount = $results.Count
$summary = [ordered]@{
    schema='stage36.storage_governance.fix05_run_directory_limit_tests.v1'; task='TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
    generated_at_utc=Get-UtcNowString; harness_started_utc=ConvertTo-UtcString $HarnessStart; worktree=$Wt; evidence_directory=$Evidence
    total=$totalCount; passed=$passedCount; failed=$failedCount; results=$results.ToArray()
    classification='CONTROLLED_REAL_CHILD_PROCESS_RUNTIME_LIMIT_ENFORCEMENT_TESTS'
    limitations=@('All cases use controlled fixture policy/trust-root/ledger and small node stubs; no formal Remotion render/still was run.','R04 intentionally uses the ControlledFixture-only termination failure injection to prove fail-closed detection when kill is incomplete; the proven surviving test process is terminated by the test harness afterward.','R05 uses a real ACL deny on the fixture run-directory cache to make the guard strict read fail; ACL is restored after the case.','Polling enforcement is detection+termination, not an OS filesystem quota (OS_LEVEL_HARD_LIMIT remains NOT_IMPLEMENTED).')
}
Write-JsonFile -Path (Join-Path $Evidence 'run_directory_limit_tests_results.json') -Object $summary
Log "SUMMARY total=$totalCount passed=$passedCount failed=$failedCount summary=$(Join-Path $Evidence 'run_directory_limit_tests_results.json')"
if (-not $KeepTestRoot) {
    try { if (Test-Path -LiteralPath $TestRoot) { $tr = Measure-Tree -Path $TestRoot; Remove-Item -LiteralPath $TestRoot -Recurse -Force; Log "test_root_cleanup removed=$(-not (Test-Path -LiteralPath $TestRoot)) bytes=$($tr.bytes) files=$($tr.files)" } } catch { Log "test_root_cleanup_error $($_.Exception.Message)" }
}
if ($failedCount -gt 0) { exit 1 } else { exit 0 }
