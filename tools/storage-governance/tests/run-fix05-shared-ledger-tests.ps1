#requires -Version 7.0
<#
FIX-05 WP-02 tests: project-level shared approval replay ledger.
All tests invoke the REAL run-remotion wrapper (or direct run-guard for a CLI
override attempt) in child pwsh processes. Controlled cryptographic fixtures
are used; no real user key/identity is claimed. No file is written outside G:.
#>
[CmdletBinding()]
param([string]$EvidenceDir, [switch]$KeepTestRoot)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'fixture-host\StorageGuard.FixtureContext.ps1')
. (Join-Path $PSScriptRoot 'fix05-test-helpers.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$Tools = Join-Path $Wt 'tools\storage-governance'
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix05')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\shared_replay_ledger_tests') }
$Wrapper = Join-Path $Tools 'tests\fixture-host\run-remotion-fixture.ps1'
$Guard = Join-Path $Tools 'tests\fixture-host\run-guard-fixture.ps1'
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$StubCliPath = Get-NormalizedFullPath (Join-Path $Tools 'tests\fixtures\stub-remotion-cli-approval-probe.js')
$TestRoot = Join-Path $Wt '.tasktmp\fix05-shared-ledger-tests'
$CasesDir = Join-Path $Evidence 'cases'
$LogPath = Join-Path $Evidence 'shared_replay_ledger_tests_run.txt'
$PwshPath = (Get-Process -Id $PID).Path

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $CasesDir) { Remove-Item -LiteralPath $CasesDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $CasesDir | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
if (Test-Path -LiteralPath $LogPath) { Remove-Item -LiteralPath $LogPath -Force }
$HarnessStart = [DateTime]::UtcNow

function Log([string]$Message) {
    $line = "[$(Get-UtcNowString)] $Message"
    [IO.File]::AppendAllText($LogPath, $line + "`n", [Text.UTF8Encoding]::new($false))
    Write-Output $line
}

$testKey = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-fix05-ledger-approver'
$policyObj = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
$chromePath = [string]$policyObj.remotion.browser_executable

function New-LedgerFixture {
    param([Parameter(Mandatory)][string]$CaseId, [scriptblock]$PolicyMutate = $null, [switch]$SkipLedgerInit)
    $root = Join-Path $TestRoot $CaseId
    $shared = Join-Path $root 'shared-root'
    $project = Join-Path $shared 'project'
    New-Item -ItemType Directory -Force -Path $project | Out-Null
    Write-Utf8NoBom -Path (Join-Path $project 'fixture-marker.txt') -Text "FIX-05 shared ledger fixture $CaseId`n"
    $size = [int64](Measure-Tree -Path $project).bytes
    $policyPath = Join-Path $shared 'policy.json'
    $p = New-Fix05PolicyFile -Path $policyPath -SourcePolicyPath $PolicyMainPath -Mutate {
        param($obj)
        $obj.budgets.project_root_warning_bytes = $size + 1000
        $obj.budgets.project_root_hard_limit_bytes = 3500000000
        $obj.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $obj.budgets.g_free_min_bytes = 1000000000
        if ($PolicyMutate) { & $PolicyMutate $obj }
    }
    $trustPath = Join-Path $shared 'external-trust-root-fixture.json'
    Write-Fix05TrustRootFile -Path $trustPath -Keys @($testKey)
    $ledgerDir = Join-Path $project '.storage-governance-shared\approval-ledger'
    if (-not $SkipLedgerInit) {
        $ctxInit = [pscustomobject]@{ProjectRoot = (Get-NormalizedFullPath $project); DetectedProjectRoot = $MainRoot; AllowedDrive = 'G:'; Policy = $p; ControlledFixture = $true; TrustRootFile = $trustPath}
        $fixtureAuth = New-Fix06FixtureLedgerAuthorization -Key $testKey
        $init = Initialize-ApprovalReplayLedger -Context $ctxInit -InitializedBy 'controlled_cryptographic_fixture' -UserAuthorization $fixtureAuth
        $ledgerDir = $init.ledger_dir
    }
    $rtA = Join-Path $project 'wt-a\.storage-governance-runtime'
    $rtB = Join-Path $project 'wt-b\.storage-governance-runtime'
    return [pscustomobject]@{
        case_id = $CaseId; root = $root; shared_root = $shared; project = $project; policy_path = $policyPath
        trust_path = $trustPath; ledger_dir = $ledgerDir; runtime_a = $rtA; runtime_b = $rtB; policy = $p
    }
}

function New-WrapperArgsForCase {
    param($Fixture, [string]$RuntimeRoot, [string]$RunId, [string]$ApprovalPath, [string]$ApprovalFileProfile = 'REMOTION_COMPOSITIONS', [string[]]$ExtraArgs = @())
    return @('-NoProfile', '-File', $Wrapper,
        '-Action', 'compositions',
        '-ProjectDir', $Fixture.project,
        '-RemotionCliPath', $StubCliPath,
        '-ControlledFixture',
        '-PolicyPath', $Fixture.policy_path,
        '-TrustRootFile', $Fixture.trust_path,
        '-ProjectRoot', $Fixture.project,
        '-RuntimeRoot', $RuntimeRoot,
        '-WorkingDirectory', $Fixture.project,
        '-RunId', $RunId,
        '-BudgetProfile', $ApprovalFileProfile,
        '-BudgetApprovalFile', $ApprovalPath,
        '-MonitorIntervalSeconds', '0.2',
        '-TimeoutSeconds', '30') + @($ExtraArgs)
}

function New-CaseApprovalForFixture {
    param($Fixture, [string]$ApprovalId, [string]$Nonce = '')
    $fullArgs = @($StubCliPath, 'compositions', "--browser-executable=$chromePath", '--bundle-cache=false')
    if (-not $Nonce) { $Nonce = [Guid]::NewGuid().ToString('N') }
    $a = New-Fix05SignedApproval -Key $testKey -ApprovalId $ApprovalId -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000 -Nonce $Nonce
    $path = Join-Path $Fixture.shared_root ("approval-$ApprovalId.json")
    Write-JsonFile -Path $path -Object $a
    return [pscustomobject]@{approval = $a; path = $path}
}

$results = New-Object System.Collections.Generic.List[object]

function Save-CaseResult {
    param(
        [string]$CaseId, [string]$Description, [int]$ExitCode, [bool]$ExpectChildStarted,
        [string]$Stdout, [string]$Stderr, $Invocation, [string]$ProbeMarker, [int]$ExpectedExitCode = 3,
        [string[]]$ExpectedReasonContains = @(), [string]$ExtraCheck = '', [bool]$ExtraCheckPassed = $true
    )
    $caseDir = Join-Path $CasesDir $CaseId
    New-Item -ItemType Directory -Force -Path $caseDir | Out-Null
    $parsed = Get-Fix05ParsedJson $Stdout
    $childStartedRaw = Get-Prop $parsed 'child_started' $null
    $childStarted = if ($null -ne $childStartedRaw) { [bool]$childStartedRaw } else { $false }
    $markerExists = ($ProbeMarker -and (Test-Path -LiteralPath $ProbeMarker))
    $reasonText = [string](Get-Prop $parsed 'reason' '')
    $statusText = [string](Get-Prop $parsed 'status' '')
    # Extract first preflight approval reason when present.
    $gr = Get-Prop $parsed 'guard_result' $null
    if ($null -ne $gr) {
        $pf = Get-Prop $gr 'preflight' $null
        $bd = Get-Prop $pf 'budget_decision' $null
        $ap = Get-Prop $bd 'approval' $null
        if ($null -ne $ap) {
            $ar = [string](Get-Prop $ap 'reason' '')
            if ($ar) { $reasonText = $ar }
        }
        if (-not $statusText) { $statusText = [string](Get-Prop $gr 'status' '') }
    }
    $checks = New-Object System.Collections.Generic.List[string]
    $failures = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit_code=$ExitCode expected=$ExpectedExitCode")
    if ($ExitCode -ne $ExpectedExitCode) { $failures.Add("exit_code expected=$ExpectedExitCode actual=$ExitCode") }
    $checks.Add("child_started=$childStarted expected=$ExpectChildStarted")
    if ($childStarted -ne $ExpectChildStarted) { $failures.Add("child_started expected=$ExpectChildStarted actual=$childStarted") }
    $checks.Add("probe_marker_exists=$markerExists")
    if (-not $ExpectChildStarted -and $markerExists) { $failures.Add('negative case probe marker exists: target child executed') }
    if ($ExpectChildStarted -and -not $markerExists) { $failures.Add('positive case probe marker missing: target child did not execute') }
    foreach ($needle in @($ExpectedReasonContains)) {
        $ok = ($reasonText -like "*$needle*") -or ($Stdout -like "*$needle*") -or ($Stderr -like "*$needle*")
        $checks.Add("reason_contains:$needle=$ok (reason=$reasonText)")
        if (-not $ok) { $failures.Add("expected reason/error containing [$needle] not found; reason=$reasonText") }
    }
    if ($ExtraCheck) { $checks.Add("extra:$ExtraCheck=$ExtraCheckPassed"); if (-not $ExtraCheckPassed) { $failures.Add("extra check failed: $ExtraCheck") } }
    Write-JsonFile -Path (Join-Path $caseDir 'invocation.json') -Object $Invocation
    [IO.File]::WriteAllText((Join-Path $caseDir 'stdout.txt'), $Stdout, [Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText((Join-Path $caseDir 'stderr.txt'), $Stderr, [Text.UTF8Encoding]::new($false))
    if ($null -ne $parsed) { Write-JsonFile -Path (Join-Path $caseDir 'parsed_output.json') -Object $parsed }
    $eval = [ordered]@{
        schema = 'stage36.storage_governance.fix05_shared_ledger_case.v1'
        case_id = $CaseId; description = $Description; status = if ($failures.Count -eq 0) { 'PASS' } else { 'FAIL' }
        passed = ($failures.Count -eq 0); exit_code = $ExitCode; expected_exit_code = $ExpectedExitCode
        child_started = $childStarted; probe_marker_exists = $markerExists; parsed_status = $statusText; parsed_reason = $reasonText
        checks = $checks.ToArray(); failures = $failures.ToArray(); recorded_at_utc = Get-UtcNowString
    }
    Write-JsonFile -Path (Join-Path $caseDir 'evaluation.json') -Object $eval
    Log ("$CaseId => $($eval.status) exit=$ExitCode child_started=$childStarted marker=$markerExists reason=$reasonText" + $(if ($failures.Count) { ' :: ' + ($failures -join '; ') } else { '' }))
    $results.Add($eval)
    return $eval
}

function Invoke-WrapperCase {
    param([string]$CaseId, [string]$Description, $Fixture, [string]$RuntimeRoot, [string]$RunId, [string]$ApprovalPath, [bool]$ExpectSuccess = $false, [int]$ExpectedExitCode = 3, [string[]]$ExpectedReasons = @(), [string[]]$ExtraArgs = @(), [scriptblock]$BeforeLaunch = $null, [scriptblock]$ExtraEvaluation = $null)
    $marker = Join-Path $Fixture.project ("probe-marker-$RunId.json")
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    if ($BeforeLaunch) { & $BeforeLaunch }
    $argList = New-WrapperArgsForCase -Fixture $Fixture -RuntimeRoot $RuntimeRoot -RunId $RunId -ApprovalPath $ApprovalPath -ExtraArgs $ExtraArgs
    $started = Get-UtcNowString
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $argList -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER = $marker} -TimeoutMs 120000
    $ended = Get-UtcNowString
    $inv = [ordered]@{case_id=$CaseId; mode='wrapper'; executable=$PwshPath; arguments=@($argList); working_directory=$Wt; project=$Fixture.project; policy=$Fixture.policy_path; trust_root=$Fixture.trust_path; ledger_dir=$Fixture.ledger_dir; runtime_root=$RuntimeRoot; approval_file=$ApprovalPath; probe_marker=$marker; started_utc=$started; ended_utc=$ended}
    $evalExit = if ($ExpectSuccess) { 0 } else { $ExpectedExitCode }
    $extraCheck = ''; $extraOk = $true
    if ($ExtraEvaluation) { $x = & $ExtraEvaluation; $extraCheck = [string]$x.check; $extraOk = [bool]$x.ok }
    return Save-CaseResult -CaseId $CaseId -Description $Description -ExitCode $cap.exit_code -ExpectChildStarted $ExpectSuccess -Stdout $cap.stdout -Stderr $cap.stderr -Invocation $inv -ProbeMarker $marker -ExpectedExitCode $evalExit -ExpectedReasonContains $ExpectedReasons -ExtraCheck $extraCheck -ExtraCheckPassed $extraOk
}

try {
    # L10 static/shared path check first: real FIX05 worktree context resolves ledger to G root, not runtime root.
    # FIX-06: real context now requires externally signed policy; use a controlled
    # fixture policy copy solely to verify the fixed ledger path resolution.
    $realCtx = Get-FixtureGovernanceContext -ScriptDirectory $Tools -PolicyPath $PolicyMainPath
    $realPaths = Get-ApprovalLedgerPaths -Context $realCtx -ApprovalId 'static-check' -Nonce 'static-check'
    $L10caseDir = Join-Path $CasesDir 'L10_shared_ledger_path_is_project_root_not_runtime'
    New-Item -ItemType Directory -Force -Path $L10caseDir | Out-Null
    $l10checks = [ordered]@{
        real_worktree = $realCtx.WorktreeRoot
        real_project_root = $realCtx.ProjectRoot
        real_runtime_root = $realCtx.RuntimeRoot
        resolved_ledger_dir = $realPaths.ledger_dir
        under_project_root = (Test-PathInside -Child $realPaths.ledger_dir -Parent $realCtx.ProjectRoot)
        under_runtime_root = (Test-PathInside -Child $realPaths.ledger_dir -Parent $realCtx.RuntimeRoot)
        relative_path = $realPaths.relative_path
    }
    $l10ok = ($l10checks.under_project_root -eq $true -and $l10checks.under_runtime_root -eq $false -and $realPaths.relative_path -eq '.storage-governance-shared/approval-ledger')
    $l10eval = [ordered]@{schema='stage36.storage_governance.fix05_shared_ledger_case.v1';case_id='L10_shared_ledger_path_is_project_root_not_runtime';description='Context-level ledger path check: real worktree resolves ledger under shared G project root, never under worktree RuntimeRoot';status=if($l10ok){'PASS'}else{'FAIL'};passed=$l10ok;checks=$l10checks;failures=if($l10ok){@()}else{@('ledger path is not project-root shared path')};recorded_at_utc=Get-UtcNowString}
    Write-JsonFile -Path (Join-Path $L10caseDir 'evaluation.json') -Object $l10eval
    $results.Add($l10eval)
    Log "L10_shared_ledger_path_is_project_root_not_runtime => $($l10eval.status) ledger=$($realPaths.ledger_dir)"

    # L01 same worktree replay: first PASS, second BLOCK.
    $f = New-LedgerFixture -CaseId 'L01-same-worktree-replay'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L01-SAME-WT'
    $r1 = Invoke-WrapperCase -CaseId 'L01a_same_worktree_first_use_pass' -Description 'same worktree first use of shared-ledger approval succeeds and starts stub child' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l01a-first' -ApprovalPath $ap.path -ExpectSuccess $true
    $r2 = Invoke-WrapperCase -CaseId 'L01b_same_worktree_second_use_block' -Description 'same worktree second use of same approval is BLOCKED before child start' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l01b-second' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_detected_approval_id_already_used')

    # L02 cross-worktree replay: first in wt-a PASS, second in wt-b BLOCK via same project ledger.
    $f = New-LedgerFixture -CaseId 'L02-cross-worktree-replay'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L02-CROSS-WT'
    Invoke-WrapperCase -CaseId 'L02a_cross_worktree_first_use_wt_a_pass' -Description 'worktree A first use of approval succeeds (shared project ledger)' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l02a-wt-a' -ApprovalPath $ap.path -ExpectSuccess $true | Out-Null
    $l02b = Invoke-WrapperCase -CaseId 'L02b_cross_worktree_second_use_wt_b_block' -Description 'different worktree B reusing same approval ID/nonce is BLOCKED before child start (shared ledger)' -Fixture $f -RuntimeRoot $f.runtime_b -RunId 'l02b-wt-b' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_detected_approval_id_already_used') -ExtraEvaluation { @{check='ledger_dir_same_for_both_worktrees'; ok=(Test-Path -LiteralPath (Join-Path $f.project '.storage-governance-shared\approval-ledger\consumption-journal.jsonl'))} }

    # L03 concurrent consumption from two distinct worktree runtimes: exactly one PASS.
    $f = New-LedgerFixture -CaseId 'L03-concurrent-consumption'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L03-CONCURRENT'
    $markerA = Join-Path $f.project 'probe-marker-l03-concurrent-a.json'
    $markerB = Join-Path $f.project 'probe-marker-l03-concurrent-b.json'
    foreach ($m in @($markerA, $markerB)) { if (Test-Path -LiteralPath $m) { Remove-Item -LiteralPath $m -Force } }
    $argsA = New-WrapperArgsForCase -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l03-concurrent-a' -ApprovalPath $ap.path
    $argsB = New-WrapperArgsForCase -Fixture $f -RuntimeRoot $f.runtime_b -RunId 'l03-concurrent-b' -ApprovalPath $ap.path
    function Start-ConcurrentCapture($ArgList, $Marker) {
        $psi = [System.Diagnostics.ProcessStartInfo]::new()
        $psi.FileName = $PwshPath; $psi.WorkingDirectory = $Wt; $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
        foreach ($a in $ArgList) { [void]$psi.ArgumentList.Add([string]$a) }
        $psi.Environment['FIX04_PROBE_MARKER'] = $Marker
        $p = [System.Diagnostics.Process]::new(); $p.StartInfo = $psi; [void]$p.Start()
        try { $p.StandardInput.Close() } catch { }
        return [pscustomobject]@{proc=$p; outTask=$p.StandardOutput.ReadToEndAsync(); errTask=$p.StandardError.ReadToEndAsync(); marker=$Marker; started=(Get-UtcNowString)}
    }
    $startA = Start-ConcurrentCapture $argsA $markerA
    $startB = Start-ConcurrentCapture $argsB $markerB
    $concurrentResults = @()
    foreach ($s in @($startA, $startB)) {
        $exited = $s.proc.WaitForExit(120000)
        if (-not $exited) { try { $s.proc.Kill($true) } catch { } }
        $out = ''; $err = ''
        try { $out = $s.outTask.GetAwaiter().GetResult() } catch { }
        try { $err = $s.errTask.GetAwaiter().GetResult() } catch { }
        $code = if ($exited) { $s.proc.ExitCode } else { -1 }
        $s.proc.Dispose()
        $parsed = Get-Fix05ParsedJson $out
        $childStarted = [bool](Get-Prop $parsed 'child_started' $false)
        $concurrentResults += [pscustomobject]@{exit_code=[int]$code; child_started=$childStarted; marker_exists=(Test-Path -LiteralPath $s.marker); stdout=$out; stderr=$err; ended_utc=(Get-UtcNowString)}
    }
    $passCount = @($concurrentResults | Where-Object { $_.exit_code -eq 0 -and $_.child_started } ).Count
    $blockCount = @($concurrentResults | Where-Object { $_.exit_code -eq 3 -and -not $_.child_started -and ($_.stdout -like '*approval_replay_detected_approval_id_already_used*') }).Count
    $l03dir = Join-Path $CasesDir 'L03_concurrent_two_worktrees_only_one_pass'
    New-Item -ItemType Directory -Force -Path $l03dir | Out-Null
    $l03ok = ($passCount -eq 1 -and $blockCount -eq 1)
    $l03eval = [ordered]@{
        schema='stage36.storage_governance.fix05_shared_ledger_case.v1'
        case_id='L03_concurrent_two_worktrees_only_one_pass'
        description='two different worktree runtimes concurrently consume the same approval: exactly one PASS/child_started=true, exactly one BLOCK/child_started=false'
        status=if($l03ok){'PASS'}else{'FAIL'}; passed=$l03ok
        pass_count=$passCount; block_count=$blockCount
        results=@($concurrentResults | ForEach-Object { [ordered]@{exit_code=$_.exit_code; child_started=$_.child_started; marker_exists=$_.marker_exists} })
        checks=@("pass_count=$passCount expected=1","replay_block_count=$blockCount expected=1")
        failures=if($l03ok){@()}else{@("expected exactly one pass and one replay block; got pass=$passCount block=$blockCount")}
        recorded_at_utc=Get-UtcNowString
    }
    Write-JsonFile -Path (Join-Path $l03dir 'invocation.json') -Object ([ordered]@{args_a=$argsA;args_b=$argsB;markers=@($markerA,$markerB)})
    for ($i=0; $i -lt $concurrentResults.Count; $i++) {
        $cr = $concurrentResults[$i]
        [IO.File]::WriteAllText((Join-Path $l03dir ("stdout_$i.txt")), $cr.stdout, [Text.UTF8Encoding]::new($false))
        [IO.File]::WriteAllText((Join-Path $l03dir ("stderr_$i.txt")), $cr.stderr, [Text.UTF8Encoding]::new($false))
    }
    Write-JsonFile -Path (Join-Path $l03dir 'evaluation.json') -Object $l03eval
    Log "L03_concurrent_two_worktrees_only_one_pass => $($l03eval.status) exit_codes=$(@($concurrentResults.exit_code) -join ',') child_started=$(@($concurrentResults.child_started) -join ',')"
    $results.Add($l03eval)

    # L04 corrupt ledger journal -> BLOCK.
    $f = New-LedgerFixture -CaseId 'L04-corrupt-ledger'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L04-CORRUPT'
    $journal = Join-Path $f.ledger_dir 'consumption-journal.jsonl'
    [IO.File]::AppendAllText($journal, '{this-is-not-valid-json' + "`n", [Text.UTF8Encoding]::new($false))
    Invoke-WrapperCase -CaseId 'L04_corrupt_ledger_block' -Description 'corrupt ledger journal causes fail-closed BLOCK before child start' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l04-corrupt' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_ledger_corrupt_fail_closed') | Out-Null

    # L05 ledger unwritable via ACL deny -> BLOCK (restore ACL in finally).
    $f = New-LedgerFixture -CaseId 'L05-unwritable-ledger'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L05-UNWRITABLE'
    $userName = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $denyRule = [System.Security.AccessControl.FileSystemAccessRule]::new($userName, ([System.Security.AccessControl.FileSystemRights]::CreateFiles -bor [System.Security.AccessControl.FileSystemRights]::WriteData -bor [System.Security.AccessControl.FileSystemRights]::AppendData), ([System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [System.Security.AccessControl.InheritanceFlags]::ObjectInherit), [System.Security.AccessControl.PropagationFlags]::None, [System.Security.AccessControl.AccessControlType]::Deny)
    $aclSetOk = $false; $aclRestoreOk = $false
    try {
        $acl = Get-Acl -LiteralPath $f.ledger_dir
        $acl.AddAccessRule($denyRule)
        Set-Acl -LiteralPath $f.ledger_dir -AclObject $acl
        $aclSetOk = $true
        Invoke-WrapperCase -CaseId 'L05_ledger_not_writable_block' -Description 'ledger directory ACL denies write: consumed precheck/probe fails closed and blocks before child start' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l05-unwritable' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_ledger_not_writable_fail_closed') -ExtraEvaluation { @{check='acl_deny_was_applied'; ok=$aclSetOk} } | Out-Null
    } catch {
        $l05dir = Join-Path $CasesDir 'L05_ledger_not_writable_block'; New-Item -ItemType Directory -Force -Path $l05dir | Out-Null
        $errEval = [ordered]@{schema='stage36.storage_governance.fix05_shared_ledger_case.v1';case_id='L05_ledger_not_writable_block';description='ledger ACL deny setup failed';status='FAIL';passed=$false;failures=@("ACL setup error: $($_.Exception.Message)");recorded_at_utc=Get-UtcNowString}
        Write-JsonFile -Path (Join-Path $l05dir 'evaluation.json') -Object $errEval; $results.Add($errEval); Log "L05_ledger_not_writable_block => FAIL acl_setup_error=$($_.Exception.Message)"
    } finally {
        try {
            $acl2 = Get-Acl -LiteralPath $f.ledger_dir
            [void]$acl2.RemoveAccessRuleSpecific($denyRule)
            Set-Acl -LiteralPath $f.ledger_dir -AclObject $acl2
            $aclRestoreOk = $true
        } catch { $aclRestoreOk = $false }
    }
    $l05evalPath = Join-Path $CasesDir 'L05_ledger_not_writable_block\evaluation.json'
    if (Test-Path -LiteralPath $l05evalPath) {
        $e5 = Get-Content -LiteralPath $l05evalPath -Raw | ConvertFrom-Json
        $e5 | Add-Member -NotePropertyName acl_restore_ok -NotePropertyValue $aclRestoreOk -Force
        Write-JsonFile -Path $l05evalPath -Object $e5
    }

    # L06a policy attempts to override ledger path -> BLOCK (legacy/fixed path enforced).
    $f = New-LedgerFixture -CaseId 'L06-policy-path-override' -PolicyMutate { param($obj) $obj.budget_policy.approval_policy.replay_ledger_project_subdir = 'custom-ledger' } -SkipLedgerInit
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L06A-POLICY'
    Invoke-WrapperCase -CaseId 'L06a_policy_ledger_path_override_block' -Description 'policy replay_ledger_project_subdir override is rejected fail-closed before child start' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l06a-policy-override' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_ledger_policy_override_rejected') | Out-Null

    # L06b CLI attempt to override ledger path -> PowerShell rejects unknown parameter, no child start.
    $f = New-LedgerFixture -CaseId 'L06-cli-path-override'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L06B-CLI'
    Invoke-WrapperCase -CaseId 'L06b_cli_ledger_path_override_block' -Description 'CLI attempt to override ledger path via unknown parameter is rejected before child start' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l06b-cli-override' -ApprovalPath $ap.path -ExtraArgs @('-ReplayLedgerProjectSubdir', 'C:\evil-ledger') -ExpectedExitCode 1 -ExpectedReasons @('ReplayLedgerProjectSubdir') | Out-Null

    # L07 consume approval, delete approval file, recreate same approval and resubmit -> BLOCK.
    $f = New-LedgerFixture -CaseId 'L07-delete-approval-file-replay'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L07-DELETE-REPLAY'
    Invoke-WrapperCase -CaseId 'L07a_first_use_before_delete_pass' -Description 'first use succeeds, consuming shared ledger' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l07a-first' -ApprovalPath $ap.path -ExpectSuccess $true | Out-Null
    Remove-Item -LiteralPath $ap.path -Force
    Write-JsonFile -Path $ap.path -Object $ap.approval
    Invoke-WrapperCase -CaseId 'L07b_resubmit_after_delete_approval_block' -Description 'approval file deleted and recreated with same old approval: replay still BLOCKED via shared ledger' -Fixture $f -RuntimeRoot $f.runtime_b -RunId 'l07b-replay' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_detected_approval_id_already_used') | Out-Null

    # L08a ledger missing before first use -> BLOCK fail-closed.
    $f = New-LedgerFixture -CaseId 'L08a-missing-ledger-before-use' -SkipLedgerInit
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L08A-MISSING'
    Invoke-WrapperCase -CaseId 'L08a_missing_ledger_fail_closed_block' -Description 'missing project ledger fails closed before child start (no auto-create)' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l08a-missing' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_ledger_missing_fail_closed') | Out-Null

    # L08b consume, delete ledger entirely, resubmit old approval -> BLOCK missing fail-closed (deleting ledger cannot restore reuse).
    $f = New-LedgerFixture -CaseId 'L08b-delete-ledger-after-use'
    $ap = New-CaseApprovalForFixture -Fixture $f -ApprovalId 'FIX05-L08B-DELETE-LEDGER'
    Invoke-WrapperCase -CaseId 'L08b_first_use_before_ledger_delete_pass' -Description 'first use succeeds and consumes approval in shared ledger' -Fixture $f -RuntimeRoot $f.runtime_a -RunId 'l08b-first' -ApprovalPath $ap.path -ExpectSuccess $true | Out-Null
    Remove-Item -LiteralPath $f.ledger_dir -Recurse -Force
    Invoke-WrapperCase -CaseId 'L08b_delete_ledger_resubmit_old_approval_block' -Description 'ledger deleted after consumption; resubmitting old approval is BLOCKED fail-closed, not allowed' -Fixture $f -RuntimeRoot $f.runtime_b -RunId 'l08b-after-delete' -ApprovalPath $ap.path -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_ledger_missing_fail_closed') | Out-Null

} catch {
    $errDir = Join-Path $CasesDir 'harness_exception'
    New-Item -ItemType Directory -Force -Path $errDir | Out-Null
    $errObj = [ordered]@{schema='stage36.storage_governance.fix05_shared_ledger_case.v1';case_id='harness_exception';status='FAIL';passed=$false;error=$_.Exception.Message;stack=$_.ScriptStackTrace;recorded_at_utc=Get-UtcNowString}
    Write-JsonFile -Path (Join-Path $errDir 'evaluation.json') -Object $errObj
    $results.Add($errObj)
    Log "HARNESS_EXCEPTION $($_.Exception.Message)"
} finally {
    try { if ($null -ne $testKey -and $null -ne $testKey.PrivateKey) { $testKey.PrivateKey.Dispose() } } catch { }
}

$passedCount = @($results | Where-Object { $_.passed -eq $true }).Count
$failedCount = @($results | Where-Object { $_.passed -eq $false }).Count
$totalCount = $results.Count
$summary = [ordered]@{
    schema = 'stage36.storage_governance.fix05_shared_ledger_tests.v1'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
    generated_at_utc = Get-UtcNowString
    harness_started_utc = ConvertTo-UtcString $HarnessStart
    worktree = $Wt
    evidence_directory = $Evidence
    total = $totalCount
    passed = $passedCount
    failed = $failedCount
    results = $results.ToArray()
    classification = 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_SHARED_LEDGER_TESTS_NOT_REAL_USER_APPROVAL'
    limitations = @(
        'Uses ephemeral in-memory controlled test RSA key pinned only in a controlled fixture external trust-root file under the G: fixture root; not a real user certificate or user-provisioned ProgramData trust root.',
        'Cross-worktree behavior is exercised with two distinct RuntimeRoot directories under one shared fixture ProjectRoot; both real FIX-05 worktree and this fixture resolve the ledger under <ProjectRoot>/.storage-governance-shared/approval-ledger, never under RuntimeRoot.',
        'All file writes remain inside G: project root; no real approval is authorized and no Stage36 Wave1 work is started.'
    )
}
Write-JsonFile -Path (Join-Path $Evidence 'shared_replay_ledger_tests_results.json') -Object $summary
Log "SUMMARY total=$totalCount passed=$passedCount failed=$failedCount summary=$(Join-Path $Evidence 'shared_replay_ledger_tests_results.json')"
if (-not $KeepTestRoot) {
    try {
        if (Test-Path -LiteralPath $TestRoot) {
            $tr = Measure-Tree -Path $TestRoot
            Remove-Item -LiteralPath $TestRoot -Recurse -Force
            Log "test_root_cleanup removed=$(-not (Test-Path -LiteralPath $TestRoot)) bytes=$($tr.bytes) files=$($tr.files)"
        }
    } catch { Log "test_root_cleanup_error $($_.Exception.Message)" }
}
if ($failedCount -gt 0) { exit 1 } else { exit 0 }