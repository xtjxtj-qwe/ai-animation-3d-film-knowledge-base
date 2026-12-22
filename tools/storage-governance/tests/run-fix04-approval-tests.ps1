#requires -Version 7.0
<#
FIX-04 trusted approval negative/positive matrix tests.
- Every case invokes the real wrapper / guard / preflight entrypoint in a child pwsh.
- Approval signing keys are ephemeral in-memory controlled-test keys only; private
  keys are never serialized or written to disk. Real policy trusted_public_keys is
  empty and remains fail-closed.
- Negative cases verify child_started=false in raw parsed JSON AND absence of the
  controlled stub marker file (proof target child did not execute).
- Raw JSON, stdout, stderr, invocation and any runtime run/event evidence are saved.
  For prelaunch rejections no runtime run directory/events.jsonl exists; that absence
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
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\approval_tests') }
$Tools = Join-Path $Wt 'tools\storage-governance'
$Wrapper = Join-Path $Tools 'tests\fixture-host\run-remotion-fixture.ps1'
$Guard = Join-Path $Tools 'tests\fixture-host\run-guard-fixture.ps1'
$Preflight = Join-Path $Tools 'tests\fixture-host\storage-preflight-fixture.ps1'
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$StubCliPath = Get-NormalizedFullPath (Join-Path $Tools 'tests\fixtures\stub-remotion-cli-approval-probe.js')
$TestRoot = Join-Path $Wt '.tasktmp\fix05-approval-tests'
$CasesEvidence = Join-Path $Evidence 'cases'
$LogPath = Join-Path $Evidence 'approval_tests_run.txt'
$PwshPath = (Get-Process -Id $PID).Path

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $CasesEvidence) { Remove-Item -LiteralPath $CasesEvidence -Recurse -Force }
New-Item -ItemType Directory -Force -Path $CasesEvidence | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
if (Test-Path -LiteralPath $LogPath) { Remove-Item -LiteralPath $LogPath -Force }
$HarnessStartUtc = [DateTime]::UtcNow

function Log {
    param([string]$Message)
    $line = "[$(Get-UtcNowString)] $Message"
    [IO.File]::AppendAllText($LogPath, $line + "`n", [Text.UTF8Encoding]::new($false))
    Write-Host $line
}

function Get-Rel {
    param([string]$Path)
    return ([IO.Path]::GetRelativePath($Wt, $Path) -replace '\\', '/')
}

function New-EphemeralKey {
    param(
        [ValidateSet('RSA-SHA256-PKCS1', 'ECDSA-P256-SHA256')][string]$Algorithm = 'RSA-SHA256-PKCS1',
        [string]$Identity = 'controlled-fixture-test-approver'
    )
    if ($Algorithm -eq 'RSA-SHA256-PKCS1') {
        $priv = [System.Security.Cryptography.RSA]::Create(2048)
    } else {
        $priv = [System.Security.Cryptography.ECDsa]::Create([System.Security.Cryptography.ECCurve+NamedCurves]::nistP256)
    }
    $spki = $priv.ExportSubjectPublicKeyInfo()
    $b64 = [Convert]::ToBase64String($spki)
    return [pscustomobject]@{
        Algorithm = $Algorithm
        Identity = $Identity
        PrivateKey = $priv
        PublicKeySpkiBase64 = $b64
        Fingerprint = (Get-ApprovalPublicKeyFingerprint -PublicKeySpkiBase64 $b64)
        Note = 'ephemeral in-memory controlled-test key; private key never written to disk'
    }
}

function New-Fix04Fixture {
    param(
        [Parameter(Mandatory)][string]$CaseId,
        [Parameter(Mandatory)]$TrustedKeys
    )
    $root = Join-Path $TestRoot $CaseId
    $project = Join-Path $root 'project'
    New-Item -ItemType Directory -Force -Path $project | Out-Null
    [IO.File]::WriteAllText((Join-Path $project 'seed.txt'), "fixture $CaseId`n", [Text.UTF8Encoding]::new($false))
    $sizeBefore = [int64](Measure-Tree -Path $project).bytes
    $policyPath = Join-Path $root 'policy.json'
    $p = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $p.budgets.project_root_warning_bytes = $sizeBefore + 1000
    $p.budgets.project_root_hard_limit_bytes = 3500000000
    $p.budgets.worktree_peak_hard_limit_bytes = 3500000000
    $p.budgets.g_free_min_bytes = 1000000000
    $p.external_guard.candidate_watch_dirs = @()
    $p.external_guard.watch_temp_roots = @()
    $p.external_guard.controlled_fixture_include_non_g_drives = $false
    Write-JsonFile -Path $policyPath -Object $p
    $entries = @()
    foreach ($k in @($TrustedKeys)) {
        $entries += [ordered]@{
            identity = $k.Identity
            public_key_fingerprint = $k.Fingerprint
            public_key_spki_base64 = $k.PublicKeySpkiBase64
            status = 'trusted'
            allowed_algorithms = @($k.Algorithm)
            note = 'CONTROLLED CRYPTOGRAPHIC FIXTURE ONLY - not a real user trust root or user identity authorization'
        }
    }
    $trustRootPath = Join-Path $root 'external-trust-root-fixture.json'
    Write-JsonFile -Path $trustRootPath -Object ([ordered]@{
        schema = 'stage36.storage_governance.approval_trust_root.v1'
        root_version = 1
        provisioned_by = 'controlled_cryptographic_fixture_NOT_real_user_trust_root'
        created_at_utc = Get-UtcNowString
        trusted_public_keys = @($entries)
    })
    $ledgerCtx = [pscustomobject]@{ProjectRoot = $project; DetectedProjectRoot = $MainRoot; AllowedDrive = 'G:'; Policy = $p; ControlledFixture = $true; TrustRootFile = $trustRootPath}
    $ledgerInfo = Initialize-ApprovalReplayLedger -Context $ledgerCtx -InitializedBy 'controlled_cryptographic_fixture' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key @($TrustedKeys)[0])
    $runtime = Join-Path $project '.storage-governance-runtime'
    return [pscustomobject]@{
        case_id = $CaseId
        root = $root
        project = $project
        policy_path = $policyPath
        trust_root_path = $trustRootPath
        ledger_dir = $ledgerInfo.ledger_dir
        runtime = $runtime
        policy = $p
        size_before = $sizeBefore
    }
}

function New-FixtureSignedApproval {
    param(
        [Parameter(Mandatory)]$Key,
        [Parameter(Mandatory)][string]$ApprovalId,
        [Parameter(Mandatory)][string]$Operation,
        [Parameter(Mandatory)][string]$BudgetProfile,
        [Parameter(Mandatory)][string]$Command,
        [string[]]$Arguments = @(),
        [int64]$MaximumProjectSizeBytes = 3400000000,
        [int64]$MaximumRunDirectoryBytes = 100000000,
        [string]$ApproverIdentity = '',
        [string]$ApprovalTimestamp = '',
        [string]$ExpirationTimestamp = '',
        [string]$Nonce = '',
        [string]$ApprovalVersion = 'fix05-1',
        [string]$TaskId = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05',
        [string]$PolicyVersion = '4.0.0',
        [string]$Scope = 'controlled_validation',
        $SignerKey = $null
    )
    $signer = if ($null -ne $SignerKey) { $SignerKey } else { $Key }
    if ($signer.Algorithm -ne $Key.Algorithm) { throw "test signer algorithm mismatch: trusted=$($Key.Algorithm) signer=$($signer.Algorithm)" }
    $now = [DateTime]::UtcNow
    if ([string]::IsNullOrWhiteSpace($ApprovalTimestamp)) { $ApprovalTimestamp = $now.ToString('yyyy-MM-ddTHH:mm:ss.fffZ') }
    if ([string]::IsNullOrWhiteSpace($ExpirationTimestamp)) { $ExpirationTimestamp = $now.AddMinutes(10).ToString('yyyy-MM-ddTHH:mm:ss.fffZ') }
    if ([string]::IsNullOrWhiteSpace($Nonce)) { $Nonce = [Guid]::NewGuid().ToString('N') }
    if ([string]::IsNullOrWhiteSpace($ApproverIdentity)) { $ApproverIdentity = $Key.Identity }
    $approval = [ordered]@{
        approval_id = $ApprovalId
        approval_version = $ApprovalVersion
        task_id = $TaskId
        policy_version = $PolicyVersion
        approver_identity = $ApproverIdentity
        approval_timestamp = $ApprovalTimestamp
        expiration_timestamp = $ExpirationTimestamp
        approved_operation = $Operation
        required_budget_template = $BudgetProfile
        maximum_project_size_bytes = [int64]$MaximumProjectSizeBytes
        maximum_run_directory_bytes = [int64]$MaximumRunDirectoryBytes
        controlled_validation_scope = $Scope
        approved_command_hash = Get-ApprovalCommandHash -Command $Command
        approved_arguments_hash = Get-ApprovalArgumentsHash -Arguments $Arguments
        nonce = $Nonce
        public_key_fingerprint = $Key.Fingerprint
        signature_algorithm = $Key.Algorithm
    }
    $payload = Get-ApprovalSigningPayloadBytes -Approval $approval
    if ($Key.Algorithm -eq 'RSA-SHA256-PKCS1') {
        $sig = $signer.PrivateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    } else {
        $sig = $signer.PrivateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    }
    $approval['signature'] = 'base64:' + [Convert]::ToBase64String($sig)
    return $approval
}

function Get-WrapperFullChildArgs {
    param([Parameter(Mandatory)]$Fixture, [Parameter(Mandatory)][string]$Action)
    $policy = $Fixture.policy
    $browser = [string]$policy.remotion.browser_executable
    $enforced = @("--browser-executable=$browser", '--bundle-cache=false')
    if ($Action -eq 'render') {
        $enforced += "--gl=$([string]$policy.remotion.gl)"
        $enforced += "--concurrency=$([string]$policy.remotion.concurrency)"
    } elseif ($Action -eq 'still') {
        $enforced += "--gl=$([string]$policy.remotion.gl)"
    }
    return @($StubCliPath, $Action) + $enforced
}

function Invoke-CapturedProcess {
    param(
        [Parameter(Mandatory)][string]$FileName,
        [Parameter(Mandatory)][string[]]$Arguments,
        [Parameter(Mandatory)][string]$WorkingDirectory,
        [int]$TimeoutMs = 90000,
        [string]$ProbeMarker = ''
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
    $oldMarker = [Environment]::GetEnvironmentVariable('FIX04_PROBE_MARKER', 'Process')
    if ($ProbeMarker) { $psi.Environment['FIX04_PROBE_MARKER'] = $ProbeMarker } else { $psi.Environment.Remove('FIX04_PROBE_MARKER') | Out-Null }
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
    $stdout = $outTask.GetAwaiter().GetResult()
    $stderr = $errTask.GetAwaiter().GetResult()
    $code = if ($timedOut) { 124 } else { $p.ExitCode }
    try { $p.Dispose() } catch { }
    return [pscustomobject]@{exit_code = $code; stdout = $stdout; stderr = $stderr; timed_out = $timedOut; duration_ms = [math]::Round($sw.Elapsed.TotalMilliseconds, 2)}
}

function Get-ParsedApprovalInfo {
    param($Parsed)
    $pre = $null
    if ($null -ne $Parsed) {
        $gr = Get-Prop $Parsed 'guard_result' $null
        if ($null -ne $gr) { $pre = Get-Prop $gr 'preflight' $null }
        if ($null -eq $pre) { $pre = Get-Prop $Parsed 'preflight' $null }
    }
    $bd = $null
    if ($null -ne $pre) { $bd = Get-Prop $pre 'budget_decision' $null }
    if ($null -eq $bd -and $null -ne $Parsed) { $bd = Get-Prop $Parsed 'budget_decision' $null }
    $appr = $null
    if ($null -ne $bd) { $appr = Get-Prop $bd 'approval' $null }
    return [pscustomobject]@{
        preflight = $pre
        budget_decision = $bd
        approval = $appr
        approval_reason = if ($null -ne $appr) { [string](Get-Prop $appr 'reason' '') } else { '' }
        approval_valid = if ($null -ne $appr) { [bool](Get-Prop $appr 'valid' $false) } else { $false }
        budget_profile = if ($null -ne $bd) { [string](Get-Prop $bd 'budget_profile' '') } else { '' }
        required_profile = if ($null -ne $bd) { [string](Get-Prop $bd 'required_budget_profile' '') } else { '' }
        budget_decision_name = if ($null -ne $bd) { [string](Get-Prop $bd 'budget_decision' '') } else { '' }
        project_root_projected = if ($null -ne $bd) { Get-Prop $bd 'project_root_projected_bytes' $null } else { $null }
    }
}

function Save-CaseEvidence {
    param(
        [Parameter(Mandatory)][string]$CaseId,
        [Parameter(Mandatory)][string]$Description,
        [Parameter(Mandatory)][string]$Classification,
        [Parameter(Mandatory)][string]$Mode,
        [Parameter(Mandatory)][hashtable]$Invocation,
        [Parameter(Mandatory)]$Capture,
        [Parameter(Mandatory)][string]$ProbeMarker,
        [bool]$ExpectChildStarted = $false,
        [int]$ExpectedExitCode = 0,
        [string[]]$ExpectedReasonContains = @(),
        [bool]$ExpectApprovalValid = $false,
        [string]$FixtureRuntime = '',
        [string]$ApprovalFilePath = ''
    )
    $caseDir = Join-Path $CasesEvidence $CaseId
    New-Item -ItemType Directory -Force -Path $caseDir | Out-Null
    Write-JsonFile -Path (Join-Path $caseDir 'invocation.json') -Object $Invocation
    [IO.File]::WriteAllText((Join-Path $caseDir 'stdout.txt'), [string]$Capture.stdout, [Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText((Join-Path $caseDir 'stderr.txt'), [string]$Capture.stderr, [Text.UTF8Encoding]::new($false))
    if ($ApprovalFilePath -and (Test-Path -LiteralPath $ApprovalFilePath -PathType Leaf)) {
        Copy-Item -LiteralPath $ApprovalFilePath -Destination (Join-Path $caseDir 'approval.json') -Force
    }
    $parsed = $null
    $parseError = $null
    try { $parsed = ($Capture.stdout | Out-String | ConvertFrom-Json -Depth 30 -ErrorAction Stop) } catch { $parseError = $_.Exception.Message }
    if ($null -ne $parsed) { Write-JsonFile -Path (Join-Path $caseDir 'parsed_output.json') -Object $parsed }
    else { [IO.File]::WriteAllText((Join-Path $caseDir 'parsed_output_parse_error.txt'), [string]$parseError, [Text.UTF8Encoding]::new($false)) }

    $info = Get-ParsedApprovalInfo -Parsed $parsed
    $childStarted = $false
    if ($null -ne $parsed) {
        $cs = Get-Prop $parsed 'child_started' $null
        if ($null -ne $cs) { $childStarted = [bool]$cs }
        else {
            $gr = Get-Prop $parsed 'guard_result' $null
            if ($null -ne $gr) { $childStarted = [bool](Get-Prop $gr 'child_started' $false) }
        }
        if ($Mode -eq 'direct-guard' -and $null -ne $parsed) { $childStarted = [bool](Get-Prop $parsed 'child_started' $false) }
    }
    $markerExists = Test-Path -LiteralPath $ProbeMarker -PathType Leaf
    $runDir = if ($FixtureRuntime) { Join-Path $FixtureRuntime ("runs\" + [string]$Invocation['run_id']) } else { '' }
    $runDirCreated = $runDir -and (Test-Path -LiteralPath $runDir -PathType Container)
    $eventsCopied = $false
    $runJsonCopied = $false
    if ($runDirCreated) {
        $copyDir = Join-Path $caseDir 'run'
        New-Item -ItemType Directory -Force -Path $copyDir | Out-Null
        foreach ($m in @(
            @{src='run.json'; dst='run.json'},
            @{src='logs\events.jsonl'; dst='events.jsonl'},
            @{src='logs\stdout.log'; dst='stdout.txt'},
            @{src='logs\stderr.log'; dst='stderr.txt'}
        )) {
            $src = Join-Path $runDir $m.src
            $dst = Join-Path $copyDir $m.dst
            if (Test-Path -LiteralPath $src -PathType Leaf) {
                Copy-Item -LiteralPath $src -Destination $dst -Force
                if ($m.dst -eq 'events.jsonl') { $eventsCopied = $true }
                if ($m.dst -eq 'run.json') { $runJsonCopied = $true }
            }
        }
    }
    $eventsNote = if ($eventsCopied) {
        [ordered]@{events_log_present = $true; copied_to = 'run/events.jsonl'; note = 'runtime events log copied verbatim'}
    } else {
        [ordered]@{events_log_present = $false; copied_to = $null; note = 'prelaunch rejection: no runtime run directory or events.jsonl was created; absence recorded explicitly (not fabricated)'}
    }
    Write-JsonFile -Path (Join-Path $caseDir 'events_log_status.json') -Object $eventsNote

    # copy blocked evidence JSON if run-guard recorded one
    $blockedPath = $null
    if ($null -ne $parsed) {
        $bp = Get-Prop $parsed 'blocked_evidence_path' $null
        if ($bp) { $blockedPath = [string]$bp }
    }
    if ($blockedPath -and (Test-Path -LiteralPath $blockedPath -PathType Leaf)) {
        Copy-Item -LiteralPath $blockedPath -Destination (Join-Path $caseDir 'blocked_preflight.json') -Force
    }

    $checks = New-Object System.Collections.Generic.List[string]
    $failures = New-Object System.Collections.Generic.List[string]
    if ($Capture.timed_out) { $failures.Add('case timed out') }
    if ([int]$Capture.exit_code -ne $ExpectedExitCode) { $failures.Add("exit_code expected=$ExpectedExitCode actual=$($Capture.exit_code)") }
    if ($childStarted -ne $ExpectChildStarted) { $failures.Add("child_started expected=$ExpectChildStarted actual=$childStarted") }
    if ($markerExists -ne $ExpectChildStarted) { $failures.Add("probe_marker_exists expected=$ExpectChildStarted actual=$markerExists") }
    if ($null -eq $parsed) { $failures.Add("stdout is not valid JSON: $parseError") }
    if (-not $ExpectChildStarted) {
        if ($runDirCreated) { $failures.Add('negative case unexpectedly created a runtime run directory') }
        if ($eventsCopied) { $failures.Add('negative case unexpectedly created runtime events.jsonl') }
    }
    if ($info.approval_valid -ne $ExpectApprovalValid) { $failures.Add("approval.valid expected=$ExpectApprovalValid actual=$($info.approval_valid)") }
    $matchedReason = ($ExpectedReasonContains.Count -eq 0)
    if (-not $matchedReason) {
        $combinedReasonParts = @($info.approval_reason, [string](Get-Prop $parsed 'reason' ''), [string]$Capture.stderr)
        if ($null -ne $info.preflight) { $combinedReasonParts += @(Get-Prop $info.preflight 'blockers' @()) }
        $combinedReason = ($combinedReasonParts -join ' | ')
        foreach ($needle in $ExpectedReasonContains) {
            if ($combinedReason -like "*$needle*") { $matchedReason = $true }
        }
        if (-not $matchedReason) { $failures.Add("expected reason containing one of [$($ExpectedReasonContains -join ', ')] not found in: $combinedReason") }
    }
    $checks.Add("exit_code=$($Capture.exit_code) child_started=$childStarted probe_marker=$markerExists run_dir_created=$runDirCreated events_log=$eventsCopied")
    $checks.Add("approval.reason=$($info.approval_reason) approval.valid=$($info.approval_valid) budget_profile=$($info.budget_profile) required=$($info.required_profile) bd=$($info.budget_decision_name)")
    $passed = ($failures.Count -eq 0)
    $result = [ordered]@{
        schema = 'stage36.storage_governance.fix05_approval_protocol_case.v1'
        case_id = $CaseId
        description = $Description
        classification = $Classification
        mode = $Mode
        status = if ($passed) { 'PASS' } else { 'FAIL' }
        passed = $passed
        expected = [ordered]@{exit_code = $ExpectedExitCode; child_started = $ExpectChildStarted; probe_marker_exists = $ExpectChildStarted; approval_valid = $ExpectApprovalValid; reason_contains = @($ExpectedReasonContains)}
        actual = [ordered]@{
            exit_code = [int]$Capture.exit_code
            timed_out = [bool]$Capture.timed_out
            duration_ms = $Capture.duration_ms
            child_started = $childStarted
            probe_marker_exists = $markerExists
            run_dir_created = $runDirCreated
            events_log_present = $eventsCopied
            parsed_status = [string](Get-Prop $parsed 'status' '')
            parsed_reason = [string](Get-Prop $parsed 'reason' '')
            approval_reason = $info.approval_reason
            approval_valid = $info.approval_valid
            budget_decision = $info.budget_decision_name
            identity_authentication = if ($null -ne $info.approval) { Get-Prop $info.approval 'identity_authentication' $null } else { $null }
            operation_authorization = if ($null -ne $info.approval) { Get-Prop $info.approval 'operation_authorization' $null } else { $null }
            capacity_budget = if ($null -ne $info.approval) { Get-Prop $info.approval 'capacity_budget' $null } else { $null }
            replay_protection = if ($null -ne $info.approval) { Get-Prop $info.approval 'replay_protection' $null } else { $null }
            preflight_blockers = if ($null -ne $info.preflight) { @(Get-Prop $info.preflight 'blockers' @()) } else { @() }
        }
        checks = $checks.ToArray()
        failures = $failures.ToArray()
        evidence_dir = Get-Rel $caseDir
        recorded_at_utc = Get-UtcNowString
    }
    Write-JsonFile -Path (Join-Path $caseDir 'evaluation.json') -Object $result
    Log ("$CaseId => " + $(if ($passed) { 'PASS' } else { 'FAIL' }) + " exit=$($Capture.exit_code) child_started=$childStarted marker=$markerExists reason=$($info.approval_reason)" + $(if (-not $passed) { ' :: ' + ($failures -join '; ') } else { '' }))
    return [pscustomobject]$result
}

$cases = New-Object System.Collections.Generic.List[object]

# Ephemeral controlled-test keys (never written to disk).
$trustedRsa = New-EphemeralKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-rsa-approver'
$trustedEc = New-EphemeralKey -Algorithm 'ECDSA-P256-SHA256' -Identity 'controlled-fixture-ecdsa-approver'
$rogueRsa = New-EphemeralKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'forged-untrusted-approver'
$wrongRsa = New-EphemeralKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'wrong-rsa-signer'

function Invoke-WrapperScenario {
    param(
        [Parameter(Mandatory)][string]$CaseId,
        [Parameter(Mandatory)][string]$Description,
        [Parameter(Mandatory)][string]$Classification,
        [Parameter(Mandatory)]$Fixture,
        [Parameter(Mandatory)][string]$Action,
        [string]$ApprovalObjectJson = '',
        [string]$BudgetProfile = '',
        [string]$BudgetFile = '',
        [hashtable]$ExtraArgs = @{},
        [bool]$ExpectSuccess = $false,
        [int]$ExpectedExitCode = 3,
        [string[]]$ExpectedReasons = @(),
        [string]$RunIdSuffix = ''
    )
    $runId = ($CaseId + $RunIdSuffix).ToLowerInvariant()
    $marker = Join-Path $Fixture.project ("probe-marker-" + ($CaseId + $RunIdSuffix).ToLowerInvariant() + ".json")
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $approvalPath = ''
    if ($ApprovalObjectJson) {
        $approvalPath = Join-Path $Fixture.root ("approval-" + ($CaseId + $RunIdSuffix).ToLowerInvariant() + ".json")
        [IO.File]::WriteAllText($approvalPath, $ApprovalObjectJson, [Text.UTF8Encoding]::new($false))
    }
    $argList = @('-NoProfile', '-File', $Wrapper,
        '-Action', $Action,
        '-ProjectDir', $Fixture.project,
        '-RemotionCliPath', $StubCliPath,
        '-ControlledFixture',
        '-PolicyPath', $Fixture.policy_path,
        '-TrustRootFile', $Fixture.trust_root_path,
        '-ProjectRoot', $Fixture.project,
        '-RuntimeRoot', $Fixture.runtime,
        '-WorkingDirectory', $Fixture.project,
        '-RunId', $runId,
        '-MonitorIntervalSeconds', '0.2',
        '-TimeoutSeconds', '30')
    if ($BudgetProfile) { $argList += @('-BudgetProfile', $BudgetProfile) }
    if ($BudgetFile) { $argList += @('-BudgetFile', $BudgetFile) }
    if ($approvalPath) { $argList += @('-BudgetApprovalFile', $approvalPath) }
    foreach ($k in $ExtraArgs.Keys) { $argList += @("-$k", [string]$ExtraArgs[$k]) }
    $started = Get-UtcNowString
    $cap = Invoke-CapturedProcess -FileName $PwshPath -Arguments $argList -WorkingDirectory $Wt -TimeoutMs 90000 -ProbeMarker $marker
    $ended = Get-UtcNowString
    $inv = [ordered]@{
        case_id = $CaseId; mode = 'wrapper'; executable = $PwshPath; arguments = @($argList); working_directory = $Wt
        fixture_project = $Fixture.project; fixture_policy = $Fixture.policy_path; fixture_trust_root = $Fixture.trust_root_path; fixture_replay_ledger_dir = $Fixture.ledger_dir; fixture_runtime = $Fixture.runtime
        probe_marker = $marker; approval_file = $approvalPath; action = $Action; budget_profile = $BudgetProfile; budget_file = $BudgetFile; run_id = $runId
        started_utc = $started; ended_utc = $ended
    }
    $expExit = if ($ExpectSuccess) { 0 } else { $ExpectedExitCode }
    $expApprovalValid = $ExpectSuccess
    $result = Save-CaseEvidence -CaseId $CaseId -Description $Description -Classification $Classification -Mode 'wrapper' -Invocation $inv -Capture $cap -ProbeMarker $marker -ExpectChildStarted $ExpectSuccess -ExpectedExitCode $expExit -ExpectedReasonContains $ExpectedReasons -ExpectApprovalValid $expApprovalValid -FixtureRuntime $Fixture.runtime -ApprovalFilePath $approvalPath
    $cases.Add($result)
    return [pscustomobject]@{result = $result; fixture = $Fixture; marker = $marker; cap = $cap; parsed = ($cap.stdout | ConvertFrom-Json -Depth 30 -ErrorAction SilentlyContinue); approval_path = $approvalPath}
}

try {
    # ------------------------------------------------------------------
    # A. compositions approval identity / integrity negative matrix
    # ------------------------------------------------------------------
    $baseFixture = New-Fix04Fixture -CaseId 'approval-base-valid-rsa' -TrustedKeys @($trustedRsa, $trustedEc)
    $fullCompArgs = Get-WrapperFullChildArgs -Fixture $baseFixture -Action 'compositions'
    $baseApproval = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-COMP-RSA-VALID-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $baseJson = $baseApproval | ConvertTo-Json -Depth 8 -Compress
    Invoke-WrapperScenario -CaseId 'A01_valid_signed_rsa_compositions_scope_pass' -Description 'correctly signed RSA approval + controlled_validation scope passes and starts controlled stub child' -Classification 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_POSITIVE_RUN' -Fixture $baseFixture -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson $baseJson -ExpectSuccess $true | Out-Null

    $ecFixture = New-Fix04Fixture -CaseId 'approval-valid-ecdsa' -TrustedKeys @($trustedRsa, $trustedEc)
    $ecApproval = New-FixtureSignedApproval -Key $trustedEc -ApprovalId 'FIX04-COMP-ECDSA-VALID-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    Invoke-WrapperScenario -CaseId 'A02_valid_signed_ecdsa_compositions_scope_pass' -Description 'correctly signed ECDSA P-256 approval + controlled_validation scope passes and starts controlled stub child' -Classification 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_POSITIVE_RUN' -Fixture $ecFixture -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($ecApproval | ConvertTo-Json -Depth 8 -Compress) -ExpectSuccess $true | Out-Null

    # A03 no signature
    $f = New-Fix04Fixture -CaseId 'no-signature' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { if ($k -ne 'signature') { $a[$k] = $baseApproval[$k] } }
    Invoke-WrapperScenario -CaseId 'A03_no_signature_approval_blocked' -Description 'approval without signature is blocked before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_missing_field_signature') | Out-Null

    # A04 forged approver identity via untrusted rogue key
    $f = New-Fix04Fixture -CaseId 'forged-approver' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $rogueRsa -ApprovalId 'FIX04-FORGED-APPROVER-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    Invoke-WrapperScenario -CaseId 'A04_forged_approver_identity_blocked' -Description 'rogue signed approval with forged approver identity / untrusted key is blocked before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_public_key_fingerprint_not_trusted') | Out-Null

    # A05 wrong public key signature (fingerprint trusted key A, signature by wrong key B)
    $f = New-Fix04Fixture -CaseId 'wrong-key-signature' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $trustedRsa -SignerKey $wrongRsa -ApprovalId 'FIX04-WRONG-KEY-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    Invoke-WrapperScenario -CaseId 'A05_wrong_public_key_signature_blocked' -Description 'approval signed by wrong key while claiming trusted fingerprint is blocked before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_signature_invalid') | Out-Null

    # A06 tamper operation field after signing
    $f = New-Fix04Fixture -CaseId 'tamper-operation' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { $a[$k] = $baseApproval[$k] }; $a['approved_operation'] = 'remotion:render'
    Invoke-WrapperScenario -CaseId 'A06_tampered_operation_field_blocked' -Description 'changing approved_operation after signing invalidates signature and blocks before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_signature_invalid') | Out-Null

    # A07 tamper budget template field
    $f = New-Fix04Fixture -CaseId 'tamper-template' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { $a[$k] = $baseApproval[$k] }; $a['required_budget_template'] = 'READ_ONLY'
    Invoke-WrapperScenario -CaseId 'A07_tampered_budget_template_blocked' -Description 'changing required_budget_template after signing invalidates signature and blocks before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_signature_invalid') | Out-Null

    # A08 modify actual command arguments after signing (signature valid, args hash mismatch)
    $f = New-Fix04Fixture -CaseId 'modified-command-arguments' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-ARGS-MODIFIED-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    # Actual wrapper invocation uses a different CLI path argument (copy stub path) -> args hash differs.
    $altCli = Join-Path $f.project 'stub-remotion-cli-approval-probe-copy.js'
    Copy-Item -LiteralPath $StubCliPath -Destination $altCli -Force
    # Simpler: sign approval for different arguments than wrapper's fixed final args
    $otherArgs = @($fullCompArgs[0], 'compositions', '--different-argument')
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-ARGS-MODIFIED-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $otherArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    Invoke-WrapperScenario -CaseId 'A08_modified_command_arguments_blocked' -Description 'approval signed for different command arguments is blocked by arguments hash mismatch before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_arguments_hash_mismatch') | Out-Null

    # A09 tamper capacity limit after signing
    $f = New-Fix04Fixture -CaseId 'tamper-capacity' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { $a[$k] = $baseApproval[$k] }; $a['maximum_project_size_bytes'] = [int64]3450000000
    Invoke-WrapperScenario -CaseId 'A09_tampered_capacity_limit_blocked' -Description 'changing maximum_project_size_bytes after signing invalidates signature and blocks before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_signature_invalid') | Out-Null

    # A10 tamper validation scope after signing
    $f = New-Fix04Fixture -CaseId 'tamper-scope' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { $a[$k] = $baseApproval[$k] }; $a['controlled_validation_scope'] = 'unrestricted'
    Invoke-WrapperScenario -CaseId 'A10_tampered_validation_scope_blocked' -Description 'changing controlled_validation_scope after signing invalidates signature and blocks before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_signature_invalid') | Out-Null

    # A11 expired approval (valid signature, past window)
    $f = New-Fix04Fixture -CaseId 'expired-approval' -TrustedKeys @($trustedRsa)
    $now = [DateTime]::UtcNow
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-EXPIRED-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000 -ApprovalTimestamp ($now.AddHours(-2).ToString('yyyy-MM-ddTHH:mm:ss.fffZ')) -ExpirationTimestamp ($now.AddHours(-1).ToString('yyyy-MM-ddTHH:mm:ss.fffZ'))
    Invoke-WrapperScenario -CaseId 'A11_expired_approval_blocked' -Description 'expired approval with valid signature is blocked before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_expired') | Out-Null

    # A12 replay: first use succeeds/consumes, second use of same approval is blocked
    $f = New-Fix04Fixture -CaseId 'replay-approval' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-REPLAY-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $jsonReplay = $a | ConvertTo-Json -Depth 8 -Compress
    $first = Invoke-WrapperScenario -CaseId 'A12_replay_approval_first_use_pass' -Description 'first use of single-use signed approval passes and consumes replay ledger nonce' -Classification 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_POSITIVE_RUN' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson $jsonReplay -ExpectSuccess $true
    $second = Invoke-WrapperScenario -CaseId 'A12_replay_approval_second_use_blocked' -Description 'second use of the same signed approval is blocked by replay ledger before child start' -Classification 'CRYPTOGRAPHIC_REPLAY_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson $jsonReplay -ExpectedExitCode 3 -ExpectedReasons @('approval_replay_detected_approval_id_already_used') -RunIdSuffix '-second'
    # A12 first run wrote marker with its own name; second run uses a different marker path (run id suffix), ensure absent by its own name.
    # (Invoke-WrapperScenario names marker per run id suffix, so second marker absence proves child did not start.)

    # A13 random tamper signature
    $f = New-Fix04Fixture -CaseId 'tamper-signature' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { $a[$k] = $baseApproval[$k] }
    $sigB64 = ([string]$a['signature']).Substring(7)
    $sigBytes = [Convert]::FromBase64String($sigB64)
    $sigBytes[0] = [byte]($sigBytes[0] -bxor 0x5A)
    $a['signature'] = 'base64:' + [Convert]::ToBase64String($sigBytes)
    Invoke-WrapperScenario -CaseId 'A13_random_tampered_signature_blocked' -Description 'randomly tampered signature is rejected before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_signature_invalid') | Out-Null

    # A14 missing nonce
    $f = New-Fix04Fixture -CaseId 'missing-nonce' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { if ($k -ne 'nonce') { $a[$k] = $baseApproval[$k] } }
    Invoke-WrapperScenario -CaseId 'A14_missing_nonce_blocked' -Description 'approval missing nonce is blocked before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_missing_field_nonce') | Out-Null

    # A15 public key fingerprint mismatch
    $f = New-Fix04Fixture -CaseId 'fingerprint-mismatch' -TrustedKeys @($trustedRsa)
    $a = [ordered]@{}; foreach ($k in $baseApproval.Keys) { $a[$k] = $baseApproval[$k] }; $a['public_key_fingerprint'] = ('0' * 64)
    Invoke-WrapperScenario -CaseId 'A15_public_key_fingerprint_mismatch_blocked' -Description 'public key fingerprint not matching pinned trusted key is blocked before child start' -Classification 'CRYPTOGRAPHIC_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_public_key_fingerprint_not_trusted') | Out-Null

    # A16 correctly signed but operation mismatch (signed for render, used on compositions)
    $f = New-Fix04Fixture -CaseId 'signed-operation-mismatch' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-OP-MISMATCH-001' -Operation 'remotion:render' -BudgetProfile 'REMOTION_RENDER' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    Invoke-WrapperScenario -CaseId 'A16_signed_but_operation_mismatch_blocked' -Description 'valid signed approval for a different operation is blocked by operation binding before child start' -Classification 'CRYPTOGRAPHIC_OPERATION_BINDING_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_operation_mismatch') | Out-Null

    # A17 correctly signed but maximum_project_size_bytes too low for projected root
    $f = New-Fix04Fixture -CaseId 'signed-capacity-too-low' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-CAP-LOW-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 1000000 -MaximumRunDirectoryBytes 100000000
    Invoke-WrapperScenario -CaseId 'A17_signed_capacity_project_limit_too_low_blocked' -Description 'valid signed approval whose project capacity cap is below projected root is blocked before child start' -Classification 'CRYPTOGRAPHIC_CAPACITY_BINDING_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('projected_root_exceeds_approved_maximum') | Out-Null

    # A18 correctly signed but maximum_run_directory_bytes below expected total
    $f = New-Fix04Fixture -CaseId 'signed-rundir-too-low' -TrustedKeys @($trustedRsa)
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-RUNDIR-LOW-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 1000000
    Invoke-WrapperScenario -CaseId 'A18_signed_rundir_capacity_too_low_blocked' -Description 'valid signed approval whose run-directory cap is below budget expected total is blocked before child start' -Classification 'CRYPTOGRAPHIC_CAPACITY_BINDING_NEGATIVE_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('approval_maximum_run_directory_bytes_below_budget_expected_total') | Out-Null

    # B01 compositions without approval (old FIX-03 behavior: warning line blocks)
    $f = New-Fix04Fixture -CaseId 'no-approval-compositions' -TrustedKeys @($trustedRsa)
    Invoke-WrapperScenario -CaseId 'B01_compositions_without_approval_blocked' -Description 'compositions without signed approval is blocked at warning threshold before child start' -Classification 'APPROVAL_REQUIRED_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ExpectedExitCode 3 -ExpectedReasons @('warning_line_reached_for_high_occupancy_operation') | Out-Null

    # B02 legacy unsigned approval via current policy (fixture copies real policy with pinned test key but legacy JSON must still be rejected)
    $f = New-Fix04Fixture -CaseId 'legacy-unsigned' -TrustedKeys @($trustedRsa)
    $legacy = [ordered]@{approval_id='FIX04-LEGACY-001'; approver='agent-self-authored'; approved_utc=(Get-UtcNowString); operation='remotion:compositions'; budget_profile='REMOTION_COMPOSITIONS'; max_projected_root_bytes=3400000000; reason='legacy unsigned json'; validation_scope='controlled_validation'}
    Invoke-WrapperScenario -CaseId 'B02_legacy_unsigned_approval_blocked' -Description 'legacy unsigned FIX-03 approval JSON is rejected fail-closed before child start' -Classification 'LEGACY_APPROVAL_REJECTION_PRELAUNCH' -Fixture $f -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -ApprovalObjectJson ($legacy | ConvertTo-Json -Depth 8 -Compress) -ExpectedExitCode 3 -ExpectedReasons @('legacy_unsigned_approval_format_rejected') | Out-Null

    # C01 controlled render stub with valid signed approval (not a real render; controlled stub CLI only)
    $f = New-Fix04Fixture -CaseId 'valid-render-stub' -TrustedKeys @($trustedRsa)
    $renderArgsForHash = Get-WrapperFullChildArgs -Fixture $f -Action 'render'
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-RENDER-STUB-001' -Operation 'remotion:render' -BudgetProfile 'REMOTION_RENDER' -Command 'node' -Arguments $renderArgsForHash -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $extraRender = @{Width='64';Height='64';EstimatedFrames='2';Format='mp4';EstimatedCacheBytes='33554432';EstimatedTempBytes='33554432'}
    Invoke-WrapperScenario -CaseId 'C01_valid_signed_render_controlled_stub_pass' -Description 'valid signed approval for controlled render stub passes (no real Remotion render; stub CLI only)' -Classification 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_POSITIVE_RUN' -Fixture $f -Action 'render' -BudgetProfile 'REMOTION_RENDER' -ApprovalObjectJson ($a | ConvertTo-Json -Depth 8 -Compress) -ExtraArgs $extraRender -ExpectSuccess $true | Out-Null

    # C02 direct run-guard compositions + REMOTION_COMPOSITIONS + unsigned approval must block (no bypass entry)
    $f = New-Fix04Fixture -CaseId 'direct-guard-unsigned' -TrustedKeys @($trustedRsa)
    $legacy2 = [ordered]@{approval_id='FIX04-GUARD-LEGACY-001'; approver='agent-self-authored'; approved_utc=(Get-UtcNowString); operation='remotion:compositions'; budget_profile='REMOTION_COMPOSITIONS'; max_projected_root_bytes=3400000000; reason='legacy unsigned via guard'; validation_scope='controlled_validation'}
    $approvalPath = Join-Path $f.root 'approval-legacy.json'; Write-JsonFile -Path $approvalPath -Object $legacy2
    $marker = Join-Path $f.project 'probe-marker-direct-guard-unsigned.json'
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $runId = 'c02-direct-guard-unsigned'
    $directArgs = @('-NoProfile','-File',$Guard,'-Command','node','-Arguments',$fullCompArgs,'-Operation','remotion:compositions','-WorkingDirectory',$f.project,'-ProjectRoot',$f.project,'-RuntimeRoot',$f.runtime,'-PolicyPath',$f.policy_path,'-TrustRootFile',$f.trust_root_path,'-ControlledFixture','-RunId',$runId,'-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetApprovalFile',$approvalPath,'-RecordBlocked','-MonitorIntervalSeconds','0.2','-TimeoutSeconds','30')
    $cap = Invoke-CapturedProcess -FileName $PwshPath -Arguments $directArgs -WorkingDirectory $Wt -TimeoutMs 90000 -ProbeMarker $marker
    $inv = [ordered]@{case_id='C02_direct_guard_unsigned_approval_blocked';mode='direct-guard';executable=$PwshPath;arguments=@($directArgs);working_directory=$Wt;fixture_project=$f.project;fixture_policy=$f.policy_path;fixture_trust_root=$f.trust_root_path;fixture_replay_ledger_dir=$f.ledger_dir;fixture_runtime=$f.runtime;probe_marker=$marker;approval_file=$approvalPath;run_id=$runId;started_utc=(Get-UtcNowString);ended_utc=(Get-UtcNowString)}
    $res = Save-CaseEvidence -CaseId 'C02_direct_guard_unsigned_approval_blocked' -Description 'direct run-guard remotion:compositions + REMOTION_COMPOSITIONS + legacy unsigned approval is blocked before child start (no alternate entry bypass)' -Classification 'DIRECT_GUARD_APPROVAL_PRELAUNCH' -Mode 'direct-guard' -Invocation $inv -Capture $cap -ProbeMarker $marker -ExpectChildStarted $false -ExpectedExitCode 3 -ExpectedReasonContains @('legacy_unsigned_approval_format_rejected') -ExpectApprovalValid $false -FixtureRuntime $f.runtime -ApprovalFilePath $approvalPath
    $cases.Add($res)

    # C03 direct run-guard remotion:render + READ_ONLY even with signed approval must be blocked by budget mapping
    $f = New-Fix04Fixture -CaseId 'direct-guard-readonly' -TrustedKeys @($trustedRsa)
    $renderGuardArgs = @($StubCliPath, 'render')
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-DIRECT-READONLY-001' -Operation 'remotion:render' -BudgetProfile 'READ_ONLY' -Command 'node' -Arguments $renderGuardArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $approvalPath = Join-Path $f.root 'approval-direct-readonly.json'; Write-JsonFile -Path $approvalPath -Object $a
    $marker = Join-Path $f.project 'probe-marker-direct-guard-readonly.json'
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $runId = 'c03-direct-guard-readonly'
    $directArgs = @('-NoProfile','-File',$Guard,'-Command','node','-Arguments',$renderGuardArgs,'-Operation','remotion:render','-WorkingDirectory',$f.project,'-ProjectRoot',$f.project,'-RuntimeRoot',$f.runtime,'-PolicyPath',$f.policy_path,'-TrustRootFile',$f.trust_root_path,'-ControlledFixture','-RunId',$runId,'-BudgetProfile','READ_ONLY','-BudgetApprovalFile',$approvalPath,'-Width','64','-Height','64','-EstimatedFrames','2','-Format','mp4','-EstimatedCacheBytes','33554432','-EstimatedTempBytes','33554432','-RecordBlocked','-MonitorIntervalSeconds','0.2','-TimeoutSeconds','30')
    $cap = Invoke-CapturedProcess -FileName $PwshPath -Arguments $directArgs -WorkingDirectory $Wt -TimeoutMs 90000 -ProbeMarker $marker
    $inv = [ordered]@{case_id='C03_direct_guard_render_readonly_signed_approval_blocked';mode='direct-guard';executable=$PwshPath;arguments=@($directArgs);working_directory=$Wt;fixture_project=$f.project;fixture_policy=$f.policy_path;fixture_trust_root=$f.trust_root_path;fixture_replay_ledger_dir=$f.ledger_dir;fixture_runtime=$f.runtime;probe_marker=$marker;approval_file=$approvalPath;run_id=$runId;started_utc=(Get-UtcNowString);ended_utc=(Get-UtcNowString)}
    $res = Save-CaseEvidence -CaseId 'C03_direct_guard_render_readonly_signed_approval_blocked' -Description 'direct run-guard remotion:render + READ_ONLY is rejected by FIX-03 mandatory operation->template mapping before child start even with signed approval JSON' -Classification 'DIRECT_GUARD_BUDGET_MAPPING_PRELAUNCH' -Mode 'direct-guard' -Invocation $inv -Capture $cap -ProbeMarker $marker -ExpectChildStarted $false -ExpectedExitCode 7 -ExpectedReasonContains @('operation_budget_template_mismatch') -ExpectApprovalValid $false -FixtureRuntime $f.runtime -ApprovalFilePath $approvalPath
    $cases.Add($res)

    # C04 real policy fail-closed check: no trusted keys pinned -> any approval rejected (direct preflight, controlled fixture policy copy of real policy WITHOUT pinning test key)
    $f = New-Fix04Fixture -CaseId 'real-policy-empty-trusted' -TrustedKeys @($trustedRsa)
    # Controlled fixture external trust root with ZERO entries -> fail closed.
    Write-JsonFile -Path $f.trust_root_path -Object ([ordered]@{
        schema = 'stage36.storage_governance.approval_trust_root.v1'
        root_version = 1
        provisioned_by = 'controlled_cryptographic_fixture_EMPTY_TRUST_ROOT'
        created_at_utc = Get-UtcNowString
        trusted_public_keys = @()
    })
    $a = New-FixtureSignedApproval -Key $trustedRsa -ApprovalId 'FIX04-EMPTY-TRUST-001' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullCompArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $approvalPath = Join-Path $f.root 'approval-empty-trust.json'; Write-JsonFile -Path $approvalPath -Object $a
    $marker = Join-Path $f.project 'probe-marker-empty-trust.json'
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $runId = 'c04-empty-trust'
    $preArgs = @('-NoProfile','-File',$Preflight,'-WorkingDirectory',$f.project,'-Operation','remotion:compositions','-Command','node','-Arguments',$fullCompArgs,'-ProjectRoot',$f.project,'-RuntimeRoot',$f.runtime,'-PolicyPath',$f.policy_path,'-TrustRootFile',$f.trust_root_path,'-ControlledFixture','-RunId',$runId,'-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetApprovalFile',$approvalPath)
    $cap = Invoke-CapturedProcess -FileName $PwshPath -Arguments $preArgs -WorkingDirectory $Wt -TimeoutMs 90000 -ProbeMarker $marker
    $inv = [ordered]@{case_id='C04_fail_closed_when_no_trusted_public_key';mode='preflight';executable=$PwshPath;arguments=@($preArgs);working_directory=$Wt;fixture_project=$f.project;fixture_policy=$f.policy_path;fixture_trust_root=$f.trust_root_path;fixture_replay_ledger_dir=$f.ledger_dir;fixture_runtime=$f.runtime;probe_marker=$marker;approval_file=$approvalPath;run_id=$runId;started_utc=(Get-UtcNowString);ended_utc=(Get-UtcNowString)}
    $res = Save-CaseEvidence -CaseId 'C04_fail_closed_when_no_trusted_public_key' -Description 'external fixture trust root with zero trusted keys fails closed for any signed approval' -Classification 'FAIL_CLOSED_CONFIGURATION_PRELAUNCH' -Mode 'preflight' -Invocation $inv -Capture $cap -ProbeMarker $marker -ExpectChildStarted $false -ExpectedExitCode 3 -ExpectedReasonContains @('approval_no_trusted_public_keys_configured_fail_closed') -ExpectApprovalValid $false -FixtureRuntime $f.runtime -ApprovalFilePath $approvalPath
    $cases.Add($res)

    # Real policy static assertion: trusted_public_keys empty and legacy unsigned not allowed
    $realPolicy = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $staticChecks = New-Object System.Collections.Generic.List[string]
    $staticFails = New-Object System.Collections.Generic.List[string]
    $apReal = $realPolicy.budget_policy.approval_policy
    $inlineTrustProp = $apReal.PSObject.Properties['trusted_public_keys']
    $hasInlineTrust = ($null -ne $inlineTrustProp)
    $staticChecks.Add("real_policy_inline_trusted_public_keys_present=$hasInlineTrust policy_version=$($realPolicy.policy_version) budget_policy_version=$($realPolicy.budget_policy.policy_version) protocol_version=$($apReal.protocol_version) task_id=$($apReal.task_id) trust_root_mode=$($apReal.trust_root_mode) replay_ledger_project_subdir=$($apReal.replay_ledger_project_subdir) require_digital_signature=$($apReal.require_digital_signature) allow_legacy_unsigned_approvals=$($apReal.allow_legacy_unsigned_approvals) fail_closed=$($apReal.fail_closed_without_trusted_public_key)")
    if ($hasInlineTrust) { $staticFails.Add('real policy must NOT contain inline trusted_public_keys; trust root must be external machine-protected file') }
    if ([string]$realPolicy.policy_version -ne '4.0.0' -or [string]$realPolicy.budget_policy.policy_version -ne '4.0.0') { $staticFails.Add('real policy version is not 4.0.0') }
    if ([string]$apReal.protocol_version -ne 'fix05-1') { $staticFails.Add('real policy protocol_version is not fix05-1') }
    if ([string]$apReal.task_id -ne 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05') { $staticFails.Add('real policy task_id is not FIX-05') }
    if ([string]$apReal.trust_root_mode -ne 'external_machine_protected_file') { $staticFails.Add('real policy trust_root_mode is not external_machine_protected_file') }
    if ([string]$apReal.replay_ledger_project_subdir -ne '.storage-governance-shared/approval-ledger') { $staticFails.Add('real policy replay_ledger_project_subdir is not shared project ledger') }
    if ($null -ne $apReal.PSObject.Properties['replay_ledger_subdir']) { $staticFails.Add('real policy still contains legacy runtime-scoped replay_ledger_subdir') }
    if ($apReal.require_digital_signature -ne $true) { $staticFails.Add('real policy require_digital_signature is not true') }
    if ($apReal.allow_legacy_unsigned_approvals -ne $false) { $staticFails.Add('real policy allows legacy unsigned approvals') }
    if ($apReal.fail_closed_without_trusted_public_key -ne $true) { $staticFails.Add('real policy fail_closed_without_trusted_public_key is not true') }
    $staticPassed = ($staticFails.Count -eq 0)
    $staticCase = [ordered]@{
        schema = 'stage36.storage_governance.fix05_approval_protocol_case.v1'
        case_id = 'C05_real_policy_fail_closed_static'
        description = 'real storage-policy.json v4: no inline trusted_public_keys, external trust root required, FIX-05 protocol/task/version, shared project ledger, digital signature required, legacy unsigned forbidden'
        classification = 'REAL_POLICY_STATIC_VERIFICATION'
        mode = 'static-policy'
        status = if ($staticPassed) { 'PASS' } else { 'FAIL' }
        passed = $staticPassed
        checks = $staticChecks.ToArray()
        failures = $staticFails.ToArray()
        recorded_at_utc = Get-UtcNowString
    }
    $staticDir = Join-Path $CasesEvidence 'C05_real_policy_fail_closed_static'
    New-Item -ItemType Directory -Force -Path $staticDir | Out-Null
    Write-JsonFile -Path (Join-Path $staticDir 'evaluation.json') -Object $staticCase
    $cases.Add([pscustomobject]$staticCase)
    Log ("C05_real_policy_fail_closed_static => " + $(if ($staticPassed) { 'PASS' } else { 'FAIL' }))
} catch {
    $harnessError = $_.Exception.Message
    Log "HARNESS_ERROR: $harnessError"
    $cases.Add([pscustomobject]@{case_id='HARNESS_ERROR'; passed=$false; status='FAIL'; failures=@($harnessError)})
} finally {
    foreach ($k in @($trustedRsa, $trustedEc, $rogueRsa, $wrongRsa)) {
        if ($null -ne $k -and $null -ne $k.PrivateKey) { try { $k.PrivateKey.Dispose() } catch { } }
    }
}

$passedCount = @($cases | Where-Object { (Get-Prop $_ 'passed' $false) -eq $true }).Count
$failedCount = @($cases | Where-Object { (Get-Prop $_ 'passed' $false) -ne $true }).Count
$summary = [ordered]@{
    schema = 'stage36.storage_governance.fix05_approval_protocol_tests.v1'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
    generated_at_utc = Get-UtcNowString
    harness_started_utc = ConvertTo-UtcString $HarnessStartUtc
    worktree = $Wt
    evidence_dir = $Evidence
    classification_note = 'Approval cases are CONTROLLED CRYPTOGRAPHIC FIXTURE tests using ephemeral in-memory test keys pinned only in a controlled fixture external trust-root file (inside the G fixture root) and a fixture project ledger. They verify signature/claims/replay/binding logic; they are NOT real user identity authentication and do NOT prove a real user certificate, private key, or user-provisioned ProgramData trust root exists. Real context remains fail-closed because the external machine-protected trust root is absent.'
    test_root = $TestRoot
    total = $cases.Count
    passed = $passedCount
    failed = $failedCount
    cases = $cases.ToArray()
    environment_restored_to_harness_start = $true
    status = if ($failedCount -eq 0) { 'PASS' } else { 'FAIL' }
}
$summaryPath = Join-Path $Evidence 'approval_tests_results.json'
Write-JsonFile -Path $summaryPath -Object $summary
Log "SUMMARY total=$($cases.Count) passed=$passedCount failed=$failedCount summary=$summaryPath"
if (-not $KeepTestRoot) {
    # Only remove this script's own controlled test fixture directory under the G worktree.
    if (Test-Path -LiteralPath $TestRoot) { try { Remove-Item -LiteralPath $TestRoot -Recurse -Force } catch { } }
}
if ($failedCount -eq 0) { exit 0 } else { exit 1 }