#requires -Version 7.0
# Shared helpers for FIX-05 controlled tests. Ephemeral keys only; never written to disk.
Set-StrictMode -Version Latest
if (-not (Get-Command Resolve-ProjectBoundedOutputPath -ErrorAction SilentlyContinue)) {
    . (Join-Path $PSScriptRoot 'StorageGuard.TestOutputBoundary.ps1')
}

function New-Fix05TestKey {
    param([Parameter(Mandatory)][ValidateSet('RSA-SHA256-PKCS1','ECDSA-P256-SHA256')][string]$Algorithm, [Parameter(Mandatory)][string]$Identity)
    if ($Algorithm -eq 'RSA-SHA256-PKCS1') {
        $key = [System.Security.Cryptography.RSA]::Create(2048)
        $spki = $key.ExportSubjectPublicKeyInfo()
        $priv = $key
    } else {
        $key = [System.Security.Cryptography.ECDsa]::Create([System.Security.Cryptography.ECCurve+NamedCurves]::nistP256)
        $spki = $key.ExportSubjectPublicKeyInfo()
        $priv = $key
    }
    $b64 = [Convert]::ToBase64String($spki)
    $fp = Get-ApprovalPublicKeyFingerprint -PublicKeySpkiBase64 $b64
    return [pscustomobject]@{
        Identity = $Identity
        Algorithm = $Algorithm
        PrivateKey = $priv
        PublicKeySpkiBase64 = $b64
        Fingerprint = $fp
        Note = 'Ephemeral in-memory CONTROLLED TEST key only; never written or exported.'
    }
}

function Write-Fix05TrustRootFile {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][object[]]$Keys, [string]$ProvisionedBy = 'controlled_cryptographic_fixture_NOT_real_user_trust_root', [string]$Schema = 'stage36.storage_governance.approval_trust_root.v1', [int]$RootVersion = 1)
    $entries = @()
    foreach ($k in $Keys) {
        $entries += [ordered]@{
            identity = $k.Identity
            public_key_fingerprint = $k.Fingerprint
            public_key_spki_base64 = $k.PublicKeySpkiBase64
            status = 'trusted'
            allowed_algorithms = @($k.Algorithm)
            note = 'CONTROLLED CRYPTOGRAPHIC FIXTURE ONLY - not a real user trust root or user identity authorization'
        }
    }
    Write-JsonFile -Path $Path -Object ([ordered]@{
        schema = $Schema
        root_version = $RootVersion
        provisioned_by = $ProvisionedBy
        created_at_utc = (Get-UtcNowString)
        trusted_public_keys = @($entries)
    })
}

function New-Fix05PolicyFile {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$SourcePolicyPath, [scriptblock]$Mutate)
    $obj = Get-Content -LiteralPath $SourcePolicyPath -Raw -Encoding utf8 | ConvertFrom-Json
    if ($null -ne $obj.budget_policy.approval_policy.PSObject.Properties['trusted_public_keys']) {
        throw 'FIX-05 source policy must not contain inline trusted_public_keys'
    }
    if ($Mutate) { & $Mutate $obj }
    Write-JsonFile -Path $Path -Object $obj
    return $obj
}

function New-Fix05SignedApproval {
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
    if ($signer.Algorithm -ne $Key.Algorithm) { throw 'test signer algorithm mismatch' }
    $now = [DateTime]::UtcNow
    if ([string]::IsNullOrWhiteSpace($ApproverIdentity)) { $ApproverIdentity = $Key.Identity }
    if ([string]::IsNullOrWhiteSpace($ApprovalTimestamp)) { $ApprovalTimestamp = $now.ToString('yyyy-MM-ddTHH:mm:ss.fffZ') }
    if ([string]::IsNullOrWhiteSpace($ExpirationTimestamp)) { $ExpirationTimestamp = $now.AddMinutes(10).ToString('yyyy-MM-ddTHH:mm:ss.fffZ') }
    if ([string]::IsNullOrWhiteSpace($Nonce)) { $Nonce = [Guid]::NewGuid().ToString('N') }
    $a = [ordered]@{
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
    $payload = Get-ApprovalSigningPayloadBytes -Approval $a
    if ($Key.Algorithm -eq 'RSA-SHA256-PKCS1') {
        $sig = $signer.PrivateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    } else {
        $sig = $signer.PrivateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    }
    $a['signature'] = 'base64:' + [Convert]::ToBase64String($sig)
    return $a
}

function Invoke-Fix05CapturedProcess {
    param(
        [Parameter(Mandatory)][string]$FilePath,
        [Parameter(Mandatory)][string[]]$Arguments,
        [Parameter(Mandatory)][string]$WorkingDirectory,
        [hashtable]$EnvOverrides = @{},
        [int]$TimeoutMs = 120000
    )
    $psi = [System.Diagnostics.ProcessStartInfo]::new()
    $boundaryWt = Get-ProjectTestBoundaryWorktreeRoot
    if (-not $boundaryWt) { throw 'TEST_OUTPUT_BOUNDARY_NOT_INITIALIZED: invoke Initialize-ProjectTestOutputBoundary before starting test children' }
    $boundedWorkingDirectory = Resolve-ProjectBoundedOutputPath -Path $WorkingDirectory -WorktreeRoot $boundaryWt -Purpose 'child_working_directory'
    if (-not (Test-Path -LiteralPath $boundedWorkingDirectory -PathType Container)) {
        throw "TEST_CHILD_WORKING_DIRECTORY_MISSING: $boundedWorkingDirectory"
    }
    $psi.FileName = $FilePath
    $psi.WorkingDirectory = $boundedWorkingDirectory
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [Text.UTF8Encoding]::new($false)
    $psi.StandardErrorEncoding = [Text.UTF8Encoding]::new($false)
    $psi.RedirectStandardInput = $true
    $psi.CreateNoWindow = $true
    foreach ($a in $Arguments) { [void]$psi.ArgumentList.Add([string]$a) }
    $boundedTemp = Get-ProjectLocalTempRoot -WorktreeRoot $boundaryWt -Create
    foreach ($tempName in 'TEMP', 'TMP', 'TMPDIR') {
        $overrideKey = $EnvOverrides.Keys | Where-Object { ([string]$_).ToUpperInvariant() -eq $tempName } | Select-Object -First 1
        if ($null -ne $overrideKey) {
            $boundedOverride = Resolve-ProjectBoundedOutputPath -Path ([string]$EnvOverrides[$overrideKey]) -WorktreeRoot $boundaryWt -Purpose "child_env_$tempName"
            $boundedOverride = New-ProjectBoundedOutputDirectory -Path $boundedOverride -WorktreeRoot $boundaryWt -Purpose "child_env_$tempName"
            $psi.Environment[$tempName] = $boundedOverride
        } else {
            $psi.Environment[$tempName] = $boundedTemp
        }
    }
    foreach ($k in $EnvOverrides.Keys) {
        if (Test-ProjectTestTempVariableName -Name ([string]$k)) { continue }
        $psi.Environment[[string]$k] = [string]$EnvOverrides[$k]
    }
    $p = [System.Diagnostics.Process]::new()
    $p.StartInfo = $psi
    $sw = [Diagnostics.Stopwatch]::StartNew()
    [void]$p.Start()
    try { $p.StandardInput.Close() } catch { }
    $outTask = $p.StandardOutput.ReadToEndAsync()
    $errTask = $p.StandardError.ReadToEndAsync()
    $exited = $p.WaitForExit($TimeoutMs)
    if (-not $exited) {
        try { $p.Kill($true) } catch { }
        try { [void]$p.WaitForExit(3000) } catch { }
    }
    $sw.Stop()
    $stdout = ''; $stderr = ''
    try { $stdout = $outTask.GetAwaiter().GetResult() } catch { }
    try { $stderr = $errTask.GetAwaiter().GetResult() } catch { }
    $exit = if ($exited) { $p.ExitCode } else { -1 }
    $p.Dispose()
    return [pscustomobject]@{exit_code = [int]$exit; timed_out = (-not $exited); duration_ms = [math]::Round($sw.Elapsed.TotalMilliseconds, 1); stdout = $stdout; stderr = $stderr}
}

function Get-Fix05ParsedJson {
    param([string]$Text)
    try { if ([string]::IsNullOrWhiteSpace($Text)) { return $null }; return ($Text | ConvertFrom-Json -Depth 30 -ErrorAction Stop) } catch { return $null }
}

function New-Fix06FixtureLedgerAuthorization {
    param([Parameter(Mandatory)]$Key)
    $signer = {
        param([byte[]]$PayloadBytes)
        if ($Key.Algorithm -eq 'RSA-SHA256-PKCS1') {
            $sig = $Key.PrivateKey.SignData($PayloadBytes, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
        } else {
            $sig = $Key.PrivateKey.SignData($PayloadBytes, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
        }
        return ([Convert]::ToBase64String($sig))
    }.GetNewClosure()
    return [ordered]@{
        provider_kind = 'controlled_test_fixture_not_real_user_auth'
        authorized = $true
        public_key_fingerprint = $Key.Fingerprint
        signature_algorithm = $Key.Algorithm
        sign_anchor = $signer
        note = 'CONTROLLED TEST FIXTURE ledger init authorization only; NOT real user authorization'
    }
}

function Write-Fix06PolicySignature {
    param(
        [Parameter(Mandatory)][string]$PolicyPath,
        [Parameter(Mandatory)][string]$SignaturePath,
        [Parameter(Mandatory)]$Key,
        [string]$PublicKeyFingerprintOverride = ''
    )
    $bytes = [IO.File]::ReadAllBytes($PolicyPath)
    $sha = Get-ApprovalSha256HexFromBytes -Bytes $bytes
    $prefix = [Text.Encoding]::UTF8.GetBytes($script:ApprovalPolicyAnchorPrefix + "`n")
    $payload = New-Object byte[] ($prefix.Length + $bytes.Length)
    [Array]::Copy($prefix, 0, $payload, 0, $prefix.Length)
    [Array]::Copy($bytes, 0, $payload, $prefix.Length, $bytes.Length)
    if ($Key.Algorithm -eq 'RSA-SHA256-PKCS1') {
        $sig = $Key.PrivateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    } else {
        $sig = $Key.PrivateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    }
    $fp = if ($PublicKeyFingerprintOverride) { $PublicKeyFingerprintOverride } else { $Key.Fingerprint }
    $doc = [ordered]@{
        schema = 'stage36.storage_governance.policy_signature.v1'
        policy_sha256 = $sha
        public_key_fingerprint = $fp
        signature_algorithm = $Key.Algorithm
        signature = 'base64:' + [Convert]::ToBase64String($sig)
    }
    Write-JsonFile -Path $SignaturePath -Object $doc
    return [pscustomobject]@{policy_sha256 = $sha; public_key_fingerprint = $fp; signature_doc = $doc}
}