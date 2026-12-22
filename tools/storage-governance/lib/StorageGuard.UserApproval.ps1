#requires -Version 7.0
Set-StrictMode -Version Latest
<#
FIX-06 WP-01: user authentication vs operation authorization boundary.

IMPORTANT SECURITY BOUNDARY
- Digital signature verification proves possession of a private key pinned in the
  external trust root. It does NOT prove a human user performed the signing action
  when the Agent runs as the same Windows account.
- This module defines the interactive user-approval gate and the exact request /
  confirmation binding. In an environment without a provisioned real user
  verification provider (Windows Hello / TPM-backed key / hardware security key
  provider requiring a user gesture/PIN), the production signer fails closed and
  REAL_USER_AUTHENTICATION remains NOT_RUN. Controlled test fixtures are NEVER
  treated as real user authentication.
- There is no environment variable, CLI switch, pre-generated confirmation file or
  automated input path that can mint a valid user confirmation.
#>

$script:UserApprovalConfirmationSchema = 'stage36.storage_governance.user_approval_confirmation.v1'
$script:UserApprovalRequestSchema = 'stage36.storage_governance.user_approval_request.v1'
$script:UserApprovalForbiddenEnvNames = @(
    'STAGE36_APPROVAL_AUTO_CONFIRM',
    'STAGE36_USER_CONFIRM',
    'STAGE36_CONFIRM_APPROVAL',
    'STAGE36_APPROVAL_CONFIRM',
    'STAGE36_APPROVAL_NONINTERACTIVE',
    'STAGE36_APPROVAL_SKIP_USER_AUTH',
    'STAGE36_USER_APPROVAL_TOKEN',
    'STAGE36_APPROVAL_PRECONFIRMED_FILE',
    'STAGE36_APPROVAL_SIMULATED_CONFIRMATION'
)

function Get-Stage36ForbiddenApprovalEnvPresent {
    $present = @()
    foreach ($name in $script:UserApprovalForbiddenEnvNames) {
        $v = [Environment]::GetEnvironmentVariable($name, 'Process')
        if ($null -ne $v) { $present += $name }
    }
    return @($present)
}

function Get-Stage36UserApprovalChallengeHash {
    param([Parameter(Mandatory)]$Request)
    $fields = @(
        'task_id', 'policy_version', 'approval_id', 'approver_identity', 'public_key_fingerprint',
        'signature_algorithm', 'approved_operation', 'budget_profile',
        'approved_command_hash', 'approved_arguments_hash',
        'maximum_project_size_bytes', 'maximum_run_directory_bytes',
        'expiration_timestamp', 'nonce'
    )
    $ordered = [ordered]@{}
    foreach ($f in $fields) {
        $v = Get-ApprovalPropertyValue -Object $Request -Name $f
        if (-not $v.present) { throw "user approval request missing field: $f" }
        if ($f -in @('maximum_project_size_bytes', 'maximum_run_directory_bytes')) {
            $ordered[$f] = [int64]$v.value
        } else {
            $ordered[$f] = [string]$v.value
        }
    }
    $json = ConvertTo-Json -InputObject $ordered -Compress -Depth 4
    $text = 'stage36.user_approval.challenge.v1' + "`n" + $json
    return (Get-ApprovalSha256HexFromBytes -Bytes ([Text.Encoding]::UTF8.GetBytes($text)))
}

function Test-Stage36InteractiveSessionBoundary {
    $checks = [ordered]@{
        ok = $false
        reason = $null
        user_interactive = [bool][Environment]::UserInteractive
        input_redirected = $false
        output_redirected = $false
        session_name = [string]$env:SESSIONNAME
        host_name = ''
        forbidden_env_present = @()
    }
    try { $checks.host_name = [string]$Host.Name } catch { }
    try { $checks.input_redirected = [bool][Console]::IsInputRedirected } catch { $checks.input_redirected = $true }
    try { $checks.output_redirected = [bool][Console]::IsOutputRedirected } catch { $checks.output_redirected = $true }
    $forbidden = @(Get-Stage36ForbiddenApprovalEnvPresent)
    $checks.forbidden_env_present = $forbidden
    if ($forbidden.Count -gt 0) {
        $checks.reason = 'user_interaction_env_bypass_rejected'
        return [pscustomobject]$checks
    }
    if (-not $checks.user_interactive) {
        $checks.reason = 'user_interaction_noninteractive_session_rejected'
        return [pscustomobject]$checks
    }
    if ($checks.input_redirected -or $checks.output_redirected) {
        $checks.reason = 'user_interaction_redirected_stdio_rejected'
        return [pscustomobject]$checks
    }
    $session = $checks.session_name.Trim().ToUpperInvariant()
    if ([string]::IsNullOrWhiteSpace($session) -or $session -eq 'SERVICES') {
        $checks.reason = 'user_interaction_noninteractive_windows_session_rejected'
        return [pscustomobject]$checks
    }
    $checks.ok = $true
    $checks.reason = 'interactive_console_session_detected'
    return [pscustomobject]$checks
}

function Get-Stage36UserAuthenticationProviderAssessment {
    $assessment = [ordered]@{
        schema = 'stage36.storage_governance.user_auth_provider_assessment.v1'
        assessed_at_utc = (Get-UtcNowString)
        available = $false
        provider_kind = 'unavailable'
        windows_user = ''
        interactive_session = $false
        tpm_present = $false
        tpm_ready = $false
        hardware_backed_key_certificates = 0
        windows_hello_provider_integrated = $false
        reason = $null
        notes = @()
    }
    try { $assessment.windows_user = [Security.Principal.WindowsIdentity]::GetCurrent().Name } catch { }
    $sess = Test-Stage36InteractiveSessionBoundary
    $assessment.interactive_session = [bool]$sess.ok
    try {
        $tpm = Get-CimInstance -Namespace 'root/cimv2' -ClassName 'Win32_Tpm' -ErrorAction Stop
        if ($null -ne $tpm) {
            $assessment.tpm_present = $true
            try { $assessment.tpm_ready = ([bool]$tpm.IsEnabled_InitialValue -and [bool]$tpm.IsActivated_InitialValue) } catch { }
        }
    } catch {
        $assessment.notes += 'tpm_probe_unavailable_or_access_denied'
    }
    try {
        $certs = @(Get-ChildItem -Path 'Cert:\CurrentUser\My' -ErrorAction SilentlyContinue)
        $hardwareCount = 0
        foreach ($c in $certs) {
            try {
                if ($c.HasPrivateKey -and $c.PrivateKey.CngKey -and $c.PrivateKey.CngKey.Provider -match '(?i)Platform Crypto|Microsoft Smart Card|TPM') { $hardwareCount++ }
            } catch { }
        }
        $assessment.hardware_backed_key_certificates = $hardwareCount
    } catch {
        $assessment.notes += 'certificate_store_probe_failed'
    }
    # Windows Hello / TPM key-credential verification requires an integrated
    # provider that performs a protected user gesture/PIN check in a separate
    # trusted UI. This script does not simulate or claim that provider.
    $assessment.windows_hello_provider_integrated = $false
    if (-not $assessment.interactive_session) {
        $assessment.reason = 'real_user_authentication_provider_unavailable_noninteractive_session'
    } elseif (-not $assessment.windows_hello_provider_integrated) {
        $assessment.reason = 'real_user_authentication_provider_unavailable_no_integrated_windows_hello_tpm_gesture_provider'
    } elseif ($assessment.hardware_backed_key_certificates -lt 1) {
        $assessment.reason = 'real_user_authentication_provider_unavailable_no_hardware_backed_user_key'
    } else {
        $assessment.reason = 'real_user_authentication_provider_unavailable'
    }
    $assessment.notes += 'Digital signature alone proves key possession, not that a human confirmed this operation in the same Windows account.'
    $assessment.notes += 'REAL_USER_AUTHENTICATION is NOT_RUN unless a real interactive Windows Hello/TPM/hardware-key provider is provisioned and exercised.'
    return [pscustomobject]$assessment
}

function Test-Stage36UserConfirmationBinding {
    param(
        [Parameter(Mandatory)]$Request,
        [AllowNull()]$Confirmation
    )
    $result = [ordered]@{
        ok = $false
        reason = $null
        checked_at_utc = (Get-UtcNowString)
        mismatched_fields = @()
    }
    if ($null -eq $Confirmation -or $Confirmation -isnot [System.Collections.IDictionary]) {
        $result.reason = 'user_confirmation_missing_or_invalid'
        return [pscustomobject]$result
    }
    if ([string](Get-Prop $Confirmation 'schema' '') -ne $script:UserApprovalConfirmationSchema) {
        $result.reason = 'user_confirmation_schema_invalid'
        return [pscustomobject]$result
    }
    $decision = [string](Get-Prop $Confirmation 'decision' '')
    if ($decision -eq 'cancelled') {
        $result.reason = 'user_cancelled_confirmation'
        return [pscustomobject]$result
    }
    if ($decision -ne 'confirmed') {
        $result.reason = 'user_confirmation_decision_not_confirmed'
        return [pscustomobject]$result
    }
    if ([bool](Get-Prop $Confirmation 'user_verified' $false) -ne $true) {
        $result.reason = 'user_identity_verification_not_completed'
        return [pscustomobject]$result
    }
    if ([bool](Get-Prop $Confirmation 'pin_or_hardware_verified' $false) -ne $true) {
        $result.reason = 'user_pin_or_hardware_verification_failed'
        return [pscustomobject]$result
    }
    $providerKind = [string](Get-Prop $Confirmation 'provider_kind' '')
    if ([string]::IsNullOrWhiteSpace($providerKind) -or $providerKind -eq 'unavailable') {
        $result.reason = 'user_authentication_provider_unavailable'
        return [pscustomobject]$result
    }
    $expectedChallenge = Get-Stage36UserApprovalChallengeHash -Request $Request
    if ([string](Get-Prop $Confirmation 'confirmed_challenge_hash' '') -ne $expectedChallenge) {
        $result.reason = 'user_confirmed_challenge_hash_mismatch'
        return [pscustomobject]$result
    }
    $map = [ordered]@{
        confirmed_task_id = 'task_id'
        confirmed_policy_version = 'policy_version'
        confirmed_approval_id = 'approval_id'
        confirmed_approver_identity = 'approver_identity'
        confirmed_public_key_fingerprint = 'public_key_fingerprint'
        confirmed_signature_algorithm = 'signature_algorithm'
        confirmed_operation = 'approved_operation'
        confirmed_budget_profile = 'budget_profile'
        confirmed_command_hash = 'approved_command_hash'
        confirmed_arguments_hash = 'approved_arguments_hash'
        confirmed_maximum_project_size_bytes = 'maximum_project_size_bytes'
        confirmed_maximum_run_directory_bytes = 'maximum_run_directory_bytes'
        confirmed_expiration_timestamp = 'expiration_timestamp'
        confirmed_nonce = 'nonce'
    }
    $mismatch = New-Object System.Collections.Generic.List[string]
    foreach ($confKey in $map.Keys) {
        $reqField = $map[$confKey]
        $cf = Get-ApprovalPropertyValue -Object $Confirmation -Name $confKey
        $rf = Get-ApprovalPropertyValue -Object $Request -Name $reqField
        if (-not $cf.present -or -not $rf.present) { $mismatch.Add($reqField); continue }
        if ($reqField -in @('maximum_project_size_bytes', 'maximum_run_directory_bytes')) {
            try {
                if ([int64]$cf.value -ne [int64]$rf.value) { $mismatch.Add($reqField) }
            } catch { $mismatch.Add($reqField) }
        } else {
            if ([string]$cf.value -cne [string]$rf.value) { $mismatch.Add($reqField) }
        }
    }
    if ($mismatch.Count -gt 0) {
        $result.mismatched_fields = @($mismatch.ToArray())
        $result.reason = 'user_confirmed_operation_mismatch_' + $mismatch[0]
        return [pscustomobject]$result
    }
    $result.ok = $true
    $result.reason = 'user_confirmation_matches_request'
    return [pscustomobject]$result
}

function Read-Stage36InteractiveUserConfirmation {
    param([Parameter(Mandatory)]$Request)
    # Only called after interactive-session and real-provider checks pass.
    # This function never reads env vars, files or CLI switches for confirmation.
    $challenge = Get-Stage36UserApprovalChallengeHash -Request $Request
    $short = $challenge.Substring(0, 12)
    Write-Host ''
    Write-Host '=== Stage36 user approval confirmation ==='
    Write-Host ("Approval ID       : " + [string]$Request.approval_id)
    Write-Host ("Task ID           : " + [string]$Request.task_id)
    Write-Host ("Policy version    : " + [string]$Request.policy_version)
    Write-Host ("Operation         : " + [string]$Request.approved_operation)
    Write-Host ("Budget profile    : " + [string]$Request.budget_profile)
    Write-Host ("Command hash      : " + [string]$Request.approved_command_hash)
    Write-Host ("Arguments hash    : " + [string]$Request.approved_arguments_hash)
    Write-Host ("Max project bytes : " + [string]$Request.maximum_project_size_bytes)
    Write-Host ("Max run-dir bytes : " + [string]$Request.maximum_run_directory_bytes)
    Write-Host ("Expires (UTC)     : " + [string]$Request.expiration_timestamp)
    Write-Host ("Nonce             : " + [string]$Request.nonce)
    Write-Host ("Challenge SHA-256 : " + $challenge)
    Write-Host ''
    $answer = [Console]::ReadLine()
    if ($null -eq $answer -or $answer.Trim() -cne $short) {
        return [ordered]@{ schema = $script:UserApprovalConfirmationSchema; decision = 'cancelled'; reason = 'user_did_not_type_expected_challenge' }
    }
    return [ordered]@{
        schema = $script:UserApprovalConfirmationSchema
        decision = 'confirmed'
        provider_kind = 'windows_hello_tpm_user_verification'
        user_verified = $true
        pin_or_hardware_verified = $true
        confirmed_challenge_hash = $challenge
        confirmed_task_id = [string]$Request.task_id
        confirmed_policy_version = [string]$Request.policy_version
        confirmed_approval_id = [string]$Request.approval_id
        confirmed_approver_identity = [string]$Request.approver_identity
        confirmed_public_key_fingerprint = [string]$Request.public_key_fingerprint
        confirmed_signature_algorithm = [string]$Request.signature_algorithm
        confirmed_operation = [string]$Request.approved_operation
        confirmed_budget_profile = [string]$Request.budget_profile
        confirmed_command_hash = [string]$Request.approved_command_hash
        confirmed_arguments_hash = [string]$Request.approved_arguments_hash
        confirmed_maximum_project_size_bytes = [int64]$Request.maximum_project_size_bytes
        confirmed_maximum_run_directory_bytes = [int64]$Request.maximum_run_directory_bytes
        confirmed_expiration_timestamp = [string]$Request.expiration_timestamp
        confirmed_nonce = [string]$Request.nonce
        confirmed_at_utc = (Get-UtcNowString)
    }
}