#requires -Version 7.0
<#
FIX-03 budget negative and enforcement matrix tests.
Invokes REAL wrapper/guard/preflight entrypoints through child pwsh processes and stores raw
stdout, stderr, invocation arguments, parsed JSON, and guard run/event evidence for every case.
Negative pre-launch cases intentionally do not create a run directory/events.jsonl; that absence
is recorded explicitly rather than fabricated.
#>
[CmdletBinding()]
param(
    [string]$EvidenceDir,
    [switch]$KeepTestRoot
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'fix05-test-helpers.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix05')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\budget_negative_tests') }
$Tools = Join-Path $Wt 'tools\storage-governance'
$Wrapper = Join-Path $Tools 'run-remotion.ps1'
$Guard = Join-Path $Tools 'run-guard.ps1'
$Preflight = Join-Path $Tools 'storage-preflight.ps1'
$FixtureWrapper = Join-Path $Tools 'tests\fixture-host\run-remotion-fixture.ps1'
$FixtureGuard = Join-Path $Tools 'tests\fixture-host\run-guard-fixture.ps1'
$FixturePreflight = Join-Path $Tools 'tests\fixture-host\storage-preflight-fixture.ps1'
$StubRemotionCli = Join-Path $Tools 'tests\fixtures\stub-remotion-cli.js'
$TestRoot = Join-Path $Wt '.tasktmp\fix05-budget-negative-tests'
$LogPath = Join-Path $Evidence 'budget_negative_tests_run.txt'
$PwshPath = (Get-Process -Id $PID).Path

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
$casesEvidence = Join-Path $Evidence 'cases'
if (Test-Path -LiteralPath $casesEvidence) { Remove-Item -LiteralPath $casesEvidence -Recurse -Force }
New-Item -ItemType Directory -Force -Path $casesEvidence | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
$HarnessStartUtc = [DateTime]::UtcNow

function Log {
    param([string]$Message)
    $line = "[$(Get-UtcNowString)] $Message"
    [IO.File]::AppendAllText($LogPath, $line + "`n", [Text.UTF8Encoding]::new($false))
    Write-Output $line
}

function Get-Rel {
    param([string]$Path)
    return ([IO.Path]::GetRelativePath($Wt, $Path) -replace '\\', '/')
}

function Get-Prop {
    param($Obj, [string]$Name, $Default = $null)
    if ($null -eq $Obj) { return $Default }
    if ($Obj -is [System.Collections.IDictionary]) {
        if ($Obj.Contains($Name)) { return $Obj[$Name] }
        return $Default
    }
    $p = $Obj.PSObject.Properties[$Name]
    if ($null -eq $p) { return $Default }
    return $p.Value
}

function Quote-PsSingle {
    param([string]$Text)
    return $Text.Replace("'", "''")
}

function Write-Utf8Raw {
    param([string]$Path, [string]$Text)
    $parent = Split-Path -Parent $Path
    if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
    [IO.File]::WriteAllText($Path, $Text, [Text.UTF8Encoding]::new($false))
}

function Invoke-ProcessCapture {
    param(
        [string]$FileName,
        [string[]]$Arguments,
        [string]$WorkingDirectory,
        [int]$TimeoutMs = 90000
    )
    $psi = [System.Diagnostics.ProcessStartInfo]::new()
    $psi.FileName = $FileName
    $psi.WorkingDirectory = $WorkingDirectory
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = [Text.Encoding]::UTF8
    $psi.StandardErrorEncoding = [Text.Encoding]::UTF8
    foreach ($a in @($Arguments)) { $psi.ArgumentList.Add([string]$a) }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $p = [System.Diagnostics.Process]::Start($psi)
    $outTask = $p.StandardOutput.ReadToEndAsync()
    $errTask = $p.StandardError.ReadToEndAsync()
    $timedOut = $false
    if (-not $p.WaitForExit($TimeoutMs)) {
        $timedOut = $true
        try { $p.Kill($true) } catch { }
        try { [void]$p.WaitForExit(5000) } catch { }
    }
    try { $p.WaitForExit() } catch { }
    $sw.Stop()
    return [pscustomobject]@{
        exit_code = if ($timedOut) { -1 } else { [int]$p.ExitCode }
        stdout = $outTask.GetAwaiter().GetResult()
        stderr = $errTask.GetAwaiter().GetResult()
        timed_out = $timedOut
        duration_ms = [int64]$sw.ElapsedMilliseconds
    }
}

function New-CaseFixture {
    param([string]$CaseId)
    $safe = $CaseId -replace '[^A-Za-z0-9_.-]', '_'
    $root = Join-Path $TestRoot $safe
    $project = Join-Path $root 'project'
    $remotion = Join-Path $project 'remotion'
    $runtime = Join-Path $project '.storage-governance-runtime'
    New-Item -ItemType Directory -Force -Path $remotion | Out-Null
    Set-Content -LiteralPath (Join-Path $project 'marker.txt') -Value "fixture for $CaseId" -Encoding utf8NoBOM
    return [pscustomobject]@{root = $root; project = $project; remotion = $remotion; runtime = $runtime}
}

function New-ApprovalBudgetFixture {
    param(
        [Parameter(Mandatory)][string]$CaseId,
        [Parameter(Mandatory)][string]$Operation,
        [Parameter(Mandatory)][string]$BudgetProfile,
        [Parameter(Mandatory)][string]$Action
    )
    # FIX-05: high-occupancy Remotion wrapper positive cases require a signed
    # controlled cryptographic approval (ephemeral key, fixture trust root) and a
    # project-scoped replay ledger; no real user trust root is created or used.
    $fx = New-CaseFixture -CaseId $CaseId
    $fx | Add-Member -NotePropertyName size_before -NotePropertyValue ([int64](Measure-Tree -Path $fx.project).bytes)
    $p = Get-Content -LiteralPath (Join-Path $Tools 'storage-policy.json') -Raw -Encoding utf8 | ConvertFrom-Json
    $p.budgets.project_root_warning_bytes = [int64]$fx.size_before + 1000
    $p.budgets.project_root_hard_limit_bytes = 3500000000
    $p.budgets.worktree_peak_hard_limit_bytes = 3500000000
    $p.budgets.g_free_min_bytes = 1000000000
    $p.external_guard.candidate_watch_dirs = @()
    $p.external_guard.watch_temp_roots = @()
    $p.external_guard.controlled_fixture_include_non_g_drives = $false
    $policyPath = Join-Path $fx.root 'policy.json'
    Write-JsonFile -Path $policyPath -Object $p
    $key = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-budget-regression-approver'
    $trustRootPath = Join-Path $fx.root 'external-trust-root-fixture.json'
    Write-Fix05TrustRootFile -Path $trustRootPath -Keys @($key)
    $ledgerCtx = [pscustomobject]@{ProjectRoot = $fx.project; DetectedProjectRoot = $MainRoot; AllowedDrive = 'G:'; Policy = $p; ControlledFixture = $true; TrustRootFile = $trustRootPath}
    $ledgerInfo = Initialize-ApprovalReplayLedger -Context $ledgerCtx -InitializedBy 'controlled_cryptographic_fixture' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $key)
    $browser = [string]$p.remotion.browser_executable
    $enforced = @("--browser-executable=$browser", '--bundle-cache=false')
    if ($Action -eq 'render') {
        $enforced += "--gl=$([string]$p.remotion.gl)"
        $enforced += "--concurrency=$([string]$p.remotion.concurrency)"
    }
    $fullArgs = @($StubRemotionCli, $Action) + $enforced
    $ap = New-Fix05SignedApproval -Key $key -ApprovalId ("FIX05-BUDGET-" + ($CaseId -replace '[^A-Za-z0-9-]', '-')) -Operation $Operation -BudgetProfile $BudgetProfile -Command 'node' -Arguments $fullArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $approvalPath = Join-Path $fx.root 'approval-signed.json'
    Write-JsonFile -Path $approvalPath -Object $ap
    $fx | Add-Member -NotePropertyName policy_path -NotePropertyValue $policyPath
    $fx | Add-Member -NotePropertyName trust_root_path -NotePropertyValue $trustRootPath
    $fx | Add-Member -NotePropertyName ledger_dir -NotePropertyValue $ledgerInfo.ledger_dir
    $fx | Add-Member -NotePropertyName approval_path -NotePropertyValue $approvalPath
    $fx | Add-Member -NotePropertyName policy -NotePropertyValue $p
    return $fx
}

function Write-BudgetFile {
    param([string]$Path, $Object)
    Write-JsonFile -Path $Path -Object $Object
    return $Path
}

function Count-Entries {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return 0 }
    return @(Get-ChildItem -LiteralPath $Path -Recurse -Force -ErrorAction SilentlyContinue).Count
}

$results = New-Object System.Collections.Generic.List[object]

function Save-And-Evaluate-Case {
    param(
        [string]$GroupId,
        [string]$CaseId,
        [string]$Description,
        [string]$Classification,
        [string]$Mode,
        $Fixture,
        $Invocation,
        $Capture,
        [hashtable]$Expect,
        [bool]$RuntimeShouldBeEmpty = $true
    )
    $caseDir = Join-Path $casesEvidence $CaseId
    New-Item -ItemType Directory -Force -Path $caseDir | Out-Null
    $stdoutPath = Join-Path $caseDir 'stdout.txt'
    $stderrPath = Join-Path $caseDir 'stderr.txt'
    Write-Utf8Raw -Path $stdoutPath -Text ([string]$Capture.stdout)
    Write-Utf8Raw -Path $stderrPath -Text ([string]$Capture.stderr)
    Write-JsonFile -Path (Join-Path $caseDir 'invocation.json') -Object $Invocation

    $parsed = $null
    $parseError = $null
    $rawJsonText = [string]$Capture.stdout
    if ($Mode -eq 'preflight' -and $Invocation.PSObject.Properties['output_json_file'] -and (Test-Path -LiteralPath ([string]$Invocation.output_json_file))) {
        $rawJsonText = Get-Content -LiteralPath ([string]$Invocation.output_json_file) -Raw -Encoding utf8
        Copy-Item -LiteralPath ([string]$Invocation.output_json_file) -Destination (Join-Path $caseDir 'preflight_output_raw.json') -Force
    }
    if (-not [string]::IsNullOrWhiteSpace($rawJsonText)) {
        try { $parsed = $rawJsonText | ConvertFrom-Json -ErrorAction Stop } catch { $parseError = $_.Exception.Message }
    }
    if ($null -ne $parsed) { Write-JsonFile -Path (Join-Path $caseDir 'parsed_result.json') -Object $parsed }
    else { Write-Utf8Raw -Path (Join-Path $caseDir 'parsed_result.json') -Text 'null'; if (-not $parseError) { $parseError = 'empty JSON output' } }

    $runDir = $null
    if ($Mode -eq 'wrapper') { $runDir = Get-Prop (Get-Prop $parsed 'guard_result') 'run_directory' $null }
    elseif ($Mode -eq 'guard') { $runDir = Get-Prop $parsed 'run_directory' $null }
    # Prefer computed runtime path (isolates evidence copying from any child stdout encoding quirks)
    if ($Mode -in @('wrapper', 'guard') -and $Fixture -and $Fixture.runtime) {
        $rid = if ($Mode -eq 'wrapper') { Get-Prop (Get-Prop $parsed 'guard_result') 'run_id' (Get-Prop $parsed 'run_id' $null) } else { Get-Prop $parsed 'run_id' $null }
        if ($rid) {
            $safeRid = ([string]$rid) -replace '[^A-Za-z0-9._-]', '_'
            $computedRunDir = Join-Path $Fixture.runtime (Join-Path 'runs' $safeRid)
            if (Test-Path -LiteralPath $computedRunDir) { $runDir = $computedRunDir }
        }
    }
    $runEvidenceCopied = $false
    $eventsIncluded = $false
    if ($runDir -and (Test-Path -LiteralPath $runDir)) {
        $runEvidenceCopied = $true
        $runOut = Join-Path $caseDir 'run'
        New-Item -ItemType Directory -Force -Path $runOut | Out-Null
        foreach ($map in @(
            @{src = 'run.json'; dst = 'run.json'},
            @{src = 'logs\events.jsonl'; dst = 'events.jsonl'},
            @{src = 'logs\stdout.log'; dst = 'child_stdout.txt'},
            @{src = 'logs\stderr.log'; dst = 'child_stderr.txt'}
        )) {
            $src = Join-Path $runDir $map.src
            if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path $runOut $map.dst) -Force }
        }
        $eventsIncluded = Test-Path -LiteralPath (Join-Path $runOut 'events.jsonl')
    }
    $blockedEvidence = Get-Prop $parsed 'blocked_evidence_path' $null
    if ($blockedEvidence -and (Test-Path -LiteralPath $blockedEvidence)) {
        Copy-Item -LiteralPath $blockedEvidence -Destination (Join-Path $caseDir 'blocked_preflight.json') -Force
    }
    $eventsStatus = [ordered]@{
        run_directory_created = $runEvidenceCopied
        run_directory = $runDir
        events_jsonl_included = $eventsIncluded
        note = if ($eventsIncluded) { 'Original run logs/events.jsonl copied to run/events.jsonl.' } else { 'No run directory/events.jsonl existed because the request was rejected before child/run-directory creation. Absence recorded honestly; no synthetic events fabricated.' }
    }
    Write-JsonFile -Path (Join-Path $caseDir 'events_status.json') -Object $eventsStatus

    $runtimeEntriesBefore = if ($Fixture) { Count-Entries $Fixture.runtime } else { 0 }
    $runtimeEntriesAfter = if ($Fixture) { Count-Entries $Fixture.runtime } else { 0 }

    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    function Check-Case {
        param([bool]$Cond, [string]$Ok, [string]$Fail)
        if ($Cond) { $checks.Add($Ok) } else { $fails.Add($Fail) }
    }
    if ($Capture.timed_out) { $fails.Add('process timed out') }
    if ((Get-Prop $Invocation 'stderr_must_be_empty' $false) -eq $true -and -not [string]::IsNullOrWhiteSpace([string]$Capture.stderr)) { $fails.Add('stderr was not empty') }
    if ($null -eq $parsed) { $fails.Add("stdout/JSON parse failed: $parseError") }

    $guardObj = if ($Mode -eq 'wrapper') { Get-Prop $parsed 'guard_result' $null } else { $null }
    $bdObj = if ($Mode -eq 'preflight') { Get-Prop $parsed 'budget_decision' $null } elseif ($Mode -eq 'guard') { Get-Prop $parsed 'budget_decision' $null } else { Get-Prop $guardObj 'budget_decision' $null }
    $statusActual = if ($Mode -eq 'preflight') { Get-Prop $parsed 'decision' $null } else { Get-Prop $parsed 'status' $null }
    $childActual = if ($Mode -eq 'preflight') { $null } else { Get-Prop $parsed 'child_started' $null }
    $reasonActual = Get-Prop $parsed 'reason' $null

    if ($Expect.ContainsKey('exit_code')) { Check-Case ([int]$Capture.exit_code -eq [int]$Expect.exit_code) "exit_code=$($Capture.exit_code)" "expected exit_code=$($Expect.exit_code) got $($Capture.exit_code)" }
    if ($Expect.ContainsKey('status')) { Check-Case ([string]$statusActual -eq [string]$Expect.status) "status=$statusActual" "expected status=$($Expect.status) got $statusActual" }
    if ($Expect.ContainsKey('child_started')) { Check-Case ($childActual -eq $Expect.child_started) "child_started=$childActual" "expected child_started=$($Expect.child_started) got $childActual" }
    if ($Expect.ContainsKey('reason_prefix')) { Check-Case ([string]$reasonActual -like "$($Expect.reason_prefix)*") "reason=$reasonActual" "reason prefix mismatch expected '$($Expect.reason_prefix)' got '$reasonActual'" }
    if ($Expect.ContainsKey('reason_contains')) { Check-Case ([string]$reasonActual -like "*$($Expect.reason_contains)*") "reason_contains=$($Expect.reason_contains)" "reason missing '$($Expect.reason_contains)': $reasonActual" }
    if ($Expect.ContainsKey('guard_result_null') -and $Expect.guard_result_null -eq $true) {
        $grPresent = ($null -ne $parsed -and $null -ne $parsed.PSObject.Properties['guard_result'] -and $null -ne $parsed.guard_result)
        Check-Case (-not $grPresent) 'guard_result=null' 'guard_result unexpectedly present'
    }
    if ($Expect.ContainsKey('profile')) { Check-Case ([string](Get-Prop $bdObj 'budget_profile') -eq [string]$Expect.profile) "budget_profile=$(Get-Prop $bdObj 'budget_profile')" "expected budget_profile=$($Expect.profile) got $(Get-Prop $bdObj 'budget_profile')" }
    if ($Expect.ContainsKey('required_profile')) {
        $reqActual = if ($null -ne $bdObj) { Get-Prop $bdObj 'required_budget_profile' $null } else { Get-Prop $parsed 'required_budget_profile' $null }
        Check-Case ([string]$reqActual -eq [string]$Expect.required_profile) "required_budget_profile=$reqActual" "expected required_budget_profile=$($Expect.required_profile) got $reqActual"
    }
    if ($Expect.ContainsKey('method')) { Check-Case ([string](Get-Prop $bdObj 'budget_method') -eq [string]$Expect.method) "budget_method=$(Get-Prop $bdObj 'budget_method')" "expected budget_method=$($Expect.method) got $(Get-Prop $bdObj 'budget_method')" }
    if ($Expect.ContainsKey('expected')) { Check-Case ([int64](Get-Prop $bdObj 'expected_additional_bytes' 0) -eq [int64]$Expect.expected) "expected_additional_bytes=$(Get-Prop $bdObj 'expected_additional_bytes')" "expected expected_additional_bytes=$($Expect.expected) got $(Get-Prop $bdObj 'expected_additional_bytes')" }
    if ($Expect.ContainsKey('safety')) { Check-Case ([int64](Get-Prop $bdObj 'safety_margin_bytes' 0) -eq [int64]$Expect.safety) "safety_margin_bytes=$(Get-Prop $bdObj 'safety_margin_bytes')" "expected safety_margin_bytes=$($Expect.safety) got $(Get-Prop $bdObj 'safety_margin_bytes')" }
    if ($Expect.ContainsKey('high_occupancy')) { Check-Case ((Get-Prop $bdObj 'high_occupancy') -eq $Expect.high_occupancy) "high_occupancy=$(Get-Prop $bdObj 'high_occupancy')" "expected high_occupancy=$($Expect.high_occupancy) got $(Get-Prop $bdObj 'high_occupancy')" }
    if ($Expect.ContainsKey('budget_policy_version')) { Check-Case ([string](Get-Prop $bdObj 'budget_policy_version') -eq [string]$Expect.budget_policy_version) "budget_policy_version=$(Get-Prop $bdObj 'budget_policy_version')" "expected budget_policy_version=$($Expect.budget_policy_version) got $(Get-Prop $bdObj 'budget_policy_version')" }
    if ($Expect.ContainsKey('render_inputs')) {
        $ri = Get-Prop $bdObj 'render_inputs'
        foreach ($rk in $Expect.render_inputs.Keys) {
            $actualV = Get-Prop $ri $rk $null
            if ($rk -eq 'format') { Check-Case ([string]$actualV -eq [string]$Expect.render_inputs[$rk]) "render_inputs.$rk=$actualV" "render_inputs.$rk expected $($Expect.render_inputs[$rk]) got $actualV" }
            else { Check-Case ([int64]$actualV -eq [int64]$Expect.render_inputs[$rk]) "render_inputs.$rk=$actualV" "render_inputs.$rk expected $($Expect.render_inputs[$rk]) got $actualV" }
        }
    }
    if ($Expect.ContainsKey('blocker_contains')) {
        $preflightObj = Get-Prop $parsed 'preflight'
        $preflightBd = Get-Prop $preflightObj 'budget_decision'
        $allBlockers = @()
        $allBlockers += @(Get-Prop $parsed 'blockers' @())
        $allBlockers += @(Get-Prop $preflightObj 'blockers' @())
        $allBlockers += @(Get-Prop $bdObj 'blockers' @())
        $allBlockers += @(Get-Prop $preflightBd 'blockers' @())
        $joinedBlockers = ($allBlockers | Where-Object { $null -ne $_ } | ForEach-Object { [string]$_ }) -join ' | '
        Check-Case ($joinedBlockers -like "*$($Expect.blocker_contains)*") "blocker_contains=$($Expect.blocker_contains)" "blocker missing '$($Expect.blocker_contains)' actual='$joinedBlockers'"
    }
    if ($Expect.ContainsKey('events_included')) {
        Check-Case ($eventsIncluded -eq [bool]$Expect.events_included) "events_included=$eventsIncluded" "expected events_included=$($Expect.events_included) got $eventsIncluded"
    }
    if ($Expect.ContainsKey('run_dir_created')) {
        Check-Case ($runEvidenceCopied -eq [bool]$Expect.run_dir_created) "run_dir_created=$runEvidenceCopied" "expected run_dir_created=$($Expect.run_dir_created) got $runEvidenceCopied"
    }
    if ($RuntimeShouldBeEmpty) {
        Check-Case ($runtimeEntriesAfter -eq 0) "runtime_entries_after=0" "runtime directory has $runtimeEntriesAfter entries after a pre-launch rejection"
    }
    if ($Expect.ContainsKey('child_argv_contains')) {
        $stdoutLog = Join-Path $runDir 'logs\stdout.log'
        $argvObj = $null
        if ($stdoutLog -and (Test-Path -LiteralPath $stdoutLog)) {
            try { $argvObj = (Get-Content -LiteralPath $stdoutLog -Raw -Encoding utf8 | ConvertFrom-Json) } catch { }
        }
        $childArgv = @(Get-Prop $argvObj 'argv' @())
        foreach ($needle in @($Expect.child_argv_contains)) {
            Check-Case ($childArgv -contains $needle) "child_argv contains $needle" "child_argv missing $needle (actual=$($childArgv -join ' '))"
        }
    }
    if ($Expect.ContainsKey('approval_valid')) {
        $appr = Get-Prop $bdObj 'approval'
        Check-Case ((Get-Prop $appr 'valid') -eq [bool]$Expect.approval_valid) "approval.valid=$(Get-Prop $appr 'valid')" "expected approval.valid=$($Expect.approval_valid) got $(Get-Prop $appr 'valid')"
    }
    if ($Expect.ContainsKey('calibration_peak_bytes')) {
        $compCal = Get-Prop (Get-Prop $bdObj 'components') 'calibration'
        Check-Case ([int64](Get-Prop $compCal 'measured_project_root_growth_peak_bytes' 0) -eq [int64]$Expect.calibration_peak_bytes) "calibration_peak_bytes=$(Get-Prop $compCal 'measured_project_root_growth_peak_bytes')" "calibration metadata missing/mismatch"
    }

    $actual = [ordered]@{
        exit_code = [int]$Capture.exit_code
        timed_out = [bool]$Capture.timed_out
        status = $statusActual
        reason = $reasonActual
        child_started = $childActual
        budget_profile = Get-Prop $bdObj 'budget_profile'
        required_budget_profile = Get-Prop $bdObj 'required_budget_profile'
        budget_method = Get-Prop $bdObj 'budget_method'
        expected_additional_bytes = Get-Prop $bdObj 'expected_additional_bytes'
        safety_margin_bytes = Get-Prop $bdObj 'safety_margin_bytes'
        high_occupancy = Get-Prop $bdObj 'high_occupancy'
        budget_decision = Get-Prop $bdObj 'budget_decision'
        guard_status = Get-Prop $guardObj 'status'
        run_directory = $runDir
        run_directory_created = $runEvidenceCopied
        events_jsonl_included = $eventsIncluded
        runtime_entries_before = $runtimeEntriesBefore
        runtime_entries_after = $runtimeEntriesAfter
        stderr_length = ([string]$Capture.stderr).Length
        duration_ms = $Capture.duration_ms
    }
    $passed = ($fails.Count -eq 0)
    $entry = [ordered]@{
        group_id = $GroupId
        case_id = $CaseId
        description = $Description
        classification = $Classification
        mode = $Mode
        passed = $passed
        status = if ($passed) { 'PASS' } else { 'FAIL' }
        checks = @($checks.ToArray())
        failures = @($fails.ToArray())
        expected = $Expect
        actual = $actual
        raw_stdout_file = Get-Rel $stdoutPath
        raw_stderr_file = Get-Rel $stderrPath
        parsed_json_file = Get-Rel (Join-Path $caseDir 'parsed_result.json')
        events_status_file = Get-Rel (Join-Path $caseDir 'events_status.json')
        run_evidence_dir = if ($runEvidenceCopied) { Get-Rel (Join-Path $caseDir 'run') } else { $null }
        recorded_at_utc = Get-UtcNowString
    }
    Write-JsonFile -Path (Join-Path $caseDir 'result.json') -Object $entry
    $results.Add([pscustomobject]$entry)
    Log ("$CaseId [$GroupId] => " + $(if ($passed) { 'PASS' } else { 'FAIL :: ' + ($fails -join '; ') }))
    return [pscustomobject]$entry
}

function Run-WrapperCase {
    param(
        [string]$GroupId,
        [string]$CaseId,
        [string]$Description,
        [string]$Classification,
        [string]$Action,
        [string[]]$ExtraArgs = @(),
        [hashtable]$Expect = @{},
        [bool]$RuntimeShouldBeEmpty = $true,
        [object]$Fixture = $null
    )
    $fx = if ($null -ne $Fixture) { $Fixture } else { New-CaseFixture -CaseId $CaseId }
    $runId = $CaseId.ToLowerInvariant()
    $args = @('-NoProfile', '-File', $FixtureWrapper, '-Action', $Action, '-ProjectDir', $fx.remotion, '-RemotionCliPath', $StubRemotionCli, '-ControlledFixture', '-ProjectRoot', $fx.project, '-RuntimeRoot', $fx.runtime, '-RunId', $runId, '-MonitorIntervalSeconds', '0.2', '-TimeoutSeconds', '20') + @($ExtraArgs)
    $cap = Invoke-ProcessCapture -FileName $PwshPath -Arguments $args -WorkingDirectory $Wt -TimeoutMs 90000
    $invocation = [ordered]@{
        case_id = $CaseId
        group_id = $GroupId
        mode = 'wrapper'
        executable = $PwshPath
        arguments = $args
        command_line = ($PwshPath + ' ' + (($args | ForEach-Object { if ($_ -match '\s') { "'$_'" } else { $_ } }) -join ' '))
        working_directory = $Wt
        fixture_project = $fx.project
        fixture_runtime = $fx.runtime
        stderr_must_be_empty = $false
    }
    return Save-And-Evaluate-Case -GroupId $GroupId -CaseId $CaseId -Description $Description -Classification $Classification -Mode 'wrapper' -Fixture $fx -Invocation $invocation -Capture $cap -Expect $Expect -RuntimeShouldBeEmpty $RuntimeShouldBeEmpty
}

function Run-GuardCase {
    param(
        [string]$GroupId,
        [string]$CaseId,
        [string]$Description,
        [string]$Classification,
        [string]$Operation,
        [string]$Command = 'node',
        [string[]]$CommandArguments = @(),
        [hashtable]$GuardParams = @{},
        [hashtable]$Expect = @{},
        [bool]$RuntimeShouldBeEmpty = $true
    )
    $fx = New-CaseFixture -CaseId $CaseId
    $runId = $CaseId.ToLowerInvariant()
    if (-not $GuardParams.ContainsKey('BudgetProfile')) { $GuardParams['BudgetProfile'] = 'READ_ONLY' }
    $argExpr = '@(' + ((@($CommandArguments) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmd = "& '$(Quote-PsSingle $FixtureGuard)' -Command '$(Quote-PsSingle $Command)' -Arguments $argExpr -Operation '$(Quote-PsSingle $Operation)' -WorkingDirectory '$(Quote-PsSingle $fx.project)' -ProjectRoot '$(Quote-PsSingle $fx.project)' -RuntimeRoot '$(Quote-PsSingle $fx.runtime)' -ControlledFixture -RunId '$(Quote-PsSingle $runId)' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20"
    foreach ($k in @($GuardParams.Keys | Sort-Object)) {
        $v = $GuardParams[$k]
        if ($v -is [bool]) { if ($v) { $cmd += " -$k" } }
        else { $cmd += " -$k '$(Quote-PsSingle ([string]$v))'" }
    }
    $cmd += '; $c = $LASTEXITCODE; exit $c'
    $args = @('-NoProfile', '-Command', $cmd)
    $cap = Invoke-ProcessCapture -FileName $PwshPath -Arguments $args -WorkingDirectory $Wt -TimeoutMs 90000
    $invocation = [ordered]@{
        case_id = $CaseId
        group_id = $GroupId
        mode = 'guard'
        executable = $PwshPath
        arguments = $args
        command_line = ($PwshPath + ' -NoProfile -Command "' + $cmd + '"')
        working_directory = $Wt
        fixture_project = $fx.project
        fixture_runtime = $fx.runtime
        stderr_must_be_empty = $false
    }
    return Save-And-Evaluate-Case -GroupId $GroupId -CaseId $CaseId -Description $Description -Classification $Classification -Mode 'guard' -Fixture $fx -Invocation $invocation -Capture $cap -Expect $Expect -RuntimeShouldBeEmpty $RuntimeShouldBeEmpty
}

function Run-PreflightCase {
    param(
        [string]$GroupId,
        [string]$CaseId,
        [string]$Description,
        [string]$Classification,
        [string]$Operation,
        [string]$ExpectedProfile = '',
        [string]$BudgetProfile = '',
        [string]$BudgetFile = '',
        [hashtable]$ExtraParams = @{},
        [hashtable]$Expect = @{},
        [switch]$RealRootWorkingDirectory,
        [bool]$RuntimeShouldBeEmpty = $true
    )
    $fx = $null
    if ($RealRootWorkingDirectory) {
        $wd = $Wt
        $proj = $MainRoot
        $rt = Join-Path $Wt '.storage-governance-runtime\preflight-n21'
    } else {
        $fx = New-CaseFixture -CaseId $CaseId
        $wd = $fx.project
        $proj = $fx.project
        $rt = $fx.runtime
    }
    $caseDir = Join-Path $casesEvidence $CaseId
    New-Item -ItemType Directory -Force -Path $caseDir | Out-Null
    $outJson = Join-Path $caseDir 'preflight_output_raw.json'
    if ($RealRootWorkingDirectory) {
        $args = @('-NoProfile', '-File', $Preflight, '-Operation', $Operation, '-WorkingDirectory', $wd, '-OutputJson', $outJson)
    } else {
        $args = @('-NoProfile', '-File', $FixturePreflight, '-Operation', $Operation, '-WorkingDirectory', $wd, '-ProjectRoot', $proj, '-RuntimeRoot', $rt, '-OutputJson', $outJson, '-ControlledFixture')
    }
    if (-not [string]::IsNullOrWhiteSpace($BudgetProfile)) { $args += @('-BudgetProfile', $BudgetProfile) }
    if (-not [string]::IsNullOrWhiteSpace($BudgetFile)) { $args += @('-BudgetFile', $BudgetFile) }
    foreach ($k in @($ExtraParams.Keys | Sort-Object)) {
        $v = $ExtraParams[$k]
        if ($v -is [bool]) { if ($v) { $args += "-$k" } }
        else { $args += @("-$k", [string]$v) }
    }
    $cap = Invoke-ProcessCapture -FileName $PwshPath -Arguments $args -WorkingDirectory $Wt -TimeoutMs 90000
    $invocation = [ordered]@{
        case_id = $CaseId
        group_id = $GroupId
        mode = 'preflight'
        executable = $PwshPath
        arguments = $args
        command_line = ($PwshPath + ' ' + (($args | ForEach-Object { if ($_ -match '\s') { "'$_'" } else { $_ } }) -join ' '))
        working_directory = $Wt
        fixture_project = if ($fx) { $fx.project } else { $null }
        fixture_runtime = if ($fx) { $fx.runtime } else { $null }
        output_json_file = $outJson
        stderr_must_be_empty = $false
    }
    return Save-And-Evaluate-Case -GroupId $GroupId -CaseId $CaseId -Description $Description -Classification $Classification -Mode 'preflight' -Fixture $fx -Invocation $invocation -Capture $cap -Expect $Expect -RuntimeShouldBeEmpty ($RuntimeShouldBeEmpty -and -not $RealRootWorkingDirectory)
}

# ============================================================================
# N01-N03 missing budget on wrapper render / still / compositions
# ============================================================================
$validRenderArgs = @('-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432')
Run-WrapperCase -GroupId 'N01' -CaseId 'N01_render_missing_budget' -Description 'wrapper render without BudgetProfile/BudgetFile' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs $validRenderArgs -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='budget_profile_or_budget_file_required_for_remotion_render'; child_started=$false; guard_result_null=$true; run_dir_created=$false; events_included=$false} | Out-Null
Run-WrapperCase -GroupId 'N02' -CaseId 'N02_still_missing_budget' -Description 'wrapper still without BudgetProfile/BudgetFile' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'still' -ExtraArgs $validRenderArgs -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='budget_profile_or_budget_file_required_for_remotion_still'; child_started=$false; guard_result_null=$true; run_dir_created=$false; events_included=$false} | Out-Null
Run-WrapperCase -GroupId 'N03' -CaseId 'N03_compositions_missing_budget' -Description 'wrapper compositions without BudgetProfile/BudgetFile (READ_ONLY default removed)' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'compositions' -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='budget_profile_or_budget_file_required_for_remotion_compositions'; child_started=$false; guard_result_null=$true; run_dir_created=$false; events_included=$false; required_profile='REMOTION_COMPOSITIONS'} | Out-Null

# N04-N06 wrong explicit template for render/still
Run-WrapperCase -GroupId 'N04' -CaseId 'N04_render_profile_readonly' -Description 'wrapper render + READ_ONLY must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs (@('-BudgetProfile','READ_ONLY') + $validRenderArgs) -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='remotion_budget_profile_mismatch'; reason_contains='required=REMOTION_RENDER'; child_started=$false; guard_result_null=$true; run_dir_created=$false} | Out-Null
Run-WrapperCase -GroupId 'N05' -CaseId 'N05_still_profile_readonly' -Description 'wrapper still + READ_ONLY must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'still' -ExtraArgs (@('-BudgetProfile','READ_ONLY') + $validRenderArgs) -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='remotion_budget_profile_mismatch'; reason_contains='required=REMOTION_RENDER'; child_started=$false; guard_result_null=$true; run_dir_created=$false} | Out-Null
Run-WrapperCase -GroupId 'N06' -CaseId 'N06_render_profile_codetest' -Description 'wrapper render + CODE_TEST must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs (@('-BudgetProfile','CODE_TEST') + $validRenderArgs) -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='remotion_budget_profile_mismatch'; reason_contains='required=REMOTION_RENDER'; child_started=$false; guard_result_null=$true; run_dir_created=$false} | Out-Null

# N07 render + REMOTION_RENDER passes and runs controlled stub child through real guard
# FIX-05: requires a project-scoped signed controlled-fixture approval (ephemeral key).
$fx07 = New-ApprovalBudgetFixture -CaseId 'N07_render_profile_remotion_render_pass' -Operation 'remotion:render' -BudgetProfile 'REMOTION_RENDER' -Action 'render'
Run-WrapperCase -GroupId 'N07' -CaseId 'N07_render_profile_remotion_render_pass' -Description 'wrapper render + REMOTION_RENDER resolves formula and runs controlled stub child (signed controlled fixture approval)' -Classification 'WRAPPER_CONTROLLED_STUB_RUN' -Action 'render' -Fixture $fx07 -ExtraArgs (@('-BudgetProfile','REMOTION_RENDER','-PolicyPath',$fx07.policy_path,'-TrustRootFile',$fx07.trust_root_path,'-BudgetApprovalFile',$fx07.approval_path) + $validRenderArgs) -RuntimeShouldBeEmpty $false -Expect @{exit_code=0; status='OK'; child_started=$true; run_dir_created=$true; events_included=$true; profile='REMOTION_RENDER'; required_profile='REMOTION_RENDER'; method='render_formula'; expected=67111324; safety=16777216; high_occupancy=$true; budget_policy_version='4.0.0'; render_inputs=@{width=64;height=64;frames=2;format='mp4'}; child_argv_contains=@('--bundle-cache=false','--gl=angle','--concurrency=1')} | Out-Null

# N08 render + wrong budget files (subcases)
$fx08 = New-CaseFixture -CaseId 'N08_render_bad_budget_file'
$missing08 = Join-Path $fx08.project 'missing-budget.json'
$malformed08 = Join-Path $fx08.project 'malformed-budget.json'; Write-Utf8Raw -Path $malformed08 -Text '{not-json'
$noprofile08 = Join-Path $fx08.project 'no-profile-budget.json'; Write-BudgetFile -Path $noprofile08 -Object ([ordered]@{width=64;height=64;estimated_frames=2;format='mp4';estimated_cache_bytes=33554432;estimated_temp_bytes=33554432}) | Out-Null
$conflict08 = Join-Path $fx08.project 'conflict-profile-budget.json'; Write-BudgetFile -Path $conflict08 -Object ([ordered]@{budget_profile='REMOTION_RENDER';operation_type='READ_ONLY'}) | Out-Null
$unknown08 = Join-Path $fx08.project 'unknown-profile-budget.json'; Write-BudgetFile -Path $unknown08 -Object ([ordered]@{budget_profile='NO_SUCH_PROFILE'}) | Out-Null
foreach ($sc in @(
    @{id='N08a_render_budget_file_missing'; file=$missing08; expect='budget_file_invalid: budget_file_not_found'; desc='wrapper render + missing budget file'},
    @{id='N08b_render_budget_file_malformed'; file=$malformed08; expect='budget_file_invalid: budget_file_malformed_json'; desc='wrapper render + malformed JSON budget file'},
    @{id='N08c_render_budget_file_no_profile'; file=$noprofile08; expect='budget_file_invalid: budget_file_profile_missing'; desc='wrapper render + budget file without profile'},
    @{id='N08d_render_budget_file_conflict'; file=$conflict08; expect='budget_file_invalid: budget_file_conflicting_profile_fields'; desc='wrapper render + conflicting budget_profile/operation_type fields'},
    @{id='N08e_render_budget_file_unknown_profile'; file=$unknown08; expect='remotion_budget_file_profile_mismatch'; desc='wrapper render + unknown template in budget file'}
)) {
    # run in a fresh per-subcase fixture so each rejection has isolated runtime root
    $fxSub = New-CaseFixture -CaseId $sc.id
    $destFile = Join-Path $fxSub.project (Split-Path -Leaf $sc.file)
    if ($sc.file -eq $missing08) { $destFile = Join-Path $fxSub.project 'missing-budget.json' }
    else { Copy-Item -LiteralPath $sc.file -Destination $destFile -Force }
    $runId = $sc.id.ToLowerInvariant()
    $args = @('-NoProfile', '-File', $FixtureWrapper, '-Action', 'render', '-ProjectDir', $fxSub.remotion, '-RemotionCliPath', $StubRemotionCli, '-ControlledFixture', '-ProjectRoot', $fxSub.project, '-RuntimeRoot', $fxSub.runtime, '-RunId', $runId, '-MonitorIntervalSeconds', '0.2', '-TimeoutSeconds', '20', '-BudgetFile', $destFile) + $validRenderArgs
    $cap = Invoke-ProcessCapture -FileName $PwshPath -Arguments $args -WorkingDirectory $Wt -TimeoutMs 90000
    $inv = [ordered]@{case_id=$sc.id; group_id='N08'; mode='wrapper'; executable=$PwshPath; arguments=$args; command_line=($PwshPath + ' ' + ($args -join ' ')); working_directory=$Wt; fixture_project=$fxSub.project; fixture_runtime=$fxSub.runtime; stderr_must_be_empty=$false}
    Save-And-Evaluate-Case -GroupId 'N08' -CaseId $sc.id -Description $sc.desc -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Mode 'wrapper' -Fixture $fxSub -Invocation $inv -Capture $cap -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix=$sc.expect; child_started=$false; guard_result_null=$true; run_dir_created=$false; events_included=$false} -RuntimeShouldBeEmpty $true | Out-Null
}

# N09 render + budget file specifying READ_ONLY
$fx09 = New-CaseFixture -CaseId 'N09_render_budget_file_readonly'
$file09 = Write-BudgetFile -Path (Join-Path $fx09.project 'budget-readonly.json') -Object ([ordered]@{budget_profile='READ_ONLY'})
Run-WrapperCase -GroupId 'N09' -CaseId 'N09_render_budget_file_readonly' -Description 'wrapper render + budget file READ_ONLY must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs (@('-BudgetFile',$file09) + $validRenderArgs) -Expect @{exit_code=30; status='WRAPPER_REJECTED'; reason_prefix='remotion_budget_file_profile_mismatch'; reason_contains='required=REMOTION_RENDER'; child_started=$false; guard_result_null=$true; run_dir_created=$false} | Out-Null

# N10 render + budget file specifying REMOTION_RENDER (render inputs supplied by file)
$fx10 = New-ApprovalBudgetFixture -CaseId 'N10_render_budget_file_remotion_render' -Operation 'remotion:render' -BudgetProfile 'REMOTION_RENDER' -Action 'render'
$file10 = Write-BudgetFile -Path (Join-Path $fx10.project 'budget-render.json') -Object ([ordered]@{budget_profile='REMOTION_RENDER';width=128;height=64;estimated_frames=3;format='png';estimated_cache_bytes=33554432;estimated_temp_bytes=33554432})
$runId10 = 'n10_render_budget_file_remotion_render'
$args10 = @('-NoProfile','-File',$FixtureWrapper,'-Action','render','-ProjectDir',$fx10.remotion,'-RemotionCliPath',$StubRemotionCli,'-ControlledFixture','-PolicyPath',$fx10.policy_path,'-TrustRootFile',$fx10.trust_root_path,'-ProjectRoot',$fx10.project,'-RuntimeRoot',$fx10.runtime,'-RunId',$runId10,'-MonitorIntervalSeconds','0.2','-TimeoutSeconds','20','-BudgetFile',$file10,'-BudgetApprovalFile',$fx10.approval_path)
$cap10 = Invoke-ProcessCapture -FileName $PwshPath -Arguments $args10 -WorkingDirectory $Wt -TimeoutMs 90000
$inv10 = [ordered]@{case_id='N10_render_budget_file_remotion_render';group_id='N10';mode='wrapper';executable=$PwshPath;arguments=$args10;command_line=($PwshPath + ' ' + ($args10 -join ' '));working_directory=$Wt;fixture_project=$fx10.project;fixture_runtime=$fx10.runtime;stderr_must_be_empty=$false}
Save-And-Evaluate-Case -GroupId 'N10' -CaseId 'N10_render_budget_file_remotion_render' -Description 'wrapper render + budget file REMOTION_RENDER supplies formula inputs and runs controlled stub child' -Classification 'WRAPPER_CONTROLLED_STUB_RUN' -Mode 'wrapper' -Fixture $fx10 -Invocation $inv10 -Capture $cap10 -RuntimeShouldBeEmpty $false -Expect @{exit_code=0;status='OK';child_started=$true;run_dir_created=$true;events_included=$true;profile='REMOTION_RENDER';required_profile='REMOTION_RENDER';method='render_formula';expected=67182594;safety=16777216;high_occupancy=$true;budget_policy_version='4.0.0';render_inputs=@{width=128;height=64;frames=3;format='png'};child_argv_contains=@('--bundle-cache=false','--gl=angle','--concurrency=1')} | Out-Null

# N11 compositions + READ_ONLY
Run-WrapperCase -GroupId 'N11' -CaseId 'N11_compositions_profile_readonly' -Description 'wrapper compositions + READ_ONLY must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'compositions' -ExtraArgs @('-BudgetProfile','READ_ONLY') -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_budget_profile_mismatch';reason_contains='required=REMOTION_COMPOSITIONS';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null

# N12 compositions + REMOTION_COMPOSITIONS calibrated template passes on fixture and runs stub child
$fx12 = New-ApprovalBudgetFixture -CaseId 'N12_compositions_profile_remotion_compositions_pass' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Action 'compositions'
Run-WrapperCase -GroupId 'N12' -CaseId 'N12_compositions_profile_remotion_compositions_pass' -Description 'wrapper compositions + REMOTION_COMPOSITIONS calibrated template resolves and runs controlled stub child (signed controlled fixture approval)' -Classification 'WRAPPER_CONTROLLED_STUB_RUN' -Action 'compositions' -Fixture $fx12 -ExtraArgs @('-BudgetProfile','REMOTION_COMPOSITIONS','-PolicyPath',$fx12.policy_path,'-TrustRootFile',$fx12.trust_root_path,'-BudgetApprovalFile',$fx12.approval_path) -RuntimeShouldBeEmpty $false -Expect @{exit_code=0;status='OK';child_started=$true;run_dir_created=$true;events_included=$true;profile='REMOTION_COMPOSITIONS';required_profile='REMOTION_COMPOSITIONS';method='fixed';expected=67108864;safety=16777216;high_occupancy=$true;budget_policy_version='4.0.0';calibration_peak_bytes=53724109} | Out-Null

# N13 compositions + budget file template mismatch
$fx13 = New-CaseFixture -CaseId 'N13_compositions_budget_file_mismatch'
$file13 = Write-BudgetFile -Path (Join-Path $fx13.project 'budget-render.json') -Object ([ordered]@{budget_profile='REMOTION_RENDER'})
Run-WrapperCase -GroupId 'N13' -CaseId 'N13_compositions_budget_file_mismatch' -Description 'wrapper compositions + budget file REMOTION_RENDER mismatch must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'compositions' -ExtraArgs @('-BudgetFile',$file13) -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_budget_file_profile_mismatch';reason_contains='required=REMOTION_COMPOSITIONS';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null

# N14-N16 direct run-guard remotion operations with READ_ONLY must reject before child start
Run-GuardCase -GroupId 'N14' -CaseId 'N14_guard_remotion_render_readonly' -Description 'direct run-guard remotion:render + READ_ONLY must reject' -Classification 'DIRECT_GUARD_PRELAUNCH_REJECTION' -Operation 'remotion:render' -CommandArguments @($StubRemotionCli,'render') -GuardParams @{BudgetProfile='READ_ONLY';Width=64;Height=64;EstimatedFrames=2;Format='mp4';EstimatedCacheBytes=33554432;EstimatedTempBytes=33554432} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';child_started=$false;blocker_contains='operation_budget_template_mismatch';run_dir_created=$false;events_included=$false} | Out-Null
Run-GuardCase -GroupId 'N15' -CaseId 'N15_guard_remotion_still_readonly' -Description 'direct run-guard remotion:still + READ_ONLY must reject' -Classification 'DIRECT_GUARD_PRELAUNCH_REJECTION' -Operation 'remotion:still' -CommandArguments @($StubRemotionCli,'still') -GuardParams @{BudgetProfile='READ_ONLY';Width=64;Height=64;EstimatedFrames=1;Format='png';EstimatedCacheBytes=33554432;EstimatedTempBytes=33554432} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';child_started=$false;blocker_contains='operation_budget_template_mismatch';run_dir_created=$false;events_included=$false} | Out-Null
Run-GuardCase -GroupId 'N16' -CaseId 'N16_guard_remotion_compositions_readonly' -Description 'direct run-guard remotion:compositions + READ_ONLY must reject' -Classification 'DIRECT_GUARD_PRELAUNCH_REJECTION' -Operation 'remotion:compositions' -CommandArguments @($StubRemotionCli,'compositions') -GuardParams @{BudgetProfile='READ_ONLY'} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';child_started=$false;blocker_contains='operation_budget_template_mismatch';run_dir_created=$false;events_included=$false} | Out-Null

# N17 bypass by renaming Operation while invoking remotion CLI render must reject
Run-GuardCase -GroupId 'N17' -CaseId 'N17_guard_renamed_operation_remotion_command' -Description 'direct run-guard generic operation name wrapping remotion-cli render + READ_ONLY must reject' -Classification 'DIRECT_GUARD_PRELAUNCH_REJECTION' -Operation 'generic-bypass' -CommandArguments @($StubRemotionCli,'render') -GuardParams @{BudgetProfile='READ_ONLY';Width=64;Height=64;EstimatedFrames=2;Format='mp4';EstimatedCacheBytes=33554432;EstimatedTempBytes=33554432} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';child_started=$false;blocker_contains='remotion_command_operation_mismatch';run_dir_created=$false;events_included=$false} | Out-Null

# N18 wrapper render missing required parameters
$base = [ordered]@{
    Width = '64'; Height = '64'; EstimatedFrames = '2'; Format = 'mp4';
    EstimatedCacheBytes = '33554432'; EstimatedTempBytes = '33554432'
}
foreach ($sub in @(
    @{id='N18a_missing_width'; remove='Width'; desc='wrapper render missing Width'},
    @{id='N18b_missing_height'; remove='Height'; desc='wrapper render missing Height'},
    @{id='N18c_missing_frames_and_duration_fps'; remove='EstimatedFrames'; desc='wrapper render missing EstimatedFrames and DurationSeconds+Fps'},
    @{id='N18d_missing_format'; remove='Format'; desc='wrapper render missing Format'},
    @{id='N18e_missing_cache'; remove='EstimatedCacheBytes'; desc='wrapper render missing EstimatedCacheBytes'},
    @{id='N18f_missing_temp'; remove='EstimatedTempBytes'; desc='wrapper render missing EstimatedTempBytes'}
)) {
    $extras = @('-BudgetProfile','REMOTION_RENDER')
    foreach ($k in $base.Keys) { if ($k -ne $sub.remove) { $extras += @("-$k",$base[$k]) } }
    Run-WrapperCase -GroupId 'N18' -CaseId $sub.id -Description $sub.desc -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs $extras -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_render_budget_inputs_required';reason_contains=$sub.remove;child_started=$false;guard_result_null=$true;run_dir_created=$false;events_included=$false} | Out-Null
}
Run-WrapperCase -GroupId 'N18' -CaseId 'N18g_only_duration_missing_fps' -Description 'wrapper render provides DurationSeconds without Fps' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs @('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-DurationSeconds','1','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432') -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_render_budget_inputs_required';reason_contains='EstimatedFrames_or_DurationSeconds+Fps';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null
Run-WrapperCase -GroupId 'N18' -CaseId 'N18h_only_fps_missing_duration' -Description 'wrapper render provides Fps without DurationSeconds' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs @('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-Fps','30','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432') -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_render_budget_inputs_required';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null

# N19 zero / negative frames and timing values
foreach ($sub in @(
    @{id='N19a_frames_zero'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','0','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='estimated_frames_must_be_positive'; desc='wrapper render EstimatedFrames=0 must reject'},
    @{id='N19b_frames_negative'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','-1','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='estimated_frames must not be negative'; desc='wrapper render EstimatedFrames=-1 must reject'},
    @{id='N19c_frames_zero_with_duration_fps'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','0','-DurationSeconds','1','-Fps','30','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='estimated_frames_must_be_positive'; desc='wrapper render explicit 0 frames must not be rescued by duration+fps'},
    @{id='N19d_duration_zero'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-DurationSeconds','0','-Fps','30','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); prefix='remotion_render_budget_inputs_required'; contains='duration_seconds_must_be_positive'; desc='wrapper render DurationSeconds=0 must reject'},
    @{id='N19e_fps_zero'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-DurationSeconds','1','-Fps','0','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); prefix='remotion_render_budget_inputs_required'; contains='fps_must_be_positive'; desc='wrapper render Fps=0 must reject'}
)) {
    $exp = @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix=($(if($sub.ContainsKey('prefix')){$sub.prefix}else{'remotion_render_budget_inputs_invalid'}));reason_contains=$sub.contains;child_started=$false;guard_result_null=$true;run_dir_created=$false;events_included=$false}
    Run-WrapperCase -GroupId 'N19' -CaseId $sub.id -Description $sub.desc -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs $sub.args -Expect $exp | Out-Null
}
Run-PreflightCase -GroupId 'N19' -CaseId 'N19f_preflight_render_frames_zero' -Description 'preflight remotion:render + REMOTION_RENDER with EstimatedFrames=0 must reject' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:render' -BudgetProfile 'REMOTION_RENDER' -ExtraParams @{Width='64';Height='64';EstimatedFrames='0';Format='mp4';EstimatedCacheBytes='33554432';EstimatedTempBytes='33554432'} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='estimated_frames_must_be_positive'} | Out-Null

# N20 invalid resolution / format / cache / temp estimates
foreach ($sub in @(
    @{id='N20a_width_zero'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','0','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='width_must_be_positive'; desc='wrapper render Width=0 must reject'},
    @{id='N20b_width_negative'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','-1','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='width must not be negative'; desc='wrapper render Width=-1 must reject'},
    @{id='N20c_width_format_error'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','abc','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='width must be an integer'; desc='wrapper render Width=abc must reject'},
    @{id='N20d_height_zero'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','0','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='height_must_be_positive'; desc='wrapper render Height=0 must reject'},
    @{id='N20e_format_unsupported'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','bmp','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432'); contains='unsupported_render_format_in_budget_template'; desc='wrapper render unsupported Format=bmp must reject'},
    @{id='N20f_cache_below_min'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','1000','-EstimatedTempBytes','33554432'); contains='cache_estimate_below_template_minimum'; desc='wrapper render cache estimate below template minimum must reject'},
    @{id='N20g_cache_negative'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','-1','-EstimatedTempBytes','33554432'); contains='estimated_cache_bytes must not be negative'; desc='wrapper render negative cache estimate must reject'},
    @{id='N20h_cache_format_error'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','abc','-EstimatedTempBytes','33554432'); contains='estimated_cache_bytes must be an integer'; desc='wrapper render malformed cache estimate must reject'},
    @{id='N20i_temp_below_min'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','1000'); contains='temp_estimate_below_template_minimum'; desc='wrapper render temp estimate below template minimum must reject'},
    @{id='N20j_temp_negative'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','-1'); contains='estimated_temp_bytes must not be negative'; desc='wrapper render negative temp estimate must reject'},
    @{id='N20k_temp_format_error'; args=@('-BudgetProfile','REMOTION_RENDER','-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','abc'); contains='estimated_temp_bytes must be an integer'; desc='wrapper render malformed temp estimate must reject'}
)) {
    Run-WrapperCase -GroupId 'N20' -CaseId $sub.id -Description $sub.desc -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs $sub.args -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_render_budget_inputs_invalid';reason_contains=$sub.contains;child_started=$false;guard_result_null=$true;run_dir_created=$false;events_included=$false} | Out-Null
}

# N21 preflight entrypoint enforcement
$fx21 = New-CaseFixture -CaseId 'N21_preflight_fixture'
$roFile21 = Write-BudgetFile -Path (Join-Path $fx21.project 'budget-readonly.json') -Object ([ordered]@{budget_profile='READ_ONLY'})
$rrFile21 = Write-BudgetFile -Path (Join-Path $fx21.project 'budget-remotion-render.json') -Object ([ordered]@{budget_profile='REMOTION_RENDER';width=64;height=64;estimated_frames=2;format='mp4';estimated_cache_bytes=33554432;estimated_temp_bytes=33554432})
$conflictFile21 = Write-BudgetFile -Path (Join-Path $fx21.project 'budget-conflict.json') -Object ([ordered]@{budget_profile='READ_ONLY';operation_type='CODE_TEST'})
Run-PreflightCase -GroupId 'N21' -CaseId 'N21a_preflight_render_readonly_mismatch' -Description 'preflight remotion:render + READ_ONLY mismatch' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:render' -BudgetProfile 'READ_ONLY' -ExtraParams @{Width='64';Height='64';EstimatedFrames='2';Format='mp4';EstimatedCacheBytes='33554432';EstimatedTempBytes='33554432'} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='operation_budget_template_mismatch'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21b_preflight_still_readonly_mismatch' -Description 'preflight remotion:still + READ_ONLY mismatch' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:still' -BudgetProfile 'READ_ONLY' -ExtraParams @{Width='64';Height='64';EstimatedFrames='1';Format='png';EstimatedCacheBytes='33554432';EstimatedTempBytes='33554432'} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='operation_budget_template_mismatch'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21c_preflight_compositions_readonly_mismatch' -Description 'preflight remotion:compositions + READ_ONLY mismatch' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:compositions' -BudgetProfile 'READ_ONLY' -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='operation_budget_template_mismatch'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21d_preflight_compositions_remotion_compositions_pass' -Description 'preflight remotion:compositions + REMOTION_COMPOSITIONS fixture pass' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_PASS' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Expect @{exit_code=0;status='OK';profile='REMOTION_COMPOSITIONS';required_profile='REMOTION_COMPOSITIONS';method='fixed';expected=67108864;safety=16777216;high_occupancy=$true;budget_policy_version='4.0.0';calibration_peak_bytes=53724109} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21e_preflight_compositions_missing_budget' -Description 'preflight remotion:compositions missing budget' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:compositions' -Expect @{exit_code=7;status='BLOCKED_BUDGET_MISSING';blocker_contains='missing_budget_profile_or_budget_file'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21f_preflight_generic_readonly_allowed' -Description 'preflight generic operation explicit READ_ONLY allowed' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_PASS' -Operation 'generic-readonly-command' -BudgetProfile 'READ_ONLY' -Expect @{exit_code=0;status='OK';profile='READ_ONLY'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21g_preflight_generic_codetest_allowed' -Description 'preflight generic operation explicit CODE_TEST allowed' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_PASS' -Operation 'generic-code-test-command' -BudgetProfile 'CODE_TEST' -Expect @{exit_code=0;status='OK';profile='CODE_TEST'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21h_preflight_both_profile_and_file_rejected' -Description 'preflight both BudgetProfile and BudgetFile must reject' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'generic-both' -BudgetProfile 'READ_ONLY' -BudgetFile $roFile21 -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='both_budget_profile_and_budget_file_provided'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21i_preflight_render_budget_file_pass' -Description 'preflight remotion:render + REMOTION_RENDER budget file pass' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_PASS' -Operation 'remotion:render' -BudgetFile $rrFile21 -Expect @{exit_code=0;status='OK';profile='REMOTION_RENDER';method='render_formula';expected=67111324;safety=16777216;high_occupancy=$true;render_inputs=@{width=64;height=64;frames=2;format='mp4'}} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21j_preflight_render_budget_file_readonly_rejected' -Description 'preflight remotion:render + budget file READ_ONLY must reject' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:render' -BudgetFile $roFile21 -ExtraParams @{Width='64';Height='64';EstimatedFrames='2';Format='mp4';EstimatedCacheBytes='33554432';EstimatedTempBytes='33554432'} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='operation_budget_template_mismatch'} | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21k_preflight_conflicting_budget_file_fields' -Description 'preflight budget file with conflicting profile fields must reject' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'generic-conflict' -BudgetFile $conflictFile21 -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='budget_file_conflicting_profile_fields'} | Out-Null
# N21l dynamic capacity expectation: real project root has grown above the 3.2GB warning line;
# REMOTION_COMPOSITIONS projection may now cross the 3.5GB hard limit instead of stopping at
# the warning line. Both outcomes must reject before child launch; select the correct blocker
# from the actual deterministic root+budget projection rather than assuming old headroom.
$rootN21l = [int64](Measure-Tree -Path $MainRoot).bytes
$policyN21l = Get-Content -LiteralPath (Join-Path $Tools 'storage-policy.json') -Raw -Encoding utf8 | ConvertFrom-Json
$tplN21l = $policyN21l.budget_policy.templates.REMOTION_COMPOSITIONS
$expN21l = [int64]$tplN21l.default_expected_additional_bytes
$safN21l = [int64]$tplN21l.safety_margin_bytes
$hardN21l = [int64]$policyN21l.budgets.project_root_hard_limit_bytes
$warnN21l = [int64]$policyN21l.budgets.project_root_warning_bytes
$projN21l = $rootN21l + $expN21l + $safN21l
$realExternalPolicyPresent = (Test-Path -LiteralPath 'C:\ProgramData\Stage36StorageGovernance\trusted-public-keys.json') -and (Test-Path -LiteralPath 'C:\ProgramData\Stage36StorageGovernance\storage-policy.json') -and (Test-Path -LiteralPath 'C:\ProgramData\Stage36StorageGovernance\storage-policy.json.sig')
if (-not $realExternalPolicyPresent) {
    # FIX-06: real context only accepts the externally signed policy anchored
    # in machine-protected trust root. When that provisioning is absent the
    # real-root preflight must fail closed as INVALID_CONFIGURATION before any
    # budget evaluation or child launch.
    $expectN21l = @{exit_code=5;status='INVALID_CONFIGURATION';run_dir_created=$false;events_included=$false}
} elseif ($projN21l -ge $hardN21l) {
    $expectN21l = @{exit_code=2;status='BLOCKED_HARD_LIMIT';profile='REMOTION_COMPOSITIONS';required_profile='REMOTION_COMPOSITIONS';high_occupancy=$true;blocker_contains='hard_limit_reached_or_projected'}
} elseif ($projN21l -ge $warnN21l) {
    $expectN21l = @{exit_code=3;status='BLOCKED_WARNING_HIGH_OCCUPANCY';profile='REMOTION_COMPOSITIONS';required_profile='REMOTION_COMPOSITIONS';high_occupancy=$true;blocker_contains='warning_line_reached_for_high_occupancy_operation'}
} else {
    throw "N21l unexpected real-root headroom: root=$rootN21l projected=$projN21l warning=$warnN21l hard=$hardN21l"
}
Run-PreflightCase -GroupId 'N21' -CaseId 'N21l_real_root_compositions_without_approval_blocked' -Description 'real G project root remotion:compositions without approval blocks before launch: fails closed INVALID_CONFIGURATION when externally signed policy/trust root is not provisioned, otherwise warning/hard-limit rejection' -Classification 'REAL_G_DRIVE_READ_ONLY_PREFLIGHT_REJECTION' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -RealRootWorkingDirectory -Expect $expectN21l | Out-Null
Run-PreflightCase -GroupId 'N21' -CaseId 'N21m_preflight_render_invalid_format' -Description 'preflight remotion:render invalid format bmp rejected' -Classification 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION' -Operation 'remotion:render' -BudgetProfile 'REMOTION_RENDER' -ExtraParams @{Width='64';Height='64';EstimatedFrames='2';Format='bmp';EstimatedCacheBytes='33554432';EstimatedTempBytes='33554432'} -Expect @{exit_code=7;status='BLOCKED_BUDGET_INVALID';blocker_contains='unsupported_render_format_in_budget_template'} | Out-Null

# N22 wrapper action/template mismatches and mutual exclusion
$fx22 = New-CaseFixture -CaseId 'N22_wrapper_mutual_exclusion'
$rrFile22 = Write-BudgetFile -Path (Join-Path $fx22.project 'budget-remotion-render.json') -Object ([ordered]@{budget_profile='REMOTION_RENDER';width=64;height=64;estimated_frames=2;format='mp4';estimated_cache_bytes=33554432;estimated_temp_bytes=33554432})
$rcFile22 = Write-BudgetFile -Path (Join-Path $fx22.project 'budget-remotion-compositions.json') -Object ([ordered]@{budget_profile='REMOTION_COMPOSITIONS'})
Run-WrapperCase -GroupId 'N22' -CaseId 'N22a_render_both_profile_and_file' -Description 'wrapper render + both BudgetProfile and BudgetFile must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs (@('-BudgetProfile','REMOTION_RENDER','-BudgetFile',$rrFile22) + $validRenderArgs) -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='budget_profile_and_budget_file_mutually_exclusive';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null
Run-WrapperCase -GroupId 'N22' -CaseId 'N22b_compositions_both_profile_and_file' -Description 'wrapper compositions + both BudgetProfile and BudgetFile must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'compositions' -ExtraArgs @('-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetFile',$rcFile22) -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='budget_profile_and_budget_file_mutually_exclusive';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null
Run-WrapperCase -GroupId 'N22' -CaseId 'N22c_compositions_profile_remotion_render' -Description 'wrapper compositions + REMOTION_RENDER template must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'compositions' -ExtraArgs @('-BudgetProfile','REMOTION_RENDER') -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_budget_profile_mismatch';reason_contains='required=REMOTION_COMPOSITIONS';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null
Run-WrapperCase -GroupId 'N22' -CaseId 'N22d_render_profile_remotion_compositions' -Description 'wrapper render + REMOTION_COMPOSITIONS template must reject' -Classification 'WRAPPER_PRELAUNCH_REJECTION' -Action 'render' -ExtraArgs (@('-BudgetProfile','REMOTION_COMPOSITIONS') + $validRenderArgs) -Expect @{exit_code=30;status='WRAPPER_REJECTED';reason_prefix='remotion_budget_profile_mismatch';reason_contains='required=REMOTION_RENDER';child_started=$false;guard_result_null=$true;run_dir_created=$false} | Out-Null

# N23 aggregate invariant: every pre-launch rejection recorded child_started=false / no child run evidence;
# every executed stub case has child_started=true and original events.jsonl.
$rejectEntries = @($results | Where-Object { $_.classification -in @('WRAPPER_PRELAUNCH_REJECTION', 'DIRECT_GUARD_PRELAUNCH_REJECTION', 'PREFLIGHT_CONTROLLED_FIXTURE_REJECTION', 'REAL_G_DRIVE_READ_ONLY_PREFLIGHT_REJECTION') })
$failChecks = New-Object System.Collections.Generic.List[string]
$passChecks = New-Object System.Collections.Generic.List[string]
$invFailures = New-Object System.Collections.Generic.List[string]
foreach ($e in $rejectEntries) {
    if ($e.mode -in @('wrapper', 'guard')) {
        if ($e.actual.child_started -ne $false) { $invFailures.Add("$($e.case_id): child_started is not false") }
        if ($e.actual.run_directory_created -eq $true) { $invFailures.Add("$($e.case_id): run directory created on rejection") }
        if ($e.actual.runtime_entries_after -ne 0) { $invFailures.Add("$($e.case_id): runtime entries not zero on rejection") }
    } elseif ($e.mode -eq 'preflight') {
        if ($e.actual.exit_code -ne 0) {
            # blocked preflight must not have a run directory or child_started true
            if ($e.actual.run_directory_created -eq $true) { $invFailures.Add("$($e.case_id): preflight rejection created run directory") }
        }
    }
}
if ($invFailures.Count -eq 0) { $passChecks.Add("all_negative_rejections_pre_launch=$($rejectEntries.Count) child_started=false/no_run_dir") } else { $failChecks.AddRange([string[]]$invFailures.ToArray()) }
$execEntries = @($results | Where-Object { $_.classification -eq 'WRAPPER_CONTROLLED_STUB_RUN' })
foreach ($e in $execEntries) {
    if ($e.actual.child_started -ne $true) { $failChecks.Add("$($e.case_id): child_started not true") }
    if ($e.actual.events_jsonl_included -ne $true) { $failChecks.Add("$($e.case_id): events.jsonl evidence missing") }
}
if (@($execEntries | Where-Object { $_.actual.child_started -eq $true -and $_.actual.events_jsonl_included -eq $true }).Count -eq $execEntries.Count) { $passChecks.Add("executed_stub_cases_with_original_events=$($execEntries.Count)") }
$n23Dir = Join-Path $casesEvidence 'N23_aggregate_child_started_invariants'
New-Item -ItemType Directory -Force -Path $n23Dir | Out-Null
$n23Entry = [ordered]@{
    group_id = 'N23'
    case_id = 'N23_aggregate_child_started_invariants'
    description = 'Aggregate invariant: all negative cases rejected before child start or non-executed; executed stub cases have child_started=true and original events.jsonl'
    classification = 'AGGREGATE_EVIDENCE_AUDIT'
    mode = 'aggregate'
    passed = ($failChecks.Count -eq 0)
    status = if ($failChecks.Count -eq 0) { 'PASS' } else { 'FAIL' }
    checks = @($passChecks.ToArray())
    failures = @($failChecks.ToArray())
    negative_cases_checked = $rejectEntries.Count
    executed_cases_checked = $execEntries.Count
    recorded_at_utc = Get-UtcNowString
}
Write-JsonFile -Path (Join-Path $n23Dir 'result.json') -Object $n23Entry
$results.Add([pscustomobject]$n23Entry)
Log "N23_aggregate_child_started_invariants [N23] => $($n23Entry.status)"

# Aggregate summary by group and total
$groupSummaries = @()
foreach ($g in ($results | Group-Object { $_.group_id } | Sort-Object Name)) {
    $gPass = @($g.Group | Where-Object { $_.passed -eq $true }).Count
    $gFail = @($g.Group | Where-Object { $_.passed -eq $false }).Count
    $groupSummaries += [ordered]@{group_id=$g.Name; total=$g.Count; passed=$gPass; failed=$gFail; status=if($gFail -eq 0){'PASS'}else{'FAIL'}}
}
$passedCount = @($results | Where-Object { $_.passed -eq $true }).Count
$failedCount = @($results | Where-Object { $_.passed -eq $false }).Count
$aggregate = [ordered]@{
    schema = 'stage36.storage_governance.fix03_budget_negative_tests.v1'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03'
    generated_at_utc = Get-UtcNowString
    harness_started_utc = ConvertTo-UtcString $HarnessStartUtc
    worktree = $Wt
    evidence_root = $Evidence
    test_root = $TestRoot
    test_root_note = 'Controlled fixture projects/runtime live under G: worktree .tasktmp; raw outputs and copied run evidence live under G: delivery evidence/budget_negative/cases.'
    classifications = [ordered]@{
        real_disk_tests = 'N21l uses the real G project root for read-only preflight rejection before launch; expected blocker (warning high-occupancy or hard limit) is derived from the actual root+REMOTION_COMPOSITIONS projection. No real render/still/compositions child is launched by this harness.'
        wrapper_entry_tests = 'N01-N13, N18-N20, N22 invoke fixture-host run-remotion-fixture.ps1 in a child pwsh process (FIX-07 test entry isolation).'
        guard_entry_tests = 'N14-N17 invoke fixture-host run-guard-fixture.ps1 in a child pwsh process (FIX-07 test entry isolation).'
        preflight_entry_tests = 'N19f, N21 invoke fixture-host storage-preflight-fixture.ps1 in a child pwsh process; N21l invokes production storage-preflight.ps1 on real root without fixture/path overrides.'
        stub_children = 'Pass cases N07, N10, N12 launch only tests/fixtures/stub-remotion-cli.js through the real guard; they are not real Chrome/Remotion runs.'
        events_note = 'Pre-launch rejections create no run directory and therefore no events.jsonl; absence is recorded per case in events_status.json and NOT fabricated. Executed stub cases copy original run logs/events.jsonl.'
    }
    total = $results.Count
    passed = $passedCount
    failed = $failedCount
    groups = $groupSummaries
    cases = @($results.ToArray())
}
Write-JsonFile -Path (Join-Path $Evidence 'budget_negative_tests_results.json') -Object $aggregate
Log "harness_finished total=$($results.Count) passed=$passedCount failed=$failedCount"

if (-not $KeepTestRoot) {
    $removed = Remove-TaskTempTreeSafe -Path $TestRoot -AllowedRoot (Join-Path $Wt '.tasktmp')
    Log "test_root_cleanup removed=$($removed.removed) bytes=$($removed.before_bytes) files=$($removed.before_files)"
    $aggregate['test_root_cleanup'] = $removed
    Write-JsonFile -Path (Join-Path $Evidence 'budget_negative_tests_results.json') -Object $aggregate
}
if ($failedCount -gt 0) { exit 1 } else { exit 0 }
