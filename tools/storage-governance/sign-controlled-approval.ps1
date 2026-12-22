#requires -Version 7.0
<#
FIX-06 WP-01 interactive user-approval signer.

Security boundary:
- A digital signature with a user key proves possession of that private key, not
  that a human performed this specific operation, especially when Agent and user
  share one Windows account.
- This entry point therefore requires (1) an interactive console session with no
  redirected stdio and no auto-confirm environment variables, (2) a provisioned
  real user-verification provider (Windows Hello/TPM-backed key or hardware key
  gesture/PIN), and (3) an explicit user confirmation whose displayed challenge
  hash binds task, operation, budget profile, command hash, arguments hash,
  capacity limits, expiration and nonce.
- There is no CLI switch, environment variable, pre-generated confirmation file
  or automated input bypass. When the real provider is not provisioned, signing
  fails closed and REAL_USER_AUTHENTICATION = NOT_RUN.
- The private key is used in-process only; it is never created, exported or
  written to disk by this script.
- Real context loads ONLY the externally signed policy and external trust root;
  there is no policy path override parameter.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$CertificateThumbprint,
    [Parameter(Mandatory)][string]$ApprovalId,
    [Parameter(Mandatory)][string]$Operation,
    [Parameter(Mandatory)][string]$BudgetProfile,
    [Parameter(Mandatory)][long]$MaximumProjectSizeBytes,
    [Parameter(Mandatory)][long]$MaximumRunDirectoryBytes,
    [Parameter(Mandatory)][string]$Command,
    [string[]]$Arguments = @(),
    [string]$Nonce = '',
    [string]$ApproverIdentity = '',
    [string]$ApprovalTimestamp = '',
    [string]$ExpirationTimestamp = '',
    [Parameter(Mandatory)][string]$OutputPath
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

$exitCode = 1
$stage = 'interactive_session_boundary'
try {
    # No environment variable / parameter / file can pre-confirm the operation.
    $session = Test-Stage36InteractiveSessionBoundary
    if (-not [bool]$session.ok) {
        throw ("user_interaction_boundary_rejected: " + [string]$session.reason)
    }
    $stage = 'real_user_authentication_provider'
    $assessment = Get-Stage36UserAuthenticationProviderAssessment
    if (-not [bool]$assessment.available) {
        throw ("real_user_authentication_provider_unavailable: " + [string]$assessment.reason)
    }
    # If a real integrated Windows Hello/TPM provider is available, the provider
    # must complete the protected gesture/PIN verification before any request is
    # displayed/signed. This codebase intentionally does not fake that provider.
    throw 'real_user_authentication_provider_unavailable: no integrated Windows Hello/TPM gesture provider is present in this environment; real signing remains NOT_RUN'

    $stage = 'fixed_external_policy'
    $ctx = Get-ProductionGovernanceContext -ScriptDirectory $PSScriptRoot
    $policy = $ctx.Policy
    $ap = Get-Prop (Get-Prop $policy 'budget_policy' $null) 'approval_policy' $null
    $protocolVersion = [string](Get-Prop $ap 'protocol_version' '')
    $taskId = [string](Get-Prop $ap 'task_id' '')
    $policyVersion = [string](Get-Prop (Get-Prop $policy 'budget_policy' $null) 'policy_version' '')
    $scope = [string](Get-Prop $ap 'required_real_context_validation_scope' 'controlled_validation')
    $maxValidity = [int](Get-Prop $ap 'max_validity_seconds' 3600)
    $skew = [int](Get-Prop $ap 'max_clock_skew_seconds' 300)
    $allowedOps = @(Get-Prop $ap 'real_context_allowed_operations' @())
    if ([string]::IsNullOrWhiteSpace($protocolVersion) -or [string]::IsNullOrWhiteSpace($taskId) -or [string]::IsNullOrWhiteSpace($policyVersion)) {
        throw 'policy approval protocol/task/version is incomplete'
    }
    if ($allowedOps -notcontains $Operation) {
        throw "operation is not allowed for real-context controlled validation approval by policy: $Operation"
    }
    $requiredProfile = Get-RequiredBudgetTemplateForOperation -Policy $policy -Operation $Operation
    if (-not $requiredProfile -or $requiredProfile -ne $BudgetProfile) {
        throw "budget profile mismatch for operation: operation=$Operation required=$requiredProfile provided=$BudgetProfile"
    }

    $stage = 'user_key_and_request'
    $cleanThumbprint = ($CertificateThumbprint -replace '[^0-9A-Fa-f]', '').ToUpperInvariant()
    if ($cleanThumbprint.Length -ne 40) { throw 'CertificateThumbprint must be a 40-hex-character SHA-1 certificate thumbprint' }
    $cert = Get-ChildItem -Path 'Cert:\CurrentUser\My' -ErrorAction SilentlyContinue | Where-Object { $_.Thumbprint -eq $cleanThumbprint } | Select-Object -First 1
    if ($null -eq $cert) { throw "certificate not found in Cert:\CurrentUser\My: $cleanThumbprint" }
    if (-not $cert.HasPrivateKey) { throw 'certificate has no accessible private key in Cert:\CurrentUser\My' }

    $privateKey = $null
    $publicKey = $null
    $algorithm = $null
    $spki = $null
    try {
        $rsaPriv = $cert.GetRSAPrivateKey()
        if ($null -ne $rsaPriv) {
            if ($rsaPriv.KeySize -lt 2048) { throw "RSA private key too small: $($rsaPriv.KeySize) bits" }
            $algorithm = 'RSA-SHA256-PKCS1'
            $privateKey = $rsaPriv
            $publicKey = $cert.GetRSAPublicKey()
            if ($null -eq $publicKey) { throw 'cannot access RSA public key from certificate' }
            $spki = $publicKey.ExportSubjectPublicKeyInfo()
        } else {
            $ecPriv = $cert.GetECDsaPrivateKey()
            if ($null -ne $ecPriv) {
                if ($ecPriv.KeySize -ne 256) { throw "ECDSA private key must be P-256/256-bit, got $($ecPriv.KeySize)" }
                $curveOid = $ecPriv.ExportParameters($false).Curve.Oid.Value
                if ($curveOid -ne '1.2.840.10045.3.1.7') { throw "ECDSA private key curve must be nistP256, got $curveOid" }
                $algorithm = 'ECDSA-P256-SHA256'
                $privateKey = $ecPriv
                $publicKey = $cert.GetECDsaPublicKey()
                if ($null -eq $publicKey) { throw 'cannot access ECDSA public key from certificate' }
                $spki = $publicKey.ExportSubjectPublicKeyInfo()
            } else {
                throw 'certificate private key is neither RSA nor ECDSA'
            }
        }
        $spkiBase64 = [Convert]::ToBase64String($spki)
        $fingerprint = Get-ApprovalPublicKeyFingerprint -PublicKeySpkiBase64 $spkiBase64
        $trustRoot = Read-ApprovalTrustRoot -Context $ctx
        if (-not [bool]$trustRoot.ok) {
            throw "external trust root unavailable or invalid: $($trustRoot.reason) ($($trustRoot.error)); user must provision the machine-protected external trust root interactively first"
        }
        $keyEntry = Find-ApprovalTrustedPublicKey -TrustRoot $trustRoot -PublicKeyFingerprint $fingerprint
        if ($null -eq $keyEntry) {
            throw "public key is not pinned in the external trust root ($($trustRoot.path)); fingerprint=$fingerprint (pin this PUBLIC key externally first; never pin/export a private key)"
        }
        if ([string](Get-Prop $keyEntry 'status' '') -ne 'trusted') { throw 'matching external trust-root public key entry is not trusted/active' }
        $polIdentity = [string](Get-Prop $keyEntry 'identity' '')
        $identity = if ([string]::IsNullOrWhiteSpace($ApproverIdentity)) { $polIdentity } else { $ApproverIdentity }
        if ($identity -ne $polIdentity) { throw "approver identity does not match pinned policy key identity: provided=$identity pinned=$polIdentity" }
        $allowedAlgorithms = @(Get-Prop $ap 'allowed_signature_algorithms' @())
        $keyAlgorithms = @(Get-Prop $keyEntry 'allowed_algorithms' @())
        if ($allowedAlgorithms -notcontains $algorithm -or ($keyAlgorithms.Count -gt 0 -and $keyAlgorithms -notcontains $algorithm)) {
            throw "signature algorithm not allowed by policy for this key: $algorithm"
        }

        $now = [DateTime]::UtcNow
        if ([string]::IsNullOrWhiteSpace($ApprovalTimestamp)) { $approvalTime = $now } else {
            if ($ApprovalTimestamp -notmatch '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,7})?Z$') { throw 'ApprovalTimestamp must be UTC ISO8601 ending in Z' }
            $approvalTime = [DateTime]::Parse($ApprovalTimestamp, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind).ToUniversalTime()
        }
        if ([string]::IsNullOrWhiteSpace($ExpirationTimestamp)) { $expirationTime = $approvalTime.AddSeconds([math]::Min($maxValidity, 900)) } else {
            if ($ExpirationTimestamp -notmatch '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,7})?Z$') { throw 'ExpirationTimestamp must be UTC ISO8601 ending in Z' }
            $expirationTime = [DateTime]::Parse($ExpirationTimestamp, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind).ToUniversalTime()
        }
        if ($expirationTime -le $approvalTime) { throw 'expiration timestamp must be after approval timestamp' }
        if (($expirationTime - $approvalTime).TotalSeconds -gt ($maxValidity + $skew)) { throw "approval validity window exceeds policy max_validity_seconds=$maxValidity" }
        if ($approvalTime -gt $now.AddSeconds($skew)) { throw 'approval timestamp is in the future' }
        if ($expirationTime -le $now) { throw 'approval is already expired' }

        if ([string]::IsNullOrWhiteSpace($Nonce)) {
            $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
            try { $nonceBytes = New-Object byte[] 16; $rng.GetBytes($nonceBytes); $Nonce = [Convert]::ToHexString($nonceBytes).ToLowerInvariant() } finally { $rng.Dispose() }
        }
        if ($Nonce -notmatch '^[A-Za-z0-9._:-]{16,256}$') { throw 'Nonce must be 16-256 characters of [A-Za-z0-9._:-]' }
        if ($ApprovalId -notmatch '^[A-Za-z0-9._:-]{1,256}$') { throw 'ApprovalId format invalid' }

        $approval = [ordered]@{
            approval_id = $ApprovalId
            approval_version = $protocolVersion
            task_id = $taskId
            policy_version = $policyVersion
            approver_identity = $identity
            approval_timestamp = $approvalTime.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
            expiration_timestamp = $expirationTime.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
            approved_operation = $Operation
            required_budget_template = $BudgetProfile
            maximum_project_size_bytes = [int64]$MaximumProjectSizeBytes
            maximum_run_directory_bytes = [int64]$MaximumRunDirectoryBytes
            controlled_validation_scope = $scope
            approved_command_hash = Get-ApprovalCommandHash -Command $Command
            approved_arguments_hash = Get-ApprovalArgumentsHash -Arguments $Arguments
            nonce = $Nonce
            public_key_fingerprint = $fingerprint
            signature_algorithm = $algorithm
        }
        $request = [ordered]@{
            task_id = $taskId; policy_version = $policyVersion; approval_id = $ApprovalId
            approver_identity = $identity; public_key_fingerprint = $fingerprint
            signature_algorithm = $algorithm; approved_operation = $Operation
            budget_profile = $BudgetProfile; approved_command_hash = $approval.approved_command_hash
            approved_arguments_hash = $approval.approved_arguments_hash
            maximum_project_size_bytes = [int64]$MaximumProjectSizeBytes
            maximum_run_directory_bytes = [int64]$MaximumRunDirectoryBytes
            expiration_timestamp = $approval.expiration_timestamp; nonce = $Nonce
        }
        $stage = 'interactive_user_confirmation'
        $confirmation = Read-Stage36InteractiveUserConfirmation -Request $request
        $binding = Test-Stage36UserConfirmationBinding -Request $request -Confirmation $confirmation
        if (-not [bool]$binding.ok) { throw ("user_confirmation_rejected: " + [string]$binding.reason) }
        if ([string]$confirmation['provider_kind'] -ne 'windows_hello_tpm_user_verification') { throw 'user_confirmation_provider_not_real' }

        $payload = Get-ApprovalSigningPayloadBytes -Approval $approval
        $stage = 'sign'
        if ($algorithm -eq 'RSA-SHA256-PKCS1') {
            $sigBytes = $privateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
        } else {
            $sigBytes = $privateKey.SignData($payload, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
        }
        $approval['signature'] = 'base64:' + [Convert]::ToBase64String($sigBytes)

        $outFull = Get-NormalizedFullPath $OutputPath
        if (-not (Test-PathInside -Child $outFull -Parent $ctx.DetectedProjectRoot) -or -not (Test-AllowedDrive -Path $outFull -AllowedDrive $ctx.AllowedDrive)) {
            throw "approval output path must be inside the G project root/worktree: $outFull"
        }
        Write-JsonFile -Path $outFull -Object $approval
        $result = [ordered]@{
            schema = 'stage36.storage_governance.approval_sign_result.v2'
            status = 'SIGNED_APPROVAL_WRITTEN'
            output_path = $outFull
            approval_id = $ApprovalId
            task_id = $taskId
            policy_version = $policyVersion
            approver_identity = $identity
            certificate_thumbprint = $cleanThumbprint
            certificate_subject = $cert.Subject
            certificate_not_after = $cert.NotAfter.ToString('o')
            public_key_fingerprint = $fingerprint
            public_key_spki_base64 = $spkiBase64
            signature_algorithm = $algorithm
            approved_operation = $Operation
            required_budget_template = $BudgetProfile
            approved_command_hash = $approval['approved_command_hash']
            approved_arguments_hash = $approval['approved_arguments_hash']
            user_confirmation_challenge_hash = $binding.confirmed_challenge_hash
            user_confirmation_verified = $true
            private_key_exported = $false
            private_key_written_to_disk = $false
            signed_at_utc = $now.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
        }
        $result | ConvertTo-Json -Depth 8
        $exitCode = 0
    } finally {
        if ($null -ne $privateKey) { try { $privateKey.Dispose() } catch { } }
        if ($null -ne $publicKey) { try { $publicKey.Dispose() } catch { } }
    }
} catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.approval_sign_result.v2'
        status = 'SIGNING_REJECTED'
        exit_code = 1
        rejected_at_stage = $stage
        error = $_.Exception.Message
        child_started = $false
        real_user_authentication = 'NOT_RUN'
        private_key_exported = $false
        private_key_written_to_disk = $false
        certificate_created_by_script = $false
        system_security_settings_modified = $false
    }
    $err | ConvertTo-Json -Depth 8
    $exitCode = 1
}
exit $exitCode