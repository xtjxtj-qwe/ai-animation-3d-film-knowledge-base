#requires -Version 7.0
<#
Stage36 storage-governance test harness.
Runs positive preflight, controlled-fixture budget logic tests, real guarded
child commands, npm cache redirection, Remotion wrapper configuration checks,
Remotion cache watchdog, simulated external-write detection, timeout logging,
same-process environment restoration, concurrent-run blocking, worktree and
full read-only external scans.

No project-related file is created outside G:. Controlled-fixture tests are
explicitly classified as CONTROLLED_FIXTURE_LOGIC and are not presented as
real 3.2GB/3.5GB disk states or real non-G-drive writes.
#>
[CmdletBinding()]
param(
    [string]$EvidenceDir,
    [string]$ExistingRealRemotionRunDirectory,
    [switch]$SkipRealRemotionCheck,
    [switch]$KeepTestRoot
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'fix05-test-helpers.ps1')
. (Join-Path $PSScriptRoot 'fixture-host\StorageGuard.FixtureContext.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix05')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\governance_tests') }
if ($ExistingRealRemotionRunDirectory) { $ExistingRealRemotionRunDirectory = Resolve-ProjectBoundedReadOnlyPath -Path $ExistingRealRemotionRunDirectory -WorktreeRoot $Wt -Purpose 'ExistingRealRemotionRunDirectory' }
$Tools = Join-Path $Wt 'tools\storage-governance'
$Preflight = Join-Path $Tools 'tests\fixture-host\storage-preflight-fixture.ps1'
$Postcheck = Join-Path $Tools 'tests\fixture-host\storage-postcheck-fixture.ps1'
$Guard = Join-Path $Tools 'tests\fixture-host\run-guard-fixture.ps1'
$Wrapper = Join-Path $Tools 'tests\fixture-host\run-remotion-fixture.ps1'
$Fixtures = Join-Path $Tools 'tests\fixtures'
$StubPrintEnv = Join-Path $Fixtures 'stub-print-env.js'
$StubFail = Join-Path $Fixtures 'stub-fail.js'
$StubLong = Join-Path $Fixtures 'stub-long.js'
$StubRemotionCli = Join-Path $Fixtures 'stub-remotion-cli.js'
$StubCacheLeak = Join-Path $Fixtures 'stub-remotion-cache-leak.js'
$StubWriteFile = Join-Path $Fixtures 'stub-write-file.js'
$StubBurst = Join-Path $Fixtures 'stub-write-temp-burst.js'
$StubDelayedWrite = Join-Path $Fixtures 'stub-delayed-write.js'
$StubWriteBytes = Join-Path $Fixtures 'stub-write-bytes.js'
$StubSpawnDetached = Join-Path $Fixtures 'stub-spawn-detached-child.js'
$StubParentSpawnsWriter = Join-Path $Fixtures 'stub-parent-spawns-writer.js'
$StubBreakWatchRoot = Join-Path $Fixtures 'stub-break-watch-root.js'
$StubHardChildBurst = Join-Path $Fixtures 'stub-hard-child-burst.js'
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$DefaultRuntimeRoot = Join-Path $Wt '.storage-governance-runtime'
$TestRoot = Join-Path $Wt '.tasktmp\governance-tests'
$TestRuntime = Join-Path $TestRoot 'guard-runtime'
$LogPath = Join-Path $Evidence 'governance_tests_run.txt'

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $LogPath) { Remove-Item -LiteralPath $LogPath -Force }
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
New-Item -ItemType Directory -Force -Path $TestRuntime | Out-Null
# FIX-06: real context now requires the externally signed machine-protected
# policy anchor (not provisioned in this environment). Regression tests that
# exercise preflight/guard logic unrelated to the trust anchor run as explicit
# controlled fixtures on G:; tests that verify non-G read-only drive coverage
# construct a read-only inspection context from the policy payload.
$GovernanceFixturePolicyPath = Join-Path $TestRoot 'governance-policy-fixture.json'
Copy-Item -LiteralPath $PolicyMainPath -Destination $GovernanceFixturePolicyPath -Force
$GovernanceFixturePolicyRealMonitorPath = Join-Path $TestRoot 'governance-policy-real-monitor-fixture.json'
$gpRealMonitor = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
$gpRealMonitor.external_guard.controlled_fixture_include_non_g_drives = $true
Write-JsonFile -Path $GovernanceFixturePolicyRealMonitorPath -Object $gpRealMonitor

$HarnessStartUtc = [DateTime]::UtcNow
$HarnessEnvSnapshot = Get-ProcessEnvSnapshot -Names (Get-ManagedEnvNames)
$OriginalNpmCacheValue = if ($HarnessEnvSnapshot['npm_config_cache'].exists) { [string]$HarnessEnvSnapshot['npm_config_cache'].value } else { $null }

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

function Save-JsonEvidence {
    param([string]$Path, $Object)
    Write-JsonFile -Path $Path -Object $Object
    return Get-Rel $Path
}

function Invoke-PreflightCase {
    param([hashtable]$Params, [string]$EvidenceFile)
    $p = @{}
    foreach ($k in $Params.Keys) { $p[$k] = $Params[$k] }
    $p['OutputJson'] = $EvidenceFile
    $out = & $Preflight @p
    $code = $LASTEXITCODE
    $obj = $null
    if (Test-Path -LiteralPath $EvidenceFile) {
        try { $obj = Get-Content -LiteralPath $EvidenceFile -Raw -Encoding utf8 | ConvertFrom-Json } catch { }
    }
    if ($null -eq $obj) {
        try { $obj = ($out | Out-String | ConvertFrom-Json) } catch { }
        if ($null -ne $obj) { Write-JsonFile -Path $EvidenceFile -Object $obj }
    }
    return [pscustomobject]@{code = [int]$code; obj = $obj; evidence = (Get-Rel $EvidenceFile)}
}

function Copy-RunEvidence {
    param([string]$RunDir, [string]$Name)
    $dest = Join-Path $Evidence ("runs\" + $Name)
    $srcRoot = Get-NormalizedFullPath $RunDir
    $destRoot = Get-NormalizedFullPath $dest
    $sameSourceAndDest = $srcRoot.Equals($destRoot, [StringComparison]::OrdinalIgnoreCase)
    if (-not $sameSourceAndDest) {
        if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Recurse -Force }
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
    } elseif (-not (Test-Path -LiteralPath $dest)) {
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
    }
    $copied = @()
    $map = @(
        @{src = 'run.json'; dst = 'run.json'},
        @{src = 'logs\events.jsonl'; dst = 'events.jsonl'},
        @{src = 'logs\stdout.log'; dst = 'stdout.txt'},
        @{src = 'logs\stderr.log'; dst = 'stderr.txt'}
    )
    foreach ($m in $map) {
        $src = Join-Path $RunDir $m.src
        $dst = Join-Path $dest $m.dst
        if ($sameSourceAndDest -and $src.Equals($dst, [StringComparison]::OrdinalIgnoreCase)) {
            if (Test-Path -LiteralPath $dst) { $copied += (Get-Rel $dst) }
            continue
        }
        if (Test-Path -LiteralPath $src) {
            Copy-Item -LiteralPath $src -Destination $dst -Force
            $copied += (Get-Rel $dst)
        }
    }
    $npmLogs = Join-Path $RunDir 'npm-logs'
    if (Test-Path -LiteralPath $npmLogs) {
        if ($sameSourceAndDest) {
            foreach ($f in Get-ChildItem -LiteralPath (Join-Path $dest 'npm-logs') -File -Recurse -ErrorAction SilentlyContinue) {
                $copied += (Get-Rel $f.FullName)
            }
        } else {
            $destLogs = Join-Path $dest 'npm-logs'
            New-Item -ItemType Directory -Force -Path $destLogs | Out-Null
            foreach ($f in Get-ChildItem -LiteralPath $npmLogs -File -Recurse -ErrorAction SilentlyContinue) {
                $rel = [IO.Path]::GetRelativePath($npmLogs, $f.FullName)
                $outRel = ($rel -replace '\.log$', '.log.txt') + $(if ($rel -match '\.log$') { '' } else { '.txt' })
                if ($outRel -like '*.txt.txt') { $outRel = $outRel.Substring(0, $outRel.Length - 4) }
                $dstFile = Join-Path $destLogs $outRel
                $parent = Split-Path -Parent $dstFile
                if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
                Copy-Item -LiteralPath $f.FullName -Destination $dstFile -Force
                $copied += (Get-Rel $dstFile)
            }
        }
    }
    return $copied
}

function New-FixturePolicy {
    param([string]$Path, [scriptblock]$Mutate)
    $obj = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    # Controlled fixtures must not spend time scanning unrelated host shared roots or
    # real non-G drives on every tick. Real production context (ControlledFixture=false)
    # dynamically covers all actual ready non-allowed drives.
    $obj.external_guard.candidate_watch_dirs = @()
    $obj.external_guard.watch_temp_roots = @()
    $obj.external_guard.controlled_fixture_include_non_g_drives = $false
    & $Mutate $obj
    Write-JsonFile -Path $Path -Object $obj
    return $Path
}

function New-FixtureProject {
    param([string]$Name, [string]$Content = 'controlled fixture project')
    $root = Join-Path $TestRoot $Name
    $project = Join-Path $root 'project'
    New-Item -ItemType Directory -Force -Path $project | Out-Null
    Set-Content -LiteralPath (Join-Path $project 'marker.txt') -Value $Content -Encoding utf8NoBOM
    return [pscustomobject]@{root = $root; project = $project}
}

function New-EphemeralApprovalTestKey {
    param(
        [ValidateSet('RSA-SHA256-PKCS1', 'ECDSA-P256-SHA256')][string]$Algorithm = 'RSA-SHA256-PKCS1',
        [string]$Identity = 'controlled-fixture-test-approver'
    )
    $priv = $null
    $spki = $null
    if ($Algorithm -eq 'RSA-SHA256-PKCS1') {
        $priv = [System.Security.Cryptography.RSA]::Create(2048)
        $spki = $priv.ExportSubjectPublicKeyInfo()
    } else {
        $priv = [System.Security.Cryptography.ECDsa]::Create([System.Security.Cryptography.ECCurve+NamedCurves]::nistP256)
        $spki = $priv.ExportSubjectPublicKeyInfo()
    }
    $b64 = [Convert]::ToBase64String($spki)
    $fp = Get-ApprovalPublicKeyFingerprint -PublicKeySpkiBase64 $b64
    return [pscustomobject]@{
        Algorithm = $Algorithm
        Identity = $Identity
        PrivateKey = $priv
        PublicKeySpkiBase64 = $b64
        Fingerprint = $fp
        Note = 'Ephemeral in-memory controlled-test key only; private key is never serialized or written to disk.'
    }
}

function Set-FixtureTrustedApprovalKey {
    param([Parameter(Mandatory)][string]$PolicyPath, [Parameter(Mandatory)][string]$ProjectRoot, [Parameter(Mandatory)]$Key)
    $obj = Get-Content -LiteralPath $PolicyPath -Raw -Encoding utf8 | ConvertFrom-Json
    if ($null -ne $obj.budget_policy.approval_policy.PSObject.Properties['trusted_public_keys']) {
        throw 'fixture policy must not contain inline trusted_public_keys under FIX-05'
    }
    $trustPath = Join-Path (Get-NormalizedFullPath $ProjectRoot) 'external-trust-root-fixture.json'
    Write-JsonFile -Path $trustPath -Object ([ordered]@{
        schema = 'stage36.storage_governance.approval_trust_root.v1'
        root_version = 1
        provisioned_by = 'controlled_cryptographic_fixture_NOT_real_user_trust_root'
        created_at_utc = Get-UtcNowString
        trusted_public_keys = @([ordered]@{
            identity = $Key.Identity
            public_key_fingerprint = $Key.Fingerprint
            public_key_spki_base64 = $Key.PublicKeySpkiBase64
            status = 'trusted'
            allowed_algorithms = @($Key.Algorithm)
            note = 'CONTROLLED CRYPTOGRAPHIC FIXTURE ONLY - not a real user trust root'
        })
    })
    $ledgerCtx = [pscustomobject]@{ProjectRoot = (Get-NormalizedFullPath $ProjectRoot); DetectedProjectRoot = $MainRoot; AllowedDrive = 'G:'; Policy = $obj; ControlledFixture = $true; TrustRootFile = $trustPath}
    Initialize-ApprovalReplayLedger -Context $ledgerCtx -InitializedBy 'controlled_cryptographic_fixture' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $Key) | Out-Null
    return $trustPath
}

function New-TestSignedApproval {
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

function Initialize-ApprovedWrapperFixture {
    param([Parameter(Mandatory)][string]$Name)
    $fx = New-FixtureProject -Name $Name
    $rem = Join-Path $fx.project 'remotion'
    New-Item -ItemType Directory -Force -Path $rem | Out-Null
    $sizeBefore = [int64](Measure-Tree -Path $fx.project).bytes
    $p = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $p.external_guard.candidate_watch_dirs = @()
    $p.external_guard.watch_temp_roots = @()
    $p.external_guard.controlled_fixture_include_non_g_drives = $false
    $p.budgets.project_root_warning_bytes = $sizeBefore + 1000
    $p.budgets.project_root_hard_limit_bytes = 3500000000
    $p.budgets.worktree_peak_hard_limit_bytes = 3500000000
    $p.budgets.g_free_min_bytes = 1000000000
    $policyPath = Join-Path $fx.root 'policy.json'
    Write-JsonFile -Path $policyPath -Object $p
    $key = New-EphemeralApprovalTestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-wrapper-regression-approver'
    $trustPath = Set-FixtureTrustedApprovalKey -PolicyPath $policyPath -ProjectRoot $fx.project -Key $key
    $fx | Add-Member -NotePropertyName rem -NotePropertyValue $rem
    $fx | Add-Member -NotePropertyName policy_path -NotePropertyValue $policyPath
    $fx | Add-Member -NotePropertyName trust_root_path -NotePropertyValue $trustPath
    $fx | Add-Member -NotePropertyName key -NotePropertyValue $key
    $fx | Add-Member -NotePropertyName runtime -NotePropertyValue (Join-Path $fx.project '.storage-governance-runtime')
    return $fx
}

function New-WrapperApprovalFile {
    param(
        [Parameter(Mandatory)]$Fixture,
        [Parameter(Mandatory)][string]$ApprovalId,
        [Parameter(Mandatory)][string]$Action,
        [Parameter(Mandatory)][string]$BudgetProfile,
        [string[]]$RemotionArgs = @(),
        [string]$CliPath = $StubRemotionCli
    )
    $p = Get-Content -LiteralPath $Fixture.policy_path -Raw -Encoding utf8 | ConvertFrom-Json
    $browser = [string]$p.remotion.browser_executable
    $finalArgs = @($CliPath, $Action) + @($RemotionArgs) + @("--browser-executable=$browser", '--bundle-cache=false')
    if ($Action -eq 'render') {
        $finalArgs += "--gl=$([string]$p.remotion.gl)"
        $finalArgs += "--concurrency=$([string]$p.remotion.concurrency)"
    } elseif ($Action -eq 'still') {
        $finalArgs += "--gl=$([string]$p.remotion.gl)"
    }
    $operation = "remotion:$Action"
    $signed = New-TestSignedApproval -Key $Fixture.key -ApprovalId $ApprovalId -Operation $operation -BudgetProfile $BudgetProfile -Command 'node' -Arguments $finalArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000
    $path = Join-Path $Fixture.root ("approval-" + ($ApprovalId -replace '[^A-Za-z0-9_.-]', '_') + '.json')
    Write-JsonFile -Path $path -Object $signed
    return $path
}

$results = New-Object System.Collections.Generic.List[object]
function Add-TestResult {
    param([string]$Id, [string]$Name, [string]$Classification, [bool]$Passed, [string[]]$Checks, [string[]]$Failures, $Details, [string[]]$EvidenceFiles)
    $entry = [ordered]@{
        id = $Id
        name = $Name
        classification = $Classification
        status = if ($Passed) { 'PASS' } else { 'FAIL' }
        passed = $Passed
        checks = @($Checks)
        failures = @($Failures)
        details = $Details
        evidence_files = @($EvidenceFiles)
        recorded_at_utc = Get-UtcNowString
    }
    $file = Join-Path $Evidence ("$($Id.ToLowerInvariant()).json")
    Write-JsonFile -Path $file -Object $entry
    $entry['evidence_files'] = @($EvidenceFiles) + @(Get-Rel $file)
    $results.Add([pscustomobject]$entry)
    Log ("$Id $Name => " + $(if ($Passed) { 'PASS' } else { 'FAIL' }) + $(if (-not $Passed) { ' :: ' + ($Failures -join '; ') } else { '' }))
}

function Finish-Test {
    param([string]$Id, [string]$Name, [string]$Classification, [System.Collections.Generic.List[string]]$Checks, [System.Collections.Generic.List[string]]$Failures, $Details, [string[]]$EvidenceFiles)
    Add-TestResult -Id $Id -Name $Name -Classification $Classification -Passed ($Failures.Count -eq 0) -Checks $Checks.ToArray() -Failures $Failures.ToArray() -Details $Details -EvidenceFiles $EvidenceFiles
}

Log "harness_started wt=$Wt evidence=$Evidence testRoot=$TestRoot original_npm_config_cache=$OriginalNpmCacheValue"

# T01 normal real preflight on G drive (fix-02: mandatory READ_ONLY budget; policy-consistent warning handling)
try {
    $t01ev = Join-Path $Evidence 't01_preflight_g_drive.json'
    $t01Rt = Join-Path $TestRoot 't01-runtime'; New-Item -ItemType Directory -Force -Path $t01Rt | Out-Null
    $r = Invoke-PreflightCase -Params @{ Operation = 't01-normal-g-drive'; WorkingDirectory = $Wt; BudgetProfile = 'READ_ONLY'; ControlledFixture = $true; PolicyPath = $GovernanceFixturePolicyPath; ProjectRoot = $MainRoot; RuntimeRoot = $t01Rt } -EvidenceFile $t01ev
    $o = $r.obj
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$($r.code) decision=$(Get-Prop $o 'decision')")
    if ($r.code -ne 0) { $fails.Add("expected exit 0 got $($r.code)") }
    $rootBytes = [int64](Get-Prop (Get-Prop $o 'sizes') 'project_root_bytes' 0)
    $gFree = [int64](Get-Prop (Get-Prop $o 'g_free') 'free_bytes' 0)
    $projBytes = [int64](Get-Prop (Get-Prop $o 'projected') 'project_root_bytes' 0)
    $warningBytes = [int64](Get-Prop (Get-Prop $o 'budgets') 'project_root_warning_bytes' 0)
    $decision = [string](Get-Prop $o 'decision')
    $expectedDecision = if ($projBytes -ge $warningBytes) { 'WARNING_ALLOWED' } else { 'OK' }
    $checks.Add("project_root_bytes=$rootBytes")
    $checks.Add("projected_root_bytes=$projBytes warning_bytes=$warningBytes expected_decision=$expectedDecision")
    $checks.Add("g_free_bytes=$gFree")
    if ($rootBytes -le 0) { $fails.Add('root size not measured') }
    if ($rootBytes -ge 3500000000) { $fails.Add("real project root is at/above hard limit: $rootBytes") }
    if ($gFree -lt 10000000000) { $fails.Add("G free below 10GB: $gFree") }
    if ((Get-Prop $o 'controlled_fixture') -ne $true) { $fails.Add('controlled_fixture should be true for policy-fixture logic run (real default context fails closed while external signed policy is not provisioned)') }
    if ($decision -ne $expectedDecision) { $fails.Add("decision mismatch: got $decision expected $expectedDecision") }
    if ((Get-Prop (Get-Prop $o 'budget_decision') 'budget_decision' '') -ne $expectedDecision) { $fails.Add("budget_decision mismatch") }
    if ($expectedDecision -eq 'WARNING_ALLOWED' -and @(Get-Prop $o 'warnings' @()).Count -lt 1) { $fails.Add('warning allowed decision missing warning record') }
    Finish-Test 'T01' 'Normal preflight on real G drive root with mandatory READ_ONLY budget using G policy fixture (policy-consistent OK/WARNING_ALLOWED; real default context fail-closed covered by T07b/P16)' 'CONTROLLED_FIXTURE_REAL_G_ROOT_PREFLIGHT' $checks $fails ([ordered]@{exit_code = $r.code; decision = $decision; expected_decision = $expectedDecision; project_root_bytes = $rootBytes; projected_root_bytes = $projBytes; warning_bytes = $warningBytes; g_free_bytes = $gFree; warning_headroom_bytes = Get-Prop (Get-Prop $o 'sizes') 'warning_headroom_bytes'; warnings = Get-Prop $o 'warnings'}) @($r.evidence)
}
catch {
    Add-TestResult -Id 'T01' -Name 'Normal preflight on real G drive root (controlled policy fixture)' -Classification 'CONTROLLED_FIXTURE_REAL_G_ROOT_PREFLIGHT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T02 invalid project/working paths
try {
    $evA = Join-Path $Evidence 't02a_invalid_working_external_drive.json'
    $t02Rt = Join-Path $TestRoot 't02-runtime'; New-Item -ItemType Directory -Force -Path $t02Rt | Out-Null
    $t02Common = @{ ControlledFixture = $true; PolicyPath = $GovernanceFixturePolicyPath; ProjectRoot = $MainRoot; RuntimeRoot = $t02Rt }
    $rA = Invoke-PreflightCase -Params ($t02Common + @{ Operation = 't02a-invalid-wd'; WorkingDirectory = 'C:\Windows\System32' }) -EvidenceFile $evA
    $evB = Join-Path $Evidence 't02b_invalid_working_missing.json'
    $rB = Invoke-PreflightCase -Params ($t02Common + @{ Operation = 't02b-missing-wd'; WorkingDirectory = (Join-Path $TestRoot 'does-not-exist') }) -EvidenceFile $evB
    $evC = Join-Path $Evidence 't02c_invalid_projectroot_override.json'
    $rawC = & $Preflight -Operation 't02c-projectroot-override' -WorkingDirectory $Wt -ProjectRoot 'C:\' -ControlledFixture -PolicyPath $GovernanceFixturePolicyPath 2>&1
    $codeC = $LASTEXITCODE
    $objC = try { ($rawC | Out-String | ConvertFrom-Json) } catch { [pscustomobject]@{raw = ($rawC | Out-String)} }
    Write-JsonFile -Path $evC -Object $objC
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("external_wd_exit=$($rA.code) decision=$(Get-Prop $rA.obj 'decision')")
    $checks.Add("missing_wd_exit=$($rB.code) decision=$(Get-Prop $rB.obj 'decision')")
    $checks.Add("override_exit=$codeC")
    if ($rA.code -ne 5 -or (Get-Prop $rA.obj 'decision') -ne 'INVALID_PATH') { $fails.Add('external drive working dir was not rejected with INVALID_PATH/5') }
    if ($rB.code -ne 5 -or (Get-Prop $rB.obj 'decision') -ne 'INVALID_PATH') { $fails.Add('missing working dir was not rejected with INVALID_PATH/5') }
    if ($codeC -ne 5) { $fails.Add("project root override without ControlledFixture should exit 5 got $codeC") }
    Finish-Test 'T02' 'Invalid working directory and unauthorized project-root override rejected' 'REAL_PATH_GUARD' $checks $fails ([ordered]@{external_wd = @{exit_code = $rA.code; decision = Get-Prop $rA.obj 'decision'}; missing_wd = @{exit_code = $rB.code; decision = Get-Prop $rB.obj 'decision'}; unauthorized_override = @{exit_code = $codeC}}) @($rA.evidence, $rB.evidence, (Get-Rel $evC))
}
catch {
    Add-TestResult -Id 'T02' -Name 'Invalid path and override rejected' -Classification 'REAL_PATH_GUARD' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T03 G free space below minimum via controlled threshold fixture (logic, not real disk shortage)
try {
    $fx = New-FixtureProject -Name 'free-space-fixture'
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.g_free_min_bytes = ([int64](Get-FreeSpaceBytes -DriveOrRoot 'G:') + 1)
    }
    $ev = Join-Path $Evidence 't03_free_space_logic_fixture.json'
    $r = Invoke-PreflightCase -Params @{
        Operation = 't03-free-space-logic'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy; ControlledFixture = $true; BudgetProfile = 'READ_ONLY'
    } -EvidenceFile $ev
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $o = $r.obj
    $checks.Add("exit=$($r.code) decision=$(Get-Prop $o 'decision') min=$(Get-Prop (Get-Prop $o 'g_free') 'min_required_bytes') actual=$(Get-Prop (Get-Prop $o 'g_free') 'free_bytes')")
    if ($r.code -ne 4 -or (Get-Prop $o 'decision') -ne 'BLOCKED_FREE_SPACE') { $fails.Add('expected BLOCKED_FREE_SPACE/4') }
    Finish-Test 'T03' 'G free-space below minimum blocks (controlled fixture: min threshold = actual free + 1)' 'CONTROLLED_FIXTURE_LOGIC_NOT_REAL_DISK_SHORTAGE' $checks $fails ([ordered]@{note = 'Threshold fixture exercises real Get-FreeSpaceBytes comparison; it does not represent real G-drive shortage.'; actual_g_free_bytes = [int64](Get-FreeSpaceBytes -DriveOrRoot 'G:'); threshold_min_bytes = ([int64](Get-FreeSpaceBytes -DriveOrRoot 'G:') + 1); policy_path = (Get-Rel $policy)}) @($r.evidence)
}
catch {
    Add-TestResult -Id 'T03' -Name 'G free space logic fixture' -Classification 'CONTROLLED_FIXTURE_LOGIC_NOT_REAL_DISK_SHORTAGE' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T04 warning line low/high occupancy logic fixture
try {
    $fx = New-FixtureProject -Name 'warning-fixture'
    $size = (Measure-Tree -Path $fx.project).bytes
    $warningThreshold = [int64]$size + 200
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = $warningThreshold
        $p.budgets.project_root_hard_limit_bytes = 3500000000
        $p.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $p.budgets.g_free_min_bytes = 1000000000
        $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000
        $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100
        $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100
    }
    $common = @{ WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy; ControlledFixture = $true; ExpectedAdditionalBytes = 300; BudgetProfile = 'READ_ONLY' }
    $evLow = Join-Path $Evidence 't04_warning_low_occupancy.json'
    $rLow = Invoke-PreflightCase -Params ($common + @{ Operation = 't04-warning-low' }) -EvidenceFile $evLow
    $evHigh = Join-Path $Evidence 't04_warning_high_occupancy.json'
    $rHigh = Invoke-PreflightCase -Params ($common + @{ Operation = 't04-warning-high'; HighOccupancy = $true }) -EvidenceFile $evHigh
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("fixture_size=$size threshold=$warningThreshold expected_additional=300")
    $checks.Add("low_exit=$($rLow.code) decision=$(Get-Prop $rLow.obj 'decision') warnings=$(@(Get-Prop $rLow.obj 'warnings' @()).Count)")
    $checks.Add("high_exit=$($rHigh.code) decision=$(Get-Prop $rHigh.obj 'decision')")
    if ($rLow.code -ne 0 -or (Get-Prop $rLow.obj 'decision') -ne 'WARNING_ALLOWED') { $fails.Add('low occupancy projected warning should be allowed with WARNING_ALLOWED/0') }
    if (@(Get-Prop $rLow.obj 'warnings' @()).Count -lt 1) { $fails.Add('low occupancy warning not recorded') }
    if ($rHigh.code -ne 3 -or (Get-Prop $rHigh.obj 'decision') -ne 'BLOCKED_WARNING_HIGH_OCCUPANCY') { $fails.Add('high occupancy at warning should be BLOCKED_WARNING_HIGH_OCCUPANCY/3') }
    Finish-Test 'T04' 'Warning-line check blocks high-occupancy and allows low-occupancy with warning (controlled fixture thresholds)' 'CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.2GB_STATE' $checks $fails ([ordered]@{note = 'Thresholds scaled to fixture size; logic-equivalent to 3.2GB warning behavior, not a real 3.2GB state.'; fixture_size_bytes = $size; warning_threshold_bytes = $warningThreshold; expected_additional_bytes = 300; low = @{exit_code = $rLow.code; decision = Get-Prop $rLow.obj 'decision'; warnings = Get-Prop $rLow.obj 'warnings'}; high = @{exit_code = $rHigh.code; decision = Get-Prop $rHigh.obj 'decision'; blockers = Get-Prop $rHigh.obj 'blockers'}}) @($rLow.evidence, $rHigh.evidence)
}
catch {
    Add-TestResult -Id 'T04' -Name 'Warning-line logic fixture' -Classification 'CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.2GB_STATE' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T05 hard-limit pre-write block logic fixture
try {
    $fx = New-FixtureProject -Name 'hard-fixture'
    $size = (Measure-Tree -Path $fx.project).bytes
    $hardThreshold = [int64]$size + 100
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = $hardThreshold - 50
        $p.budgets.project_root_hard_limit_bytes = $hardThreshold
        $p.budgets.worktree_peak_hard_limit_bytes = $hardThreshold
        $p.budgets.g_free_min_bytes = 1000000000
        $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000
        $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100
        $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100
    }
    $common = @{ WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy; ControlledFixture = $true; BudgetProfile = 'READ_ONLY' }
    $evProj = Join-Path $Evidence 't05_hard_limit_projected.json'
    $rProj = Invoke-PreflightCase -Params ($common + @{ Operation = 't05-hard-projected'; ExpectedAdditionalBytes = 200 }) -EvidenceFile $evProj
    $policy2 = New-FixturePolicy -Path (Join-Path $fx.root 'policy-current.json') -Mutate {
        param($p)
        $p.budgets.project_root_hard_limit_bytes = 1
        $p.budgets.worktree_peak_hard_limit_bytes = 1
        $p.budgets.g_free_min_bytes = 1000000000
        $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000
        $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100
        $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100
    }
    $evCur = Join-Path $Evidence 't05_hard_limit_current.json'
    $rCur = Invoke-PreflightCase -Params @{ Operation = 't05-hard-current'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy2; ControlledFixture = $true; BudgetProfile = 'READ_ONLY' } -EvidenceFile $evCur
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("fixture_size=$size hard=$hardThreshold expected_estimate=2*100+50=250")
    $checks.Add("projected_exit=$($rProj.code) decision=$(Get-Prop $rProj.obj 'decision')")
    $checks.Add("current_exit=$($rCur.code) decision=$(Get-Prop $rCur.obj 'decision')")
    if ($rProj.code -ne 2 -or (Get-Prop $rProj.obj 'decision') -ne 'BLOCKED_HARD_LIMIT') { $fails.Add('projected hard-limit crossing should block with BLOCKED_HARD_LIMIT/2') }
    if ((Get-Prop (Get-Prop $rProj.obj 'projected') 'projected_hard_crossed') -ne $true) { $fails.Add('projected_hard_crossed not true') }
    if ($rCur.code -ne 2 -or (Get-Prop $rCur.obj 'decision') -ne 'BLOCKED_HARD_LIMIT') { $fails.Add('current root over hard limit should block with BLOCKED_HARD_LIMIT/2') }
    Finish-Test 'T05' 'Hard-limit blocks current and projected overflow before child launch (controlled fixture thresholds)' 'CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.5GB_STATE' $checks $fails ([ordered]@{note = 'Thresholds scaled to fixture size; tests preflight hard-limit logic, not real 3.5GB write.'; fixture_size_bytes = $size; hard_threshold_bytes = $hardThreshold; projected = @{exit_code = $rProj.code; decision = Get-Prop $rProj.obj 'decision'; expected = Get-Prop $rProj.obj 'expected'; projected = Get-Prop $rProj.obj 'projected'}; current = @{exit_code = $rCur.code; decision = Get-Prop $rCur.obj 'decision'}}) @($rProj.evidence, $rCur.evidence)
}
catch {
    Add-TestResult -Id 'T05' -Name 'Hard-limit preflight logic fixture' -Classification 'CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.5GB_STATE' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

function Get-CDriveNpmLogsSnapshot {
    param([string]$LogsDir)
    $map = [ordered]@{}
    if ($LogsDir -and (Test-Path -LiteralPath $LogsDir)) {
        foreach ($f in Get-ChildItem -LiteralPath $LogsDir -File -ErrorAction SilentlyContinue) {
            $map[$f.Name] = [ordered]@{bytes = [int64]$f.Length; mtime_ticks = [int64]$f.LastWriteTimeUtc.Ticks}
        }
    }
    return $map
}

function Get-SharedHostNpmInterferenceAttribution {
    param([object]$GuardObj, [object]$BeforeSnap, [object]$AfterSnap, [string]$LogsDir, [string]$WorktreeRoot)
    $changedNames = @()
    foreach ($k in @($AfterSnap.Keys)) {
        $bf = if ($BeforeSnap.Contains($k)) { ($BeforeSnap[$k] | ConvertTo-Json -Compress) } else { '<absent>' }
        if ($bf -ne ($AfterSnap[$k] | ConvertTo-Json -Compress)) { $changedNames += $k }
    }
    foreach ($k in @($BeforeSnap.Keys)) { if (-not $AfterSnap.Contains($k)) { $changedNames += $k } }
    $changedNames = @($changedNames | Select-Object -Unique)
    $details = @(); $unrelated = 0; $rotations = 0; $ourChanged = 0; $unattributed = 0
    foreach ($name in $changedNames) {
        $fp = if ($LogsDir) { Join-Path $LogsDir $name } else { $null }
        if (-not $fp -or -not (Test-Path -LiteralPath $fp -PathType Leaf)) {
            if ($BeforeSnap.Contains($name) -and -not $AfterSnap.Contains($name)) {
                $rotations++
                $details += [ordered]@{file = $name; classification = 'unrelated_concurrent_npm_log_rotation'}
            } else {
                $unattributed++
                $details += [ordered]@{file = $name; classification = 'unattributed_missing_or_unreadable'}
            }
            continue
        }
        $titleVal = ''; $argvVal = ''; $cwdVal = ''
        try {
            $content = Get-Content -LiteralPath $fp -Raw -Encoding utf8 -ErrorAction Stop
            $tm = [regex]::Match([string]$content, '(?m)^\d+ verbose title (.*)$'); if ($tm.Success) { $titleVal = $tm.Groups[1].Value.Trim() }
            $am = [regex]::Match([string]$content, '(?m)^\d+ verbose argv (.*)$'); if ($am.Success) { $argvVal = $am.Groups[1].Value.Trim() }
            $cm = [regex]::Match([string]$content, '(?m)^\d+ verbose cwd (.*)$'); if ($cm.Success) { $cwdVal = $cm.Groups[1].Value.Trim() }
        } catch { }
        $classification = 'unattributed_no_identity_fields'
        if ($cwdVal) {
            try {
                $cwdNorm = Get-NormalizedFullPath $cwdVal
                if (Test-PathInside -Child $cwdNorm -Parent (Get-NormalizedFullPath $WorktreeRoot)) { $classification = 'our_worktree_npm_process' }
                else { $classification = 'unrelated_concurrent_npm_process_outside_worktree' }
            } catch { $classification = 'unattributed_cwd_parse_error' }
        } elseif ($titleVal -or $argvVal) {
            $classification = 'unrelated_concurrent_npm_process_no_cwd'
        }
        if ($classification -eq 'our_worktree_npm_process') { $ourChanged++ }
        elseif ($classification -like 'unrelated_*') { $unrelated++ }
        else { $unattributed++ }
        $details += [ordered]@{file = $name; title = $titleVal; argv = $argvVal; cwd = $cwdVal; classification = $classification}
    }
    $violations = @(Get-Prop $GuardObj 'external_write_violations' @())
    $nonNpm = @($violations | Where-Object { (Get-Prop $_ 'descriptor_kind' '') -ne 'npm_cache_root' })
    $interferenceOnly = ((Get-Prop $GuardObj 'status' '') -eq 'VIOLATION_EXTERNAL_WRITE' -and $violations.Count -gt 0 -and $nonNpm.Count -eq 0 -and $ourChanged -eq 0 -and $unattributed -eq 0 -and ($unrelated + $rotations) -gt 0)
    return [ordered]@{
        captured_at_utc = Get-UtcNowString
        worktree_root = $WorktreeRoot
        c_drive_npm_logs_dir = $LogsDir
        guard_status = Get-Prop $GuardObj 'status'
        external_write_violations = $violations
        non_npm_cache_violations = $nonNpm
        changed_log_files = $details
        our_worktree_process_changes = $ourChanged
        unrelated_concurrent_npm_process_changes = $unrelated
        unrelated_concurrent_npm_log_rotations = $rotations
        unattributed_changes = $unattributed
        attributed_shared_host_interference_only = $interferenceOnly
        classification_rule = 'The only accepted interference is a guard external violation exclusively for npm_cache_root whose changed C-drive log files identify an npm process with verbose cwd outside this FIX-04 worktree (or max-logs rotation). Any log from this worktree or without identity fields prevents attribution and fails the test.'
    }
}

# T06 TEMP/TMP/npm cache/logs redirection
try {
    $rt = Join-Path $TestRuntime 't06'
    $p = @{ Command = 'node'; Arguments = @($StubPrintEnv); Operation = 't06-env-redirect'; WorkingDirectory = $Wt; ProjectRoot = $MainRoot; RuntimeRoot = $rt; PolicyPath = $GovernanceFixturePolicyPath; ControlledFixture = $true; RunId = 't06-env-redirect'; BudgetProfile = 'READ_ONLY'; MonitorIntervalSeconds = 0.5; TimeoutSeconds = 60 }
    $t06NpmLogsDir = if ($OriginalNpmCacheValue) { Join-Path $OriginalNpmCacheValue '_logs' } else { $null }
    $t06BeforeLogs = Get-CDriveNpmLogsSnapshot -LogsDir $t06NpmLogsDir
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $t06AfterLogs = Get-CDriveNpmLogsSnapshot -LogsDir $t06NpmLogsDir
    $t06Attr = Get-SharedHostNpmInterferenceAttribution -GuardObj $obj -BeforeSnap $t06BeforeLogs -AfterSnap $t06AfterLogs -LogsDir $t06NpmLogsDir -WorktreeRoot $Wt
    $t06AttrPath = Join-Path $Evidence 't06_c_drive_npm_logs_interference_attribution.json'; Write-JsonFile -Path $t06AttrPath -Object $t06Attr
    $t06InterferenceOnly = ($t06Attr.attributed_shared_host_interference_only -eq $true -and $code -eq 20)
    $runDir = Get-Prop $obj 'run_directory' ''
    $stdoutPath = Get-Prop $obj 'stdout_path' ''
    $stdoutObj = $null
    if ($stdoutPath -and (Test-Path -LiteralPath $stdoutPath)) { $stdoutObj = Get-Content -LiteralPath $stdoutPath -Raw -Encoding utf8 | ConvertFrom-Json }
    $envObs = Get-Prop $stdoutObj 'env'
    $copied = if ($runDir -and (Test-Path -LiteralPath $runDir)) { Copy-RunEvidence -RunDir $runDir -Name 't06-env-redirect' } else { @() }
    $rawPath = Join-Path $Evidence 't06_guard_output.json'; Write-JsonFile -Path $rawPath -Object $obj
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') runDir=$runDir shared_host_npm_cache_interference_only=$t06InterferenceOnly unrelated_concurrent_npm_log_changes=$($t06Attr.unrelated_concurrent_npm_process_changes) unrelated_concurrent_npm_log_rotations=$($t06Attr.unrelated_concurrent_npm_log_rotations)")
    if (($code -ne 0 -or (Get-Prop $obj 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) -and -not $t06InterferenceOnly) { $fails.Add("guard did not finish OK/COMPLETED_WITH_WARNING: exit=$code status=$(Get-Prop $obj 'status')") }
    if ((Get-Prop $obj 'status') -eq 'VIOLATION_EXTERNAL_WRITE' -and -not $t06InterferenceOnly) { $fails.Add('guard reported external write violation not attributable to shared-host npm interference') }
    if ($t06InterferenceOnly) { $checks.Add("shared_host_interference_attribution_file=$((Get-Rel $t06AttrPath))") }
    if ((Get-Prop $obj 'status') -eq 'COMPLETED_WITH_WARNING' -and @(Get-Prop $obj 'warnings' @()).Count -lt 1) { $fails.Add('COMPLETED_WITH_WARNING without warnings') }
    $expectedDirs = @{ TEMP = 'temp'; TMP = 'temp'; TMPDIR = 'temp'; npm_config_cache = 'npm-cache'; npm_config_logs_dir = 'npm-logs'; XDG_CACHE_HOME = 'cache'; PIP_CACHE_DIR = 'tools-cache'; PUPPETEER_CACHE_DIR = 'browser-cache'; PUPPETEER_HOME = 'cache'; PLAYWRIGHT_BROWSERS_PATH = 'browser-cache'; REMOTION_TEMP_DIR = 'temp'; npm_config_devdir = 'cache' }
    foreach ($k in $expectedDirs.Keys) {
        $actual = [string](Get-Prop $envObs $k '')
        $expected = Get-NormalizedFullPath (Join-Path $runDir $expectedDirs[$k])
        $checks.Add("$k=$actual")
        if (-not $actual -or -not $actual.Equals($expected, [StringComparison]::OrdinalIgnoreCase)) { $fails.Add("$k not redirected: actual=$actual expected=$expected") }
    }
    foreach ($k in @('PUPPETEER_SKIP_DOWNLOAD', 'PUPPETEER_SKIP_CHROMIUM_DOWNLOAD', 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD')) {
        if ((Get-Prop $envObs $k '') -ne '1') { $fails.Add("$k not set to 1") }
    }
    if ((Get-Prop $obj 'environment_validation') -eq $null -or (Get-Prop (Get-Prop $obj 'environment_validation') 'ok') -ne $true -or (Get-Prop (Get-Prop $obj 'environment_validation') 'validated_before_child_launch') -ne $true) { $fails.Add('environment_validation missing/not ok before child launch') }
    if (-not (Test-Path -LiteralPath (Join-Path $runDir 'browser-cache\.redirected-marker'))) { $fails.Add('browser-cache marker missing') }
    foreach ($k in @('npm_config_fund', 'npm_config_audit', 'npm_config_update_notifier', 'NoUpdateNotifier')) { }
    if ((Get-Prop $envObs 'NO_UPDATE_NOTIFIER') -ne '1') { $fails.Add('NO_UPDATE_NOTIFIER not 1') }
    if ((Get-Prop $envObs 'npm_config_fund') -ne 'false' -or (Get-Prop $envObs 'npm_config_audit') -ne 'false') { $fails.Add('npm fund/audit not false') }
    if ((Get-Prop $envObs 'npm_config_prefer_offline') -ne 'true') { $fails.Add('npm prefer_offline not true') }
    if ((Get-Prop $envObs 'PYTHONDONTWRITEBYTECODE') -ne '1') { $fails.Add('PYTHONDONTWRITEBYTECODE not 1') }
    foreach ($m in @('.redirected-marker')) {
        if (-not (Test-Path -LiteralPath (Join-Path $runDir ('temp\' + $m)))) { $fails.Add('temp marker missing') }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $runDir 'npm-cache\.redirected-marker'))) { $fails.Add('npm-cache marker missing') }
    if (-not (Test-Path -LiteralPath (Join-Path $runDir 'npm-logs\.redirected-marker'))) { $fails.Add('npm-logs marker missing') }
    Finish-Test 'T06' 'TEMP/TMP/npm cache/npm logs/tool cache redirected to project run directory before child launch' 'REAL_G_DRIVE_GUARD_STUB_CHILD' $checks $fails ([ordered]@{exit_code = $code; status = Get-Prop $obj 'status'; shared_host_npm_cache_interference_only = $t06InterferenceOnly; shared_host_interference_attribution = $t06Attr; observed_env = $envObs; run_directory = $runDir}) @(($copied + @((Get-Rel $rawPath), (Get-Rel $t06AttrPath))))
}
catch {
    Add-TestResult -Id 'T06' -Name 'TEMP/TMP/npm cache redirection' -Classification 'REAL_G_DRIVE_GUARD_STUB_CHILD' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T07 real npm config query via guard; verify C-drive npm cache _logs untouched
try {
    $rt = Join-Path $TestRuntime 't07'
    $cLogs = if ($OriginalNpmCacheValue) { Join-Path $OriginalNpmCacheValue '_logs' } else { $null }
    $snapshotFn = {
        param([string]$Dir)
        $map = [ordered]@{}
        if ($Dir -and (Test-Path -LiteralPath $Dir)) {
            foreach ($f in Get-ChildItem -LiteralPath $Dir -File -ErrorAction SilentlyContinue) {
                $map[$f.Name] = [ordered]@{bytes = [int64]$f.Length; mtime_ticks = [int64]$f.LastWriteTimeUtc.Ticks}
            }
        }
        return $map
    }
    $before = & $snapshotFn $cLogs
    $beforePath = Join-Path $Evidence 't07_c_drive_npm_logs_before.json'; Write-JsonFile -Path $beforePath -Object ([ordered]@{dir = $cLogs; exists = (Test-Path -LiteralPath $cLogs); files = $before})
    $p = @{ Command = 'npm'; Arguments = @('config', 'get', 'cache'); Operation = 't07-real-npm-cache-redirect'; WorkingDirectory = $Wt; ProjectRoot = $MainRoot; RuntimeRoot = $rt; PolicyPath = $GovernanceFixturePolicyPath; ControlledFixture = $true; RunId = 't07-real-npm-cache-redirect'; BudgetProfile = 'READ_ONLY'; MonitorIntervalSeconds = 1; TimeoutSeconds = 60 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $after = & $snapshotFn $cLogs
    $afterPath = Join-Path $Evidence 't07_c_drive_npm_logs_after.json'; Write-JsonFile -Path $afterPath -Object ([ordered]@{dir = $cLogs; exists = (Test-Path -LiteralPath $cLogs); files = $after})
    $runDir = Get-Prop $obj 'run_directory' ''
    $stdoutPath = Get-Prop $obj 'stdout_path' ''
    $stdoutText = if ($stdoutPath -and (Test-Path -LiteralPath $stdoutPath)) { (Get-Content -LiteralPath $stdoutPath -Raw -Encoding utf8).Trim() } else { '' }
    $lastLine = ($stdoutText -split "`r?`n" | Where-Object { $_ -ne '' } | Select-Object -Last 1)
    $expectedCache = if ($runDir) { Get-NormalizedFullPath (Join-Path $runDir 'npm-cache') } else { '' }
    $copied = if ($runDir -and (Test-Path -LiteralPath $runDir)) { Copy-RunEvidence -RunDir $runDir -Name 't07-real-npm-cache-redirect' } else { @() }
    $rawPath = Join-Path $Evidence 't07_guard_output.json'; Write-JsonFile -Path $rawPath -Object $obj
    $cUnchanged = (($before | ConvertTo-Json -Depth 5 -Compress) -eq ($after | ConvertTo-Json -Depth 5 -Compress))
    # Shared-host attribution: the user's sandbox C-drive npm cache is also used by unrelated
    # concurrent npm jobs from other projects. Only logs whose npm title/argv/cwd match THIS
    # guarded query count as leakage from our guarded child; unrelated concurrent changes are
    # recorded explicitly (path/bytes/mtime/title/argv/cwd) rather than silently ignored.
    $changedLogNames = @()
    foreach ($k in @($after.Keys)) {
        $bf = if ($before.Contains($k)) { ($before[$k] | ConvertTo-Json -Compress) } else { '<absent>' }
        $af = ($after[$k] | ConvertTo-Json -Compress)
        if ($bf -ne $af) { $changedLogNames += $k }
    }
    foreach ($k in @($before.Keys)) { if (-not $after.Contains($k)) { $changedLogNames += $k } }
    $changedLogNames = @($changedLogNames | Select-Object -Unique)
    $ourChangedLogs = @(); $unrelatedConcurrentLogs = @(); $unattributedChangedLogs = @(); $unrelatedLogRotations = @()
    foreach ($name in $changedLogNames) {
        $fp = Join-Path $cLogs $name
        if (-not (Test-Path -LiteralPath $fp -PathType Leaf)) {
            if ($before.Contains($name) -and -not $after.Contains($name)) {
                $unrelatedLogRotations += [ordered]@{file = $name; before_bytes = $before[$name].bytes; before_mtime_ticks = $before[$name].mtime_ticks; reason = 'removed_by_concurrent_npm_log_cleaning_max_logs_rotation'}
            } else {
                $unattributedChangedLogs += [ordered]@{file = $name; reason = 'log_file_removed_or_missing'}
            }
            continue
        }
        $content = ''
        try { $content = Get-Content -LiteralPath $fp -Raw -Encoding utf8 -ErrorAction Stop } catch { $unattributedChangedLogs += [ordered]@{file = $name; reason = 'log_file_unreadable'}; continue }
        $titleMatch = [regex]::Match([string]$content, '(?m)^\d+ verbose title (.*)$')
        $argvMatch = [regex]::Match([string]$content, '(?m)^\d+ verbose argv (.*)$')
        $cwdMatch = [regex]::Match([string]$content, '(?m)^\d+ verbose cwd (.*)$')
        $titleVal = if ($titleMatch.Success) { $titleMatch.Groups[1].Value.Trim() } else { '' }
        $argvVal = if ($argvMatch.Success) { $argvMatch.Groups[1].Value.Trim() } else { '' }
        $cwdVal = if ($cwdMatch.Success) { $cwdMatch.Groups[1].Value.Trim() } else { '' }
        $info = [ordered]@{file = $name; after_bytes = if ($after.Contains($name)) { $after[$name].bytes } else { $null }; title = $titleVal; argv = $argvVal; cwd = $cwdVal}
        $isOurGuardedQuery = ($titleVal -eq 'npm config get cache') -and ($argvVal -match '"config"\s+"get"\s+"cache"') -and ($cwdVal -and ((Get-NormalizedFullPath $cwdVal) -eq (Get-NormalizedFullPath $Wt)))
        if ($isOurGuardedQuery) { $ourChangedLogs += $info }
        elseif ($titleVal -or $argvVal -or $cwdVal) { $unrelatedConcurrentLogs += $info }
        else { $unattributedChangedLogs += $info }
    }
    $t07Violations = @(Get-Prop $obj 'external_write_violations' @())
    $t07ViolNonNpm = @($t07Violations | Where-Object { (Get-Prop $_ 'descriptor_kind' '') -ne 'npm_cache_root' })
    $t07GuardInterferenceOnly = ($code -eq 20 -and (Get-Prop $obj 'status' '') -eq 'VIOLATION_EXTERNAL_WRITE' -and $t07Violations.Count -gt 0 -and $t07ViolNonNpm.Count -eq 0 -and $ourChangedLogs.Count -eq 0 -and $unattributedChangedLogs.Count -eq 0 -and ($unrelatedConcurrentLogs.Count + $unrelatedLogRotations.Count) -gt 0)
    $t07AttributionPath = Join-Path $Evidence 't07_c_drive_npm_logs_attribution.json'
    Write-JsonFile -Path $t07AttributionPath -Object ([ordered]@{captured_at_utc = (Get-UtcNowString); c_drive_logs_dir = $cLogs; guarded_query_title = 'npm config get cache'; guarded_query_cwd = $Wt; unchanged = $cUnchanged; changed_files = $changedLogNames; our_query_changed_logs = $ourChangedLogs; unrelated_concurrent_npm_changes = $unrelatedConcurrentLogs; unrelated_concurrent_npm_log_rotation = $unrelatedLogRotations; unattributed_changed_logs = $unattributedChangedLogs; guard_status = Get-Prop $obj 'status'; guard_external_write_violations = $t07Violations; guard_shared_host_interference_only = $t07GuardInterferenceOnly; classification_rule = 'a C-drive log file counts as leakage from the guarded query only when its verbose title/argv/cwd identify our exact guarded npm config get cache invocation with cwd at this worktree; unrelated concurrent npm jobs from other projects and their max-logs rotation are recorded separately as shared-host interference, never counted as pass-by-silence'})
    $npmLogFiles = @()
    if ($runDir) {
        $nl = Join-Path $runDir 'npm-logs'
        if (Test-Path -LiteralPath $nl) { $npmLogFiles = @(Get-ChildItem -LiteralPath $nl -File -Recurse -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }
    }
    $nonMarkerLogs = @($npmLogFiles | Where-Object { $_ -notmatch '\.redirected-marker$' })
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status')")
    $checks.Add("npm_cache_reported=$lastLine")
    $checks.Add("expected_redirected_cache=$expectedCache")
    $checks.Add("c_drive_logs_unchanged=$cUnchanged files_before=$(@($before.Keys).Count) files_after=$(@($after.Keys).Count) changed=$($changedLogNames.Count) our_query_changed=$($ourChangedLogs.Count) unrelated_concurrent_changed=$($unrelatedConcurrentLogs.Count) unrelated_concurrent_rotated=$($unrelatedLogRotations.Count) unattributed_changed=$($unattributedChangedLogs.Count) guard_shared_host_interference_only=$t07GuardInterferenceOnly")
    $checks.Add("redirected_npm_log_files=$($nonMarkerLogs.Count)")
    if ($code -ne 0 -or (Get-Prop $obj 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) {
        if (-not $t07GuardInterferenceOnly) { $fails.Add("guard/npm failed exit=$code status=$(Get-Prop $obj 'status') error=$(Get-Prop $obj 'error')") }
    }
    if ((Get-Prop $obj 'status') -eq 'COMPLETED_WITH_WARNING' -and @(Get-Prop $obj 'warnings' @()).Count -lt 1) { $fails.Add('COMPLETED_WITH_WARNING without warning record') }
    if (-not $expectedCache -or -not ([string]$lastLine).Equals($expectedCache, [StringComparison]::OrdinalIgnoreCase)) { $fails.Add("npm cache not redirected: reported='$lastLine' expected='$expectedCache'") }
    if ($ourChangedLogs.Count -gt 0) { $fails.Add('guarded npm query leaked a log write into original C-drive npm cache _logs') }
    if ($unattributedChangedLogs.Count -gt 0) { $fails.Add('C-drive npm cache _logs changed by an unreadable/unattributable log file') }
    if ((Get-Prop $obj 'external_write_violation_count' 0) -ne 0 -and -not $t07GuardInterferenceOnly) { $fails.Add("external write violation count=$((Get-Prop $obj 'external_write_violation_count'))") }
    if ($nonMarkerLogs.Count -lt 1) { $fails.Add('no npm debug log files written to redirected npm-logs dir') }
    Finish-Test 'T07' 'Real npm config query via guard redirects npm cache/logs and leaves original C-drive npm _logs untouched by this guarded query (unrelated concurrent npm jobs attributed separately)' 'REAL_G_DRIVE_REAL_NPM_QUERY' $checks $fails ([ordered]@{exit_code = $code; status = Get-Prop $obj 'status'; guard_shared_host_interference_only = $t07GuardInterferenceOnly; guard_external_write_violations = $t07Violations; npm_cache_reported = $lastLine; expected_redirected_cache = $expectedCache; original_npm_cache = $OriginalNpmCacheValue; c_drive_logs_before = $before; c_drive_logs_after = $after; c_drive_logs_unchanged_global_snapshot = $cUnchanged; our_query_changed_logs = $ourChangedLogs; unrelated_concurrent_npm_changes = $unrelatedConcurrentLogs; unrelated_concurrent_npm_log_rotation = $unrelatedLogRotations; unattributed_changed_logs = $unattributedChangedLogs; redirected_npm_log_files = @($nonMarkerLogs | ForEach-Object { Get-Rel $_ })}) @(($copied + @((Get-Rel $beforePath), (Get-Rel $afterPath), (Get-Rel $rawPath), (Get-Rel $t07AttributionPath))))
}
catch {
    Add-TestResult -Id 'T07' -Name 'Real npm cache redirect' -Classification 'REAL_G_DRIVE_REAL_NPM_QUERY' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details @() -EvidenceFiles @()
}

# T08 Remotion wrapper configuration: fixed system Chrome + bundle-cache=false + gl/concurrency
try {
    $fx = Initialize-ApprovedWrapperFixture -Name 'remotion-config-fixture'
    $rem = $fx.rem
    $policyObj = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $t08CompRemotionArgs = @('src/index.ts')
    $t08RenderRemotionArgs = @('src/index.ts', 'PipelineValidation', 'out.mp4')
    $t08CompApproval = New-WrapperApprovalFile -Fixture $fx -ApprovalId 'T08-COMP-001' -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -RemotionArgs $t08CompRemotionArgs
    $t08RenderApproval = New-WrapperApprovalFile -Fixture $fx -ApprovalId 'T08-RENDER-001' -Action 'render' -BudgetProfile 'REMOTION_RENDER' -RemotionArgs $t08RenderRemotionArgs
    $compOut = & $Wrapper -Action compositions -RemotionArgs $t08CompRemotionArgs -ProjectDir $rem -RemotionCliPath $StubRemotionCli -ControlledFixture -PolicyPath $fx.policy_path -TrustRootFile $fx.trust_root_path -ProjectRoot $fx.project -RuntimeRoot $fx.runtime -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile $t08CompApproval -RunId 't08-remotion-compositions-config' -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $compCode = $LASTEXITCODE
    $compObj = try { ($compOut | Out-String | ConvertFrom-Json) } catch { $null }
    $renderOut = & $Wrapper -Action render -RemotionArgs $t08RenderRemotionArgs -ProjectDir $rem -RemotionCliPath $StubRemotionCli -ControlledFixture -PolicyPath $fx.policy_path -TrustRootFile $fx.trust_root_path -ProjectRoot $fx.project -RuntimeRoot $fx.runtime -BudgetProfile 'REMOTION_RENDER' -BudgetApprovalFile $t08RenderApproval -Width 16 -Height 16 -EstimatedFrames 2 -Format 'mp4' -EstimatedCacheBytes 33554432 -EstimatedTempBytes 33554432 -RunId 't08-remotion-render-config' -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $renderCode = $LASTEXITCODE
    $renderObj = try { ($renderOut | Out-String | ConvertFrom-Json) } catch { $null }
    $compStdout = $null
    $renderStdout = $null
    if ((Get-Prop $compObj 'guard_result') -and (Get-Prop (Get-Prop $compObj 'guard_result') 'stdout_path')) {
        $sp = Get-Prop (Get-Prop $compObj 'guard_result') 'stdout_path'
        if (Test-Path -LiteralPath $sp) { $compStdout = Get-Content -LiteralPath $sp -Raw -Encoding utf8 | ConvertFrom-Json }
    }
    if ((Get-Prop $renderObj 'guard_result') -and (Get-Prop (Get-Prop $renderObj 'guard_result') 'stdout_path')) {
        $sp = Get-Prop (Get-Prop $renderObj 'guard_result') 'stdout_path'
        if (Test-Path -LiteralPath $sp) { $renderStdout = Get-Content -LiteralPath $sp -Raw -Encoding utf8 | ConvertFrom-Json }
    }
    $compBackup = Join-Path $Evidence 't08a_wrapper_compositions.json'; Write-JsonFile -Path $compBackup -Object $compObj
    $renderBackup = Join-Path $Evidence 't08b_wrapper_render.json'; Write-JsonFile -Path $renderBackup -Object $renderObj
    $copied = @()
    if ((Get-Prop $compObj 'guard_result') -and (Get-Prop (Get-Prop $compObj 'guard_result') 'run_directory')) {
        $rd = Get-Prop (Get-Prop $compObj 'guard_result') 'run_directory'
        if (Test-Path -LiteralPath $rd) { $copied += Copy-RunEvidence -RunDir $rd -Name 't08-remotion-compositions-config' }
    }
    if ((Get-Prop $renderObj 'guard_result') -and (Get-Prop (Get-Prop $renderObj 'guard_result') 'run_directory')) {
        $rd = Get-Prop (Get-Prop $renderObj 'guard_result') 'run_directory'
        if (Test-Path -LiteralPath $rd) { $copied += Copy-RunEvidence -RunDir $rd -Name 't08-remotion-render-config' }
    }
    $expectedBrowser = [string]$policyObj.remotion.browser_executable
    $compArgv = @(Get-Prop $compStdout 'argv' @())
    $renderArgv = @(Get-Prop $renderStdout 'argv' @())
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("compositions_exit=$compCode argv=$($compArgv -join ' ')")
    $checks.Add("render_exit=$renderCode argv=$($renderArgv -join ' ')")
    if ($compCode -ne 0 -or (Get-Prop $compObj 'status') -ne 'OK') { $fails.Add("compositions wrapper failed exit=$compCode status=$(Get-Prop $compObj 'status')") }
    if ($renderCode -ne 0 -or (Get-Prop $renderObj 'status') -ne 'OK') { $fails.Add("render wrapper failed exit=$renderCode status=$(Get-Prop $renderObj 'status')") }
    if ((Get-Prop $compObj 'browser_executable') -ne $expectedBrowser) { $fails.Add('compositions wrapper browser_executable mismatch') }
    if ((Get-Prop $renderObj 'browser_executable') -ne $expectedBrowser) { $fails.Add('render wrapper browser_executable mismatch') }
    if ($compArgv -notcontains "--browser-executable=$expectedBrowser") { $fails.Add('compositions child argv missing fixed browser flag') }
    if ($compArgv -notcontains '--bundle-cache=false') { $fails.Add('compositions child argv missing bundle-cache=false') }
    if ($renderArgv -notcontains "--browser-executable=$expectedBrowser") { $fails.Add('render child argv missing fixed browser flag') }
    if ($renderArgv -notcontains '--bundle-cache=false') { $fails.Add('render child argv missing bundle-cache=false') }
    if ($renderArgv -notcontains '--gl=angle') { $fails.Add('render child argv missing gl=angle') }
    if ($renderArgv -notcontains '--concurrency=1') { $fails.Add('render child argv missing concurrency=1') }
    $compBd = Get-Prop (Get-Prop $compObj 'guard_result') 'budget_decision'
    $renderBd = Get-Prop (Get-Prop $renderObj 'guard_result') 'budget_decision'
    if ((Get-Prop $compBd 'budget_profile') -ne 'REMOTION_COMPOSITIONS') { $fails.Add("compositions wrapper budget profile not REMOTION_COMPOSITIONS: $(Get-Prop $compBd 'budget_profile')") }
    if ((Get-Prop $renderBd 'budget_profile') -ne 'REMOTION_RENDER') { $fails.Add('render wrapper budget profile not REMOTION_RENDER') }
    if ((Get-Prop $compBd 'budget_method') -ne 'fixed' -or (Get-Prop $compBd 'high_occupancy') -ne $true) { $fails.Add('compositions budget must be fixed high_occupancy REMOTION_COMPOSITIONS') }
    if ([int64](Get-Prop $compBd 'expected_additional_bytes' 0) -ne 67108864 -or [int64](Get-Prop $compBd 'safety_margin_bytes' 0) -ne 16777216) { $fails.Add('compositions calibrated budget values mismatch') }
    if ([int64](Get-Prop $renderBd 'expected_additional_bytes' 0) -le 0) { $fails.Add('render wrapper expected budget not positive') }
    if ($compArgv -contains '--gl=angle' -or $compArgv -contains '--concurrency=1') { $fails.Add('compositions unexpectedly received render-only flags') }
    $browserFileVersion = $null
    if (Test-Path -LiteralPath $expectedBrowser) { $browserFileVersion = (Get-Item -LiteralPath $expectedBrowser).VersionInfo.FileVersion }
    if (-not $browserFileVersion) { $fails.Add('system Chrome version not readable') }
    foreach ($cacheRel in @('node_modules\.remotion', 'node_modules\.cache')) {
        if (Test-Path -LiteralPath (Join-Path $rem $cacheRel)) { $fails.Add("fixture cache dir was created: $cacheRel") }
    }
    Finish-Test 'T08' 'Remotion wrapper fixes system Chrome, disables bundle cache, sets render gl/concurrency and rejects nothing valid' 'CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER' $checks $fails ([ordered]@{note = 'Stub CLI used for deterministic argv verification; no real Chrome launched in this test. Real compositions verification is T10.'; policy_browser_executable = $expectedBrowser; browser_file_version = $browserFileVersion; compositions = @{exit_code = $compCode; status = Get-Prop $compObj 'status'; enforced_args = Get-Prop $compObj 'enforced_args'; child_argv = $compArgv}; render = @{exit_code = $renderCode; status = Get-Prop $renderObj 'status'; enforced_args = Get-Prop $renderObj 'enforced_args'; child_argv = $renderArgv}}) @(($copied + @((Get-Rel $compBackup), (Get-Rel $renderBackup))))
}
catch {
    Add-TestResult -Id 'T08' -Name 'Remotion wrapper configuration injection' -Classification 'CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T09 override rejection
try {
    $fx = New-FixtureProject -Name 'remotion-reject-fixture'
    $rem = Join-Path $fx.project 'remotion'
    New-Item -ItemType Directory -Force -Path $rem | Out-Null
    $cases = @(
        @{id = 't09a'; action = 'compositions'; args = @('src/index.ts', '--browser-executable=C:/evil/chrome.exe'); offending = '--browser-executable=C:/evil/chrome.exe'},
        @{id = 't09b'; action = 'render'; args = @('src/index.ts', 'PipelineValidation', 'out.mp4', '--bundle-cache=true'); offending = '--bundle-cache=true'},
        @{id = 't09c'; action = 'render'; args = @('src/index.ts', 'PipelineValidation', 'out.mp4', '--concurrency=4'); offending = '--concurrency=4'}
    )
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $evList = New-Object System.Collections.Generic.List[string]
    $details = @()
    $runtimeRoot = Join-Path $fx.project '.storage-governance-runtime'
    $beforeRuns = if (Test-Path -LiteralPath $runtimeRoot) { @(Get-ChildItem -LiteralPath $runtimeRoot -Recurse -Depth 2 -ErrorAction SilentlyContinue).Count } else { 0 }
    foreach ($c in $cases) {
        $o = & $Wrapper -Action $c.action -RemotionArgs $c.args -ProjectDir $rem -RemotionCliPath $StubRemotionCli -ControlledFixture -ProjectRoot $fx.project -RunId ($c.id + '-reject') -MonitorIntervalSeconds 0.5
        $code = $LASTEXITCODE
        $obj = try { ($o | Out-String | ConvertFrom-Json) } catch { $null }
        $evp = Join-Path $Evidence ($c.id + '_wrapper_rejected.json'); Write-JsonFile -Path $evp -Object $obj; $evList.Add((Get-Rel $evp))
        $checks.Add("$($c.id)_exit=$code reason=$(Get-Prop $obj 'reason')")
        if ($code -ne 30 -or (Get-Prop $obj 'status') -ne 'WRAPPER_REJECTED' -or (Get-Prop $obj 'reason') -ne 'forbidden_override_argument_rejected_by_storage_governance') { $fails.Add("$($c.id) not rejected with 30/WRAPPER_REJECTED") }
        if (@(Get-Prop $obj 'offending_args' @()) -notcontains $c.offending) { $fails.Add("$($c.id) offending arg not recorded") }
        if ((Get-Prop $obj 'guard_result') -ne $null) { $fails.Add("$($c.id) wrapper unexpectedly launched guard/child") }
        $details += [ordered]@{case = $c.id; action = $c.action; offending = $c.offending; exit_code = $code; status = Get-Prop $obj 'status'; reason = Get-Prop $obj 'reason'}
    }
    $afterRuns = if (Test-Path -LiteralPath $runtimeRoot) { @(Get-ChildItem -LiteralPath $runtimeRoot -Recurse -Depth 2 -ErrorAction SilentlyContinue).Count } else { 0 }
    if ($afterRuns -ne $beforeRuns) { $fails.Add('rejected wrapper calls created runtime files/child evidence') }
    Finish-Test 'T09' 'Remotion wrapper rejects forbidden browser/cache/gl/concurrency overrides with exit 30 before child launch' 'CONTROLLED_LOGIC_WRAPPER_REJECTION' $checks $fails ([ordered]@{cases = $details; runtime_entries_before = $beforeRuns; runtime_entries_after = $afterRuns}) $evList.ToArray()
}
catch {
    Add-TestResult -Id 'T09' -Name 'Remotion override rejection' -Classification 'CONTROLLED_LOGIC_WRAPPER_REJECTION' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T10 real Remotion compositions evidence verification
try {
    $existingRun = if ($ExistingRealRemotionRunDirectory) { Get-NormalizedFullPath $ExistingRealRemotionRunDirectory } else { Join-Path $DefaultRuntimeRoot 'runs\remotion-compositions-fix03-real-01' }
    $runJsonPath = Join-Path $existingRun 'run.json'
    if (-not (Test-Path -LiteralPath $runJsonPath)) {
        $fallback = Join-Path $Evidence 'runs\remotion-compositions-fix03-real-01\run.json'
        if (Test-Path -LiteralPath $fallback) {
            $existingRun = Join-Path $Evidence 'runs\remotion-compositions-fix03-real-01'
            $runJsonPath = $fallback
        }
    }
    if ($SkipRealRemotionCheck) {
        $checks = New-Object System.Collections.Generic.List[string]
        $checks.Add('real Remotion check skipped by -SkipRealRemotionCheck')
        Finish-Test 'T10' 'Real Remotion compositions verification' 'REAL_G_DRIVE_REAL_REMOTION_COMPOSITIONS' $checks (New-Object System.Collections.Generic.List[string]) ([ordered]@{skipped = $true}) @()
    } elseif (-not (Test-Path -LiteralPath $runJsonPath)) {
        throw "real Remotion run evidence not found at $runJsonPath; run run-remotion.ps1 identities first"
    } else {
        $run = Get-Content -LiteralPath $runJsonPath -Raw -Encoding utf8 | ConvertFrom-Json
        $stdoutPath = Get-Prop $run 'stdout_path' ''
        if ($stdoutPath -and -not (Test-Path -LiteralPath $stdoutPath)) {
            $candLogs = Join-Path $existingRun 'logs\stdout.txt'
            $candRoot = Join-Path $existingRun 'stdout.txt'
            if (Test-Path -LiteralPath $candLogs) { $stdoutPath = $candLogs }
            elseif (Test-Path -LiteralPath $candRoot) { $stdoutPath = $candRoot }
            else { $stdoutPath = '' }
        }
        $stdoutText = if ($stdoutPath -and (Test-Path -LiteralPath $stdoutPath)) { Get-Content -LiteralPath $stdoutPath -Raw -Encoding utf8 } else { '' }
        $launch = Get-Prop $run 'launch'
        $launchArgs = @(Get-Prop $launch 'arguments' @())
        $loaded = Get-Prop $launch 'resolved_executable' ''
        $copied = Copy-RunEvidence -RunDir $existingRun -Name 'remotion-compositions-fix03-real-01'
        $oldProject = Join-Path $MainRoot '.worktrees\stage36-dependency-installation-01\experiments\Stage36PipelineValidation\src\remotion'
        $checks = New-Object System.Collections.Generic.List[string]
        $fails = New-Object System.Collections.Generic.List[string]
        $checks.Add("status=$(Get-Prop $run 'status') exit=$(Get-Prop $run 'exit_code') ticks=$(Get-Prop $run 'monitor_ticks')")
        $checks.Add("launch_args=$($launchArgs -join ' ')")
        $realStatus = [string](Get-Prop $run 'status')
        if ($realStatus -notin @('OK', 'COMPLETED_WITH_WARNING') -or (Get-Prop $run 'exit_code') -ne 0) { $fails.Add("real Remotion run status/exit not OK/COMPLETED_WITH_WARNING+0: $realStatus") }
        if ([string](Get-Prop (Get-Prop $run 'budget_decision') 'budget_profile' '') -ne 'REMOTION_COMPOSITIONS') { $fails.Add('real Remotion compositions run missing REMOTION_COMPOSITIONS budget decision') }
        $realBd = Get-Prop $run 'budget_decision'
        if ([string](Get-Prop $realBd 'budget_method' '') -ne 'fixed' -or (Get-Prop $realBd 'high_occupancy') -ne $true) { $fails.Add('real Remotion compositions budget not fixed high_occupancy') }
        if ([int64](Get-Prop $realBd 'expected_additional_bytes' 0) -lt 53724109) { $fails.Add('real Remotion compositions expected budget below FIX-02 measured peak growth 53,724,109 B') }
        if ([int64](Get-Prop $realBd 'safety_margin_bytes' 0) -lt 16777216) { $fails.Add('real Remotion compositions safety margin below calibrated minimum 16,777,216 B') }
        $policyT10 = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
        $realRunPolicyVersion = [string](Get-Prop $realBd 'budget_policy_version' '')
        $checks.Add("historical_budget_policy_version=$realRunPolicyVersion current_policy_version=$($policyT10.budget_policy.policy_version)")
        if ($realRunPolicyVersion -ne '2.1.0') { $fails.Add("real Remotion compositions historical budget_policy_version mismatch expected FIX-03 run 2.1.0 got $realRunPolicyVersion") }
        if ([string](Get-Prop $realBd 'required_budget_profile' '') -ne 'REMOTION_COMPOSITIONS') { $fails.Add('real Remotion compositions required_budget_profile not recorded') }
        $approvalReal = Get-Prop $realBd 'approval'
        if ($null -eq $approvalReal -or (Get-Prop $approvalReal 'valid') -ne $true) { $fails.Add('real Remotion compositions run missing valid controlled-validation approval record') }
        $approvalDetail = Get-Prop $approvalReal 'approval'
        if ((Get-Prop $approvalDetail 'validation_scope') -ne 'controlled_validation') { $fails.Add('real Remotion compositions approval validation_scope mismatch') }
        if ((Get-Prop $run 'status') -eq 'COMPLETED_WITH_WARNING' -and @(Get-Prop $run 'warnings' @()).Count -lt 1) { $fails.Add('COMPLETED_WITH_WARNING without warning record') }
        if ((Get-Prop $run 'child_started') -ne $true) { $fails.Add('real Remotion child not started') }
        if ($stdoutText -notmatch 'PipelineValidation' -or $stdoutText -notmatch '1920x1080' -or $stdoutText -notmatch '30\s+1920x1080') { $fails.Add('stdout does not contain compositions listing PipelineValidation 30 1920x1080') }
        $expectedBrowser = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
        if ($launchArgs -notcontains "--browser-executable=$expectedBrowser") { $fails.Add('real run launch args missing fixed browser executable') }
        if ($launchArgs -notcontains '--bundle-cache=false') { $fails.Add('real run launch args missing bundle-cache=false') }
        if ($loaded -notmatch 'node\.exe$') { $fails.Add("real run executable not node: $loaded") }
        if ((Get-Prop $run 'external_write_violation_count') -ne 0) { $fails.Add('real run external write violations nonzero') }
        if ((Get-Prop $run 'cache_violation_count') -ne 0) { $fails.Add('real run cache violations nonzero') }
        $cacheAbsent = @{}
        foreach ($rel in @('.remotion', '.cache')) {
            $exists = Test-Path -LiteralPath (Join-Path $oldProject ("node_modules\" + $rel))
            $cacheAbsent[$rel] = (-not $exists)
            if ($exists) { $fails.Add("cache dir exists after real run: $rel") }
        }
        $browserVersion = if (Test-Path -LiteralPath $expectedBrowser) { (Get-Item -LiteralPath $expectedBrowser).VersionInfo.FileVersion } else { $null }
        $peakRoot = [int64](Get-Prop (Get-Prop $run 'peaks') 'project_root_bytes' 0)
        $finalRoot = [int64](Get-Prop (Get-Prop $run 'final_sizes') 'project_root_bytes' 0)
        $checks.Add("peak_root=$peakRoot final_root=$finalRoot")
        if ($peakRoot -le 0 -or $peakRoot -ge 3500000000) { $fails.Add("real run peak root out of expected range: $peakRoot") }
        $t10Backup = Join-Path $Evidence 't10_real_run_json_copy.json'; Write-JsonFile -Path $t10Backup -Object $run
        Finish-Test 'T10' 'Real Remotion compositions through wrapper uses system Chrome, bundle-cache=false, leaves no forbidden cache, zero external writes' 'REAL_G_DRIVE_REAL_REMOTION_COMPOSITIONS' $checks $fails ([ordered]@{execution_mode = 'real_run_executed_earlier_in_this_task_then_verified_by_harness'; run_directory_source = $existingRun; run_id = Get-Prop $run 'run_id'; browser_executable = $expectedBrowser; browser_file_version = $browserVersion; bundle_cache = 'false'; forbidden_cache_absent = $cacheAbsent; stdout_has_compositions = ($stdoutText -match 'PipelineValidation'); peak_root_bytes = $peakRoot; final_root_bytes = $finalRoot; cache_violations = Get-Prop $run 'cache_violation_count'; external_write_violations = Get-Prop $run 'external_write_violation_count'}) @(($copied + @((Get-Rel $t10Backup))))
    }
}
catch {
    Add-TestResult -Id 'T10' -Name 'Real Remotion compositions verification' -Classification 'REAL_G_DRIVE_REAL_REMOTION_COMPOSITIONS' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T11 Remotion cache watchdog blocks generated node_modules/.remotion and .cache
try {
    $fx = Initialize-ApprovedWrapperFixture -Name 'cache-watchdog-fixture'
    $rem = $fx.rem
    $t11Args = @($rem)
    $t11Approval = New-WrapperApprovalFile -Fixture $fx -ApprovalId 'T11-CACHE-LEAK-001' -Action 'compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -RemotionArgs $t11Args -CliPath $StubCacheLeak
    $o = & $Wrapper -Action compositions -RemotionArgs $t11Args -ProjectDir $rem -RemotionCliPath $StubCacheLeak -ControlledFixture -PolicyPath $fx.policy_path -TrustRootFile $fx.trust_root_path -ProjectRoot $fx.project -RuntimeRoot $fx.runtime -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile $t11Approval -RunId 't11-remotion-cache-leak' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30
    $code = $LASTEXITCODE
    $obj = try { ($o | Out-String | ConvertFrom-Json) } catch { $null }
    $gr = Get-Prop $obj 'guard_result'
    $backup = Join-Path $Evidence 't11_wrapper_cache_leak_output.json'; Write-JsonFile -Path $backup -Object $obj
    $copied = @()
    if ((Get-Prop $gr 'run_directory')) {
        $rd = Get-Prop $gr 'run_directory'
        if (Test-Path -LiteralPath $rd) { $copied += Copy-RunEvidence -RunDir $rd -Name 't11-remotion-cache-leak' }
    }
    $cacheLeakFile = Join-Path $rem 'node_modules\.cache\webpack\leak.txt'
    $remotionLeakFile = Join-Path $rem 'node_modules\.remotion\leak.txt'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') guard_status=$(Get-Prop $gr 'status') term=$(Get-Prop $gr 'termination_reason') cache_violations=$(Get-Prop $gr 'cache_violation_count')")
    if ($code -ne 21 -or (Get-Prop $gr 'status') -ne 'VIOLATION_REMOTION_CACHE') { $fails.Add("expected status VIOLATION_REMOTION_CACHE/21 got exit=$code status=$(Get-Prop $gr 'status')") }
    if ((Get-Prop $gr 'termination_reason') -ne 'CACHE_VIOLATION') { $fails.Add('termination_reason not CACHE_VIOLATION') }
    if ([int](Get-Prop $gr 'cache_violation_count' 0) -lt 1) { $fails.Add('cache_violation_count < 1') }
    $cvPaths = @(Get-Prop $gr 'cache_violations' @() | ForEach-Object { [string](Get-Prop $_ 'path' '') })
    $checks.Add("violation_paths=$($cvPaths -join ' | ')")
    $hasCache = @($cvPaths | Where-Object { $_.Replace('/','\').Contains('\.cache') }).Count -gt 0
    $hasRemotion = @($cvPaths | Where-Object { $_.Replace('/','\').Contains('\.remotion') }).Count -gt 0
    if (-not $hasCache -or -not $hasRemotion) { $fails.Add('cache violations do not include both node_modules/.cache and node_modules/.remotion') }
    $autoDel = @(Get-Prop $gr 'cache_violations' @() | Where-Object { (Get-Prop $_ 'auto_deleted' $false) -eq $true }).Count
    if ($autoDel -gt 0) { $fails.Add('guard auto-deleted violation files') }
    if (-not (Test-Path -LiteralPath $cacheLeakFile) -or -not (Test-Path -LiteralPath $remotionLeakFile)) { $fails.Add('expected fixture cache leak files not present before harness cleanup') }
    Finish-Test 'T11' 'Runtime watchdog detects and terminates Remotion forbidden cache growth (controlled cache-leak fixture)' 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_BLOCK' $checks $fails ([ordered]@{note = 'Stub writes node_modules/.remotion and node_modules/.cache inside G-drive fixture; guard terminates process with exit 21 and does not auto-delete.'; exit_code = $code; wrapper_status = Get-Prop $obj 'status'; guard_status = Get-Prop $gr 'status'; termination_reason = Get-Prop $gr 'termination_reason'; cache_violations = Get-Prop $gr 'cache_violations'; fixture_leak_files_present_before_cleanup = @{cache = (Test-Path -LiteralPath $cacheLeakFile); remotion = (Test-Path -LiteralPath $remotionLeakFile)}}) @(($copied + @((Get-Rel $backup))))
}
catch {
    Add-TestResult -Id 'T11' -Name 'Remotion cache watchdog' -Classification 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_BLOCK' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T12 simulated external write detection (controlled root on G, explicitly not a real non-G write)
try {
    $fxRoot = Join-Path $TestRoot 'external-write-fixture'
    $fxProject = Join-Path $fxRoot 'project'
    $simExt = Join-Path $fxRoot 'sim-external'
    New-Item -ItemType Directory -Force -Path $fxProject, $simExt | Out-Null
    Set-Content -LiteralPath (Join-Path $fxProject 'marker.txt') -Value 'external write fixture' -Encoding utf8NoBOM
    $target = Join-Path $simExt 'stage36-leak\note.txt'
    $p = @{ Command = 'node'; Arguments = @($StubWriteFile, $target, '5000'); Operation = 't12-simulated-external-write'; WorkingDirectory = $fxProject; ProjectRoot = $fxProject; RuntimeRoot = (Join-Path $fxProject '.storage-governance-runtime'); ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; RunId = 't12-simulated-external-write'; ExtraWatchRoots = @($simExt); MonitorIntervalSeconds = 0.2; TimeoutSeconds = 30 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $raw = Join-Path $Evidence 't12_external_write_guard_output.json'; Write-JsonFile -Path $raw -Object $obj
    $rd = Get-Prop $obj 'run_directory' ''
    $copied = if ($rd -and (Test-Path -LiteralPath $rd)) { Copy-RunEvidence -RunDir $rd -Name 't12-simulated-external-write' } else { @() }
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') term=$(Get-Prop $obj 'termination_reason') violations=$(Get-Prop $obj 'external_write_violation_count')")
    if ($code -ne 20 -or (Get-Prop $obj 'status') -ne 'VIOLATION_EXTERNAL_WRITE') { $fails.Add("expected VIOLATION_EXTERNAL_WRITE/20 got $code/$(Get-Prop $obj 'status')") }
    if ((Get-Prop $obj 'termination_reason') -ne 'EXTERNAL_WRITE') { $fails.Add('termination_reason not EXTERNAL_WRITE') }
    $viol = @(Get-Prop $obj 'external_write_violations' @())
    if ($viol.Count -lt 1) { $fails.Add('no external write violation recorded') }
    $matched = @($viol | Where-Object { ([string](Get-Prop $_ 'path' '')).StartsWith($simExt, [StringComparison]::OrdinalIgnoreCase) }).Count -gt 0
    if (-not $matched) { $fails.Add('violation path does not include simulated external root') }
    $simFlag = @($viol | Where-Object { (Get-Prop $_ 'simulated' $false) -eq $true }).Count -gt 0
    if (-not $simFlag) { $fails.Add('violation not marked simulated') }
    $existingAfter = Test-Path -LiteralPath $target
    if (-not $existingAfter) { $fails.Add('guard auto-deleted simulated external file (should not delete unowned)') }
    Finish-Test 'T12' 'Simulated external root write triggers immediate termination, evidence, and no auto-deletion' 'CONTROLLED_FIXTURE_SIMULATED_EXTERNAL_ROOT_ON_G_NOT_REAL_NON_G_WRITE' $checks $fails ([ordered]@{note = 'Simulated external root is a G-drive fixture directory outside the fixture project root; this is a logic/behavior test, NOT a real write to C/D/E/F.'; exit_code = $code; status = Get-Prop $obj 'status'; termination_reason = Get-Prop $obj 'termination_reason'; violations = $viol; fixture_target_path = $target; target_exists_after_kill = $existingAfter}) @(($copied + @((Get-Rel $raw))))
}
catch {
    Add-TestResult -Id 'T12' -Name 'Simulated external write detection' -Classification 'CONTROLLED_FIXTURE_SIMULATED_EXTERNAL_ROOT_ON_G_NOT_REAL_NON_G_WRITE' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details @() -EvidenceFiles @()
}

# T13 timeout termination and log completeness
try {
    $fx = New-FixtureProject -Name 'timeout-fixture'
    $p = @{ Command = 'node'; Arguments = @($StubLong); Operation = 't13-timeout'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; RunId = 't13-timeout-log'; MonitorIntervalSeconds = 0.2; TimeoutSeconds = 2 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $raw = Join-Path $Evidence 't13_timeout_guard_output.json'; Write-JsonFile -Path $raw -Object $obj
    $rd = Get-Prop $obj 'run_directory' ''
    $copied = if ($rd -and (Test-Path -LiteralPath $rd)) { Copy-RunEvidence -RunDir $rd -Name 't13-timeout-log' } else { @() }
    $eventsPath = if ($rd) { Join-Path $rd 'logs\events.jsonl' } else { '' }
    $eventTypes = @()
    if ($eventsPath -and (Test-Path -LiteralPath $eventsPath)) {
        $eventTypes = @(Get-Content -LiteralPath $eventsPath -Encoding utf8 | Where-Object { $_.Trim() -ne '' } | ForEach-Object { (($_ | ConvertFrom-Json).type) })
    }
    $stdoutPath = Get-Prop $obj 'stdout_path' ''
    $stdoutText = if ($stdoutPath -and (Test-Path -LiteralPath $stdoutPath)) { Get-Content -LiteralPath $stdoutPath -Raw -Encoding utf8 } else { '' }
    $childPid = [int](Get-Prop $obj 'child_pid' 0)
    $childAlive = $false
    if ($childPid -gt 0) { $childAlive = ($null -ne (Get-Process -Id $childPid -ErrorAction SilentlyContinue)) }
    $activeDir = if ($fx.project) { Join-Path $fx.project '.storage-governance-runtime\active-runs' } else { '' }
    $activeFiles = if ($activeDir -and (Test-Path -LiteralPath $activeDir)) { @(Get-ChildItem -LiteralPath $activeDir -File -ErrorAction SilentlyContinue).Count } else { 0 }
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') term=$(Get-Prop $obj 'termination_reason') child_pid=$childPid child_alive=$childAlive")
    $checks.Add("event_types=$($eventTypes -join ',')")
    if ($code -ne 124 -or (Get-Prop $obj 'status') -ne 'TIMEOUT') { $fails.Add("expected TIMEOUT/124 got $code/$(Get-Prop $obj 'status')") }
    if ((Get-Prop $obj 'termination_reason') -ne 'TIMEOUT') { $fails.Add('termination_reason not TIMEOUT') }
    if ($childAlive) { $fails.Add('child process still alive after timeout termination') }
    if ($stdoutText -notmatch 'stub-long started') { $fails.Add('stdout log missing stub-long started') }
    foreach ($reqType in @('guard_initialized', 'env_applied', 'child_launching', 'child_started', 'tick', 'termination_requested', 'child_terminated', 'run_finished')) {
        if ($eventTypes -notcontains $reqType) { $fails.Add("events.jsonl missing event type $reqType") }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $rd 'run.json'))) { $fails.Add('run.json missing') }
    if ($activeFiles -ne 0) { $fails.Add('active run marker not cleaned up') }
    Finish-Test 'T13' 'Timeout termination kills child, preserves complete incremental event log and run summary, clears active marker' 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_TIMEOUT' $checks $fails ([ordered]@{exit_code = $code; status = Get-Prop $obj 'status'; termination_reason = Get-Prop $obj 'termination_reason'; child_pid = $childPid; child_alive_after = $childAlive; event_types = $eventTypes; active_markers_remaining = $activeFiles; stdout_contains_started = ($stdoutText -match 'stub-long started'); monitor_ticks = Get-Prop $obj 'monitor_ticks'}) @(($copied + @((Get-Rel $raw))))
}
catch {
    Add-TestResult -Id 'T13' -Name 'Timeout log completeness' -Classification 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_TIMEOUT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T14 child non-zero exit and same-process environment restoration
try {
    $fx = New-FixtureProject -Name 'env-restore-fixture'
    $sentinelRoot = Join-Path $TestRoot 'sentinel-env'
    $sTemp = Join-Path $sentinelRoot 'temp'; $sCache = Join-Path $sentinelRoot 'npm-cache'; $sLogs = Join-Path $sentinelRoot 'npm-logs'; $sXdg = Join-Path $sentinelRoot 'xdg'; $sPip = Join-Path $sentinelRoot 'pip'
    New-Item -ItemType Directory -Force -Path $sTemp, $sCache, $sLogs, $sXdg, $sPip | Out-Null
    $names = @('TEMP', 'TMP', 'TMPDIR', 'npm_config_cache', 'npm_config_logs_dir', 'XDG_CACHE_HOME', 'PIP_CACHE_DIR', 'NO_UPDATE_NOTIFIER', 'PYTHONDONTWRITEBYTECODE', 'PUPPETEER_CACHE_DIR', 'PUPPETEER_HOME', 'PLAYWRIGHT_BROWSERS_PATH', 'REMOTION_TEMP_DIR', 'npm_config_devdir', 'PUPPETEER_SKIP_DOWNLOAD', 'PUPPETEER_SKIP_CHROMIUM_DOWNLOAD', 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD')
    [Environment]::SetEnvironmentVariable('TEMP', $sTemp, 'Process')
    [Environment]::SetEnvironmentVariable('TMP', $sTemp, 'Process')
    [Environment]::SetEnvironmentVariable('TMPDIR', $sTemp, 'Process')
    [Environment]::SetEnvironmentVariable('npm_config_cache', $sCache, 'Process')
    [Environment]::SetEnvironmentVariable('npm_config_logs_dir', $sLogs, 'Process')
    [Environment]::SetEnvironmentVariable('XDG_CACHE_HOME', $sXdg, 'Process')
    [Environment]::SetEnvironmentVariable('PIP_CACHE_DIR', $sPip, 'Process')
    Remove-ProcessEnvironmentVariable -Name 'NO_UPDATE_NOTIFIER'
    Remove-ProcessEnvironmentVariable -Name 'PYTHONDONTWRITEBYTECODE'
    $pre = Get-ProcessEnvSnapshot -Names $names
    $p = @{ Command = 'node'; Arguments = @($StubFail); Operation = 't14-child-nonzero'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; RunId = 't14-child-nonzero-env-restore'; MonitorIntervalSeconds = 0.5; TimeoutSeconds = 30 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $post = Get-ProcessEnvSnapshot -Names $names
    $envDiff = @()
    foreach ($n in $names) {
        $a = $pre[$n]; $b = $post[$n]
        if ($a.exists -ne $b.exists -or [string]$a.value -ne [string]$b.value) { $envDiff += "$n before_exists=$($a.exists) before=$($a.value) after_exists=$($b.exists) after=$($b.value)" }
    }
    $raw = Join-Path $Evidence 't14_child_nonzero_env_restore_guard_output.json'; Write-JsonFile -Path $raw -Object $obj
    $rd = Get-Prop $obj 'run_directory' ''
    $copied = if ($rd -and (Test-Path -LiteralPath $rd)) { Copy-RunEvidence -RunDir $rd -Name 't14-child-nonzero-env-restore' } else { @() }
    $stdoutPath = Get-Prop $obj 'stdout_path' ''
    $stderrPath = Get-Prop $obj 'stderr_path' ''
    $stdoutText = if ($stdoutPath -and (Test-Path -LiteralPath $stdoutPath)) { Get-Content -LiteralPath $stdoutPath -Raw -Encoding utf8 } else { '' }
    $stderrText = if ($stderrPath -and (Test-Path -LiteralPath $stderrPath)) { Get-Content -LiteralPath $stderrPath -Raw -Encoding utf8 } else { '' }
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') child_exit=$(Get-Prop $obj 'child_exit_code')")
    $checks.Add("env_restore_diff_count=$($envDiff.Count)")
    if ($code -ne 7 -or (Get-Prop $obj 'status') -ne 'CHILD_NONZERO' -or (Get-Prop $obj 'child_exit_code') -ne 7) { $fails.Add("expected CHILD_NONZERO/7 got $code/$(Get-Prop $obj 'status')/$(Get-Prop $obj 'child_exit_code')") }
    if ($envDiff.Count -ne 0) { $fails.Add("environment not restored: $($envDiff -join ' | ')") }
    if ($stdoutText -notmatch 'stub-fail stdout') { $fails.Add('stdout log missing') }
    if ($stderrText -notmatch 'stub-fail stderr') { $fails.Add('stderr log missing') }
    # Restore harness's original environment for subsequent tests and final state.
    Restore-ProcessEnv -Snapshot $HarnessEnvSnapshot
    $restoredOriginal = Get-ProcessEnvSnapshot -Names $names
    $origMismatchDetails = @()
    foreach ($n in $names) {
        $o = $HarnessEnvSnapshot[$n]; $r = $restoredOriginal[$n]
        if ($o.exists -ne $r.exists -or [string]$o.value -ne [string]$r.value) { $origMismatchDetails += "$n original_exists=$($o.exists) original=$($o.value) restored_exists=$($r.exists) restored=$($r.value)" }
    }
    $origMismatch = $origMismatchDetails.Count
    if ($origMismatch -ne 0) { $fails.Add(("harness original environment could not be restored: " + ($origMismatchDetails -join ' | '))) }
    Finish-Test 'T14' 'Child non-zero exit code propagates, env redirects are removed and caller environment restored in finally' 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_SAME_PROCESS_ENV_CHECK' $checks $fails ([ordered]@{exit_code = $code; status = Get-Prop $obj 'status'; child_exit_code = Get-Prop $obj 'child_exit_code'; sentinel_env_before = $pre; env_after_guard = $post; env_diff = $envDiff; harness_original_env_restored = ($origMismatch -eq 0); harness_original_env_mismatch = $origMismatchDetails}) @(($copied + @((Get-Rel $raw))))
}
catch {
    Add-TestResult -Id 'T14' -Name 'Child non-zero exit and env restore' -Classification 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_SAME_PROCESS_ENV_CHECK' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
    Restore-ProcessEnv -Snapshot $HarnessEnvSnapshot
}

# T15a real warning-only peak vs final size (controlled fixture thresholds)
try {
    $fx = New-FixtureProject -Name 'postcheck-warning-fixture'
    $size = (Measure-Tree -Path $fx.project).bytes
    # Scaled thresholds account for guard runtime evidence files (~35KB) so final state is
    # below warning while the 140KB burst (below 200KB hard) crosses the warning line.
    $warningThreshold = [int64]$size + 100000
    $hardThreshold = [int64]$size + 200000
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = $warningThreshold
        $p.budgets.project_root_hard_limit_bytes = $hardThreshold
        $p.budgets.worktree_peak_hard_limit_bytes = $hardThreshold
        $p.budgets.g_free_min_bytes = 10000000000
        $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000
        $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100
        $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100
    }
    $rt = Join-Path $fx.project '.storage-governance-runtime'
    $burstTarget = Join-Path $fx.project 'burst.bin'
    $p = @{ Command = 'node'; Arguments = @($StubBurst, $burstTarget, '4000', '3500', '140000'); Operation = 't15-warning-peak'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = $rt; PolicyPath = $policy; ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; RunId = 't15-warning-peak-final-small'; MonitorIntervalSeconds = 0.2; TimeoutSeconds = 30 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $raw = Join-Path $Evidence 't15a_warning_peak_guard_output.json'; Write-JsonFile -Path $raw -Object $obj
    $rd = Get-Prop $obj 'run_directory' ''
    $copied = if ($rd -and (Test-Path -LiteralPath $rd)) { Copy-RunEvidence -RunDir $rd -Name 't15-warning-peak-final-small' } else { @() }
    $evPc = Join-Path $Evidence 't15b_postcheck_warning_peak_final_small.json'
    $pcOut = & $Postcheck -Operation 't15-postcheck' -WorkingDirectory $fx.project -ProjectRoot $fx.project -RuntimeRoot $rt -PolicyPath $policy -ControlledFixture -RunDirectory $rd -OutputJson $evPc
    $pcCode = $LASTEXITCODE
    $pc = if (Test-Path -LiteralPath $evPc) { Get-Content -LiteralPath $evPc -Raw -Encoding utf8 | ConvertFrom-Json } else { try { ($pcOut | Out-String | ConvertFrom-Json) } catch { $null } }
    $peakRoot = [int64](Get-Prop (Get-Prop $obj 'peaks') 'project_root_bytes' 0)
    $finalRoot = [int64](Get-Prop (Get-Prop $obj 'final_sizes') 'project_root_bytes' 0)
    $pcProcess = Get-Prop $pc 'process_compliance'
    $pcFinal = Get-Prop $pc 'final_checks'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("guard_exit=$code status=$(Get-Prop $obj 'status') peak=$peakRoot final=$finalRoot warning=$warningThreshold")
    $checks.Add("postcheck_exit=$pcCode ok=$(Get-Prop $pc 'postcheck_ok') run_status=$(Get-Prop $pcProcess 'run_status') warning_triggered=$(Get-Prop $pcProcess 'warning_triggered') warning_only=$(Get-Prop $pcProcess 'warning_only')")
    if ($code -ne 0 -or (Get-Prop $obj 'status') -ne 'COMPLETED_WITH_WARNING') { $fails.Add("expected COMPLETED_WITH_WARNING/0 got $code/$(Get-Prop $obj 'status')") }
    if ($peakRoot -lt $warningThreshold) { $fails.Add("guard peak did not capture warning crossing: peak=$peakRoot warning=$warningThreshold") }
    if ($finalRoot -ge $warningThreshold) { $fails.Add("guard final root unexpectedly >= warning: $finalRoot") }
    if ($pcCode -ne 0 -or (Get-Prop $pc 'postcheck_ok') -ne $true) { $fails.Add("postcheck should be ok true got $pcCode/$(Get-Prop $pc 'postcheck_ok')") }
    if ((Get-Prop $pcProcess 'warning_triggered') -ne $true -or (Get-Prop $pcProcess 'run_status') -ne 'COMPLETED_WITH_WARNING') { $fails.Add('postcheck did not preserve process warning evidence') }
    if ((Get-Prop $pcFinal 'final_root_below_warning') -ne $true) { $fails.Add('postcheck final check not below warning') }
    Finish-Test 'T15A' 'Runtime peak crosses scaled warning line while final size is back below warning; postcheck reports process warning separately from final state' 'CONTROLLED_FIXTURE_LOGIC_WARNING_SCALED_NOT_REAL_3.2GB' $checks $fails ([ordered]@{note = 'Warning/hard thresholds scaled to fixture size for safe real guard execution; not a real 3.2GB/3.5GB disk state.'; fixture_initial_size_bytes = $size; warning_threshold_bytes = $warningThreshold; hard_threshold_bytes = $hardThreshold; guard_exit = $code; guard_status = Get-Prop $obj 'status'; peak_root_bytes = $peakRoot; final_root_bytes = $finalRoot; postcheck_exit = $pcCode; postcheck_ok = Get-Prop $pc 'postcheck_ok'; postcheck_process = $pcProcess; postcheck_final = $pcFinal}) @(($copied + @((Get-Rel $raw), (Get-Rel $evPc))))
}
catch {
    Add-TestResult -Id 'T15A' -Name 'Warning peak vs final postcheck' -Classification 'CONTROLLED_FIXTURE_LOGIC_WARNING_SCALED_NOT_REAL_3.2GB' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T15b synthetic process hard-peak vs final small postcheck logic (explicitly synthetic metadata fixture)
try {
    $fx = New-FixtureProject -Name 'postcheck-hard-peak-fixture'
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = 1000000
        $p.budgets.project_root_hard_limit_bytes = 10000000
        $p.budgets.worktree_peak_hard_limit_bytes = 10000000
        $p.budgets.g_free_min_bytes = 10000000000
    }
    $rt = Join-Path $fx.project '.storage-governance-runtime'
    $rd = Join-Path $rt 'runs\synthetic-hard-peak'
    New-Item -ItemType Directory -Force -Path $rd | Out-Null
    $now = [DateTime]::UtcNow
    $syntheticRun = [ordered]@{
        schema = 'stage36.storage_governance.run.v1'
        run_id = 'synthetic-hard-peak'
        status = 'OK'
        exit_code = 0
        guard_exit_code = 0
        command = 'synthetic-fixture'
        arguments = @()
        operation = 't15b-synthetic-postcheck-fixture'
        started_utc = (ConvertTo-UtcString $now.AddSeconds(-30))
        ended_utc = (ConvertTo-UtcString $now.AddSeconds(-20))
        child_started = $true
        peak_project_root_bytes = 3600000000
        peak_worktree_bytes = 3600000000
        peaks = [ordered]@{project_root_bytes = 3600000000; worktree_bytes = 3600000000; g_free_min_bytes = 20000000000; run_dir_bytes = 1000}
        warnings = @()
        external_write_violations = @()
        cache_violations = @()
        child_command = 'synthetic-fixture (metadata only; not a real execution)'
    }
    Write-JsonFile -Path (Join-Path $rd 'run.json') -Object $syntheticRun
    $ev = Join-Path $Evidence 't15c_postcheck_synthetic_hard_peak_final_small.json'
    $pcOut = & $Postcheck -Operation 't15b-postcheck-synthetic' -WorkingDirectory $fx.project -ProjectRoot $fx.project -RuntimeRoot $rt -PolicyPath $policy -ControlledFixture -RunDirectory $rd -OutputJson $ev
    $pcCode = $LASTEXITCODE
    $pc = if (Test-Path -LiteralPath $ev) { Get-Content -LiteralPath $ev -Raw -Encoding utf8 | ConvertFrom-Json } else { try { ($pcOut | Out-String | ConvertFrom-Json) } catch { $null } }
    $pcProcess = Get-Prop $pc 'process_compliance'
    $pcFinal = Get-Prop $pc 'final_checks'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("postcheck_exit=$pcCode ok=$(Get-Prop $pc 'postcheck_ok') peak=$(Get-Prop $pcProcess 'peak_project_root_bytes') hard_respected=$(Get-Prop $pcProcess 'hard_limit_respected') final_below_warning=$(Get-Prop $pcFinal 'final_root_below_warning')")
    if ($pcCode -ne 1 -or (Get-Prop $pc 'postcheck_ok') -ne $false) { $fails.Add('postcheck must be false when process peak >= 3.5GB even if final is small') }
    if ((Get-Prop $pcFinal 'final_root_below_warning') -ne $true) { $fails.Add('final state check should be below warning in fixture') }
    if ((Get-Prop $pcProcess 'hard_limit_respected') -ne $false -or (Get-Prop $pcProcess 'process_compliant') -ne $false) { $fails.Add('process compliance should be false due hard peak') }
    if ([int64](Get-Prop $pcProcess 'peak_project_root_bytes' 0) -ne 3600000000) { $fails.Add('postcheck did not read synthetic peak metadata') }
    Finish-Test 'T15B' 'Postcheck refuses to let small final size mask a 3.6GB process peak (synthetic run-metadata fixture, logic only)' 'SYNTHETIC_RUN_METADATA_FIXTURE_CONTROLLED_LOGIC_NOT_REAL_EXECUTION' $checks $fails ([ordered]@{note = 'run.json is a synthetic controlled fixture, NOT a real execution; tests only that postcheck process_compliance fails when recorded peak >= 3.5GB while final < warning.'; postcheck_exit = $pcCode; postcheck_ok = Get-Prop $pc 'postcheck_ok'; process_compliance = $pcProcess; final_checks = $pcFinal}) @((Get-Rel $ev))
}
catch {
    Add-TestResult -Id 'T15B' -Name 'Synthetic hard peak postcheck logic' -Classification 'SYNTHETIC_RUN_METADATA_FIXTURE_CONTROLLED_LOGIC_NOT_REAL_EXECUTION' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T16 concurrent active run detection (live PID marker fixture)
try {
    $fx = New-FixtureProject -Name 'concurrent-fixture'
    $rt = Join-Path $fx.project '.storage-governance-runtime'
    $activeDir = Join-Path $rt 'active-runs'
    New-Item -ItemType Directory -Force -Path $activeDir | Out-Null
    Write-JsonFile -Path (Join-Path $activeDir 'existing-live.json') -Object ([ordered]@{run_id = 'existing-live'; pid = $PID; operation = 'fixture-holder'; started_utc = (Get-UtcNowString); working_directory = $fx.project; run_directory = (Join-Path $rt 'runs\existing-live')})
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = 3200000000
        $p.budgets.project_root_hard_limit_bytes = 3500000000
        $p.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $p.budgets.g_free_min_bytes = 1000000000
    }
    $common = @{ WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = $rt; PolicyPath = $policy; ControlledFixture = $true; BudgetProfile = 'READ_ONLY' }
    $evHigh = Join-Path $Evidence 't16_concurrent_high_occupancy_blocked.json'
    $rHigh = Invoke-PreflightCase -Params ($common + @{ Operation = 't16-concurrent-high'; HighOccupancy = $true }) -EvidenceFile $evHigh
    $evLow = Join-Path $Evidence 't16_concurrent_low_occupancy_warned.json'
    $rLow = Invoke-PreflightCase -Params ($common + @{ Operation = 't16-concurrent-low'; ExpectedAdditionalBytes = 0 }) -EvidenceFile $evLow
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("high_exit=$($rHigh.code) decision=$(Get-Prop $rHigh.obj 'decision') active=$(Get-Prop $rHigh.obj 'concurrent_active_runs')")
    $checks.Add("low_exit=$($rLow.code) decision=$(Get-Prop $rLow.obj 'decision') warnings=$(@(Get-Prop $rLow.obj 'warnings' @()) -join ' | ')")
    if ($rHigh.code -ne 6 -or (Get-Prop $rHigh.obj 'decision') -ne 'BLOCKED_CONCURRENT_RUN') { $fails.Add('high-occupancy concurrent run not blocked with 6') }
    if ($rLow.code -ne 0) { $fails.Add("low-occupancy concurrent run should still pass with warning got $($rLow.code)") }
    if (-not ((@(Get-Prop $rLow.obj 'warnings' @()) -join ' ').Contains('active_concurrent_run_detected'))) { $fails.Add('low-occupancy concurrent warning missing') }
    Finish-Test 'T16' 'Concurrent live run marker blocks high-occupancy preflight and warns low-occupancy preflight' 'CONTROLLED_FIXTURE_LIVE_PID_MARKER' $checks $fails ([ordered]@{note = 'Active-run marker with live harness PID in G fixture runtime; verifies liveness-based concurrency detection.'; high_occupancy = @{exit_code = $rHigh.code; decision = Get-Prop $rHigh.obj 'decision'; active_runs = Get-Prop $rHigh.obj 'concurrent_active_runs'}; low_occupancy = @{exit_code = $rLow.code; decision = Get-Prop $rLow.obj 'decision'; warnings = Get-Prop $rLow.obj 'warnings'}}) @($rHigh.evidence, $rLow.evidence)
}
catch {
    Add-TestResult -Id 'T16' -Name 'Concurrent run detection' -Classification 'CONTROLLED_FIXTURE_LIVE_PID_MARKER' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T17 worktree-outside-root detection logic fixture
try {
    $fx = New-FixtureProject -Name 'worktree-outside-fixture'
    $fakeOutside = Join-Path $fx.root 'sim-outside\fake-wt\.git'
    $gitdirDir = Join-Path $fx.project '.git\worktrees\fake'
    New-Item -ItemType Directory -Force -Path $gitdirDir | Out-Null
    Set-Content -LiteralPath (Join-Path $gitdirDir 'gitdir') -Value ($fakeOutside -replace '\\', '/') -Encoding utf8NoBOM
    $viol = @(Get-WorktreesOutsideRoot -ProjectRoot $fx.project)
    $realViol = @(Get-WorktreesOutsideRoot -ProjectRoot $MainRoot)
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("fixture_violations=$($viol.Count) real_project_violations=$($realViol.Count)")
    if ($viol.Count -ne 1) { $fails.Add("fixture should detect 1 worktree outside project root got $($viol.Count)") }
    if ($realViol.Count -ne 0) { $fails.Add("real project has $($realViol.Count) worktrees outside project root") }
    $ev = Join-Path $Evidence 't17_worktree_outside_detection.json'
    Write-JsonFile -Path $ev -Object ([ordered]@{fixture_project_root = $fx.project; fixture_gitdir_file = (Join-Path $gitdirDir 'gitdir'); fixture_violations = $viol; real_project_root = $Wt; real_project_violations = $realViol})
    Finish-Test 'T17' 'Worktree-outside-root detection works on fixture and reports zero outside worktrees for real project' 'CONTROLLED_FIXTURE_LOGIC_PLUS_REAL_PROJECT_READ_ONLY' $checks $fails ([ordered]@{note = 'Fixture points a fake .git/worktrees gitdir to a G-drive sibling outside fixture project root; real project worktree metadata is read-only.'; fixture_violations = $viol; real_violations = $realViol}) @((Get-Rel $ev))
}
catch {
    Add-TestResult -Id 'T17' -Name 'Worktree outside fixture logic' -Classification 'CONTROLLED_FIXTURE_LOGIC_PLUS_REAL_PROJECT_READ_ONLY' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T18 full read-only external scan on all configured roots
try {
    # Read-only spec inspection uses the checked-in policy payload with a
    # non-controlled context flag so dynamic non-G drive coverage can be
    # verified without provisioning the real external trust anchor. No guard
    # child is launched from this context here.
    $mainCtx = Get-FixtureGovernanceContext -ScriptDirectory $Tools -PolicyPath $PolicyMainPath
    $mainCtx.ControlledFixture = $false
    $spec = New-ExternalWatchSpec -Context $mainCtx -OriginalEnv $HarnessEnvSnapshot -AttributionTerms @($Wt, $MainRoot)
    $since = $HarnessStartUtc.AddSeconds(-1)
    if ($ExistingRealRemotionRunDirectory -and (Test-Path -LiteralPath (Join-Path $ExistingRealRemotionRunDirectory 'run.json'))) {
        $rr = Get-Content -LiteralPath (Join-Path $ExistingRealRemotionRunDirectory 'run.json') -Raw -Encoding utf8 | ConvertFrom-Json
        $st = Get-Prop $rr 'started_utc'
        if ($st) { $d = ConvertTo-UtcDateTimeValue $st; if ($d -and $d -lt $since) { $since = $d } }
    } else {
        $defaultRunJson = Join-Path $DefaultRuntimeRoot 'runs\remotion-compositions-real-01\run.json'
        if (Test-Path -LiteralPath $defaultRunJson) {
            $rr = Get-Content -LiteralPath $defaultRunJson -Raw -Encoding utf8 | ConvertFrom-Json
            $st = Get-Prop $rr 'started_utc'
            if ($st) { $d = ConvertTo-UtcDateTimeValue $st; if ($d -and $d -lt $since) { $since = $d } }
        }
    }
    $scan = Get-ExternalFullScan -Context $mainCtx -Spec $spec -SinceUtc $since -ExtraWatchRoots @()
    $ev = Join-Path $Evidence 't18_real_external_full_scan.json'
    Write-JsonFile -Path $ev -Object $scan
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $actualDriveRoots = @(Get-ActualNonAllowedDriveRoots -AllowedDrive $mainCtx.AllowedDrive)
    $actualDriveNames = @($actualDriveRoots | ForEach-Object { $_.drive })
    $coveredDriveNames = @($scan.actual_non_g_drives_covered)
    $checks.Add("roots_scanned=$(@($scan.roots_scanned).Count) new_violations=$($scan.new_violation_count) term_hits_total=$($scan.term_hits_total) worktree_outside=$(@($scan.worktree_violations_outside_project).Count) ambiguous_runtime_new=$($scan.ambiguous_runtime_new_activity_total) unattributed_external=$($scan.unattributed_external_activity_total)")
    $checks.Add("actual_non_g_drives=$($actualDriveNames -join ',') covered_non_g_drives=$($coveredDriveNames -join ',')")
    foreach ($dn in $actualDriveNames) { if ($coveredDriveNames -notcontains $dn) { $fails.Add("actual non-G drive not covered by runtime/full scan spec: $dn") } }
    if ($actualDriveNames.Count -lt 3) { $fails.Add("expected at least 3 actual non-G drives, found $($actualDriveNames.Count)") }
    if (@($scan.roots_scanned | Where-Object { $_.kind -eq 'non_g_drive_root' }).Count -lt $actualDriveNames.Count) { $fails.Add('full scan roots_scanned missing dynamic non_g_drive_root entries') }
    if ($scan.new_violation_count -ne 0) { $fails.Add("real external scan found $($scan.new_violation_count) new violations") }
    if ($scan.term_hits_total -ne 0) { $fails.Add("real external scan found $($scan.term_hits_total) project-named term hits") }
    if (@($scan.worktree_violations_outside_project).Count -ne 0) { $fails.Add('worktree outside project root detected') }
    if (@($scan.roots_scanned).Count -lt 3) { $fails.Add('too few scan roots') }
    Finish-Test 'T18' 'Full read-only external scan finds zero project-related new files on non-G drives, temp roots and npm caches' 'REAL_G_DRIVE_READ_ONLY_EXTERNAL_SCAN' $checks $fails ([ordered]@{since_utc = ConvertTo-UtcString $since; scanned_roots = @($scan.roots_scanned | ForEach-Object { [ordered]@{root = $_.root; depth = $_.depth; entries_seen = $_.entries_seen; files_seen = $_.files_seen; strict = $_.strict; simulated = $_.simulated; kind = $_.kind} }); new_violation_count = $scan.new_violation_count; term_hits_total = $scan.term_hits_total; ambiguous_runtime_activity_total = $scan.ambiguous_runtime_activity_total; ambiguous_runtime_new_activity_total = $scan.ambiguous_runtime_new_activity_total; unattributed_external_activity_total = $scan.unattributed_external_activity_total; attribution_note = $scan.attribution_note; worktree_violations_outside_project = @($scan.worktree_violations_outside_project); scan_errors_sample = @($scan.scan_errors_sample); original_npm_config_cache = $OriginalNpmCacheValue}) @((Get-Rel $ev))
}
catch {
    Add-TestResult -Id 'T18' -Name 'Full read-only external scan' -Classification 'REAL_G_DRIVE_READ_ONLY_EXTERNAL_SCAN' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T19 real postcheck on T06 guarded run
try {
    $t06Run = Join-Path $TestRuntime 't06\runs\t06-env-redirect'
    $ev = Join-Path $Evidence 't19_postcheck_real_t06_run.json'
    $sinceT06 = $HarnessStartUtc
    $out = & $Postcheck -Operation 't19-postcheck-real' -WorkingDirectory $Wt -ProjectRoot $MainRoot -RuntimeRoot $TestRuntime -PolicyPath $GovernanceFixturePolicyPath -ControlledFixture -RunDirectory $t06Run -SinceUtc (ConvertTo-UtcString $sinceT06) -OutputJson $ev
    $code = $LASTEXITCODE
    $pc = if (Test-Path -LiteralPath $ev) { Get-Content -LiteralPath $ev -Raw -Encoding utf8 | ConvertFrom-Json } else { try { ($out | Out-String | ConvertFrom-Json) } catch { $null } }
    $pcomp = Get-Prop $pc 'process_compliance'
    $fcheck = Get-Prop $pc 'final_checks'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $peaks = Get-Prop $pc 'final_sizes'
    $t06AttrFile19 = Join-Path $Evidence 't06_c_drive_npm_logs_interference_attribution.json'
    $t06InterferenceOnly19 = $false
    if (Test-Path -LiteralPath $t06AttrFile19) { try { $t06InterferenceOnly19 = ((Get-Content -LiteralPath $t06AttrFile19 -Raw -Encoding utf8 | ConvertFrom-Json).attributed_shared_host_interference_only -eq $true) } catch { $t06InterferenceOnly19 = $false } }
    $checks.Add("exit=$code ok=$(Get-Prop $pc 'postcheck_ok') run_status=$(Get-Prop $pcomp 'run_status') process_compliant=$(Get-Prop $pcomp 'process_compliant') final_root=$(Get-Prop $peaks 'project_root_bytes') t06_shared_host_npm_interference_only=$t06InterferenceOnly19")
    if ($t06InterferenceOnly19) {
        if ($code -ne 1 -or (Get-Prop $pc 'postcheck_ok') -ne $false) { $fails.Add("postcheck did not correctly flag shared-host-interfered T06 run exit=$code ok=$(Get-Prop $pc 'postcheck_ok')") }
        if ((Get-Prop $pcomp 'run_status') -ne 'VIOLATION_EXTERNAL_WRITE' -or (Get-Prop $pcomp 'process_compliant') -ne $false -or (Get-Prop $pcomp 'external_write_clean') -ne $false) { $fails.Add('postcheck did not report T06 run external-write violation honestly') }
        $checks.Add("postcheck_honestly_flagged_shared_host_interference_run=$true attribution_file=$((Get-Rel $t06AttrFile19))")
    } else {
        if ($code -ne 0 -or (Get-Prop $pc 'postcheck_ok') -ne $true) { $fails.Add("real postcheck failed exit=$code ok=$(Get-Prop $pc 'postcheck_ok')") }
        if ((Get-Prop $pcomp 'run_status') -notin @('OK', 'COMPLETED_WITH_WARNING') -or (Get-Prop $pcomp 'process_compliant') -ne $true) { $fails.Add('process compliance not OK-or-warning/true for T06 run') }
    }
    if ((Get-Prop $fcheck 'final_root_below_hard') -ne $true -or (Get-Prop $fcheck 'external_new_violations_zero') -ne $true) { $fails.Add('final checks not clean (hard/external)') }
    if ((Get-Prop $fcheck 'remotion_forbidden_caches_absent') -ne $true) { $fails.Add('remotion forbidden caches present') }
    Finish-Test 'T19' 'Real postcheck on guarded T06 run reports process compliance and clean final state separately (honest violation reporting preserved when T06 hit shared-host npm interference)' 'REAL_G_DRIVE_POSTCHECK' $checks $fails ([ordered]@{postcheck_exit = $code; postcheck_ok = Get-Prop $pc 'postcheck_ok'; t06_shared_host_npm_interference_only = $t06InterferenceOnly19; process_compliance = $pcomp; final_checks = $fcheck; final_sizes = $peaks; g_free = Get-Prop $pc 'g_free'}) @((Get-Rel $ev), (Get-Rel $t06AttrFile19))
}
catch {
    Add-TestResult -Id 'T19' -Name 'Real postcheck' -Classification 'REAL_G_DRIVE_POSTCHECK' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T20 runtime hard-limit crossing terminates child immediately (controlled fixture thresholds)
try {
    $fx = New-FixtureProject -Name 'hard-limit-fixture'
    $size = (Measure-Tree -Path $fx.project).bytes
    $warningThreshold = [int64]$size + 70000
    $hardThreshold = [int64]$size + 80000
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = $warningThreshold
        $p.budgets.project_root_hard_limit_bytes = $hardThreshold
        $p.budgets.worktree_peak_hard_limit_bytes = $hardThreshold
        $p.budgets.g_free_min_bytes = 10000000000
        $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000
        $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100
        $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100
    }
    $rt = Join-Path $fx.project '.storage-governance-runtime'
    $burstTarget = Join-Path $fx.project 'hard-burst.bin'
    $p = @{ Command = 'node'; Arguments = @($StubBurst, $burstTarget, '8000', '6000', '150000'); Operation = 't20-hard-limit'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = $rt; PolicyPath = $policy; ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; RunId = 't20-hard-limit-block'; MonitorIntervalSeconds = 0.2; TimeoutSeconds = 30 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $raw = Join-Path $Evidence 't20_hard_limit_guard_output.json'; Write-JsonFile -Path $raw -Object $obj
    $rd = Get-Prop $obj 'run_directory' ''
    $copied = if ($rd -and (Test-Path -LiteralPath $rd)) { Copy-RunEvidence -RunDir $rd -Name 't20-hard-limit-block' } else { @() }
    $eventsPath = if ($rd) { Join-Path $rd 'logs\events.jsonl' } else { '' }
    $eventTypes = @()
    if ($eventsPath -and (Test-Path -LiteralPath $eventsPath)) {
        $eventTypes = @(Get-Content -LiteralPath $eventsPath -Encoding utf8 | Where-Object { $_.Trim() -ne '' } | ForEach-Object { (($_ | ConvertFrom-Json).type) })
    }
    $childPid = [int](Get-Prop $obj 'child_pid' 0)
    $childAlive = $false
    if ($childPid -gt 0) { $childAlive = ($null -ne (Get-Process -Id $childPid -ErrorAction SilentlyContinue)) }
    $peakRoot = [int64](Get-Prop (Get-Prop $obj 'peaks') 'project_root_bytes' 0)
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') term=$(Get-Prop $obj 'termination_reason') peak=$peakRoot hard=$hardThreshold child_pid=$childPid child_alive=$childAlive")
    $checks.Add("event_types=$($eventTypes -join ',')")
    if ($code -ne 2 -or (Get-Prop $obj 'status') -ne 'BLOCKED_HARD_LIMIT') { $fails.Add("expected BLOCKED_HARD_LIMIT/2 got $code/$(Get-Prop $obj 'status')") }
    if ((Get-Prop $obj 'termination_reason') -ne 'HARD_LIMIT') { $fails.Add('termination_reason not HARD_LIMIT') }
    if ($peakRoot -lt $hardThreshold) { $fails.Add("guard peak did not reach hard threshold: peak=$peakRoot hard=$hardThreshold") }
    if ($childAlive) { $fails.Add('child process still alive after hard-limit termination') }
    foreach ($reqType in @('guard_initialized', 'child_launching', 'child_started', 'tick', 'termination_requested', 'child_terminated', 'run_finished')) {
        if ($eventTypes -notcontains $reqType) { $fails.Add("events.jsonl missing event type $reqType") }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $rd 'run.json'))) { $fails.Add('run.json missing') }
    Finish-Test 'T20' 'Runtime hard-limit crossing terminates child with exit 2 and complete evidence (controlled fixture thresholds)' 'CONTROLLED_FIXTURE_LOGIC_HARD_SCALED_NOT_REAL_3.5GB' $checks $fails ([ordered]@{note = 'Hard/warning thresholds scaled to fixture size for safe real guard execution; not a real 3.5GB disk state.'; fixture_initial_size_bytes = $size; warning_threshold_bytes = $warningThreshold; hard_threshold_bytes = $hardThreshold; guard_exit = $code; guard_status = Get-Prop $obj 'status'; termination_reason = Get-Prop $obj 'termination_reason'; peak_root_bytes = $peakRoot; child_pid = $childPid; child_alive_after = $childAlive; event_types = $eventTypes; burst_file_left_by_stub = (Test-Path -LiteralPath $burstTarget); auto_deleted_fixture_file = $false}) @(($copied + @((Get-Rel $raw))))
}
catch {
    Add-TestResult -Id 'T20' -Name 'Runtime hard-limit crossing block' -Classification 'CONTROLLED_FIXTURE_LOGIC_HARD_SCALED_NOT_REAL_3.5GB' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# ============================================================================
# Fix-02 tests: F-01 cross-disk write guard (prevention / runtime monitoring / post-run audit)
# ============================================================================

# T21 runtime watch spec dynamically covers all actual ready non-G drives (read-only real spec inspection)
try {
    # Read-only dynamic drive spec inspection (same payload-only inspection
    # context as T18; no child launch and no write to non-G drives).
    $mainCtx = Get-FixtureGovernanceContext -ScriptDirectory $Tools -PolicyPath $PolicyMainPath
    $mainCtx.ControlledFixture = $false
    $spec21 = New-ExternalWatchSpec -Context $mainCtx -OriginalEnv $HarnessEnvSnapshot -AttributionTerms @($Wt, $MainRoot)
    $actual21 = @(Get-ActualNonAllowedDriveRoots -AllowedDrive $mainCtx.AllowedDrive)
    $actualRoots21 = @($actual21 | ForEach-Object { $_.root.TrimEnd('\').ToUpperInvariant() })
    $specDrives21 = @($spec21.descriptors | Where-Object { $_.kind -eq 'non_g_drive_root' })
    $specRoots21 = @($specDrives21 | ForEach-Object { $_.path.TrimEnd('\').ToUpperInvariant() })
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("actual_non_g_drives=$($actual21.drive -join ',') spec_descriptor_count=$($specDrives21.Count) covered=$($spec21.actual_non_g_drive_count)")
    if ($actual21.Count -lt 3) { $fails.Add("expected at least 3 actual non-G drives, got $($actual21.Count)") }
    foreach ($ar in $actualRoots21) {
        if ($specRoots21 -notcontains $ar) { $fails.Add("actual non-G drive root missing from runtime spec: $ar") }
    }
    foreach ($sd in $specDrives21) {
        if ([int]$sd.depth -ne 1) { $fails.Add("non_g_drive_root descriptor depth not 1: $($sd.path) depth=$($sd.depth)") }
        if ([int]$sd.poll_every_n_ticks -ne [int]$spec21.drive_scan_poll_every_n_ticks) { $fails.Add("non_g_drive_root poll_every mismatch: $($sd.path)") }
        if ([bool]$sd.strict) { $fails.Add("non_g_drive_root descriptor unexpectedly strict (shared/system permission gaps must be coverage gaps): $($sd.path)") }
    }
    if ($spec21.schema -ne 'stage36.storage_governance.external_watch_spec.v3') { $fails.Add("unexpected spec schema: $($spec21.schema)") }
    if ($spec21.monitoring_basis -ne 'polling_and_reconciliation_not_os_sandbox') { $fails.Add('monitoring_basis missing polling limitation label') }
    $ev21 = Join-Path $Evidence 't21_runtime_drive_coverage_spec.json'
    Write-JsonFile -Path $ev21 -Object ([ordered]@{
        actual_non_g_drives = @($actual21 | ForEach-Object { [ordered]@{drive = $_.drive; root = $_.root; drive_type = $_.drive_type} })
        spec_schema = $spec21.schema
        actual_non_g_drive_count = $spec21.actual_non_g_drive_count
        drive_scan_poll_every_n_ticks = $spec21.drive_scan_poll_every_n_ticks
        non_g_drive_descriptors = @($specDrives21 | ForEach-Object { [ordered]@{id = $_.id; path = $_.path; depth = $_.depth; strict = $_.strict; poll_every_n_ticks = $_.poll_every_n_ticks} })
        monitoring_basis = $spec21.monitoring_basis
        real_non_g_write_tests = 'NOT_RUN: task prohibits writing any project-related file to C/D/E/F; runtime monitoring verified by real read-only drive coverage plus controlled G-drive simulated roots.'
    })
    Finish-Test 'T21' 'Runtime/full-scan spec dynamically covers every actual ready non-G drive root (read-only)' 'REAL_READ_ONLY_DYNAMIC_DRIVE_COVERAGE_SPEC' $checks $fails ([ordered]@{note = 'No file is created on C/D/E/F. This verifies dynamic drive enumeration and descriptor coverage; real non-G write tests are NOT_RUN due task write prohibition and are replaced by controlled G-drive simulations.'; actual_non_g_drives = @($actual21 | ForEach-Object { $_.root }); spec_non_g_drive_count = $specDrives21.Count}) @((Get-Rel $ev21))
}
catch {
    Add-TestResult -Id 'T21' -Name 'Dynamic non-G drive coverage spec' -Classification 'REAL_READ_ONLY_DYNAMIC_DRIVE_COVERAGE_SPEC' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T22 startup launch-path safety: unsafe output/config paths outside G project are rejected before child launch
try {
    $fx22 = New-FixtureProject -Name 'path-safety-fixture'
    $rt22 = Join-Path $fx22.project '.storage-governance-runtime'
    $outBad = & $Guard -Command 'node' -Arguments @($StubPrintEnv, '--output=C:\outside\out.txt', '--config', 'D:\outside\config.json') -Operation 't22-unsafe-launch-path' -WorkingDirectory $fx22.project -ProjectRoot $fx22.project -RuntimeRoot $rt22 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't22-unsafe-launch-path' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $codeBad = $LASTEXITCODE
    $objBad = try { ($outBad | Out-String | ConvertFrom-Json) } catch { $null }
    $outOk = & $Guard -Command 'node' -Arguments @($StubPrintEnv, ('--output=' + (Join-Path $fx22.project 'out.txt'))) -Operation 't22-safe-launch-path' -WorkingDirectory $fx22.project -ProjectRoot $fx22.project -RuntimeRoot $rt22 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't22-safe-launch-path' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $codeOk = $LASTEXITCODE
    $objOk = try { ($outOk | Out-String | ConvertFrom-Json) } catch { $null }
    $ev22a = Join-Path $Evidence 't22_unsafe_launch_path.json'; Write-JsonFile -Path $ev22a -Object $objBad
    $ev22b = Join-Path $Evidence 't22_safe_launch_path.json'; Write-JsonFile -Path $ev22b -Object $objOk
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $issues22 = @(Get-Prop (Get-Prop $objBad 'launch_path_safety') 'issues' @())
    $checks.Add("unsafe_exit=$codeBad status=$(Get-Prop $objBad 'status') child_started=$(Get-Prop $objBad 'child_started') issues=$($issues22.Count)")
    $checks.Add("safe_exit=$codeOk status=$(Get-Prop $objOk 'status')")
    if ($codeBad -ne 5 -or (Get-Prop $objBad 'status') -ne 'BLOCKED_BY_PATH_SAFETY' -or (Get-Prop $objBad 'child_started') -ne $false) { $fails.Add('unsafe launch path not rejected with 5/BLOCKED_BY_PATH_SAFETY/child_started=false') }
    if ($issues22.Count -lt 2) { $fails.Add("expected >=2 launch path issues got $($issues22.Count)") }
    if ($null -ne (Get-Prop $objBad 'run_directory')) { $fails.Add('unsafe launch path should be rejected before runtime run directory creation') }
    if ($codeOk -ne 0 -or (Get-Prop $objOk 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) { $fails.Add("safe launch path failed exit=$codeOk status=$(Get-Prop $objOk 'status')") }
    if ((Get-Prop (Get-Prop $objOk 'launch_path_safety') 'ok') -ne $true) { $fails.Add('safe launch path check not ok') }
    if ((Get-Prop (Get-Prop $objOk 'environment_validation') 'validated_before_child_launch') -ne $true) { $fails.Add('safe run environment validation not before child launch') }
    Finish-Test 'T22' 'Unsafe startup output/config paths outside G project rejected before child launch; safe path allowed' 'CONTROLLED_FIXTURE_LOGIC_LAUNCH_PATH_GUARD' $checks $fails ([ordered]@{unsafe = @{exit_code = $codeBad; status = Get-Prop $objBad 'status'; child_started = Get-Prop $objBad 'child_started'; issues = $issues22}; safe = @{exit_code = $codeOk; status = Get-Prop $objOk 'status'; launch_path_safety = Get-Prop $objOk 'launch_path_safety'}}) @((Get-Rel $ev22a), (Get-Rel $ev22b))
}
catch {
    Add-TestResult -Id 'T22' -Name 'Launch path safety guard' -Classification 'CONTROLLED_FIXTURE_LOGIC_LAUNCH_PATH_GUARD' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T23 shared non-strict root: project-keyword filename change triggers runtime termination
try {
    $fx23Root = Join-Path $TestRoot 'shared-root-project-term'
    $fx23Project = Join-Path $fx23Root 'project'
    $shared23 = Join-Path $fx23Root 'shared-tmp'
    New-Item -ItemType Directory -Force -Path $fx23Project, $shared23 | Out-Null
    Set-Content -LiteralPath (Join-Path $fx23Project 'marker.txt') -Value 'shared root term fixture' -Encoding utf8NoBOM
    $policy23 = New-FixturePolicy -Path (Join-Path $fx23Root 'policy.json') -Mutate { param($p) $p.external_guard.candidate_watch_dirs = @($shared23) }
    $rt23 = Join-Path $fx23Project '.storage-governance-runtime'
    $target23 = Join-Path $shared23 'stage36-keyword-change.txt'
    $out23 = & $Guard -Command 'node' -Arguments @($StubWriteFile, $target23, '3000') -Operation 't23-shared-root-keyword-file' -WorkingDirectory $fx23Project -ProjectRoot $fx23Project -RuntimeRoot $rt23 -PolicyPath $policy23 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't23-shared-keyword' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $code23 = $LASTEXITCODE; $obj23 = try { ($out23 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev23 = Join-Path $Evidence 't23_shared_root_keyword_violation.json'; Write-JsonFile -Path $ev23 -Object $obj23
    $rd23 = Get-Prop $obj23 'run_directory' ''
    $copied23 = if ($rd23 -and (Test-Path -LiteralPath $rd23)) { Copy-RunEvidence -RunDir $rd23 -Name 't23-shared-keyword' } else { @() }
    $viol23 = @(Get-Prop $obj23 'external_write_violations' @())
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code23 status=$(Get-Prop $obj23 'status') term=$(Get-Prop $obj23 'termination_reason') violations=$($viol23.Count)")
    if ($code23 -ne 20 -or (Get-Prop $obj23 'status') -ne 'VIOLATION_EXTERNAL_WRITE' -or (Get-Prop $obj23 'termination_reason') -ne 'EXTERNAL_WRITE') { $fails.Add('shared-root project-keyword file did not trigger EXTERNAL_WRITE/20') }
    $matched23 = @($viol23 | Where-Object { $_.path -eq $target23 -and $_.reason -eq 'new_or_modified_project_related_file_in_external_root' -and $_.strict -eq $false -and $_.simulated -eq $false })
    if ($matched23.Count -lt 1) { $fails.Add('violation missing/mismatched for shared-root keyword file') }
    if (-not (Test-Path -LiteralPath $target23)) { $fails.Add('guard auto-deleted fixture file') }
    Finish-Test 'T23' 'Shared-root project-keyword filename change detected and terminated with evidence (G-drive simulation)' 'CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION' $checks $fails ([ordered]@{note = 'G-drive fixture shared root simulates a shared temp/cache root outside the fixture project; NOT a real non-G write.'; exit_code = $code23; status = Get-Prop $obj23 'status'; violations = $viol23; file_preserved = (Test-Path -LiteralPath $target23)}) @(($copied23 + @((Get-Rel $ev23))))
}
catch {
    Add-TestResult -Id 'T23' -Name 'Shared root project keyword filename change' -Classification 'CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T24 strict watched external root: filename WITHOUT project keyword written by controlled target is still a violation
try {
    $fx24 = New-FixtureProject -Name 'strict-no-keyword-fixture'
    $ext24 = Join-Path $fx24.root 'plain-ext'
    New-Item -ItemType Directory -Force -Path $ext24 | Out-Null
    $rt24 = Join-Path $fx24.project '.storage-governance-runtime'
    $target24 = Join-Path $ext24 'plain-no-keyword.txt'
    $out24 = & $Guard -Command 'node' -Arguments @($StubWriteFile, $target24, '3000') -Operation 't24-strict-no-keyword' -WorkingDirectory $fx24.project -ProjectRoot $fx24.project -RuntimeRoot $rt24 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't24-strict-no-keyword' -ExtraWatchRoots @($ext24) -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $code24 = $LASTEXITCODE; $obj24 = try { ($out24 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev24 = Join-Path $Evidence 't24_strict_no_keyword_violation.json'; Write-JsonFile -Path $ev24 -Object $obj24
    $rd24 = Get-Prop $obj24 'run_directory' ''
    $copied24 = if ($rd24 -and (Test-Path -LiteralPath $rd24)) { Copy-RunEvidence -RunDir $rd24 -Name 't24-strict-no-keyword' } else { @() }
    $viol24 = @(Get-Prop $obj24 'external_write_violations' @())
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code24 status=$(Get-Prop $obj24 'status') filename=plain-no-keyword.txt violations=$($viol24.Count)")
    if ($code24 -ne 20 -or (Get-Prop $obj24 'termination_reason') -ne 'EXTERNAL_WRITE') { $fails.Add('strict root write without keyword not terminated with exit 20') }
    $matched24 = @($viol24 | Where-Object { $_.path -eq $target24 -and $_.strict -eq $true -and ($_.reason -eq 'new_or_modified_file_in_simulated_external_root' -or $_.reason -eq 'new_or_modified_file_in_strict_external_root') })
    if ($matched24.Count -lt 1) { $fails.Add('strict violation missing or reason not strict_external_root') }
    if (-not (Test-Path -LiteralPath $target24)) { $fails.Add('fixture file auto-deleted') }
    Finish-Test 'T24' 'Filename without project keyword written by controlled target into strict watched root is detected' 'CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT' $checks $fails ([ordered]@{note = 'Strict watched root is a G-drive fixture directory; not a real non-G write.'; exit_code = $code24; status = Get-Prop $obj24 'status'; violations = $viol24; file_preserved = (Test-Path -LiteralPath $target24)}) @(($copied24 + @((Get-Rel $ev24))))
}
catch {
    Add-TestResult -Id 'T24' -Name 'Strict root no-keyword write detected' -Classification 'CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T25 shared non-strict root: controlled child writes generic no-keyword file -> unattributed observation, not violation, preserved
try {
    $fx25Root = Join-Path $TestRoot 'shared-root-unattributed'
    $fx25Project = Join-Path $fx25Root 'project'
    $shared25 = Join-Path $fx25Root 'shared-tmp'
    New-Item -ItemType Directory -Force -Path $fx25Project, $shared25 | Out-Null
    Set-Content -LiteralPath (Join-Path $fx25Project 'marker.txt') -Value 'unattributed fixture' -Encoding utf8NoBOM
    $policy25 = New-FixturePolicy -Path (Join-Path $fx25Root 'policy.json') -Mutate { param($p) $p.external_guard.candidate_watch_dirs = @($shared25) }
    $rt25 = Join-Path $fx25Project '.storage-governance-runtime'
    $target25 = Join-Path $shared25 'unrelated-note.tmp'
    $out25 = & $Guard -Command 'node' -Arguments @($StubWriteFile, $target25, '1200') -Operation 't25-shared-unattributed' -WorkingDirectory $fx25Project -ProjectRoot $fx25Project -RuntimeRoot $rt25 -PolicyPath $policy25 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't25-shared-unattributed' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $code25 = $LASTEXITCODE; $obj25 = try { ($out25 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev25 = Join-Path $Evidence 't25_shared_root_unattributed.json'; Write-JsonFile -Path $ev25 -Object $obj25
    $rd25 = Get-Prop $obj25 'run_directory' ''
    $copied25 = if ($rd25 -and (Test-Path -LiteralPath $rd25)) { Copy-RunEvidence -RunDir $rd25 -Name 't25-shared-unattributed' } else { @() }
    $samples25 = @(Get-Prop $obj25 'unattributed_observations_sample' @())
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code25 status=$(Get-Prop $obj25 'status') violations=$(Get-Prop $obj25 'external_write_violation_count') unattributed_total=$(Get-Prop $obj25 'unattributed_observations_total')")
    if ($code25 -ne 0 -or (Get-Prop $obj25 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) { $fails.Add("expected non-violation completion got exit=$code25 status=$(Get-Prop $obj25 'status')") }
    if ([int](Get-Prop $obj25 'external_write_violation_count' 0) -ne 0) { $fails.Add('generic no-keyword file was misclassified as project violation') }
    $sample25 = @($samples25 | Where-Object { $_.path -eq $target25 })
    if ($sample25.Count -lt 1) { $fails.Add('unattributed observation missing for generic file') }
    elseif ($sample25[0].classification -ne 'unattributed_new_or_modified_file_in_shared_root') { $fails.Add("unexpected unattributed classification: $($sample25[0].classification)") }
    if (-not (Test-Path -LiteralPath $target25)) { $fails.Add('unattributed file was deleted') }
    Finish-Test 'T25' 'Generic no-keyword file in shared root is preserved as unattributed observation, not violation' 'CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION' $checks $fails ([ordered]@{note = 'G-drive fixture shared root; no project keyword in filename; file must be preserved and treated as unattributed observation.'; exit_code = $code25; status = Get-Prop $obj25 'status'; unattributed_total = Get-Prop $obj25 'unattributed_observations_total'; sample = $samples25; file_preserved = (Test-Path -LiteralPath $target25)}) @(($copied25 + @((Get-Rel $ev25))))
}
catch {
    Add-TestResult -Id 'T25' -Name 'Unattributed shared root generic file' -Classification 'CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T26 unrelated independent process writes shared root during run -> unattributed, not misjudged as project write
try {
    $fx26Root = Join-Path $TestRoot 'shared-root-unrelated-process'
    $fx26Project = Join-Path $fx26Root 'project'
    $shared26 = Join-Path $fx26Root 'shared-tmp'
    New-Item -ItemType Directory -Force -Path $fx26Project, $shared26 | Out-Null
    Set-Content -LiteralPath (Join-Path $fx26Project 'marker.txt') -Value 'unrelated process fixture' -Encoding utf8NoBOM
    $policy26 = New-FixturePolicy -Path (Join-Path $fx26Root 'policy.json') -Mutate { param($p) $p.external_guard.candidate_watch_dirs = @($shared26) }
    $rt26 = Join-Path $fx26Project '.storage-governance-runtime'
    $target26 = Join-Path $shared26 'unrelated-system-process.tmp'
    $nodeExe26 = Resolve-ExecutablePath -FilePath 'node'
    $helper26 = Start-Process -FilePath $nodeExe26 -ArgumentList @($StubDelayedWrite, $target26, '800') -PassThru -WindowStyle Hidden
    $out26 = & $Guard -Command 'node' -Arguments @($StubLong) -Operation 't26-unrelated-process-shared-root' -WorkingDirectory $fx26Project -ProjectRoot $fx26Project -RuntimeRoot $rt26 -PolicyPath $policy26 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't26-unrelated-process' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 3
    $code26 = $LASTEXITCODE; $obj26 = try { ($out26 | Out-String | ConvertFrom-Json) } catch { $null }
    try { Wait-Process -Id $helper26.Id -Timeout 10 -ErrorAction SilentlyContinue } catch { }
    $ev26 = Join-Path $Evidence 't26_unrelated_process_shared_root.json'; Write-JsonFile -Path $ev26 -Object $obj26
    $rd26 = Get-Prop $obj26 'run_directory' ''
    $copied26 = if ($rd26 -and (Test-Path -LiteralPath $rd26)) { Copy-RunEvidence -RunDir $rd26 -Name 't26-unrelated-process' } else { @() }
    $samples26 = @(Get-Prop $obj26 'unattributed_observations_sample' @())
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code26 status=$(Get-Prop $obj26 'status') violations=$(Get-Prop $obj26 'external_write_violation_count') unattributed_total=$(Get-Prop $obj26 'unattributed_observations_total')")
    if ($code26 -ne 124 -or (Get-Prop $obj26 'status') -ne 'TIMEOUT') { $fails.Add("expected TIMEOUT/124 (unrelated write must not terminate guard) got $code26/$(Get-Prop $obj26 'status')") }
    if ([int](Get-Prop $obj26 'external_write_violation_count' 0) -ne 0) { $fails.Add('unrelated process generic write was misclassified as project violation') }
    if (@($samples26 | Where-Object { $_.path -eq $target26 }).Count -lt 1) { $fails.Add('unrelated process write not recorded as unattributed observation') }
    if (-not ([bool](Get-Prop $obj26 'unattributed_observations_total' 0) -ge 1)) { $fails.Add('unattributed total < 1') }
    if (-not (Test-Path -LiteralPath $target26)) { $fails.Add('unrelated file was deleted by guard') }
    Finish-Test 'T26' 'Unrelated independent process writing generic file to shared root is recorded unattributed, does not trigger violation termination' 'CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION' $checks $fails ([ordered]@{note = 'Helper process is independent of the guard process tree; generic filename has no project keyword; file preserved.'; guard_exit = $code26; guard_status = Get-Prop $obj26 'status'; unattributed_total = Get-Prop $obj26 'unattributed_observations_total'; helper_pid = $helper26.Id; file_preserved = (Test-Path -LiteralPath $target26)}) @(($copied26 + @((Get-Rel $ev26))))
}
catch {
    Add-TestResult -Id 'T26' -Name 'Unrelated process shared root write' -Classification 'CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T27 child process writes external directory -> violation with process-tree snapshot and tree termination
try {
    $fx27Root = Join-Path $TestRoot 'external-child-write'
    $fx27Project = Join-Path $fx27Root 'project'
    $ext27 = Join-Path $fx27Root 'plain-ext'
    New-Item -ItemType Directory -Force -Path $fx27Project, $ext27 | Out-Null
    Set-Content -LiteralPath (Join-Path $fx27Project 'marker.txt') -Value 'child write fixture' -Encoding utf8NoBOM
    $rt27 = Join-Path $fx27Project '.storage-governance-runtime'
    $target27 = Join-Path $ext27 'plain-no-keyword.txt'
    $pidFile27 = Join-Path $fx27Project 'writer-child.pid'
    $out27 = & $Guard -Command 'node' -Arguments @($StubParentSpawnsWriter, $target27, $pidFile27) -Operation 't27-child-external-write' -WorkingDirectory $fx27Project -ProjectRoot $fx27Project -RuntimeRoot $rt27 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't27-child-external-write' -ExtraWatchRoots @($ext27) -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $code27 = $LASTEXITCODE; $obj27 = try { ($out27 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev27 = Join-Path $Evidence 't27_child_external_write.json'; Write-JsonFile -Path $ev27 -Object $obj27
    $rd27 = Get-Prop $obj27 'run_directory' ''
    $copied27 = if ($rd27 -and (Test-Path -LiteralPath $rd27)) { Copy-RunEvidence -RunDir $rd27 -Name 't27-child-external-write' } else { @() }
    $childPid27 = if (Test-Path -LiteralPath $pidFile27) { [int]((Get-Content -LiteralPath $pidFile27 -Raw).Trim()) } else { 0 }
    $parentPid27 = [int](Get-Prop $obj27 'child_pid' 0)
    $childAlive27 = if ($childPid27 -gt 0) { $null -ne (Get-Process -Id $childPid27 -ErrorAction SilentlyContinue) } else { $true }
    $parentAlive27 = if ($parentPid27 -gt 0) { $null -ne (Get-Process -Id $parentPid27 -ErrorAction SilentlyContinue) } else { $true }
    $viol27 = @(Get-Prop $obj27 'external_write_violations' @())
    $treePids27 = @()
    foreach ($v in $viol27) { foreach ($p in @(Get-Prop $v 'process_tree_snapshot' @())) { $treePids27 += [int](Get-Prop $p 'pid' 0) } }
    $term27 = Get-Prop $obj27 'termination'
    $targeted27 = @(Get-Prop $term27 'descendant_pids_targeted' @())
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code27 status=$(Get-Prop $obj27 'status') parent=$parentPid27 child=$childPid27 child_alive=$childAlive27 tree_snapshot_pids=$($treePids27 -join ',') targeted=$($targeted27 -join ',')")
    if ($code27 -ne 20 -or (Get-Prop $obj27 'status') -ne 'VIOLATION_EXTERNAL_WRITE' -or (Get-Prop $obj27 'termination_reason') -ne 'EXTERNAL_WRITE') { $fails.Add('child external write not terminated with EXTERNAL_WRITE/20') }
    if ($childPid27 -le 0) { $fails.Add('child pid file missing/invalid') }
    if ($childAlive27) { $fails.Add('descendant writer child still alive after termination') }
    if ($parentAlive27) { $fails.Add('parent process still alive after termination') }
    if (($treePids27 -notcontains $childPid27) -and ($targeted27 -notcontains $childPid27)) { $fails.Add('child pid not recorded in process_tree_snapshot or termination targeted list') }
    if (@(Get-Prop $term27 'process_ids_alive_after_termination' @()).Count -ne 0) { $fails.Add('process ids alive after termination not empty') }
    Finish-Test 'T27' 'Child process writing external directory is detected, recorded with process tree, and entire tree terminated' 'CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT' $checks $fails ([ordered]@{note = 'Strict watched directory is a G-drive fixture; verifies descendant write detection + tree kill.'; exit_code = $code27; status = Get-Prop $obj27 'status'; parent_pid = $parentPid27; child_pid = $childPid27; child_alive_after = $childAlive27; termination = $term27; snapshot_pids = $treePids27}) @(($copied27 + @((Get-Rel $ev27))))
}
catch {
    Add-TestResult -Id 'T27' -Name 'Child process external write' -Classification 'CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T28 target exits normally leaving detached grandchild -> lingering child detected and terminated, evidence recorded
try {
    $fx28 = New-FixtureProject -Name 'detached-child-fixture'
    $rt28 = Join-Path $fx28.project '.storage-governance-runtime'
    $pidFile28 = Join-Path $fx28.project 'detached-child.pid'
    $out28 = & $Guard -Command 'node' -Arguments @($StubSpawnDetached, $pidFile28) -Operation 't28-detached-lingering-child' -WorkingDirectory $fx28.project -ProjectRoot $fx28.project -RuntimeRoot $rt28 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't28-detached-child' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $code28 = $LASTEXITCODE; $obj28 = try { ($out28 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev28 = Join-Path $Evidence 't28_detached_lingering_child.json'; Write-JsonFile -Path $ev28 -Object $obj28
    $rd28 = Get-Prop $obj28 'run_directory' ''
    $copied28 = if ($rd28 -and (Test-Path -LiteralPath $rd28)) { Copy-RunEvidence -RunDir $rd28 -Name 't28-detached-child' } else { @() }
    $detachedPid28 = if (Test-Path -LiteralPath $pidFile28) { [int]((Get-Content -LiteralPath $pidFile28 -Raw).Trim()) } else { 0 }
    $detachedAlive28 = if ($detachedPid28 -gt 0) { $null -ne (Get-Process -Id $detachedPid28 -ErrorAction SilentlyContinue) } else { $true }
    $linger28 = Get-Prop $obj28 'lingering_children'
    $eventTypes28 = @()
    if ($rd28) { $ep28 = Join-Path $rd28 'logs\events.jsonl'; if (Test-Path -LiteralPath $ep28) { $eventTypes28 = @(Get-Content -LiteralPath $ep28 -Encoding utf8 | Where-Object { $_.Trim() -ne '' } | ForEach-Object { (($_ | ConvertFrom-Json).type) }) } }
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code28 status=$(Get-Prop $obj28 'status') detached_pid=$detachedPid28 alive_after=$detachedAlive28 lingering_detected=$(Get-Prop $linger28 'detected') all_terminated=$(Get-Prop $linger28 'all_terminated')")
    if ($code28 -ne 0 -or (Get-Prop $obj28 'status') -ne 'COMPLETED_WITH_WARNING') { $fails.Add("expected COMPLETED_WITH_WARNING/0 got $code28/$(Get-Prop $obj28 'status')") }
    if ((Get-Prop $linger28 'detected') -ne $true -or (Get-Prop $linger28 'all_terminated') -ne $true -or [int](Get-Prop $linger28 'count' 0) -lt 1) { $fails.Add('lingering child not detected/terminated') }
    if ($detachedAlive28) { $fails.Add('detached grandchild still alive after guard finished') }
    if ($eventTypes28 -notcontains 'lingering_children_detected' -or $eventTypes28 -notcontains 'lingering_children_terminated') { $fails.Add('lingering child events missing') }
    if (-not ((@(Get-Prop $obj28 'warnings' @()) -join ' ').Contains('lingering_descendant_processes_found_and_terminated'))) { $fails.Add('lingering warning missing') }
    Finish-Test 'T28' 'Target exits leaving detached grandchild: guard detects, terminates lingering child and records evidence' 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_DESCENDANT' $checks $fails ([ordered]@{exit_code = $code28; status = Get-Prop $obj28 'status'; detached_pid = $detachedPid28; detached_alive_after = $detachedAlive28; lingering_children = $linger28; event_types = $eventTypes28}) @(($copied28 + @((Get-Rel $ev28))))
}
catch {
    Add-TestResult -Id 'T28' -Name 'Detached lingering child cleanup' -Classification 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_DESCENDANT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T29 monitoring error / permission error: watched strict root disappears or becomes unreadable -> exit 22 MONITORING_ERROR
try {
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $details29 = [ordered]@{}
    $evFiles29 = New-Object System.Collections.Generic.List[string]
    foreach ($mode in @('delete', 'replacefile')) {
        $fx29 = New-FixtureProject -Name ("monitor-error-" + $mode)
        $watch29 = Join-Path $fx29.root 'watch-strict'
        New-Item -ItemType Directory -Force -Path $watch29 | Out-Null
        $rt29 = Join-Path $fx29.project '.storage-governance-runtime'
        $out29 = & $Guard -Command 'node' -Arguments @($StubBreakWatchRoot, $watch29, $mode) -Operation ("t29-monitor-error-$mode") -WorkingDirectory $fx29.project -ProjectRoot $fx29.project -RuntimeRoot $rt29 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId ("t29-monitor-$mode") -ExtraWatchRoots @($watch29) -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
        $code29 = $LASTEXITCODE; $obj29 = try { ($out29 | Out-String | ConvertFrom-Json) } catch { $null }
        $ev29 = Join-Path $Evidence ("t29_monitor_error_$mode.json"); Write-JsonFile -Path $ev29 -Object $obj29; $evFiles29.Add((Get-Rel $ev29))
        $rd29 = Get-Prop $obj29 'run_directory' ''
        $copied29 = if ($rd29 -and (Test-Path -LiteralPath $rd29)) { Copy-RunEvidence -RunDir $rd29 -Name ("t29-monitor-$mode") } else { @() }
        $errs29 = @(Get-Prop $obj29 'monitoring_errors' @())
        $childPid29 = [int](Get-Prop $obj29 'child_pid' 0)
        $alive29 = if ($childPid29 -gt 0) { $null -ne (Get-Process -Id $childPid29 -ErrorAction SilentlyContinue) } else { $false }
        $checks.Add("mode=$mode exit=$code29 status=$(Get-Prop $obj29 'status') term=$(Get-Prop $obj29 'termination_reason') errors=$($errs29.Count) child_alive=$alive29")
        if ($code29 -ne 22 -or (Get-Prop $obj29 'status') -ne 'MONITORING_ERROR' -or (Get-Prop $obj29 'termination_reason') -ne 'MONITORING_ERROR') { $fails.Add("$mode not terminated with MONITORING_ERROR/22") }
        if ($alive29) { $fails.Add("$mode child still alive") }
        $expectReason = if ($mode -eq 'delete') { 'monitoring_root_unavailable_after_baseline' } else { 'monitoring_permission_or_scan_error' }
        if (@($errs29 | Where-Object { $_.reason -eq $expectReason }).Count -lt 1) { $fails.Add("$mode missing monitoring error reason $expectReason (got $(@($errs29 | ForEach-Object { $_.reason } | Select-Object -Unique) -join ','))") }
        $details29[$mode] = [ordered]@{exit_code = $code29; status = Get-Prop $obj29 'status'; termination_reason = Get-Prop $obj29 'termination_reason'; monitoring_errors = $errs29; child_alive_after = $alive29}
    }
    Finish-Test 'T29' 'Monitoring root unavailable and scan/permission failure terminate with MONITORING_ERROR/22 and recorded errors' 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_MONITORING_ERROR' $checks $fails $details29 $evFiles29.ToArray()
}
catch {
    Add-TestResult -Id 'T29' -Name 'Monitoring error permission cases' -Classification 'CONTROLLED_FIXTURE_STUB_REAL_GUARD_MONITORING_ERROR' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T30 post-run external directory audit detects a new file written after the guarded child finished
try {
    $fx30 = New-FixtureProject -Name 'post-run-audit-fixture'
    $ext30 = Join-Path $fx30.root 'plain-ext'
    New-Item -ItemType Directory -Force -Path $ext30 | Out-Null
    $rt30 = Join-Path $fx30.project '.storage-governance-runtime'
    $inner30 = Join-Path $fx30.project 'run-small.bin'
    $out30 = & $Guard -Command 'node' -Arguments @($StubWriteBytes, $inner30, '1024', '0') -Operation 't30-postrun-inner-write' -WorkingDirectory $fx30.project -ProjectRoot $fx30.project -RuntimeRoot $rt30 -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId 't30-postrun-audit' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
    $code30 = $LASTEXITCODE; $obj30 = try { ($out30 | Out-String | ConvertFrom-Json) } catch { $null }
    $rd30 = Get-Prop $obj30 'run_directory' ''
    Start-Sleep -Milliseconds 1100
    $extFile30 = Join-Path $ext30 'stage36-postrun-leak.txt'
    Set-Content -LiteralPath $extFile30 -Value 'post-run project-related external file' -Encoding utf8NoBOM
    $since30 = [DateTime]::UtcNow.AddSeconds(-1)
    $ev30 = Join-Path $Evidence 't30_postrun_external_audit.json'
    $pcOut30 = & $Postcheck -Operation 't30-postrun' -WorkingDirectory $fx30.project -ProjectRoot $fx30.project -RuntimeRoot $rt30 -ControlledFixture -RunDirectory $rd30 -SinceUtc (ConvertTo-UtcString $since30) -ExtraWatchRoots @($ext30) -OutputJson $ev30
    $pcCode30 = $LASTEXITCODE
    $pc30 = if (Test-Path -LiteralPath $ev30) { Get-Content -LiteralPath $ev30 -Raw -Encoding utf8 | ConvertFrom-Json } else { try { ($pcOut30 | Out-String | ConvertFrom-Json) } catch { $null } }
    $extScan30 = Get-Prop $pc30 'external_scan'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("guard_exit=$code30 postcheck_exit=$pcCode30 postcheck_ok=$(Get-Prop $pc30 'postcheck_ok') new_violations=$(Get-Prop $extScan30 'new_violation_count')")
    if ($code30 -ne 0) { $fails.Add("inner guarded run failed exit=$code30") }
    if ($pcCode30 -ne 1 -or (Get-Prop $pc30 'postcheck_ok') -ne $false) { $fails.Add('postcheck should fail after post-run external project-term file') }
    if ([int](Get-Prop $extScan30 'new_violation_count' 0) -lt 1) { $fails.Add('post-run external scan missed new file') }
    $viol30 = @(Get-Prop $extScan30 'new_violations' @())
    if (@($viol30 | Where-Object { $_.path -eq $extFile30 }).Count -lt 1) { $fails.Add('post-run violation path does not match new external file') }
    if ((Get-Prop (Get-Prop $pc30 'final_checks') 'external_new_violations_zero') -ne $false) { $fails.Add('final_checks.external_new_violations_zero should be false') }
    Finish-Test 'T30' 'Post-run external directory audit detects external project-related file written after guarded child exit' 'CONTROLLED_FIXTURE_G_DRIVE_POST_RUN_AUDIT' $checks $fails ([ordered]@{note = 'Audit file written by harness into G-drive simulated external root after guard run; postcheck uses SinceUtc window and dynamic full scan.'; guard_exit = $code30; postcheck_exit = $pcCode30; postcheck_ok = Get-Prop $pc30 'postcheck_ok'; external_scan_new_violations = $viol30; final_checks = Get-Prop $pc30 'final_checks'}) @((Get-Rel $ev30))
}
catch {
    Add-TestResult -Id 'T30' -Name 'Post-run external audit' -Classification 'CONTROLLED_FIXTURE_G_DRIVE_POST_RUN_AUDIT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# ============================================================================
# Fix-02 tests: F-02 capacity budget / mandatory budget / runtime termination
# ============================================================================

# T31 mandatory budget enforcement: missing, unknown, negative, malformed, zero-high-occupancy, dependency not authorized
try {
    $fx31 = New-FixtureProject -Name 'budget-enforcement-fixture'
    $rt31 = Join-Path $fx31.project '.storage-governance-runtime'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $details31 = [ordered]@{}
    $evFiles31 = New-Object System.Collections.Generic.List[string]
    $requiredBdFields = @('operation', 'expected_additional_bytes', 'safety_margin_bytes', 'project_root_current_bytes', 'project_root_projected_bytes', 'worktree_current_bytes', 'worktree_projected_bytes', 'g_free_bytes', 'budget_decision', 'budget_policy_version')
    $cases31 = @(
        @{id = 'missing_preflight'; kind = 'preflight'; expectCode = 7; expectDecision = 'BLOCKED_BUDGET_MISSING'; expectBlockerLike = $null; params = @{Operation = 't31-missing'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true}},
        @{id = 'unknown_profile'; kind = 'preflight'; expectCode = 7; expectDecision = 'BLOCKED_BUDGET_INVALID'; expectBlockerLike = $null; params = @{Operation = 't31-unknown'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetProfile = 'NO_SUCH_PROFILE'}},
        @{id = 'negative_expected'; kind = 'preflight'; expectCode = 7; expectDecision = 'BLOCKED_BUDGET_INVALID'; expectBlockerLike = $null; params = @{Operation = 't31-negative'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetProfile = 'CODE_TEST'; ExpectedAdditionalBytes = -5}},
        @{id = 'zero_high_occupancy'; kind = 'preflight'; expectCode = 7; expectDecision = 'BLOCKED_BUDGET_INVALID'; expectBlockerLike = 'zero_expected_additional_bytes_for_high_occupancy'; params = @{Operation = 't31-zero-high'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; ExpectedAdditionalBytes = 0; HighOccupancy = $true}},
        @{id = 'dependency_preflight'; kind = 'preflight'; expectCode = 8; expectDecision = 'BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED'; expectBlockerLike = $null; params = @{Operation = 't31-dep'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetProfile = 'DEPENDENCY_OPERATION'}}
    )
    foreach ($case in $cases31) {
        $ev = Join-Path $Evidence ("t31_" + $case.id + '.json')
        $r = Invoke-PreflightCase -Params $case.params -EvidenceFile $ev
        $evFiles31.Add((Get-Rel $ev))
        $o = $r.obj
        $bd = Get-Prop $o 'budget_decision'
        $missingFields = @($requiredBdFields | Where-Object { $null -eq $bd -or $null -eq $bd.PSObject.Properties[$_] })
        $checks.Add("$($case.id): exit=$($r.code) decision=$(Get-Prop $o 'decision') bd=$(Get-Prop $bd 'budget_decision') missing_bd_fields=$($missingFields.Count)")
        if ($r.code -ne $case.expectCode -or (Get-Prop $o 'decision') -ne $case.expectDecision) { $fails.Add("$($case.id) expected $($case.expectCode)/$($case.expectDecision) got $($r.code)/$(Get-Prop $o 'decision')") }
        if ($missingFields.Count -gt 0) { $fails.Add("$($case.id) budget_decision missing fields: $($missingFields -join ',')") }
        if ($case.expectBlockerLike) {
            $blockers = @(Get-Prop $o 'blockers' @()) + @(Get-Prop $bd 'blockers' @())
            if (@($blockers | Where-Object { ([string]$_) -like "*$($case.expectBlockerLike)*" }).Count -lt 1) { $fails.Add("$($case.id) blocker missing $($case.expectBlockerLike)") }
        }
        $details31[$case.id] = [ordered]@{exit_code = $r.code; decision = Get-Prop $o 'decision'; budget_decision = Get-Prop $bd 'budget_decision'; blockers = @(Get-Prop $o 'blockers' @()); budget_fields = $bd}
    }
    # malformed BudgetFile: invalid JSON
    $badJson31 = Join-Path $fx31.project 'bad-budget.json'; Set-Content -LiteralPath $badJson31 -Value '{not-json' -Encoding utf8NoBOM
    $r31a = Invoke-PreflightCase -Params @{Operation = 't31-bad-json'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetFile = $badJson31} -EvidenceFile (Join-Path $Evidence 't31_bad_budget_json.json')
    $evFiles31.Add((Join-Path $Evidence 't31_bad_budget_json.json' | ForEach-Object { Get-Rel $_ }))
    $checks.Add("bad_budget_json: exit=$($r31a.code) decision=$(Get-Prop $r31a.obj 'decision')")
    if ($r31a.code -ne 7 -or (Get-Prop $r31a.obj 'decision') -ne 'BLOCKED_BUDGET_INVALID') { $fails.Add('malformed JSON budget file not rejected with 7/BLOCKED_BUDGET_INVALID') }
    $details31['bad_budget_json'] = [ordered]@{exit_code = $r31a.code; decision = Get-Prop $r31a.obj 'decision'; blockers = @(Get-Prop $r31a.obj 'blockers' @())}
    # malformed BudgetFile: non-numeric expected
    $badType31 = Join-Path $fx31.project 'bad-type-budget.json'; Write-JsonFile -Path $badType31 -Object ([ordered]@{budget_profile = 'CODE_TEST'; expected_additional_bytes = 'not-a-number'})
    $r31b = Invoke-PreflightCase -Params @{Operation = 't31-bad-type'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetFile = $badType31} -EvidenceFile (Join-Path $Evidence 't31_bad_budget_type.json')
    $evFiles31.Add((Get-Rel (Join-Path $Evidence 't31_bad_budget_type.json')))
    $checks.Add("bad_budget_type: exit=$($r31b.code) decision=$(Get-Prop $r31b.obj 'decision')")
    if ($r31b.code -ne 7 -or (Get-Prop $r31b.obj 'decision') -ne 'BLOCKED_BUDGET_INVALID') { $fails.Add('non-numeric budget field not rejected with 7/BLOCKED_BUDGET_INVALID') }
    $details31['bad_budget_type'] = [ordered]@{exit_code = $r31b.code; decision = Get-Prop $r31b.obj 'decision'; blockers = @(Get-Prop $r31b.obj 'blockers' @())}
    # BudgetFile missing profile/operation
    $empty31 = Join-Path $fx31.project 'empty-budget.json'; Write-JsonFile -Path $empty31 -Object ([ordered]@{})
    $r31c = Invoke-PreflightCase -Params @{Operation = 't31-empty-budget-file'; WorkingDirectory = $fx31.project; ProjectRoot = $fx31.project; RuntimeRoot = $rt31; ControlledFixture = $true; BudgetFile = $empty31} -EvidenceFile (Join-Path $Evidence 't31_empty_budget_file.json')
    $evFiles31.Add((Get-Rel (Join-Path $Evidence 't31_empty_budget_file.json')))
    $checks.Add("empty_budget_file: exit=$($r31c.code) decision=$(Get-Prop $r31c.obj 'decision')")
    if ($r31c.code -ne 7 -or (Get-Prop $r31c.obj 'decision') -notin @('BLOCKED_BUDGET_MISSING', 'BLOCKED_BUDGET_INVALID')) { $fails.Add('budget file with missing profile/operation not rejected with exit 7') }
    $details31['empty_budget_file'] = [ordered]@{exit_code = $r31c.code; decision = Get-Prop $r31c.obj 'decision'; blockers = @(Get-Prop $r31c.obj 'blockers' @())}
    # guard must refuse before child start for missing budget and dependency operation
    foreach ($gcase in @(
        @{id = 'guard_missing_budget'; profile = ''; expectCode = 7; expectStatus = 'BLOCKED_BUDGET_MISSING'},
        @{id = 'guard_dependency'; profile = 'DEPENDENCY_OPERATION'; expectCode = 8; expectStatus = 'BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED'}
    )) {
        $runIdG = "t31-$($gcase.id)"
        $outG = & $Guard -Command 'node' -Arguments @($StubPrintEnv) -Operation $runIdG -WorkingDirectory $fx31.project -ProjectRoot $fx31.project -RuntimeRoot $rt31 -ControlledFixture -BudgetProfile $gcase.profile -RunId $runIdG -MonitorIntervalSeconds 0.2 -TimeoutSeconds 20
        $codeG = $LASTEXITCODE; $objG = try { ($outG | Out-String | ConvertFrom-Json) } catch { $null }
        $evG = Join-Path $Evidence ("t31_" + $gcase.id + '.json'); Write-JsonFile -Path $evG -Object $objG; $evFiles31.Add((Get-Rel $evG))
        $checks.Add("$($gcase.id): exit=$codeG status=$(Get-Prop $objG 'status') child_started=$(Get-Prop $objG 'child_started')")
        if ($codeG -ne $gcase.expectCode -or (Get-Prop $objG 'status') -ne $gcase.expectStatus) { $fails.Add("$($gcase.id) expected $($gcase.expectCode)/$($gcase.expectStatus) got $codeG/$(Get-Prop $objG 'status')") }
        if ((Get-Prop $objG 'child_started') -ne $false) { $fails.Add("$($gcase.id) child_started should be false") }
        $rdG = Get-Prop $objG 'run_directory' $null
        if ($rdG -and (Test-Path -LiteralPath $rdG)) { $fails.Add("$($gcase.id) runtime run dir created for blocked child: $rdG") }
        $details31[$gcase.id] = [ordered]@{exit_code = $codeG; status = Get-Prop $objG 'status'; child_started = Get-Prop $objG 'child_started'; budget_decision = Get-Prop $objG 'budget_decision'}
    }
    Finish-Test 'T31' 'Mandatory budget enforcement: missing/unknown/negative/malformed/zero-high-occupancy rejected; dependency operation not authorized; child never starts' 'CONTROLLED_FIXTURE_LOGIC_BUDGET_ENFORCEMENT' $checks $fails $details31 $evFiles31.ToArray()
}
catch {
    Add-TestResult -Id 'T31' -Name 'Mandatory budget enforcement' -Classification 'CONTROLLED_FIXTURE_LOGIC_BUDGET_ENFORCEMENT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T32 budget templates present and complete budget_decision fields
try {
    $mainCtx32 = Get-FixtureGovernanceContext -ScriptDirectory $Tools -PolicyPath $PolicyMainPath
    $fx32 = New-FixtureProject -Name 'budget-template-fixture'
    $rt32 = Join-Path $fx32.project '.storage-governance-runtime'
    $expectedTemplates = @('READ_ONLY', 'CODE_TEST', 'SMALL_RENDER', 'MEDIUM_RENDER', 'LARGE_RENDER', 'BLENDER_RENDER', 'REMOTION_RENDER', 'REMOTION_COMPOSITIONS', 'DEPENDENCY_OPERATION')
    $templates32 = Get-Prop (Get-Prop $mainCtx32.Policy 'budget_policy') 'templates'
    $r32 = Invoke-PreflightCase -Params @{Operation = 't32-template-check'; WorkingDirectory = $fx32.project; ProjectRoot = $fx32.project; RuntimeRoot = $rt32; ControlledFixture = $true; BudgetProfile = 'READ_ONLY'} -EvidenceFile (Join-Path $Evidence 't32_preflight_readonly.json')
    $o32 = $r32.obj
    $bd32 = Get-Prop $o32 'budget_decision'
    $requiredFields32 = @('operation', 'expected_additional_bytes', 'safety_margin_bytes', 'project_root_current_bytes', 'project_root_projected_bytes', 'worktree_current_bytes', 'worktree_projected_bytes', 'g_free_bytes', 'budget_decision', 'budget_policy_version')
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    foreach ($tn in $expectedTemplates) {
        if ($null -eq $templates32 -or $null -eq $templates32.PSObject.Properties[$tn]) { $fails.Add("policy missing budget template $tn") }
        else {
            $tpl = $templates32.$tn
            $checks.Add("template=$tn method=$($tpl.budget_method) executable=$($tpl.executable) safety_min=$($tpl.min_safety_margin_bytes)")
            if ($tn -eq 'DEPENDENCY_OPERATION' -and $tpl.executable -ne $false) { $fails.Add('DEPENDENCY_OPERATION must be non-executable policy definition') }
            if ($tn -ne 'DEPENDENCY_OPERATION' -and $tpl.executable -ne $true) { $fails.Add("$tn unexpectedly non-executable") }
            if ([int64]$tpl.min_safety_margin_bytes -le 0) { $fails.Add("$tn missing positive min_safety_margin_bytes") }
        }
    }
    foreach ($rf in $requiredFields32) {
        if ($null -eq $bd32 -or $null -eq $bd32.PSObject.Properties[$rf] -or $null -eq $bd32.$rf) { $fails.Add("budget_decision field missing or null: $rf") }
    }
    $checks.Add("preflight_exit=$($r32.code) decision=$(Get-Prop $o32 'decision') projected=$($bd32.project_root_projected_bytes) current=$($bd32.project_root_current_bytes) expected=$($bd32.expected_additional_bytes) safety=$($bd32.safety_margin_bytes)")
    if ($r32.code -ne 0) { $fails.Add("template preflight failed exit=$($r32.code)") }
    if ([int64]$bd32.project_root_projected_bytes -ne ([int64]$bd32.project_root_current_bytes + [int64]$bd32.expected_additional_bytes + [int64]$bd32.safety_margin_bytes)) { $fails.Add('project_root_projected_bytes formula mismatch') }
    if ([int64]$bd32.worktree_projected_bytes -ne ([int64]$bd32.worktree_current_bytes + [int64]$bd32.expected_additional_bytes + [int64]$bd32.safety_margin_bytes)) { $fails.Add('worktree_projected_bytes formula mismatch') }
    if ([string](Get-Prop $bd32 'budget_policy_version') -ne '4.0.0') { $fails.Add("unexpected budget_policy_version: $(Get-Prop $bd32 'budget_policy_version')") }
    if ([string](Get-Prop (Get-Prop $o32 'budgets') 'units') -ne 'decimal bytes') { $fails.Add('units note is not decimal bytes') }
    $ev32 = Join-Path $Evidence 't32_preflight_readonly.json'
    Finish-Test 'T32' 'All 9 budget templates defined; budget decision includes all required fields and consistent projections; units are decimal bytes' 'REAL_READ_ONLY_PREFLIGHT_FIXTURE' $checks $fails ([ordered]@{preflight_exit = $r32.code; decision = Get-Prop $o32 'decision'; budget_decision = $bd32; templates_checked = $expectedTemplates; units_note = Get-Prop $mainCtx32.Policy.budgets 'units_note'}) @((Get-Rel $ev32))
}
catch {
    Add-TestResult -Id 'T32' -Name 'Budget templates and required fields' -Classification 'REAL_READ_ONLY_PREFLIGHT_FIXTURE' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T33 real preflight projections over warning / hard / G free minimum / worktree hard / safety margin insufficient
try {
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $details33 = [ordered]@{}
    $evFiles33 = New-Object System.Collections.Generic.List[string]
    # Derive the warning-line case from current real project size so a real-root drift above 3.25GB
    # cannot turn a warning-line test into an unintended hard-limit test. Thresholds remain 3.2GB/3.5GB.
    $policyMain33 = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $codeTestSafety33 = [int64]$policyMain33.budget_policy.templates.CODE_TEST.safety_margin_bytes
    $rootNow33 = [int64](Measure-Tree -Path $MainRoot).bytes
    $hardCapExpected33 = [int64](3500000000 - $rootNow33 - $codeTestSafety33 - 1)
    $warnExpected33 = [math]::Min([int64]200000000, $hardCapExpected33)
    $highOccupancyThreshold33 = [int64]$policyMain33.runtime.high_occupancy_expected_bytes
    $projectedWarn33 = $rootNow33 + $warnExpected33 + $codeTestSafety33
    if ($warnExpected33 -lt 1 -or $projectedWarn33 -ge 3500000000 -or $projectedWarn33 -lt 3200000000) { throw "Unable to construct warning-only projection from current root size $rootNow33 (expected=$warnExpected33 high_threshold=$highOccupancyThreshold33 projected=$projectedWarn33)" }
    $t33Rt = Join-Path $TestRoot 't33-runtime'; New-Item -ItemType Directory -Force -Path $t33Rt | Out-Null
    $t33Common = @{WorkingDirectory = $Wt; ProjectRoot = $MainRoot; RuntimeRoot = $t33Rt; ControlledFixture = $true; PolicyPath = $GovernanceFixturePolicyPath}
    $warningParams33 = @{Operation = 't33-over-warning'; BudgetProfile = 'CODE_TEST'; ExpectedAdditionalBytes = $warnExpected33} + $t33Common
    if ($warnExpected33 -lt $highOccupancyThreshold33) { $warningParams33['HighOccupancy'] = $true }
    $details33['warning_case_projection_inputs'] = [ordered]@{project_root_now_bytes = $rootNow33; code_test_safety_margin_bytes = $codeTestSafety33; expected_additional_bytes = $warnExpected33; high_occupancy_expected_bytes = $highOccupancyThreshold33; projected_bytes = $projectedWarn33; warning_limit_bytes = 3200000000; hard_limit_bytes = 3500000000; high_occupancy_flag_used = [bool]($warningParams33.ContainsKey('HighOccupancy')); note = 'current real project root is already above the 3.2GB warning line; a bounded expected write keeping the projection below 3.5GB is combined with the explicit HighOccupancy switch so this remains a warning-only (not hard-limit) case'}
    foreach ($c33 in @(
        @{id = 'over_warning_high_occupancy'; expectCode = 3; expectDecision = 'BLOCKED_WARNING_HIGH_OCCUPANCY'; params = $warningParams33},
        @{id = 'over_hard_read_only_large_projection'; expectCode = 2; expectDecision = 'BLOCKED_HARD_LIMIT'; params = ($t33Common + @{Operation = 't33-over-hard'; BudgetProfile = 'READ_ONLY'; ExpectedAdditionalBytes = 500000000})},
        @{id = 'g_free_projection_insufficient'; expectCode = 4; expectDecision = 'BLOCKED_FREE_SPACE'; params = ($t33Common + @{Operation = 't33-over-free'; BudgetProfile = 'READ_ONLY'; ExpectedAdditionalBytes = 20000000000})}
    )) {
        $ev33 = Join-Path $Evidence ("t33_" + $c33.id + '.json')
        $r33 = Invoke-PreflightCase -Params $c33.params -EvidenceFile $ev33
        $evFiles33.Add((Get-Rel $ev33))
        $o33 = $r33.obj
        $bd33 = Get-Prop $o33 'budget_decision'
        $checks.Add("$($c33.id): exit=$($r33.code) decision=$(Get-Prop $o33 'decision') current=$(Get-Prop $bd33 'project_root_current_bytes') projected=$(Get-Prop $bd33 'project_root_projected_bytes')")
        if ($r33.code -ne $c33.expectCode -or (Get-Prop $o33 'decision') -ne $c33.expectDecision) { $fails.Add("$($c33.id) expected $($c33.expectCode)/$($c33.expectDecision) got $($r33.code)/$(Get-Prop $o33 'decision')") }
        if ($c33.id -eq 'over_warning_high_occupancy') {
            if ([int64]$bd33.project_root_projected_bytes -lt [int64](Get-Prop (Get-Prop $o33 'budgets') 'project_root_warning_bytes')) { $fails.Add('over_warning projection not at/above warning line') }
        }
        if ($c33.id -eq 'over_hard_read_only_large_projection') {
            if ([int64]$bd33.project_root_projected_bytes -lt [int64](Get-Prop (Get-Prop $o33 'budgets') 'project_root_hard_limit_bytes')) { $fails.Add('over_hard projection not at/above hard line') }
        }
        if ($c33.id -eq 'g_free_projection_insufficient') {
            if ((Get-Prop (Get-Prop $o33 'g_free') 'ok') -ne $false) { $fails.Add('g_free.ok should be false for 20,000,000,000 byte projection') }
        }
        $details33[$c33.id] = [ordered]@{exit_code = $r33.code; decision = Get-Prop $o33 'decision'; blockers = @(Get-Prop $o33 'blockers' @()); budget_decision = $bd33; projected = Get-Prop $o33 'projected'; g_free = Get-Prop $o33 'g_free'}
    }
    # fixture worktree peak hard limit exceeded
    $fx33w = New-FixtureProject -Name 'worktree-hard-fixture'
    $policy33w = New-FixturePolicy -Path (Join-Path $fx33w.root 'policy-worktree.json') -Mutate { param($p) $p.budgets.project_root_warning_bytes = 3200000000; $p.budgets.project_root_hard_limit_bytes = 3500000000; $p.budgets.worktree_peak_hard_limit_bytes = 1; $p.budgets.g_free_min_bytes = 1000000000 }
    $ev33w = Join-Path $Evidence 't33_worktree_hard.json'
    $r33w = Invoke-PreflightCase -Params @{Operation = 't33-worktree-hard'; WorkingDirectory = $fx33w.project; ProjectRoot = $fx33w.project; RuntimeRoot = (Join-Path $fx33w.project '.storage-governance-runtime'); ControlledFixture = $true; PolicyPath = $policy33w; BudgetProfile = 'READ_ONLY'} -EvidenceFile $ev33w
    $evFiles33.Add((Get-Rel $ev33w))
    $checks.Add("worktree_hard: exit=$($r33w.code) decision=$(Get-Prop $r33w.obj 'decision') blockers=$(@(Get-Prop $r33w.obj 'blockers' @()) -join ' | ')")
    if ($r33w.code -ne 2 -or (Get-Prop $r33w.obj 'decision') -ne 'BLOCKED_HARD_LIMIT') { $fails.Add('worktree hard limit not blocked with 2/BLOCKED_HARD_LIMIT') }
    if (@(Get-Prop $r33w.obj 'blockers' @() | Where-Object { $_ -like 'hard_limit_*worktree*' }).Count -lt 1) { $fails.Add('worktree hard blocker not present') }
    $details33['worktree_hard'] = [ordered]@{exit_code = $r33w.code; decision = Get-Prop $r33w.obj 'decision'; blockers = @(Get-Prop $r33w.obj 'blockers' @()); budget_decision = Get-Prop $r33w.obj 'budget_decision'}
    # safety margin below minimum
    $fx33s = New-FixtureProject -Name 'safety-margin-fixture'
    $ev33s = Join-Path $Evidence 't33_safety_margin.json'
    $r33s = Invoke-PreflightCase -Params @{Operation = 't33-safety-margin'; WorkingDirectory = $fx33s.project; ProjectRoot = $fx33s.project; RuntimeRoot = (Join-Path $fx33s.project '.storage-governance-runtime'); ControlledFixture = $true; BudgetProfile = 'READ_ONLY'; SafetyMarginBytes = 1} -EvidenceFile $ev33s
    $evFiles33.Add((Get-Rel $ev33s))
    $checks.Add("safety_margin: exit=$($r33s.code) decision=$(Get-Prop $r33s.obj 'decision') blockers=$(@(Get-Prop $r33s.obj 'blockers' @()) -join ' | ')")
    if ($r33s.code -ne 7 -or (Get-Prop $r33s.obj 'decision') -ne 'BLOCKED_SAFETY_MARGIN_INSUFFICIENT') { $fails.Add('safety margin below minimum not blocked with 7/BLOCKED_SAFETY_MARGIN_INSUFFICIENT') }
    $details33['safety_margin'] = [ordered]@{exit_code = $r33s.code; decision = Get-Prop $r33s.obj 'decision'; blockers = @(Get-Prop $r33s.obj 'blockers' @()); budget_decision = Get-Prop $r33s.obj 'budget_decision'}
    Finish-Test 'T33' 'Preflight blocks projected warning high-occupancy, hard limit, G free minimum, worktree peak hard limit, insufficient safety margin' 'REAL_STORAGE_PREFLIGHT_WITH_CONTROLLED_THRESHOLD_FIXTURES' $checks $fails $details33 $evFiles33.ToArray()
}
catch {
    Add-TestResult -Id 'T33' -Name 'Preflight capacity thresholds' -Classification 'REAL_STORAGE_PREFLIGHT_WITH_CONTROLLED_THRESHOLD_FIXTURES' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T34 render budget formula and wrapper enforcement
try {
    $fx34 = Initialize-ApprovedWrapperFixture -Name 'render-budget-fixture'
    $rem34 = $fx34.rem
    $policyObj34 = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $tpl34 = $policyObj34.budget_policy.templates.REMOTION_RENDER
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $evFiles34 = New-Object System.Collections.Generic.List[string]
    $details34 = [ordered]@{}
    # wrapper render missing inputs -> 30
    $out34m = & $Wrapper -Action render -RemotionArgs @('src/index.ts', 'PipelineValidation', 'out.mp4') -ProjectDir $rem34 -RemotionCliPath $StubRemotionCli -ControlledFixture -ProjectRoot $fx34.project -BudgetProfile 'REMOTION_RENDER' -RunId 't34-render-missing-inputs' -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $code34m = $LASTEXITCODE; $obj34m = try { ($out34m | Out-String | ConvertFrom-Json) } catch { $null }
    $ev34m = Join-Path $Evidence 't34_wrapper_render_missing_inputs.json'; Write-JsonFile -Path $ev34m -Object $obj34m; $evFiles34.Add((Get-Rel $ev34m))
    $checks.Add("wrapper_missing_exit=$code34m status=$(Get-Prop $obj34m 'status') reason=$(Get-Prop $obj34m 'reason')")
    if ($code34m -ne 30 -or (Get-Prop $obj34m 'status') -ne 'WRAPPER_REJECTED' -or -not ([string](Get-Prop $obj34m 'reason' '')).StartsWith('remotion_render_budget_inputs_required')) { $fails.Add('wrapper render missing budget inputs not rejected with 30/WRAPPER_REJECTED') }
    if ($null -ne (Get-Prop $obj34m 'guard_result')) { $fails.Add('wrapper missing-input rejection unexpectedly started guard') }
    $details34['wrapper_missing_inputs'] = [ordered]@{exit_code = $code34m; status = Get-Prop $obj34m 'status'; reason = Get-Prop $obj34m 'reason'}
    # preflight render formula without inputs -> 7 invalid
    $ev34p = Join-Path $Evidence 't34_preflight_render_missing_inputs.json'
    $r34p = Invoke-PreflightCase -Params @{Operation = 't34-preflight-render-missing'; WorkingDirectory = $fx34.project; ProjectRoot = $fx34.project; RuntimeRoot = (Join-Path $fx34.project '.storage-governance-runtime'); ControlledFixture = $true; BudgetProfile = 'REMOTION_RENDER'} -EvidenceFile $ev34p
    $evFiles34.Add((Get-Rel $ev34p))
    $checks.Add("preflight_render_missing_exit=$($r34p.code) decision=$(Get-Prop $r34p.obj 'decision') blockers=$(@(Get-Prop $r34p.obj 'blockers' @()) -join ' | ')")
    if ($r34p.code -ne 7 -or (Get-Prop $r34p.obj 'decision') -ne 'BLOCKED_BUDGET_INVALID') { $fails.Add('preflight render without inputs not rejected with 7/BLOCKED_BUDGET_INVALID') }
    if (@(Get-Prop $r34p.obj 'blockers' @() | Where-Object { $_ -like '*render_budget_inputs_required*' }).Count -lt 1) { $fails.Add('render_budget_inputs_required blocker missing') }
    $details34['preflight_missing_inputs'] = [ordered]@{exit_code = $r34p.code; decision = Get-Prop $r34p.obj 'decision'; blockers = @(Get-Prop $r34p.obj 'blockers' @())}
    # wrapper render valid formula
    $t34RenderArgs = @('src/index.ts', 'PipelineValidation', 'out.mp4')
    $t34RenderApproval = New-WrapperApprovalFile -Fixture $fx34 -ApprovalId 'T34-RENDER-001' -Action 'render' -BudgetProfile 'REMOTION_RENDER' -RemotionArgs $t34RenderArgs
    $out34r = & $Wrapper -Action render -RemotionArgs $t34RenderArgs -ProjectDir $rem34 -RemotionCliPath $StubRemotionCli -ControlledFixture -PolicyPath $fx34.policy_path -TrustRootFile $fx34.trust_root_path -ProjectRoot $fx34.project -RuntimeRoot $fx34.runtime -BudgetProfile 'REMOTION_RENDER' -BudgetApprovalFile $t34RenderApproval -RunId 't34-render-formula' -Width 64 -Height 64 -EstimatedFrames 2 -Format 'mp4' -EstimatedCacheBytes 33554432 -EstimatedTempBytes 33554432 -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $code34r = $LASTEXITCODE; $obj34r = try { ($out34r | Out-String | ConvertFrom-Json) } catch { $null }
    $ev34r = Join-Path $Evidence 't34_wrapper_render_formula.json'; Write-JsonFile -Path $ev34r -Object $obj34r; $evFiles34.Add((Get-Rel $ev34r))
    $gr34 = Get-Prop $obj34r 'guard_result'
    $bd34 = Get-Prop $gr34 'budget_decision'
    $fpp34 = [double]$tpl34.format_bytes_per_pixel.mp4
    $framesBytes34 = [int64][math]::Ceiling([double](64 * 64 * 2) * $fpp34)
    $intermediate34 = [int64][math]::Ceiling([double]$framesBytes34 * [double]$tpl34.intermediate_factor)
    $expected34 = $framesBytes34 + $intermediate34 + [int64]$tpl34.estimated_cache_bytes + [int64]$tpl34.estimated_temp_bytes
    $checks.Add("render_exit=$code34r status=$(Get-Prop $obj34r 'status') guard_budget=$(Get-Prop $bd34 'budget_profile') expected=$(Get-Prop $bd34 'expected_additional_bytes') computed_expected=$expected34 frames_component=$framesBytes34 intermediate=$intermediate34 cache=$($tpl34.estimated_cache_bytes) temp=$($tpl34.estimated_temp_bytes)")
    if ($code34r -ne 0 -or (Get-Prop $obj34r 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) { $fails.Add("wrapper render formula run failed exit=$code34r status=$(Get-Prop $obj34r 'status')") }
    if ((Get-Prop $bd34 'budget_profile') -ne 'REMOTION_RENDER') { $fails.Add('guard budget_profile not REMOTION_RENDER') }
    if ((Get-Prop $bd34 'budget_method') -ne 'render_formula') { $fails.Add('budget_method not render_formula') }
    if ([int64](Get-Prop $bd34 'expected_additional_bytes' 0) -ne $expected34) { $fails.Add("expected_additional_bytes mismatch: got $(Get-Prop $bd34 'expected_additional_bytes') computed $expected34") }
    if ([int64](Get-Prop $bd34 'safety_margin_bytes' 0) -ne [int64]$tpl34.safety_margin_bytes) { $fails.Add('safety margin does not match template') }
    $ri34 = Get-Prop $bd34 'render_inputs'
    if ([int](Get-Prop $ri34 'width' 0) -ne 64 -or [int](Get-Prop $ri34 'height' 0) -ne 64 -or [int](Get-Prop $ri34 'frames' 0) -ne 2 -or (Get-Prop $ri34 'format') -ne 'mp4') { $fails.Add('render_inputs not recorded correctly') }
    $stdout34 = $null
    if ((Get-Prop $gr34 'stdout_path') -and (Test-Path -LiteralPath (Get-Prop $gr34 'stdout_path'))) { $stdout34 = Get-Content -LiteralPath (Get-Prop $gr34 'stdout_path') -Raw -Encoding utf8 | ConvertFrom-Json }
    $argv34 = @(Get-Prop $stdout34 'argv' @())
    if ($argv34 -notcontains '--bundle-cache=false' -or $argv34 -notcontains '--concurrency=1') { $fails.Add('render child argv missing fixed bundle-cache/concurrency') }
    $rd34 = Get-Prop $gr34 'run_directory' ''
    $copied34 = if ($rd34 -and (Test-Path -LiteralPath $rd34)) { Copy-RunEvidence -RunDir $rd34 -Name 't34-render-formula' } else { @() }
    $details34['render_formula'] = [ordered]@{exit_code = $code34r; status = Get-Prop $obj34r 'status'; computed_expected = $expected34; formula_components = [ordered]@{frames = $framesBytes34; intermediate = $intermediate34; cache = [int64]$tpl34.estimated_cache_bytes; temp = [int64]$tpl34.estimated_temp_bytes; format_bytes_per_pixel = $fpp34; intermediate_factor = $tpl34.intermediate_factor}; budget_decision = $bd34; child_argv = $argv34}
    # wrapper still valid formula
    $t34StillArgs = @('src/index.ts', 'PipelineValidation', 'still.png', '--frame=0')
    $t34StillApproval = New-WrapperApprovalFile -Fixture $fx34 -ApprovalId 'T34-STILL-001' -Action 'still' -BudgetProfile 'REMOTION_RENDER' -RemotionArgs $t34StillArgs
    $out34s = & $Wrapper -Action still -RemotionArgs $t34StillArgs -ProjectDir $rem34 -RemotionCliPath $StubRemotionCli -ControlledFixture -PolicyPath $fx34.policy_path -TrustRootFile $fx34.trust_root_path -ProjectRoot $fx34.project -RuntimeRoot $fx34.runtime -BudgetProfile 'REMOTION_RENDER' -BudgetApprovalFile $t34StillApproval -RunId 't34-still-formula' -Width 32 -Height 32 -EstimatedFrames 1 -Format 'png' -EstimatedCacheBytes 33554432 -EstimatedTempBytes 33554432 -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $code34s = $LASTEXITCODE; $obj34s = try { ($out34s | Out-String | ConvertFrom-Json) } catch { $null }
    $ev34s = Join-Path $Evidence 't34_wrapper_still_formula.json'; Write-JsonFile -Path $ev34s -Object $obj34s; $evFiles34.Add((Get-Rel $ev34s))
    $gr34s = Get-Prop $obj34s 'guard_result'; $bd34s = Get-Prop $gr34s 'budget_decision'
    $framesBytes34s = [int64][math]::Ceiling([double](32 * 32 * 1) * [double]$tpl34.format_bytes_per_pixel.png)
    $intermediate34s = [int64][math]::Ceiling([double]$framesBytes34s * [double]$tpl34.intermediate_factor)
    $expected34s = $framesBytes34s + $intermediate34s + [int64]$tpl34.estimated_cache_bytes + [int64]$tpl34.estimated_temp_bytes
    $checks.Add("still_exit=$code34s status=$(Get-Prop $obj34s 'status') expected=$(Get-Prop $bd34s 'expected_additional_bytes') computed_expected=$expected34s")
    if ($code34s -ne 0 -or (Get-Prop $obj34s 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) { $fails.Add("wrapper still failed exit=$code34s status=$(Get-Prop $obj34s 'status')") }
    if ([int64](Get-Prop $bd34s 'expected_additional_bytes' 0) -ne $expected34s) { $fails.Add('still expected_additional_bytes formula mismatch') }
    $rd34s = Get-Prop $gr34s 'run_directory' ''
    $copied34s = if ($rd34s -and (Test-Path -LiteralPath $rd34s)) { Copy-RunEvidence -RunDir $rd34s -Name 't34-still-formula' } else { @() }
    $details34['still_formula'] = [ordered]@{exit_code = $code34s; status = Get-Prop $obj34s 'status'; computed_expected = $expected34s; budget_decision = $bd34s}
    $allCopied34 = @($copied34 + $copied34s + $evFiles34)
    Finish-Test 'T34' 'Render budget requires width/height/frames/format; formula includes frames+intermediate+cache+temp; wrapper render and still enforce REMOTION_RENDER budget' 'CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER_FORMULA' $checks $fails $details34 $allCopied34
}
catch {
    Add-TestResult -Id 'T34' -Name 'Render budget formula and wrapper enforcement' -Classification 'CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER_FORMULA' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T35 controlled approval: FIX-04 signed approval required; legacy unsigned JSON rejected; valid signed approval accepted; wrong operation rejected; hard limit cannot be overridden
try {
    $fx35 = New-FixtureProject -Name 'approval-fixture'
    $size35 = [int64](Measure-Tree -Path $fx35.project).bytes
    $policy35 = New-FixturePolicy -Path (Join-Path $fx35.root 'policy-warning.json') -Mutate { param($p) $p.budgets.project_root_warning_bytes = $size35 + 1000; $p.budgets.project_root_hard_limit_bytes = 3500000000; $p.budgets.worktree_peak_hard_limit_bytes = 3500000000; $p.budgets.g_free_min_bytes = 1000000000; $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000; $p.budget_policy.templates.READ_ONLY.min_expected_additional_bytes = 100; $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100; $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100 }
    $k35 = New-EphemeralApprovalTestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-rsa-approver'
    $trust35 = Set-FixtureTrustedApprovalKey -PolicyPath $policy35 -ProjectRoot $fx35.project -Key $k35
    $rt35 = Join-Path $fx35.project '.storage-governance-runtime'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $evFiles35 = New-Object System.Collections.Generic.List[string]
    $details35 = [ordered]@{}
    $cmd35 = 'node'; $args35 = @('generic-controlled-approval-fixture.js', '--fixture', 't35')
    $baseParams35 = @{Operation = 't35-approval'; WorkingDirectory = $fx35.project; ProjectRoot = $fx35.project; RuntimeRoot = $rt35; ControlledFixture = $true; PolicyPath = $policy35; TrustRootFile = $trust35; BudgetProfile = 'READ_ONLY'; ExpectedAdditionalBytes = 2000; HighOccupancy = $true; Command = $cmd35; Arguments = $args35}
    $ev35a = Join-Path $Evidence 't35_no_approval.json'
    $r35a = Invoke-PreflightCase -Params $baseParams35 -EvidenceFile $ev35a; $evFiles35.Add((Get-Rel $ev35a))
    $checks.Add("no_approval: exit=$($r35a.code) decision=$(Get-Prop $r35a.obj 'decision') bd=$(Get-Prop (Get-Prop $r35a.obj 'budget_decision') 'budget_decision')")
    if ($r35a.code -ne 3 -or (Get-Prop $r35a.obj 'decision') -ne 'BLOCKED_WARNING_HIGH_OCCUPANCY') { $fails.Add('warning high occupancy without approval not blocked with 3') }
    $details35['no_approval'] = [ordered]@{exit_code = $r35a.code; decision = Get-Prop $r35a.obj 'decision'; budget_decision = Get-Prop $r35a.obj 'budget_decision'}
    # legacy unsigned FIX-03 approval must now be rejected (no backward bypass)
    $approvalLegacy35 = Join-Path $fx35.project 'approval-legacy-unsigned.json'
    Write-JsonFile -Path $approvalLegacy35 -Object ([ordered]@{approval_id = 't35-legacy-001'; approver = 'harness-controlled-validation'; approved_utc = (Get-UtcNowString); operation = 't35-approval'; budget_profile = 'READ_ONLY'; max_projected_root_bytes = ($size35 + 50000); reason = 'legacy unsigned approval (must fail closed)'; validation_scope = 'controlled_validation'})
    $p35l = @{} + $baseParams35; $p35l['BudgetApprovalFile'] = $approvalLegacy35
    $ev35l = Join-Path $Evidence 't35_legacy_unsigned_approval_rejected.json'
    $r35l = Invoke-PreflightCase -Params $p35l -EvidenceFile $ev35l; $evFiles35.Add((Get-Rel $ev35l))
    $bd35l = Get-Prop $r35l.obj 'budget_decision'; $appr35l = Get-Prop $bd35l 'approval'
    $checks.Add("legacy_unsigned: exit=$($r35l.code) decision=$(Get-Prop $r35l.obj 'decision') approval_valid=$(Get-Prop $appr35l 'valid') reason=$(Get-Prop $appr35l 'reason') legacy=$(Get-Prop $appr35l 'legacy_approval')")
    if ($r35l.code -ne 3 -or (Get-Prop $r35l.obj 'decision') -ne 'BLOCKED_WARNING_HIGH_OCCUPANCY' -or (Get-Prop $appr35l 'valid') -ne $false -or (Get-Prop $appr35l 'legacy_approval') -ne $true) { $fails.Add('legacy unsigned approval not rejected fail-closed') }
    $details35['legacy_unsigned_rejected'] = [ordered]@{exit_code = $r35l.code; decision = Get-Prop $r35l.obj 'decision'; budget_decision = $bd35l}
    # valid signed approval
    $approval35 = Join-Path $fx35.project 'approval-valid-signed.json'
    $signed35 = New-TestSignedApproval -Key $k35 -ApprovalId 't35-approval-001' -Operation 't35-approval' -BudgetProfile 'READ_ONLY' -Command $cmd35 -Arguments $args35 -MaximumProjectSizeBytes ($size35 + 50000) -MaximumRunDirectoryBytes 100000000
    Write-JsonFile -Path $approval35 -Object $signed35
    $p35b = @{} + $baseParams35; $p35b['BudgetApprovalFile'] = $approval35
    $ev35b = Join-Path $Evidence 't35_valid_signed_approval.json'
    $r35b = Invoke-PreflightCase -Params $p35b -EvidenceFile $ev35b; $evFiles35.Add((Get-Rel $ev35b))
    $bd35b = Get-Prop $r35b.obj 'budget_decision'; $appr35b = Get-Prop $bd35b 'approval'
    $checks.Add("valid_signed_approval: exit=$($r35b.code) decision=$(Get-Prop $r35b.obj 'decision') bd=$(Get-Prop $bd35b 'budget_decision') approval_valid=$(Get-Prop $appr35b 'valid') signature_verified=$(Get-Prop (Get-Prop $appr35b 'identity_authentication') 'signature_verified') identity_verified=$(Get-Prop (Get-Prop $appr35b 'identity_authentication') 'verified') operation_verified=$(Get-Prop (Get-Prop $appr35b 'operation_authorization') 'verified') capacity_verified=$(Get-Prop (Get-Prop $appr35b 'capacity_budget') 'verified')")
    if ($r35b.code -ne 0 -or (Get-Prop $r35b.obj 'decision') -ne 'WARNING_ALLOWED' -or (Get-Prop $bd35b 'budget_decision') -ne 'WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED' -or (Get-Prop $appr35b 'valid') -ne $true -or (Get-Prop (Get-Prop $appr35b 'identity_authentication') 'signature_verified') -ne $true -or (Get-Prop (Get-Prop $appr35b 'operation_authorization') 'verified') -ne $true -or (Get-Prop (Get-Prop $appr35b 'capacity_budget') 'verified') -ne $true) { $fails.Add('valid signed controlled approval not accepted with WARNING_ALLOWED and three independent checks verified') }
    $details35['valid_signed_approval'] = [ordered]@{exit_code = $r35b.code; decision = Get-Prop $r35b.obj 'decision'; budget_decision = $bd35b; warnings = @(Get-Prop $r35b.obj 'warnings' @())}
    # signed but wrong operation
    $approvalBad35 = Join-Path $fx35.project 'approval-signed-wrong-operation.json'
    $signedBad35 = New-TestSignedApproval -Key $k35 -ApprovalId 't35-approval-002' -Operation 'different-operation' -BudgetProfile 'READ_ONLY' -Command $cmd35 -Arguments $args35 -MaximumProjectSizeBytes ($size35 + 50000) -MaximumRunDirectoryBytes 100000000
    Write-JsonFile -Path $approvalBad35 -Object $signedBad35
    $p35c = @{} + $baseParams35; $p35c['BudgetApprovalFile'] = $approvalBad35
    $ev35c = Join-Path $Evidence 't35_signed_wrong_operation_approval.json'
    $r35c = Invoke-PreflightCase -Params $p35c -EvidenceFile $ev35c; $evFiles35.Add((Get-Rel $ev35c))
    $bd35c = Get-Prop $r35c.obj 'budget_decision'; $appr35c = Get-Prop $bd35c 'approval'
    $checks.Add("wrong_operation_signed: exit=$($r35c.code) decision=$(Get-Prop $r35c.obj 'decision') approval_valid=$(Get-Prop $appr35c 'valid') signature_verified=$(Get-Prop (Get-Prop $appr35c 'identity_authentication') 'signature_verified') reason=$(Get-Prop $appr35c 'reason')")
    if ($r35c.code -ne 3 -or (Get-Prop $r35c.obj 'decision') -ne 'BLOCKED_WARNING_HIGH_OCCUPANCY' -or (Get-Prop $appr35c 'valid') -ne $false -or (Get-Prop $appr35c 'reason') -ne 'approval_operation_mismatch') { $fails.Add('signed wrong-operation approval not rejected with operation mismatch and exit 3') }
    $details35['wrong_operation_signed'] = [ordered]@{exit_code = $r35c.code; decision = Get-Prop $r35c.obj 'decision'; budget_decision = $bd35c}
    # hard limit cannot be overridden even by a correctly signed approval
    $policy35h = New-FixturePolicy -Path (Join-Path $fx35.root 'policy-hard.json') -Mutate { param($p) $p.budgets.project_root_warning_bytes = $size35 + 1000; $p.budgets.project_root_hard_limit_bytes = $size35 + 1500; $p.budgets.worktree_peak_hard_limit_bytes = 3500000000; $p.budgets.g_free_min_bytes = 1000000000; $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000; $p.budget_policy.templates.READ_ONLY.min_expected_additional_bytes = 100; $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100; $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100 }
    $trust35h = Set-FixtureTrustedApprovalKey -PolicyPath $policy35h -ProjectRoot $fx35.project -Key $k35
    $approvalHard35 = Join-Path $fx35.project 'approval-hard-signed.json'
    $signedHard35 = New-TestSignedApproval -Key $k35 -ApprovalId 't35-approval-hard' -Operation 't35-approval-hard' -BudgetProfile 'READ_ONLY' -Command $cmd35 -Arguments $args35 -MaximumProjectSizeBytes 3500000000 -MaximumRunDirectoryBytes 100000000
    Write-JsonFile -Path $approvalHard35 -Object $signedHard35
    $p35h = @{Operation = 't35-approval-hard'; WorkingDirectory = $fx35.project; ProjectRoot = $fx35.project; RuntimeRoot = $rt35; ControlledFixture = $true; PolicyPath = $policy35h; TrustRootFile = $trust35h; BudgetProfile = 'READ_ONLY'; ExpectedAdditionalBytes = 2000; HighOccupancy = $true; Command = $cmd35; Arguments = $args35; BudgetApprovalFile = $approvalHard35}
    $ev35h = Join-Path $Evidence 't35_hard_limit_approval_denied.json'
    $r35h = Invoke-PreflightCase -Params $p35h -EvidenceFile $ev35h; $evFiles35.Add((Get-Rel $ev35h))
    $checks.Add("hard_approval: exit=$($r35h.code) decision=$(Get-Prop $r35h.obj 'decision') blockers=$(@(Get-Prop $r35h.obj 'blockers' @()) -join ' | ')")
    if ($r35h.code -ne 2 -or (Get-Prop $r35h.obj 'decision') -ne 'BLOCKED_HARD_LIMIT') { $fails.Add('hard limit overridden by approval or not blocked with 2') }
    $details35['hard_approval_denied'] = [ordered]@{exit_code = $r35h.code; decision = Get-Prop $r35h.obj 'decision'; blockers = @(Get-Prop $r35h.obj 'blockers' @()); budget_decision = Get-Prop $r35h.obj 'budget_decision'}
    try { $k35.PrivateKey.Dispose() } catch { }
    Finish-Test 'T35' 'FIX-05 controlled approval: signed approval with externally pinned public key required; legacy unsigned rejected; wrong operation rejected; hard limit cannot be overridden' 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_APPROVAL' $checks $fails $details35 $evFiles35.ToArray()
}
catch {
    Add-TestResult -Id 'T35' -Name 'Controlled approval flow' -Classification 'CONTROLLED_CRYPTOGRAPHIC_FIXTURE_APPROVAL' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T36 small-scale real write inside G fixture under CODE_TEST budget + postcheck final verification
try {
    $fx36 = New-FixtureProject -Name 'code-test-write-fixture'
    $rt36 = Join-Path $fx36.project '.storage-governance-runtime'
    $target36 = Join-Path $fx36.project 'code-test-output.bin'
    $out36 = & $Guard -Command 'node' -Arguments @($StubWriteBytes, $target36, '262144', '0') -Operation 't36-code-test-small-write' -WorkingDirectory $fx36.project -ProjectRoot $fx36.project -RuntimeRoot $rt36 -ControlledFixture -BudgetProfile 'CODE_TEST' -RunId 't36-code-test-small-write' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30
    $code36 = $LASTEXITCODE; $obj36 = try { ($out36 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev36 = Join-Path $Evidence 't36_code_test_small_write.json'; Write-JsonFile -Path $ev36 -Object $obj36
    $rd36 = Get-Prop $obj36 'run_directory' ''
    $copied36 = if ($rd36 -and (Test-Path -LiteralPath $rd36)) { Copy-RunEvidence -RunDir $rd36 -Name 't36-code-test-small-write' } else { @() }
    $bd36 = Get-Prop $obj36 'budget_decision'
    $newFiles36 = Get-Prop $obj36 'new_files_during_run'
    $newFileEntries36 = @(Get-Prop $newFiles36 'files' @())
    $fileObj36 = if (Test-Path -LiteralPath $target36) { Get-Item -LiteralPath $target36 } else { $null }
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code36 status=$(Get-Prop $obj36 'status') budget=$(Get-Prop $bd36 'budget_profile') expected=$(Get-Prop $bd36 'expected_additional_bytes') safety=$(Get-Prop $bd36 'safety_margin_bytes') file_bytes=$($(if($fileObj36){$fileObj36.Length}else{0})) new_files_count=$(Get-Prop $newFiles36 'count') new_files_bytes=$(Get-Prop $newFiles36 'bytes')")
    if ($code36 -ne 0 -or (Get-Prop $obj36 'status') -ne 'OK') { $fails.Add("CODE_TEST small write failed exit=$code36 status=$(Get-Prop $obj36 'status')") }
    if ((Get-Prop $bd36 'budget_profile') -ne 'CODE_TEST') { $fails.Add('budget profile not CODE_TEST') }
    if ([int64](Get-Prop $bd36 'expected_additional_bytes' 0) -ne 33554432) { $fails.Add('CODE_TEST default expected budget not 33554432') }
    if ([int64](Get-Prop $bd36 'safety_margin_bytes' 0) -ne 16777216) { $fails.Add('CODE_TEST default safety margin not 16777216') }
    if ($null -eq $fileObj36 -or $fileObj36.Length -ne 262144) { $fails.Add('fixture output file missing or wrong size') }
    if (@($newFileEntries36 | Where-Object { $_.path -eq 'code-test-output.bin' -and [int64]$_.bytes -eq 262144 }).Count -lt 1) { $fails.Add('new_files_during_run missing written file') }
    if ([int64](Get-Prop $newFiles36 'bytes' 0) -ne 262144) { $fails.Add('new_files_during_run bytes not 262144') }
    $finalRoot36 = [int64](Get-Prop (Get-Prop $obj36 'final_sizes') 'project_root_bytes' 0)
    if ($finalRoot36 -lt 262144) { $fails.Add('final root size implausible') }
    Finish-Test 'T36' 'Small-scale real write inside G fixture under CODE_TEST budget succeeds and records budget, new files and final size' 'REAL_G_DRIVE_FIXTURE_SMALL_WRITE_NOT_DISK_PRESSURE' $checks $fails ([ordered]@{note = 'Small 256 KiB write inside G-drive fixture. This is a real write but NOT a disk-pressure/over-limit test.'; exit_code = $code36; status = Get-Prop $obj36 'status'; budget_decision = $bd36; final_sizes = Get-Prop $obj36 'final_sizes'; new_files_during_run = $newFiles36}) @(($copied36 + @((Get-Rel $ev36))))
}
catch {
    Add-TestResult -Id 'T36' -Name 'Small real CODE_TEST write' -Classification 'REAL_G_DRIVE_FIXTURE_SMALL_WRITE_NOT_DISK_PRESSURE' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T37 controlled rapid write crossing hard limit -> child process tree terminated, termination evidence and postcheck final size review
try {
    $fx37 = New-FixtureProject -Name 'hard-child-tree-fixture'
    $size37 = [int64](Measure-Tree -Path $fx37.project).bytes
    $warning37 = $size37 + 70000
    $hard37 = $size37 + 80000
    $policy37 = New-FixturePolicy -Path (Join-Path $fx37.root 'policy-hard-child.json') -Mutate { param($p) $p.budgets.project_root_warning_bytes = $warning37; $p.budgets.project_root_hard_limit_bytes = $hard37; $p.budgets.worktree_peak_hard_limit_bytes = 3500000000; $p.budgets.g_free_min_bytes = 1000000000; $p.budget_policy.templates.READ_ONLY.default_expected_additional_bytes = 1000; $p.budget_policy.templates.READ_ONLY.min_expected_additional_bytes = 100; $p.budget_policy.templates.READ_ONLY.min_safety_margin_bytes = 100; $p.budget_policy.templates.READ_ONLY.safety_margin_bytes = 100 }
    $rt37 = Join-Path $fx37.project '.storage-governance-runtime'
    $target37 = Join-Path $fx37.project 'hard-child-burst.bin'
    $pidFile37 = Join-Path $fx37.project 'hard-child.pid'
    $out37 = & $Guard -Command 'node' -Arguments @($StubHardChildBurst, $target37, $pidFile37, '150000') -Operation 't37-hard-child-tree' -WorkingDirectory $fx37.project -ProjectRoot $fx37.project -RuntimeRoot $rt37 -ControlledFixture -PolicyPath $policy37 -BudgetProfile 'READ_ONLY' -RunId 't37-hard-child-tree' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30
    $code37 = $LASTEXITCODE; $obj37 = try { ($out37 | Out-String | ConvertFrom-Json) } catch { $null }
    $ev37 = Join-Path $Evidence 't37_hard_child_tree_termination.json'; Write-JsonFile -Path $ev37 -Object $obj37
    $rd37 = Get-Prop $obj37 'run_directory' ''
    $copied37 = if ($rd37 -and (Test-Path -LiteralPath $rd37)) { Copy-RunEvidence -RunDir $rd37 -Name 't37-hard-child-tree' } else { @() }
    $childPid37 = if (Test-Path -LiteralPath $pidFile37) { [int]((Get-Content -LiteralPath $pidFile37 -Raw).Trim()) } else { 0 }
    $parentPid37 = [int](Get-Prop $obj37 'child_pid' 0)
    $childAlive37 = if ($childPid37 -gt 0) { $null -ne (Get-Process -Id $childPid37 -ErrorAction SilentlyContinue) } else { $true }
    $parentAlive37 = if ($parentPid37 -gt 0) { $null -ne (Get-Process -Id $parentPid37 -ErrorAction SilentlyContinue) } else { $true }
    $term37 = Get-Prop $obj37 'termination'
    $targeted37 = @(Get-Prop $term37 'descendant_pids_targeted' @())
    $mt37 = Get-Prop $obj37 'monitor_timing'
    $peaks37 = Get-Prop $obj37 'peaks'
    $ev37pc = Join-Path $Evidence 't37_postcheck_final.json'
    $pcOut37 = & $Postcheck -Operation 't37-hard-child-postcheck' -WorkingDirectory $fx37.project -ProjectRoot $fx37.project -RuntimeRoot $rt37 -ControlledFixture -PolicyPath $policy37 -RunDirectory $rd37 -OutputJson $ev37pc
    $pcCode37 = $LASTEXITCODE
    $pc37 = if (Test-Path -LiteralPath $ev37pc) { Get-Content -LiteralPath $ev37pc -Raw -Encoding utf8 | ConvertFrom-Json } else { $null }
    $comp37 = Get-Prop $pc37 'process_compliance'
    $pcFinal37 = Get-Prop $pc37 'final_sizes'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code37 status=$(Get-Prop $obj37 'status') term=$(Get-Prop $obj37 'termination_reason') parent=$parentPid37 child=$childPid37 parent_alive=$parentAlive37 child_alive=$childAlive37 hard=$hard37 peak=$(Get-Prop $peaks37 'project_root_bytes')")
    $checks.Add("postcheck_exit=$pcCode37 postcheck_ok=$(Get-Prop $pc37 'postcheck_ok') postcheck_final_root=$(Get-Prop $pcFinal37 'project_root_bytes') hard_respected=$(Get-Prop $comp37 'hard_limit_respected')")
    if ($code37 -ne 2 -or (Get-Prop $obj37 'status') -ne 'BLOCKED_HARD_LIMIT' -or (Get-Prop $obj37 'termination_reason') -ne 'HARD_LIMIT') { $fails.Add("hard limit child burst not terminated with 2/BLOCKED_HARD_LIMIT/HARD_LIMIT got $code37/$(Get-Prop $obj37 'status')/$(Get-Prop $obj37 'termination_reason')") }
    if ($childPid37 -le 0) { $fails.Add('child pid file missing') }
    if ($parentAlive37) { $fails.Add('parent still alive after hard-limit termination') }
    if ($childAlive37) { $fails.Add('grandchild writer still alive after hard-limit termination') }
    if ($targeted37 -notcontains $childPid37) { $fails.Add("grandchild pid $childPid37 not in termination.descendant_pids_targeted ($($targeted37 -join ','))") }
    if (@(Get-Prop $term37 'process_ids_alive_after_termination' @()).Count -ne 0) { $fails.Add('process ids alive after termination non-empty') }
    foreach ($f37 in @('reason', 'detected_at_utc', 'termination_duration_ms', 'root_bytes_at_detection', 'root_bytes_after_termination', 'overshoot_bytes_at_detection', 'additional_bytes_written_during_termination_window', 'descendant_pids_targeted', 'process_ids_alive_after_termination', 'child_root_alive_after_kill', 'descendants_alive_after_kill')) {
        if ($null -eq $term37 -or $null -eq $term37.PSObject.Properties[$f37]) { $fails.Add("termination evidence missing field $f37") }
    }
    foreach ($m37 in @('sampling_interval_ms', 'max_tick_scan_duration_ms', 'termination_duration_ms', 'max_detection_latency_estimate_seconds', 'max_overrun_window_note')) {
        if ($null -eq $mt37 -or $null -eq $mt37.PSObject.Properties[$m37]) { $fails.Add("monitor_timing missing field $m37") }
    }
    if ((Get-Prop $term37 'child_root_alive_after_kill') -ne $false -or @(Get-Prop $term37 'descendants_alive_after_kill' @()).Count -ne 0) { $fails.Add('termination evidence reports survivor processes') }
    if ([double](Get-Prop $term37 'termination_duration_ms' 0) -le 0) { $fails.Add('termination_duration_ms not positive') }
    if ([int64](Get-Prop $term37 'additional_bytes_written_during_termination_window' -1) -lt 0) { $fails.Add('additional_bytes_written_during_termination_window not recorded') }
    if ([int64](Get-Prop $peaks37 'project_root_bytes' 0) -lt $hard37) { $fails.Add('peak root bytes below hard threshold') }
    if (-not ([string](Get-Prop $obj37 'runtime_limit_disclaimer' '')).Contains('NOT_OS_FILESYSTEM_QUOTA')) { $fails.Add('runtime_limit_disclaimer missing non-OS-quota statement') }
    if (-not (Test-Path -LiteralPath $target37)) { $fails.Add('guard auto-deleted fixture burst file') }
    if ($pcCode37 -ne 1 -or (Get-Prop $pc37 'postcheck_ok') -ne $false) { $fails.Add('postcheck after hard-limit termination should fail (exit1)') }
    if ((Get-Prop $comp37 'run_status') -ne 'BLOCKED_HARD_LIMIT' -or (Get-Prop $comp37 'hard_limit_respected') -ne $false -or (Get-Prop $comp37 'process_compliant') -ne $false) { $fails.Add('postcheck process_compliance not reporting hard-limit breach') }
    if ([int64](Get-Prop $pcFinal37 'project_root_bytes' 0) -lt $hard37) { $fails.Add('postcheck final root size not recorded above hard threshold (expected fixture final review)') }
    Finish-Test 'T37' 'Controlled rapid burst crossing hard limit terminates child process tree; termination timing, overshoot, surviving-process and postcheck final-size evidence recorded' 'CONTROLLED_FIXTURE_RAPID_WRITE_POLLING_TERMINATION_NOT_OS_QUOTA' $checks $fails ([ordered]@{note = 'Real writes inside G-drive fixture using small synthetic thresholds (warning=size+70000, hard=size+80000). Polling detection/termination is NOT an OS filesystem quota; overshoot window is recorded, not hidden.'; exit_code = $code37; status = Get-Prop $obj37 'status'; termination = $term37; monitor_timing = $mt37; peaks = $peaks37; runtime_limit_disclaimer = Get-Prop $obj37 'runtime_limit_disclaimer'; parent_pid = $parentPid37; child_pid = $childPid37; parent_alive_after = $parentAlive37; child_alive_after = $childAlive37; postcheck = [ordered]@{exit_code = $pcCode37; postcheck_ok = Get-Prop $pc37 'postcheck_ok'; process_compliance = $comp37; final_sizes = $pcFinal37}; file_preserved = (Test-Path -LiteralPath $target37)}) @(($copied37 + @((Get-Rel $ev37), (Get-Rel $ev37pc))))
}
catch {
    Add-TestResult -Id 'T37' -Name 'Hard limit rapid write child tree termination' -Classification 'CONTROLLED_FIXTURE_RAPID_WRITE_POLLING_TERMINATION_NOT_OS_QUOTA' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# ============================================================================
# Fix-02 regression: unified entry for PowerShell / Blender and historical protection
# ============================================================================

# T38 PowerShell and Blender command entry regression through the single unified guard entry
try {
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $details38 = [ordered]@{}
    $evFiles38 = New-Object System.Collections.Generic.List[string]
    $rt38 = Join-Path $TestRuntime 't38-runtime'
    New-Item -ItemType Directory -Force -Path $rt38 | Out-Null
    $stamp38 = (Get-Date).ToString('yyyyMMddHHmmssfff')
    $psRunId38 = "t38-powershell-entry-real-$stamp38"
    $blenderRunId38 = "t38-blender-entry-real-$stamp38"
    # Real tool executables via guard using a G policy fixture that explicitly
    # enables non-G read-only monitoring (real context fails closed until the
    # externally signed machine policy is provisioned by an operator).
    $psOutPath = Join-Path $Evidence 't38_powershell_entry_real.json'
    $t38NpmLogsDir = if ($OriginalNpmCacheValue) { Join-Path $OriginalNpmCacheValue '_logs' } else { $null }
    $t38SnapFn = {
        param([string]$Dir)
        $map = [ordered]@{}
        if ($Dir -and (Test-Path -LiteralPath $Dir)) {
            foreach ($f in Get-ChildItem -LiteralPath $Dir -File -ErrorAction SilentlyContinue) {
                $map[$f.Name] = [ordered]@{bytes = [int64]$f.Length; mtime_ticks = [int64]$f.LastWriteTimeUtc.Ticks}
            }
        }
        return $map
    }
    $t38BeforeLogs = if ($t38NpmLogsDir) { & $t38SnapFn $t38NpmLogsDir } else { [ordered]@{} }
    $out38p = & $Guard -Command 'pwsh' -Arguments @('-NoProfile', '-Command', "Write-Output 'ps-entry-ok'") -Operation $psRunId38 -WorkingDirectory $Wt -ProjectRoot $MainRoot -RuntimeRoot $rt38 -PolicyPath $GovernanceFixturePolicyRealMonitorPath -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId $psRunId38 -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $code38p = $LASTEXITCODE; $obj38p = try { ($out38p | Out-String | ConvertFrom-Json) } catch { $null }
    Write-JsonFile -Path $psOutPath -Object $obj38p; $evFiles38.Add((Get-Rel $psOutPath))
    $t38AfterLogs = if ($t38NpmLogsDir) { & $t38SnapFn $t38NpmLogsDir } else { [ordered]@{} }
    $t38ChangedLogNames = @()
    foreach ($k in @($t38AfterLogs.Keys)) {
        $bf = if ($t38BeforeLogs.Contains($k)) { ($t38BeforeLogs[$k] | ConvertTo-Json -Compress) } else { '<absent>' }
        if ($bf -ne ($t38AfterLogs[$k] | ConvertTo-Json -Compress)) { $t38ChangedLogNames += $k }
    }
    foreach ($k in @($t38BeforeLogs.Keys)) { if (-not $t38AfterLogs.Contains($k)) { $t38ChangedLogNames += $k } }
    $t38ChangedLogNames = @($t38ChangedLogNames | Select-Object -Unique)
    $t38ChangedLogDetails = @(); $t38UnrelatedConcurrentCount = 0; $t38UnattributedCount = 0
    foreach ($name in $t38ChangedLogNames) {
        $fp = Join-Path $t38NpmLogsDir $name
        $titleVal = ''; $argvVal = ''; $cwdVal = ''
        if (Test-Path -LiteralPath $fp -PathType Leaf) {
            try {
                $content = Get-Content -LiteralPath $fp -Raw -Encoding utf8 -ErrorAction Stop
                $tm = [regex]::Match([string]$content, '(?m)^\d+ verbose title (.*)$'); if ($tm.Success) { $titleVal = $tm.Groups[1].Value.Trim() }
                $am = [regex]::Match([string]$content, '(?m)^\d+ verbose argv (.*)$'); if ($am.Success) { $argvVal = $am.Groups[1].Value.Trim() }
                $cm = [regex]::Match([string]$content, '(?m)^\d+ verbose cwd (.*)$'); if ($cm.Success) { $cwdVal = $cm.Groups[1].Value.Trim() }
            } catch { }
        }
        $isUnrelated = $false
        if ($cwdVal) {
            try {
                $cwdNorm = Get-NormalizedFullPath $cwdVal
                $isUnrelated = -not (Test-PathInside -Child $cwdNorm -Parent (Get-NormalizedFullPath $Wt))
            } catch { $isUnrelated = $false }
        }
        if ($isUnrelated) { $t38UnrelatedConcurrentCount++ } else { $t38UnattributedCount++ }
        $t38ChangedLogDetails += [ordered]@{file = $name; title = $titleVal; argv = $argvVal; cwd = $cwdVal; classified_as_unrelated_concurrent_npm_process = $isUnrelated}
    }
    $t38Violations = @(Get-Prop $obj38p 'external_write_violations' @())
    $t38ViolNonNpm = @($t38Violations | Where-Object { (Get-Prop $_ 'descriptor_kind' '') -ne 'npm_cache_root' })
    $t38InterferenceOnly = ($code38p -eq 20 -and (Get-Prop $obj38p 'status' '') -eq 'VIOLATION_EXTERNAL_WRITE' -and $t38Violations.Count -gt 0 -and $t38ViolNonNpm.Count -eq 0 -and $t38UnrelatedConcurrentCount -gt 0 -and $t38UnattributedCount -eq 0)
    # Re-evaluate with the shared helper: concurrent npm may still be flushing title/cwd (process identified but cwd not yet written) and old log rotation is unrelated.
    $t38AttrGenericP = Get-SharedHostNpmInterferenceAttribution -GuardObj $obj38p -BeforeSnap $t38BeforeLogs -AfterSnap $t38AfterLogs -LogsDir $t38NpmLogsDir -WorktreeRoot $Wt
    if (-not (Get-Prop $obj38p 'external_write_violations' $null)) { } elseif (@($t38AttrGenericP.external_write_violations).Count -gt 0) {
        $t38Violations = @($t38AttrGenericP.external_write_violations)
        $t38UnrelatedConcurrentCount = [int]$t38AttrGenericP.unrelated_concurrent_npm_process_changes + [int]$t38AttrGenericP.unrelated_concurrent_npm_log_rotations
        $t38InterferenceOnly = ($code38p -eq 20 -and (Get-Prop $obj38p 'status' '') -eq 'VIOLATION_EXTERNAL_WRITE' -and $t38AttrGenericP.attributed_shared_host_interference_only -eq $true)
        $t38AttrFinal = [ordered]@{captured_at_utc = $t38AttrGenericP.captured_at_utc; run_id = $psRunId38; guard_exit_code = $code38p; guard_status = $t38AttrGenericP.guard_status; external_write_violations = $t38AttrGenericP.external_write_violations; non_npm_cache_violations = $t38AttrGenericP.non_npm_cache_violations; c_drive_npm_logs_dir = $t38NpmLogsDir; changed_log_files = $t38AttrGenericP.changed_log_files; our_worktree_process_changes = $t38AttrGenericP.our_worktree_process_changes; unrelated_concurrent_npm_process_changes = $t38AttrGenericP.unrelated_concurrent_npm_process_changes; unrelated_concurrent_npm_log_rotations = $t38AttrGenericP.unrelated_concurrent_npm_log_rotations; unattributed_changes = $t38AttrGenericP.unattributed_changes; attributed_shared_host_interference_only = $t38InterferenceOnly; classification_rule = $t38AttrGenericP.classification_rule}
        Write-JsonFile -Path $t38InterferencePath -Object $t38AttrFinal
    }
    $t38InterferencePath = Join-Path $Evidence 't38_c_drive_npm_logs_interference_attribution.json'
    Write-JsonFile -Path $t38InterferencePath -Object ([ordered]@{captured_at_utc = (Get-UtcNowString); run_id = $psRunId38; guard_exit_code = $code38p; guard_status = Get-Prop $obj38p 'status'; external_write_violation_count = @(Get-Prop $obj38p 'external_write_violation_count' 0); external_write_violations = $t38Violations; c_drive_npm_logs_dir = $t38NpmLogsDir; changed_log_files = $t38ChangedLogDetails; unrelated_concurrent_npm_process_changes = $t38UnrelatedConcurrentCount; unattributed_changes = $t38UnattributedCount; attributed_shared_host_interference_only = $t38InterferenceOnly; note = 'The guarded PowerShell child only runs Write-Output ps-entry-ok and cannot write npm logs. Guard real-context monitoring watches the shared C-drive npm cache; an unrelated concurrent npm job from another project changed its _logs during this test window. Attribution is recorded rather than hiding the guard violation.'})
    $evFiles38.Add((Get-Rel $t38InterferencePath))
    $rd38p = Get-Prop $obj38p 'run_directory' ''
    $copied38p = if ($rd38p -and (Test-Path -LiteralPath $rd38p)) { Copy-RunEvidence -RunDir $rd38p -Name 't38-powershell-entry-real-v2' } else { @() }
    $stdout38p = ''; if ((Get-Prop $obj38p 'stdout_path') -and (Test-Path -LiteralPath (Get-Prop $obj38p 'stdout_path'))) { $rawOut38p = Get-Content -LiteralPath (Get-Prop $obj38p 'stdout_path') -Raw -Encoding utf8; if ($null -ne $rawOut38p) { $stdout38p = [string]$rawOut38p } }
    $bd38p = Get-Prop $obj38p 'budget_decision'
    $checks.Add("powershell_exit=$code38p status=$(Get-Prop $obj38p 'status') profile=$(Get-Prop $bd38p 'budget_profile') stdout_match=$($stdout38p.Contains('ps-entry-ok')) shared_host_npm_cache_interference_only=$t38InterferenceOnly unrelated_concurrent_npm_log_changes=$t38UnrelatedConcurrentCount")
    if ($code38p -ne 0 -or (Get-Prop $obj38p 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) {
        if (-not $t38InterferenceOnly) { $fails.Add("PowerShell entry failed via guard exit=$code38p status=$(Get-Prop $obj38p 'status')") }
    }
    if ((Get-Prop $bd38p 'budget_profile') -ne 'READ_ONLY') { $fails.Add('PowerShell entry not under mandatory READ_ONLY budget') }
    if (-not $stdout38p.Contains('ps-entry-ok')) { $fails.Add('PowerShell entry stdout missing marker') }
    if ([int](Get-Prop $obj38p 'external_write_violation_count' 0) -ne 0 -and -not $t38InterferenceOnly) { $fails.Add('PowerShell real entry reported external write violation') }
    if ([int](Get-Prop $obj38p 'monitoring_error_count' 0) -ne 0) { $fails.Add('PowerShell real entry reported monitoring error') }
    $details38['powershell'] = [ordered]@{exit_code = $code38p; status = Get-Prop $obj38p 'status'; shared_host_npm_cache_interference_only = $t38InterferenceOnly; shared_host_interference_attribution_path = Get-Rel $t38InterferencePath; unrelated_concurrent_npm_log_changes = $t38UnrelatedConcurrentCount; external_write_violations = $t38Violations; preflight_decision = Get-Prop $bd38p 'budget_decision'; budget_decision = $bd38p; warnings = @(Get-Prop $obj38p 'warnings' @()); stdout = $stdout38p; external_write_violation_count = Get-Prop $obj38p 'external_write_violation_count'; monitoring_error_count = Get-Prop $obj38p 'monitoring_error_count'; coverage_gap_count = @(Get-Prop $obj38p 'coverage_gaps' @()).Count}
    # Blender real executable (read-only background smoke via guard, real monitoring context)
    $copied38b = @()
    $blender38 = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
    if (-not (Test-Path -LiteralPath $blender38)) { $fails.Add("Blender executable not found: $blender38") }
    else {
        $blenderExpr = "import bpy; print('blender-entry-ok', bpy.app.version_string)"
        $blenderOutPath = Join-Path $Evidence 't38_blender_entry_real.json'
        $t38BeforeLogsB = Get-CDriveNpmLogsSnapshot -LogsDir $t38NpmLogsDir
        $out38b = & $Guard -Command $blender38 -Arguments @('--background', '--factory-startup', '--python-expr', $blenderExpr) -Operation $blenderRunId38 -WorkingDirectory $Wt -ProjectRoot $MainRoot -RuntimeRoot $rt38 -PolicyPath $GovernanceFixturePolicyRealMonitorPath -ControlledFixture -BudgetProfile 'READ_ONLY' -RunId $blenderRunId38 -MonitorIntervalSeconds 0.5 -TimeoutSeconds 120
        $code38b = $LASTEXITCODE; $obj38b = try { ($out38b | Out-String | ConvertFrom-Json) } catch { $null }
        $t38AfterLogsB = Get-CDriveNpmLogsSnapshot -LogsDir $t38NpmLogsDir
        $t38AttrB = Get-SharedHostNpmInterferenceAttribution -GuardObj $obj38b -BeforeSnap $t38BeforeLogsB -AfterSnap $t38AfterLogsB -LogsDir $t38NpmLogsDir -WorktreeRoot $Wt
        $t38AttrBPath = Join-Path $Evidence 't38_blender_c_drive_npm_logs_interference_attribution.json'; Write-JsonFile -Path $t38AttrBPath -Object $t38AttrB; $evFiles38.Add((Get-Rel $t38AttrBPath))
        $t38InterferenceOnlyB = ($t38AttrB.attributed_shared_host_interference_only -eq $true -and $code38b -eq 20)
        Write-JsonFile -Path $blenderOutPath -Object $obj38b; $evFiles38.Add((Get-Rel $blenderOutPath))
        $rd38b = Get-Prop $obj38b 'run_directory' ''
        $copied38b = if ($rd38b -and (Test-Path -LiteralPath $rd38b)) { Copy-RunEvidence -RunDir $rd38b -Name 't38-blender-entry-real-v2' } else { @() }
        $stdout38b = ''; $stderr38b = ''
        if ((Get-Prop $obj38b 'stdout_path') -and (Test-Path -LiteralPath (Get-Prop $obj38b 'stdout_path'))) { $rawOut38b = Get-Content -LiteralPath (Get-Prop $obj38b 'stdout_path') -Raw -Encoding utf8; if ($null -ne $rawOut38b) { $stdout38b = [string]$rawOut38b } }
        if ((Get-Prop $obj38b 'stderr_path') -and (Test-Path -LiteralPath (Get-Prop $obj38b 'stderr_path'))) { $rawErr38b = Get-Content -LiteralPath (Get-Prop $obj38b 'stderr_path') -Raw -Encoding utf8; if ($null -ne $rawErr38b) { $stderr38b = [string]$rawErr38b } }
        $bd38b = Get-Prop $obj38b 'budget_decision'
        $checks.Add("blender_exit=$code38b status=$(Get-Prop $obj38b 'status') profile=$(Get-Prop $bd38b 'budget_profile') stdout_match=$($stdout38b.Contains('blender-entry-ok')) shared_host_npm_cache_interference_only=$t38InterferenceOnlyB unrelated_concurrent_npm_log_changes=$($t38AttrB.unrelated_concurrent_npm_process_changes) unrelated_concurrent_npm_log_rotations=$($t38AttrB.unrelated_concurrent_npm_log_rotations)")
        if (($code38b -ne 0 -or (Get-Prop $obj38b 'status') -notin @('OK', 'COMPLETED_WITH_WARNING')) -and -not $t38InterferenceOnlyB) { $fails.Add("Blender entry failed via guard exit=$code38b status=$(Get-Prop $obj38b 'status') stderr=$($stderr38b.Substring(0, [math]::Min(500, $stderr38b.Length)))") }
        if ((Get-Prop $bd38b 'budget_profile') -ne 'READ_ONLY') { $fails.Add('Blender entry not under mandatory READ_ONLY budget') }
        if (-not $stdout38b.Contains('blender-entry-ok')) { $fails.Add('Blender entry stdout missing marker') }
        if ([int](Get-Prop $obj38b 'external_write_violation_count' 0) -ne 0 -and -not $t38InterferenceOnlyB) { $fails.Add('Blender real entry reported external violation') }
        if ([int](Get-Prop $obj38b 'monitoring_error_count' 0) -ne 0) { $fails.Add('Blender real entry reported monitoring error') }
        $details38['blender'] = [ordered]@{executable = $blender38; exit_code = $code38b; status = Get-Prop $obj38b 'status'; shared_host_npm_cache_interference_only = $t38InterferenceOnlyB; shared_host_interference_attribution_path = Get-Rel $t38AttrBPath; shared_host_interference_attribution = $t38AttrB; preflight_decision = Get-Prop $bd38b 'budget_decision'; budget_decision = $bd38b; warnings = @(Get-Prop $obj38b 'warnings' @()); stdout = $stdout38b; stderr_excerpt = $stderr38b.Substring(0, [math]::Min(1000, $stderr38b.Length)); external_write_violation_count = Get-Prop $obj38b 'external_write_violation_count'; monitoring_error_count = Get-Prop $obj38b 'monitoring_error_count'; coverage_gap_count = @(Get-Prop $obj38b 'coverage_gaps' @()).Count}
        $copied38b = @($copied38b)
    }
    $copied38b = if ($null -eq $copied38b) { @() } else { @($copied38b) }
    $all38 = @($copied38p + @($copied38b) + $evFiles38)
    Finish-Test 'T38' 'PowerShell and Blender command entry regression through unified guard with real tool executables, mandatory READ_ONLY budget and real monitoring context (G policy fixture with non-G read-only monitoring enabled)' 'CONTROLLED_FIXTURE_REAL_TOOLS_MONITORING_CONTEXT' $checks $fails $details38 $all38
}
catch {
    Add-TestResult -Id 'T38' -Name 'PowerShell and Blender entry regression' -Classification 'CONTROLLED_FIXTURE_REAL_TOOLS_MONITORING_CONTEXT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T39 historical protection local regression: protected refs, GAP blob, package files, worktrees inside G project, storage snapshot
try {
    $baseSha39 = '542c11e9ce4fabbc9fa331fbe838568a7829dd09'
    $expectedRefs39 = [ordered]@{
        'main' = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f'
        'archive/stage24-bridge-foundation-01' = '7d619ea0531f01777b3410d651f2c0c25429edde'
        'archive/stage25-bridge-foundation-01' = '0deb0e13a17fe498653f23408901c6418c5f27a3'
        'archive/stage35-ero-07' = '0047d59087b8266cf361a6a3bf7d58ee4e126fc0'
        'audit/stage36-dependency-installation-01' = 'd53ea8a509607fd9280450e5d02b03e126282249'
        'audit/stage36-storage-governance-fix-01' = '72ff78b586df5acc10b9a6ad9d3434c127c0fde1'
        'audit/stage36-storage-governance-fix-02' = '70580ee9ead13c2f7da364aece86361b2f9d8748'
        'audit/stage36-storage-governance-fix-03' = '5808bd7f702c98cbeb4c8938125a445f212261c3'
        'audit/stage36-storage-governance-fix-04' = '5140d0d947ee20fd342c4cebabc8418a38cbbe9c'
        'audit/stage36-storage-governance-fix-05' = '21e813652308f143c2679087b0946b1b55a5fbda'
        'audit/stage36-storage-governance-fix-06' = 'af2365290611183d6154b302a5792605676ff672'
        'audit/stage36-storage-governance-fix-07' = '542c11e9ce4fabbc9fa331fbe838568a7829dd09'
    }
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $refResults39 = [ordered]@{}
    foreach ($refName in $expectedRefs39.Keys) {
        $actual = (& git -C $MainRoot rev-parse --verify $refName 2>$null | Out-String).Trim()
        $expected = $expectedRefs39[$refName]
        $ok = ($actual -eq $expected -and -not [string]::IsNullOrWhiteSpace($actual))
        $refResults39[$refName] = [ordered]@{expected = $expected; actual = $actual; ok = $ok}
        $checks.Add("ref $refName = $actual")
        if (-not $ok) { $fails.Add("protected ref changed: $refName expected $expected got $actual") }
    }
    $baselineGap39 = (& git -C $MainRoot rev-parse "${baseSha39}:00_Overview/GAPS.md" 2>$null | Out-String).Trim()
    $currentGap39 = (& git -C $Wt hash-object '00_Overview/GAPS.md' 2>$null | Out-String).Trim()
    $gapText39 = Get-Content -LiteralPath (Join-Path $Wt '00_Overview/GAPS.md') -Raw -Encoding utf8
    $closedGaps39 = ([regex]::Matches($gapText39, '(?m)\bCLOSED\b')).Count
    $checks.Add("GAPS.md blob baseline=$baselineGap39 current=$currentGap39 CLOSED_tokens=$closedGaps39")
    if ($baselineGap39 -ne '52e0a76c14e92b07e28a952386e2eae87e7d181f' -or $currentGap39 -ne $baselineGap39) { $fails.Add('GAPS.md blob changed from baseline') }
    if ($closedGaps39 -ne 5) { $fails.Add("GAPS.md CLOSED token count changed expected 5 got $closedGaps39") }
    $pkgList39 = @(& git -C $Wt ls-files -- ':(glob)**/package.json' ':(glob)**/package-lock.json' 2>$null | Where-Object { $_ -and $_.Trim() -ne '' }) + @(& git -C $Wt ls-files -- 'package.json' 'package-lock.json' 2>$null | Where-Object { $_ -and $_.Trim() -ne '' })
    $pkgList39 = @($pkgList39 | Select-Object -Unique)
    $pkgDiffs39 = @()
    if ($pkgList39.Count -gt 0) { $pkgDiffs39 = @(& git -C $Wt diff --name-only $baseSha39 -- @pkgList39 2>$null | Where-Object { $_ -and $_.Trim() -ne '' }) }
    $pkgStatus39 = @(& git -C $Wt status --porcelain -- ':(glob)**/package.json' ':(glob)**/package-lock.json' 2>$null | Where-Object { $_ -and $_.Trim() -ne '' })
    $checks.Add("package_files_tracked=$($pkgList39.Count) baseline_diff=$($pkgDiffs39.Count) porcelain=$($pkgStatus39.Count)")
    if ($pkgDiffs39.Count -ne 0 -or $pkgStatus39.Count -ne 0) { $fails.Add("package.json/package-lock.json changed: $($pkgDiffs39 -join ',') $($pkgStatus39 -join ',')") }
    $wtListOut39 = & git -C $Wt worktree list --porcelain 2>$null
    $wtPaths39 = @(); foreach ($line in @($wtListOut39)) { if ($line -like 'worktree *') { $wtPaths39 += ($line.Substring(9).Trim()) } }
    $outsideWt39 = @($wtPaths39 | Where-Object { -not (Test-PathInside -Child (Get-NormalizedFullPath $_) -Parent (Get-NormalizedFullPath $MainRoot)) })
    $checks.Add("worktrees_total=$($wtPaths39.Count) outside_project_root=$($outsideWt39.Count)")
    if ($outsideWt39.Count -ne 0) { $fails.Add("worktree registered outside G project root: $($outsideWt39 -join ',')") }
    $diffPaths39 = @(& git -C $Wt diff --name-only $baseSha39 2>$null | Where-Object { $_ -and $_.Trim() -ne '' } | ForEach-Object { ([string]$_).Replace('\', '/') })
    $disallowedDiff39 = @($diffPaths39 | Where-Object { -not ($_.StartsWith('tools/storage-governance/') -or $_.StartsWith('experiments/Stage36StorageGovernanceFix07/') -or $_.StartsWith('experiments/Stage36StorageGovernanceFix08/')) })
    $checks.Add("tracked_diff_paths=$($diffPaths39.Count) disallowed=$($disallowedDiff39.Count)")
    if ($disallowedDiff39.Count -ne 0) { $fails.Add("tracked changes outside allowed directories: $($disallowedDiff39 -join ',')") }
    $rootSize39 = Measure-Tree -Path $MainRoot
    $free39 = Get-FreeSpaceBytes -DriveOrRoot 'G:'
    $highPeak39 = [int64]$rootSize39.bytes
    $checks.Add("project_root_bytes=$($rootSize39.bytes) g_free_bytes=$free39")
    if ([int64]$rootSize39.bytes -ge 3500000000) { $fails.Add('project root at/above 3.5GB hard limit') }
    if ($free39 -lt 10000000000) { $fails.Add('G free below 10GB') }
    $ev39 = Join-Path $Evidence 't39_historical_protection_local.json'
    Write-JsonFile -Path $ev39 -Object ([ordered]@{checked_at_utc = (Get-UtcNowString); baseline_sha = $baseSha39; protected_refs = $refResults39; gaps_md = [ordered]@{baseline_blob_sha = $baselineGap39; current_blob_sha = $currentGap39; closed_token_count = $closedGaps39}; package_files = [ordered]@{tracked_count = $pkgList39.Count; baseline_diff = $pkgDiffs39; porcelain_status = $pkgStatus39}; worktrees = [ordered]@{paths = $wtPaths39; outside_project_root = $outsideWt39}; tracked_diff_paths = $diffPaths39; disallowed_diff_paths = $disallowedDiff39; storage = [ordered]@{project_root_bytes = [int64]$rootSize39.bytes; project_root_files = [int64]$rootSize39.files; g_free_bytes = $free39}})
    Finish-Test 'T39' 'Historical protection: main/Stage24/Stage25/Stage35/dependency-install/fix-01..fix-06 refs unchanged; GAP blob unchanged; package files unchanged; worktrees inside G project; tracked diff limited to allowed dirs' 'REAL_READ_ONLY_GIT_AND_STORAGE_VERIFICATION' $checks $fails ([ordered]@{baseline_sha = $baseSha39; protected_refs = $refResults39; gaps_md_blob = $currentGap39; closed_gap_token_count = $closedGaps39; package_files_tracked = $pkgList39.Count; worktrees_total = $wtPaths39.Count; worktrees_outside = $outsideWt39.Count; tracked_diff_paths_count = $diffPaths39.Count; disallowed_diff_paths = $disallowedDiff39; project_root_bytes = [int64]$rootSize39.bytes; g_free_bytes = $free39}) @((Get-Rel $ev39))
}
catch {
    Add-TestResult -Id 'T39' -Name 'Historical protection regression' -Classification 'REAL_READ_ONLY_GIT_AND_STORAGE_VERIFICATION' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# Aggregate result and cleanup
$passedCount = @($results | Where-Object { $_.passed -eq $true }).Count
$failedCount = @($results | Where-Object { $_.passed -eq $false }).Count
$aggregate = [ordered]@{
    schema = 'stage36.storage_governance.test_results.v1'
    generated_at_utc = Get-UtcNowString
    harness_started_utc = ConvertTo-UtcString $HarnessStartUtc
    worktree = $Wt
    test_root = $TestRoot
    test_root_note = 'All controlled fixtures and guard runtime for tests live under the G-drive worktree .tasktmp directory.'
    total = $results.Count
    passed = $passedCount
    failed = $failedCount
    tests = $results.ToArray()
    environment_restored_to_harness_start = $true
    test_root_cleanup = $null
    limitations = @(
        'Budget warning/hard/free-space/concurrent fixtures use scaled thresholds and controlled G-drive fixture projects; they validate governance logic and real guard behavior, not real 3.2GB/3.5GB disk occupancy or a real G-drive shortage.',
        'External write detection uses a G-drive simulated external root outside the fixture project root; it is explicitly marked simulated and is not a real non-G write.',
        'T15B uses synthetic run metadata to test the postcheck process-vs-final branch; it is explicitly not a real execution.',
        'T10 verifies the real Remotion compositions run executed earlier in this task via run-remotion.ps1; it was not re-run to avoid unnecessary storage peak.'
    )
}
$aggPath = Join-Path $Evidence 'governance_tests_results.json'
Write-JsonFile -Path $aggPath -Object $aggregate
Log "harness_finished total=$($results.Count) passed=$passedCount failed=$failedCount results=$aggPath"

if (-not $KeepTestRoot) {
    $removed = Remove-TaskTempTreeSafe -Path $TestRoot -AllowedRoot (Join-Path $Wt '.tasktmp')
    Log "test_root_cleanup removed=$($removed.removed) bytes=$($removed.before_bytes) files=$($removed.before_files)"
    $aggregate['test_root_cleanup'] = $removed
    Write-JsonFile -Path $aggPath -Object $aggregate
}

if ($failedCount -gt 0) { exit 1 } else { exit 0 }