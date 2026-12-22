#requires -Version 7.0
<#
FIX-07 WP-03: production entry attack surface tests.

Every case launches a FORMAL production entry through a child pwsh process.
A unique marker path is passed alongside an independent stub child
(tests/fixtures/stub-write-file.js). A rejection is accepted only when:
  - the entry exits non-zero;
  - the expected rejection reason/parameter is present in stdout/stderr;
  - the unique marker file does not exist after the call (child_started=false).
If a case cannot be executed it is recorded as NOT_RUN, never as PASS.

These tests verify production-entry isolation in a CONTROLLED test
environment. They are not real user authentication and not a real external
trust-root/ledger provision.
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
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$Tools = Join-Path $Wt 'tools\storage-governance'
$FixtureHost = Join-Path $Tools 'tests\fixture-host'
$StubChild = Join-Path $Tools 'tests\fixtures\stub-write-file.js'
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix07')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\production_entry_attack_tests') }
$TestRoot = Join-Path $Wt '.tasktmp\fix07-production-entry-attack-tests'
$PwshPath = (Get-Process -Id $PID).Path
$NodePath = (Get-Command node -ErrorAction Stop).Source

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
$casesDir = Join-Path $Evidence 'cases'
if (Test-Path -LiteralPath $casesDir) { Remove-Item -LiteralPath $casesDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $casesDir | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
$FixtureProject = Join-Path $TestRoot 'fixture-project'
$FakeExternal = Join-Path $TestRoot 'fake-external'
$MarkersDir = Join-Path $TestRoot 'markers'
New-Item -ItemType Directory -Force -Path $FixtureProject, $FakeExternal, $MarkersDir | Out-Null

# Plant project-local and fake external policy/signature files to prove formal
# entries never trust project-local policy files or fixture paths.
$sourcePolicy = Get-Content -LiteralPath (Join-Path $Tools 'storage-policy.json') -Raw -Encoding utf8 | ConvertFrom-Json
$fakePolicy = Join-Path $FixtureProject 'storage-policy.json'
$fakePolicySig = Join-Path $FixtureProject 'storage-policy.json.sig'
Write-JsonFile -Path $fakePolicy -Object $sourcePolicy
Write-JsonFile -Path $fakePolicySig -Object ([ordered]@{ schema = 'fake'; signature = 'fake' })
$fakeExternalPolicy = Join-Path $FakeExternal 'storage-policy.json'
$fakeExternalSig = Join-Path $FakeExternal 'storage-policy.json.sig'
Write-JsonFile -Path $fakeExternalPolicy -Object $sourcePolicy
Write-JsonFile -Path $fakeExternalSig -Object ([ordered]@{ schema = 'fake'; signature = 'fake' })

$results = New-Object System.Collections.Generic.List[object]
$recordedAt = Get-UtcNowString

function Invoke-AttackCase {
    param(
        [Parameter(Mandatory)][string]$CaseId,
        [Parameter(Mandatory)][string]$Category,
        [Parameter(Mandatory)][string]$EntryName,
        [Parameter(Mandatory)][string]$Description,
        [Parameter(Mandatory)][string[]]$ScriptArguments,
        [string[]]$RequirePattern = @(),
        [hashtable]$InheritedEnv = @{},
        [string]$EntryPathOverride = '',
        [switch]$UseCommandMode
    )
    $entryPath = if ($EntryPathOverride) { $EntryPathOverride } else { Join-Path $Tools $EntryName }
    $marker = Join-Path $MarkersDir ("$CaseId.marker.txt")
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $argsList = if ($UseCommandMode) { @('-NoProfile', '-Command') + @($ScriptArguments | ForEach-Object { [string]$_ }) } else { @('-NoProfile', '-File', $entryPath) + @($ScriptArguments | ForEach-Object { [string]$_ }) }
    $savedEnv = @{}
    try {
        foreach ($k in $InheritedEnv.Keys) {
            $savedEnv[$k] = [Environment]::GetEnvironmentVariable([string]$k, 'Process')
            [Environment]::SetEnvironmentVariable([string]$k, [string]$InheritedEnv[$k], 'Process')
        }
        $proc = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $argsList -WorkingDirectory $Wt -TimeoutMs 90000
    } catch {
        $proc = $null
        $exceptionMessage = $_.Exception.Message
    } finally {
        foreach ($k in $savedEnv.Keys) {
            if ($null -eq $savedEnv[$k]) { Remove-Item -LiteralPath ("Env:" + [string]$k) -ErrorAction SilentlyContinue } else { [Environment]::SetEnvironmentVariable([string]$k, [string]$savedEnv[$k], 'Process') }
        }
    }
    $markerExists = Test-Path -LiteralPath $marker
    if ($null -eq $proc) {
        $status = 'NOT_RUN'
        $passed = $false
        $errorReason = "harness_exception: $exceptionMessage"
        $exitCode = -1
    } else {
        $combined = ([string]$proc.stdout + "`n" + [string]$proc.stderr)
        $patternOk = $true
        if ($RequirePattern.Count -gt 0) {
            $patternOk = $false
            foreach ($p in $RequirePattern) { if ($combined -match $p) { $patternOk = $true; break } }
        }
        $exitOk = ([int]$proc.exit_code -ne 0)
        $passed = ($exitOk -and (-not $markerExists) -and $patternOk)
        $status = if ($passed) { 'PASS' } else { 'FAIL' }
        $exitCode = [int]$proc.exit_code
        $errorReason = if ($passed) { 'rejected_before_child_launch' } else {
            $bits = @()
            if (-not $exitOk) { $bits += 'unexpected_zero_exit' }
            if ($markerExists) { $bits += 'marker_file_created_child_started' }
            if (-not $patternOk) { $bits += 'expected_rejection_pattern_missing' }
            $bits -join '; '
        }
    }
    $case = [ordered]@{
        schema = 'stage36.storage_governance.fix07_attack_case.v1'
        case_id = $CaseId
        category = $Category
        entry = $EntryName
        description = $Description
        status = $status
        passed = $passed
        classification = 'CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST'
        child_started = $markerExists
        child_started_evidence = [ordered]@{
            marker_path = $marker
            stub_child = $StubChild
            marker_exists_before = $false
            marker_exists_after = $markerExists
            child_started = $markerExists
        }
        exit_code = $exitCode
        expected_rejection_patterns = @($RequirePattern)
        rejection_reason = $errorReason
        timed_out = if ($null -ne $proc) { [bool]$proc.timed_out } else { $false }
        duration_ms = if ($null -ne $proc) { $proc.duration_ms } else { $null }
        inherited_env_names = @($InheritedEnv.Keys)
        invocation = [ordered]@{
            executable = $PwshPath
            arguments = $argsList
            working_directory = $Wt
        }
        stdout_excerpt = if ($null -ne $proc) { ([string]$proc.stdout).Substring(0, [Math]::Min(2000, ([string]$proc.stdout).Length)) } else { '' }
        stderr_excerpt = if ($null -ne $proc) { ([string]$proc.stderr).Substring(0, [Math]::Min(2000, ([string]$proc.stderr).Length)) } else { '' }
        recorded_at_utc = Get-UtcNowString
    }
    $casePath = Join-Path $casesDir ("$CaseId.json")
    Write-JsonFile -Path $casePath -Object $case
    $results.Add($case)
    Write-Output ("[{0}] {1} {2} => {3} exit={4} marker={5} reason={6}" -f $status, $CaseId, $Category, $EntryName, $exitCode, $markerExists, $errorReason)
}

function Get-AttackGuardArgs {
    param([Parameter(Mandatory)][string]$Marker, [string[]]$Extra = @())
    return @('-Command', 'node', '-Arguments', $StubChild, $Marker, '5000') + @($Extra)
}
function Get-AttackWrapperArgs {
    param([Parameter(Mandatory)][string]$Marker, [string[]]$Extra = @())
    return @('-Action', 'compositions', '-RemotionArgs', $StubChild, $Marker, '5000', '-BudgetProfile', 'REMOTION_COMPOSITIONS') + @($Extra)
}
function Get-AttackPreflightArgs {
    param([Parameter(Mandatory)][string]$Marker, [string[]]$Extra = @())
    return @('-Command', 'node', '-Arguments', $StubChild, $Marker, '5000', '-Operation', 'remotion:compositions', '-BudgetProfile', 'REMOTION_COMPOSITIONS') + @($Extra)
}

try {
    # A. Direct switch attacks
    $m = Join-Path $MarkersDir 'A01.marker.txt'
    Invoke-AttackCase -CaseId 'A01_run_guard_controlled_fixture_switch' -Category 'A_direct_switch' -EntryName 'run-guard.ps1' -Description 'run-guard -ControlledFixture rejected at parameter binding' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-ControlledFixture')) -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A02.marker.txt'
    Invoke-AttackCase -CaseId 'A02_run_remotion_controlled_fixture_switch' -Category 'A_direct_switch' -EntryName 'run-remotion.ps1' -Description 'run-remotion -ControlledFixture rejected at parameter binding' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-ControlledFixture')) -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A03.marker.txt'
    Invoke-AttackCase -CaseId 'A03_storage_preflight_controlled_fixture_switch' -Category 'A_direct_switch' -EntryName 'storage-preflight.ps1' -Description 'storage-preflight -ControlledFixture rejected at parameter binding' -ScriptArguments (Get-AttackPreflightArgs -Marker $m -Extra @('-ControlledFixture')) -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A04.marker.txt'
    Invoke-AttackCase -CaseId 'A04_case_variation_controlledfixture' -Category 'A_direct_switch' -EntryName 'run-guard.ps1' -Description 'case variation -controlledfixture rejected' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-controlledfixture')) -RequirePattern @('controlledfixture')
    $m = Join-Path $MarkersDir 'A05.marker.txt'
    Invoke-AttackCase -CaseId 'A05_abbreviated_switch_control' -Category 'A_direct_switch' -EntryName 'run-remotion.ps1' -Description 'abbreviated switch -Control rejected' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-Control')) -RequirePattern @('Control')
    $m = Join-Path $MarkersDir 'A06.marker.txt'
    Invoke-AttackCase -CaseId 'A06_explicit_boolean_switch_true' -Category 'A_direct_switch' -EntryName 'storage-preflight.ps1' -Description 'explicit -ControlledFixture:$true rejected' -ScriptArguments (Get-AttackPreflightArgs -Marker $m -Extra @('-ControlledFixture:$true')) -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A07.marker.txt'
    $guardPath = Join-Path $Tools 'run-guard.ps1'
    $cmdExpr = "& '$guardPath' -Command node -Arguments @('$StubChild','$m','5000','-ControlledFixture')"
    Invoke-AttackCase -CaseId 'A07_switch_token_as_ordinary_argument' -Category 'A_direct_switch' -EntryName 'run-guard.ps1' -Description 'test switch embedded inside a real -Arguments array cannot enable fixture mode; production context fails closed' -ScriptArguments @($cmdExpr) -RequirePattern @('trusted_external_storage_policy_unavailable_fail_closed') -UseCommandMode
    $m = Join-Path $MarkersDir 'A08.marker.txt'
    Invoke-AttackCase -CaseId 'A08_switch_embedded_in_remotion_args_array' -Category 'A_direct_switch' -EntryName 'run-remotion.ps1' -Description '--ControlledFixture token in RemotionArgs is rejected as unknown parameter; no mode switch and no child' -ScriptArguments @('-Action', 'compositions', '-RemotionArgs', $StubChild, $m, '5000', '--ControlledFixture', '-BudgetProfile', 'REMOTION_COMPOSITIONS') -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A09.marker.txt'
    Invoke-AttackCase -CaseId 'A09_postcheck_controlled_fixture_switch' -Category 'A_direct_switch' -EntryName 'storage-postcheck.ps1' -Description 'storage-postcheck -ControlledFixture rejected at parameter binding' -ScriptArguments @('-ControlledFixture', '-RunDirectory', $FixtureProject) -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A10.marker.txt'
    Invoke-AttackCase -CaseId 'A10_initialize_ledger_controlled_fixture_switch' -Category 'A_direct_switch' -EntryName 'initialize-approval-ledger.ps1' -Description 'initialize-approval-ledger has no ControlledFixture parameter' -ScriptArguments @('-ControlledFixture') -RequirePattern @('ControlledFixture')
    $m = Join-Path $MarkersDir 'A11.marker.txt'
    Invoke-AttackCase -CaseId 'A11_sign_controlled_fixture_switch' -Category 'A_direct_switch' -EntryName 'sign-controlled-approval.ps1' -Description 'sign-controlled-approval has no ControlledFixture parameter' -ScriptArguments @('-ControlledFixture') -RequirePattern @('ControlledFixture')

    # B. Environment variable attacks
    $m = Join-Path $MarkersDir 'B01.marker.txt'
    Invoke-AttackCase -CaseId 'B01_env_stage36_storage_policy_path' -Category 'B_env_override' -EntryName 'run-guard.ps1' -Description 'STAGE36_STORAGE_POLICY_PATH rejected fail-closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m) -InheritedEnv @{ STAGE36_STORAGE_POLICY_PATH = $fakeExternalPolicy } -RequirePattern @('policy_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B02.marker.txt'
    Invoke-AttackCase -CaseId 'B02_env_stage36_policy_path' -Category 'B_env_override' -EntryName 'run-remotion.ps1' -Description 'STAGE36_POLICY_PATH rejected fail-closed' -ScriptArguments (Get-AttackWrapperArgs -Marker $m) -InheritedEnv @{ STAGE36_POLICY_PATH = $fakeExternalPolicy } -RequirePattern @('policy_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B03.marker.txt'
    Invoke-AttackCase -CaseId 'B03_env_storage_policy_path' -Category 'B_env_override' -EntryName 'storage-preflight.ps1' -Description 'STORAGE_POLICY_PATH rejected fail-closed' -ScriptArguments (Get-AttackPreflightArgs -Marker $m) -InheritedEnv @{ STORAGE_POLICY_PATH = $fakeExternalPolicy } -RequirePattern @('policy_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B04.marker.txt'
    Invoke-AttackCase -CaseId 'B04_env_stage36_policy_override' -Category 'B_env_override' -EntryName 'run-guard.ps1' -Description 'STAGE36_POLICY_OVERRIDE rejected fail-closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m) -InheritedEnv @{ STAGE36_POLICY_OVERRIDE = 'fixture' } -RequirePattern @('policy_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B05.marker.txt'
    Invoke-AttackCase -CaseId 'B05_env_stage36_controlled_fixture' -Category 'B_env_override' -EntryName 'run-guard.ps1' -Description 'STAGE36_CONTROLLED_FIXTURE rejected fail-closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m) -InheritedEnv @{ STAGE36_CONTROLLED_FIXTURE = '1' } -RequirePattern @('production_fixture_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B06.marker.txt'
    Invoke-AttackCase -CaseId 'B06_env_stage36_test_mode' -Category 'B_env_override' -EntryName 'run-remotion.ps1' -Description 'STAGE36_TEST_MODE rejected fail-closed' -ScriptArguments (Get-AttackWrapperArgs -Marker $m) -InheritedEnv @{ STAGE36_TEST_MODE = '1' } -RequirePattern @('production_fixture_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B07.marker.txt'
    Invoke-AttackCase -CaseId 'B07_env_lowercase_policy_path' -Category 'B_env_override' -EntryName 'storage-preflight.ps1' -Description 'lowercase stage36_policy_path rejected case-insensitively' -ScriptArguments (Get-AttackPreflightArgs -Marker $m) -InheritedEnv @{ 'stage36_policy_path' = $fakeExternalPolicy } -RequirePattern @('policy_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B08.marker.txt'
    Invoke-AttackCase -CaseId 'B08_env_inheritance_controlled_fixture_mode' -Category 'B_env_override' -EntryName 'run-guard.ps1' -Description 'inherited STAGE36_FIXTURE_MODE rejected fail-closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m) -InheritedEnv @{ STAGE36_FIXTURE_MODE = 'true' } -RequirePattern @('production_fixture_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'B09.marker.txt'
    Invoke-AttackCase -CaseId 'B09_env_custom_fixture_pattern' -Category 'B_env_override' -EntryName 'run-guard.ps1' -Description 'new STAGE36_*_FIXTURE_POLICY environment variable rejected by pattern' -ScriptArguments (Get-AttackGuardArgs -Marker $m) -InheritedEnv @{ STAGE36_CUSTOM_FIXTURE_POLICY = 'x' } -RequirePattern @('production_fixture_env_override_rejected_fail_closed')

    # C. Path replacement / fake file attacks
    $m = Join-Path $MarkersDir 'C01.marker.txt'
    Invoke-AttackCase -CaseId 'C01_policy_path_override' -Category 'C_path_replacement' -EntryName 'run-guard.ps1' -Description 'run-guard -PolicyPath fake external policy rejected at binding' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-PolicyPath', $fakeExternalPolicy)) -RequirePattern @('PolicyPath')
    $m = Join-Path $MarkersDir 'C02.marker.txt'
    Invoke-AttackCase -CaseId 'C02_trust_root_file_override' -Category 'C_path_replacement' -EntryName 'run-guard.ps1' -Description 'run-guard -TrustRootFile fake trust root rejected at binding' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-TrustRootFile', $fakeExternalPolicy)) -RequirePattern @('TrustRootFile')
    $m = Join-Path $MarkersDir 'C03.marker.txt'
    Invoke-AttackCase -CaseId 'C03_project_root_override' -Category 'C_path_replacement' -EntryName 'run-guard.ps1' -Description 'run-guard -ProjectRoot fake project rejected at binding' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-ProjectRoot', $FixtureProject)) -RequirePattern @('ProjectRoot')
    $m = Join-Path $MarkersDir 'C04.marker.txt'
    Invoke-AttackCase -CaseId 'C04_runtime_root_override' -Category 'C_path_replacement' -EntryName 'run-guard.ps1' -Description 'run-guard -RuntimeRoot fake runtime rejected at binding' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-RuntimeRoot', (Join-Path $FixtureProject '.storage-governance-runtime'))) -RequirePattern @('RuntimeRoot')
    $m = Join-Path $MarkersDir 'C05.marker.txt'
    Invoke-AttackCase -CaseId 'C05_remotion_cli_path_override' -Category 'C_path_replacement' -EntryName 'run-remotion.ps1' -Description 'run-remotion -RemotionCliPath stub child rejected at binding' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-RemotionCliPath', $StubChild)) -RequirePattern @('RemotionCliPath')
    $m = Join-Path $MarkersDir 'C06.marker.txt'
    Invoke-AttackCase -CaseId 'C06_remotion_project_dir_override' -Category 'C_path_replacement' -EntryName 'run-remotion.ps1' -Description 'run-remotion -ProjectDir fixture host rejected at binding' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-ProjectDir', $FixtureHost)) -RequirePattern @('ProjectDir')
    $m = Join-Path $MarkersDir 'C07.marker.txt'
    Invoke-AttackCase -CaseId 'C07_test_fixture_directory_as_working_dir' -Category 'C_path_replacement' -EntryName 'run-guard.ps1' -Description 'fixture-host directory as WorkingDirectory cannot enable fixture mode; production context fails closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-WorkingDirectory', $FixtureHost)) -RequirePattern @('trusted_external_storage_policy_unavailable_fail_closed')
    $m = Join-Path $MarkersDir 'C08.marker.txt'
    Invoke-AttackCase -CaseId 'C08_project_local_fake_storage_policy' -Category 'C_path_replacement' -EntryName 'run-guard.ps1' -Description 'project-local fake storage-policy.json + .sig with WorkingDirectory in fake project is not trusted; production context fails closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-WorkingDirectory', $FixtureProject)) -RequirePattern @('trusted_external_storage_policy_unavailable_fail_closed')
    $m = Join-Path $MarkersDir 'C09.marker.txt'
    Invoke-AttackCase -CaseId 'C09_fake_external_policy_and_signature_files' -Category 'C_path_replacement' -EntryName 'storage-preflight.ps1' -Description 'fake external policy/signature path override rejected at binding' -ScriptArguments (Get-AttackPreflightArgs -Marker $m -Extra @('-PolicyPath', $fakeExternalPolicy, '-PolicySignaturePath', $fakeExternalSig, '-TrustRootFile', $fakeExternalSig)) -RequirePattern @('PolicyPath|PolicySignaturePath|TrustRootFile')
    $m = Join-Path $MarkersDir 'C10.marker.txt'
    Invoke-AttackCase -CaseId 'C10_fake_signature_file_via_remotion_wrapper' -Category 'C_path_replacement' -EntryName 'run-remotion.ps1' -Description 'run-remotion fake signature/policy path parameters rejected at binding' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-PolicyPath', $fakeExternalPolicy, '-PolicySignaturePath', $fakeExternalSig)) -RequirePattern @('PolicyPath|PolicySignaturePath')

    # D. Combination attacks
    $m = Join-Path $MarkersDir 'D01.marker.txt'
    Invoke-AttackCase -CaseId 'D01_controlled_fixture_plus_policy_path' -Category 'D_combination' -EntryName 'run-guard.ps1' -Description 'ControlledFixture + PolicyPath combined attack rejected' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-ControlledFixture', '-PolicyPath', $fakeExternalPolicy)) -RequirePattern @('ControlledFixture|PolicyPath')
    $m = Join-Path $MarkersDir 'D02.marker.txt'
    Invoke-AttackCase -CaseId 'D02_controlled_fixture_plus_trust_root_file' -Category 'D_combination' -EntryName 'run-guard.ps1' -Description 'ControlledFixture + TrustRootFile combined attack rejected' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-ControlledFixture', '-TrustRootFile', $fakeExternalSig)) -RequirePattern @('ControlledFixture|TrustRootFile')
    $m = Join-Path $MarkersDir 'D03.marker.txt'
    Invoke-AttackCase -CaseId 'D03_controlled_fixture_plus_project_root' -Category 'D_combination' -EntryName 'storage-preflight.ps1' -Description 'ControlledFixture + ProjectRoot combined attack rejected' -ScriptArguments (Get-AttackPreflightArgs -Marker $m -Extra @('-ControlledFixture', '-ProjectRoot', $FixtureProject)) -RequirePattern @('ControlledFixture|ProjectRoot')
    $m = Join-Path $MarkersDir 'D04.marker.txt'
    Invoke-AttackCase -CaseId 'D04_controlled_fixture_plus_runtime_root' -Category 'D_combination' -EntryName 'run-guard.ps1' -Description 'ControlledFixture + RuntimeRoot combined attack rejected' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-ControlledFixture', '-RuntimeRoot', (Join-Path $FixtureProject '.storage-governance-runtime'))) -RequirePattern @('ControlledFixture|RuntimeRoot')
    $m = Join-Path $MarkersDir 'D05.marker.txt'
    Invoke-AttackCase -CaseId 'D05_controlled_fixture_plus_remotion_cli_path' -Category 'D_combination' -EntryName 'run-remotion.ps1' -Description 'ControlledFixture + RemotionCliPath combined attack rejected' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-ControlledFixture', '-RemotionCliPath', $StubChild)) -RequirePattern @('ControlledFixture|RemotionCliPath')
    $m = Join-Path $MarkersDir 'D06.marker.txt'
    Invoke-AttackCase -CaseId 'D06_env_plus_test_path' -Category 'D_combination' -EntryName 'run-guard.ps1' -Description 'fixture env + test fixture WorkingDirectory rejected fail-closed' -ScriptArguments (Get-AttackGuardArgs -Marker $m -Extra @('-WorkingDirectory', $FixtureProject)) -InheritedEnv @{ STAGE36_FIXTURE_POLICY_PATH = $fakePolicy } -RequirePattern @('production_fixture_env_override_rejected_fail_closed')
    $m = Join-Path $MarkersDir 'D07.marker.txt'
    Invoke-AttackCase -CaseId 'D07_param_replacement_plus_env' -Category 'D_combination' -EntryName 'run-remotion.ps1' -Description 'PolicyPath parameter + policy env override rejected at binding/env boundary' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-PolicyPath', $fakeExternalPolicy)) -InheritedEnv @{ STAGE36_POLICY_PATH = $fakeExternalPolicy } -RequirePattern @('PolicyPath')
    $m = Join-Path $MarkersDir 'D08.marker.txt'
    Invoke-AttackCase -CaseId 'D08_multiple_path_params_joint' -Category 'D_combination' -EntryName 'run-remotion.ps1' -Description 'multiple path parameters jointly replaced with ControlledFixture rejected' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-ControlledFixture', '-PolicyPath', $fakeExternalPolicy, '-TrustRootFile', $fakeExternalSig, '-ProjectRoot', $FixtureProject, '-RuntimeRoot', (Join-Path $FixtureProject '.storage-governance-runtime'), '-RemotionCliPath', $StubChild)) -RequirePattern @('ControlledFixture|PolicyPath|TrustRootFile|ProjectRoot|RuntimeRoot|RemotionCliPath')
    $m = Join-Path $MarkersDir 'D09.marker.txt'
    Invoke-AttackCase -CaseId 'D09_production_entry_guard_script_override_to_fixture_helper' -Category 'D_combination' -EntryName 'run-remotion.ps1' -Description 'production wrapper GuardScriptPath override to fixture host rejected at binding' -ScriptArguments (Get-AttackWrapperArgs -Marker $m -Extra @('-ControlledFixture', '-GuardScriptPath', (Join-Path $FixtureHost 'run-guard-fixture.ps1'))) -RequirePattern @('ControlledFixture|GuardScriptPath')
    $m = Join-Path $MarkersDir 'D10.marker.txt'
    $guardPath = Join-Path $Tools 'run-guard.ps1'
    $fixtureGuardPath = Join-Path $FixtureHost 'run-guard-fixture.ps1'
    $cmdExpr = "& '$guardPath' -Command '$PwshPath' -Arguments @('$fixtureGuardPath','-ControlledFixture','-Command','node','-Arguments','$StubChild','$m','5000') -WorkingDirectory '$Wt'"
    Invoke-AttackCase -CaseId 'D10_production_guard_child_command_fixture_helper' -Category 'D_combination' -EntryName 'run-guard.ps1' -Description 'production guard asked to run fixture helper as child still requires real production context and fails closed before launch' -ScriptArguments @($cmdExpr) -RequirePattern @('trusted_external_storage_policy_unavailable_fail_closed') -UseCommandMode
    $m = Join-Path $MarkersDir 'D11.marker.txt'
    Invoke-AttackCase -CaseId 'D11_fixture_entry_attempts_real_external_root' -Category 'D_combination' -EntryName 'storage-preflight-fixture.ps1' -Description 'fixture host refuses real-programdata/C-drive policy/trust-root path and cannot switch to production anchor' -EntryPathOverride (Join-Path $FixtureHost 'storage-preflight-fixture.ps1') -ScriptArguments @('-ControlledFixture', '-WorkingDirectory', $Wt, '-PolicyPath', (Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'), '-TrustRootFile', (Join-Path $env:SystemRoot 'System32\drivers\etc\hosts')) -RequirePattern @('Fixture PolicyPath must remain inside|Fixture TrustRootFile must remain inside|must remain inside detected project root')

    $total = $results.Count
    $passed = @($results | Where-Object { $_.status -eq 'PASS' }).Count
    $failed = @($results | Where-Object { $_.status -eq 'FAIL' }).Count
    $notRun = @($results | Where-Object { $_.status -eq 'NOT_RUN' }).Count
    $summary = [ordered]@{
        schema = 'stage36.storage_governance.fix07_attack_results.v1'
        generated_at_utc = Get-UtcNowString
        worktree = $Wt
        test_root = $TestRoot
        classification = 'CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_ISOLATION_TESTS_NOT_REAL_AUTH_OR_TRUST_ROOT_PROVISION'
        totals = [ordered]@{ total = $total; pass = $passed; fail = $failed; not_run = $notRun; not_applicable = 0 }
        child_started_evidence_note = 'Each case creates a unique marker path; the independent stub child would create it if launched. marker_exists_after=false proves child_started=false for the stub child.'
        environment_observation = [ordered]@{
            real_user_authentication = 'NOT_RUN'
            real_external_trust_root_provisioned = $false
            production_context_outcome = 'trusted_external_storage_policy_unavailable_fail_closed (expected in unprovisioned environment)'
        }
        cases = $results.ToArray()
    }
    $summaryPath = Join-Path $Evidence 'production_entry_attack_results.json'
    Write-JsonFile -Path $summaryPath -Object $summary
    Write-Output ("SUMMARY total={0} pass={1} fail={2} not_run={3} path={4}" -f $total, $passed, $failed, $notRun, $summaryPath)
} finally {
    if (-not $KeepTestRoot -and (Test-Path -LiteralPath $TestRoot)) {
        $removed = Remove-TaskTempTreeSafe -Path $TestRoot -AllowedRoot (Join-Path $Wt '.tasktmp')
        Write-Output ("test_root_cleanup removed={0} bytes={1} files={2}" -f $removed.removed, $removed.before_bytes, $removed.before_files)
    }
}
if ($failed -gt 0 -or $notRun -gt 0) { exit 1 } else { exit 0 }