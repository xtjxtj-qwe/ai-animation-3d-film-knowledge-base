#requires -Version 7.0
<#
FIX-06 WP-01 user authentication / operation authorization negative tests.
Controlled test fixtures ONLY. They verify the gate and binding logic and the
interactive-session fail-closed behavior. They do NOT claim real user
authentication: REAL_USER_AUTHENTICATION = NOT_RUN.
#>
[CmdletBinding()]
param([string]$EvidenceDir, [switch]$KeepTestRoot)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'fix05-test-helpers.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$Tools = Join-Path $Wt 'tools\storage-governance'
$Signer = Join-Path $Tools 'sign-controlled-approval.ps1'
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix06')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\user_auth_tests') }
$TestRoot = Join-Path $Wt '.tasktmp\fix06-user-auth-tests'
$PwshPath = (Get-Process -Id $PID).Path
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null

$results = New-Object System.Collections.Generic.List[object]
function Save-Result {
    param([string]$CaseId, [string]$Description, [bool]$Passed, [string]$Reason, [hashtable]$Extra = @{})
    $eval = [ordered]@{
        schema = 'stage36.storage_governance.fix06_user_auth_case.v1'
        case_id = $CaseId
        description = $Description
        status = if ($Passed) { 'PASS' } else { 'FAIL' }
        passed = $Passed
        child_started = $false
        real_user_authentication = 'NOT_RUN'
        classification = 'CONTROLLED_TEST_FIXTURE_NOT_REAL_USER_AUTH'
        reason = $Reason
        recorded_at_utc = Get-UtcNowString
    }
    foreach ($k in $Extra.Keys) { $eval[$k] = $Extra[$k] }
    Write-JsonFile -Path (Join-Path $Evidence ($CaseId + '.json')) -Object $eval
    $results.Add($eval)
    Write-Output "[$($eval.status)] $CaseId :: $Reason"
}

function New-SignArgs {
    param([string]$OutputPath, [string[]]$Extra = @())
    return @('-NoProfile', '-File', $Signer,
        '-CertificateThumbprint', ('A' * 40),
        '-ApprovalId', 'FIX06-UA-TEST',
        '-Operation', 'remotion:compositions',
        '-BudgetProfile', 'REMOTION_COMPOSITIONS',
        '-MaximumProjectSizeBytes', '3400000000',
        '-MaximumRunDirectoryBytes', '100000000',
        '-Command', 'node',
        '-Arguments', $PwshPath,
        '-Nonce', 'fix06userauthnonce0001',
        '-OutputPath', $OutputPath) + $Extra
}

function New-Request {
    return [ordered]@{
        task_id = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
        policy_version = '4.0.0'
        approval_id = 'FIX06-UA-REQUEST'
        approver_identity = 'controlled-fixture-user'
        public_key_fingerprint = ('a' * 64)
        signature_algorithm = 'RSA-SHA256-PKCS1'
        approved_operation = 'remotion:compositions'
        budget_profile = 'REMOTION_COMPOSITIONS'
        approved_command_hash = 'sha256:' + ('1' * 64)
        approved_arguments_hash = 'sha256:' + ('2' * 64)
        maximum_project_size_bytes = [int64]3400000000
        maximum_run_directory_bytes = [int64]100000000
        expiration_timestamp = '2026-12-22T12:00:00.000Z'
        nonce = 'fix06userauthnonce0001'
    }
}
function New-Confirmation {
    param($Request, [string]$ProviderKind = 'controlled_test_fixture_not_real_user_auth')
    $c = [ordered]@{
        schema = 'stage36.storage_governance.user_approval_confirmation.v1'
        decision = 'confirmed'
        provider_kind = $ProviderKind
        user_verified = $true
        pin_or_hardware_verified = $true
        confirmed_challenge_hash = (Get-Stage36UserApprovalChallengeHash -Request $Request)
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
        confirmed_at_utc = '2026-12-22T00:00:00.000Z'
    }
    return $c
}

# U01 non-interactive signer invocation rejected before any signature/output.
$out1 = Join-Path $TestRoot 'u01-output.json'
$cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments (New-SignArgs -OutputPath $out1) -WorkingDirectory $Wt -TimeoutMs 60000
$p = Get-Fix05ParsedJson $cap.stdout
$ok = ($cap.exit_code -ne 0 -and -not (Test-Path -LiteralPath $out1) -and $null -ne $p -and [string]$p.status -eq 'SIGNING_REJECTED' -and [bool]$p.child_started -eq $false)
Save-Result -CaseId 'U01_agent_noninteractive_signer_rejected' -Description 'Agent non-interactive invocation of signer is rejected; no approval signature file created' -Passed $ok -Reason ([string](Get-Prop $p 'error' 'no parsed output')) -Extra @{ exit_code = $cap.exit_code; output_exists = (Test-Path -LiteralPath $out1); signer_status = [string](Get-Prop $p 'status' '') }

# U02 CLI auto-confirm parameter is not accepted.
$out2 = Join-Path $TestRoot 'u02-output.json'
$cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments (New-SignArgs -OutputPath $out2 -Extra @('-AutoConfirm')) -WorkingDirectory $Wt -TimeoutMs 60000
$ok = ($cap.exit_code -ne 0 -and -not (Test-Path -LiteralPath $out2) -and (($cap.stdout + $cap.stderr) -match 'AutoConfirm|parameter'))
Save-Result -CaseId 'U02_cli_auto_confirm_parameter_rejected' -Description 'CLI auto-confirm parameter is not defined and is rejected' -Passed $ok -Reason 'unknown parameter AutoConfirm' -Extra @{ exit_code = $cap.exit_code; output_exists = (Test-Path -LiteralPath $out2); stdout = $cap.stdout; stderr = $cap.stderr }

# U03 environment variable auto-confirm rejected.
$out3 = Join-Path $TestRoot 'u03-output.json'
$cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments (New-SignArgs -OutputPath $out3) -WorkingDirectory $Wt -EnvOverrides @{ STAGE36_APPROVAL_AUTO_CONFIRM = '1' } -TimeoutMs 60000
$p = Get-Fix05ParsedJson $cap.stdout
$reason3 = [string](Get-Prop $p 'error' '')
$ok = ($cap.exit_code -ne 0 -and -not (Test-Path -LiteralPath $out3) -and $reason3 -like '*user_interaction_env_bypass_rejected*')
Save-Result -CaseId 'U03_env_auto_confirm_rejected' -Description 'Environment variable auto-confirm attempt is rejected' -Passed $ok -Reason $reason3 -Extra @{ exit_code = $cap.exit_code; output_exists = (Test-Path -LiteralPath $out3) }

# U04 user cancel does not produce valid confirmation / signature.
$req = New-Request
$conf = New-Confirmation -Request $req
$conf['decision'] = 'cancelled'
$b = Test-Stage36UserConfirmationBinding -Request $req -Confirmation $conf
$ok = (-not [bool]$b.ok -and [string]$b.reason -eq 'user_cancelled_confirmation')
Save-Result -CaseId 'U04_user_cancel_no_valid_signature' -Description 'User cancellation yields rejected confirmation and no valid approval' -Passed $ok -Reason ([string]$b.reason) -Extra @{ binding_ok = [bool]$b.ok }

# U05 confirmed operation differs from actual operation -> reject.
$req5 = New-Request
$conf5 = New-Confirmation -Request $req5
$conf5['confirmed_operation'] = 'remotion:render'
$b = Test-Stage36UserConfirmationBinding -Request $req5 -Confirmation $conf5
$ok = (-not [bool]$b.ok -and [string]$b.reason -like '*operation*')
Save-Result -CaseId 'U05_confirmed_operation_mismatch_rejected' -Description 'User-confirmed operation differs from actual operation; rejected' -Passed $ok -Reason ([string]$b.reason) -Extra @{ mismatched_fields = @($b.mismatched_fields) }

# U06 confirmed command hash replaced -> reject.
$req6 = New-Request
$conf6 = New-Confirmation -Request $req6
$conf6['confirmed_command_hash'] = 'sha256:' + ('9' * 64)
$b = Test-Stage36UserConfirmationBinding -Request $req6 -Confirmation $conf6
$ok = (-not [bool]$b.ok -and [string]$b.reason -like '*command_hash*')
Save-Result -CaseId 'U06_command_hash_substitution_rejected' -Description 'Confirmed command hash was replaced; rejected' -Passed $ok -Reason ([string]$b.reason) -Extra @{ mismatched_fields = @($b.mismatched_fields) }

# U07 confirmed arguments hash replaced -> reject.
$req7 = New-Request
$conf7 = New-Confirmation -Request $req7
$conf7['confirmed_arguments_hash'] = 'sha256:' + ('8' * 64)
$b = Test-Stage36UserConfirmationBinding -Request $req7 -Confirmation $conf7
$ok = (-not [bool]$b.ok -and [string]$b.reason -like '*arguments_hash*')
Save-Result -CaseId 'U07_arguments_hash_substitution_rejected' -Description 'Confirmed arguments hash was replaced; rejected' -Passed $ok -Reason ([string]$b.reason) -Extra @{ mismatched_fields = @($b.mismatched_fields) }

# U08 confirmed capacity budget replaced -> reject.
$req8 = New-Request
$conf8 = New-Confirmation -Request $req8
$conf8['confirmed_maximum_run_directory_bytes'] = [int64]128000000
$b = Test-Stage36UserConfirmationBinding -Request $req8 -Confirmation $conf8
$ok = (-not [bool]$b.ok -and [string]$b.reason -like '*maximum_run_directory_bytes*')
Save-Result -CaseId 'U08_capacity_budget_substitution_rejected' -Description 'Confirmed capacity budget was replaced; rejected' -Passed $ok -Reason ([string]$b.reason) -Extra @{ mismatched_fields = @($b.mismatched_fields) }

# U09 PIN / hardware verification failure -> reject.
$req9 = New-Request
$conf9 = New-Confirmation -Request $req9
$conf9['pin_or_hardware_verified'] = $false
$b = Test-Stage36UserConfirmationBinding -Request $req9 -Confirmation $conf9
$ok = (-not [bool]$b.ok -and [string]$b.reason -eq 'user_pin_or_hardware_verification_failed')
Save-Result -CaseId 'U09_pin_hardware_verification_failed_rejected' -Description 'PIN or hardware verification failure rejects confirmation' -Passed $ok -Reason ([string]$b.reason)

# U10 authentication provider unavailable -> reject; real auth stays NOT_RUN.
$assessment = Get-Stage36UserAuthenticationProviderAssessment
$req10 = New-Request
$conf10 = New-Confirmation -Request $req10 -ProviderKind 'unavailable'
$b = Test-Stage36UserConfirmationBinding -Request $req10 -Confirmation $conf10
$ok = (-not [bool]$assessment.available -and -not [bool]$b.ok -and [string]$b.reason -eq 'user_authentication_provider_unavailable')
Save-Result -CaseId 'U10_auth_provider_unavailable_rejected' -Description 'Authentication provider unavailable fails closed; REAL_USER_AUTHENTICATION disclosed NOT_RUN' -Passed $ok -Reason ([string]$assessment.reason + ' / ' + [string]$b.reason) -Extra @{ provider_assessment = $assessment; binding_ok = [bool]$b.ok }

# U11 positive fixture binding only (does not claim real user auth).
$req11 = New-Request
$conf11 = New-Confirmation -Request $req11
$b = Test-Stage36UserConfirmationBinding -Request $req11 -Confirmation $conf11
$ok = ([bool]$b.ok -and $conf11.provider_kind -eq 'controlled_test_fixture_not_real_user_auth')
Save-Result -CaseId 'U11_controlled_fixture_binding_positive_fixture_only' -Description 'Controlled fixture binding matches: proves fixture logic only, NOT real user authentication' -Passed $ok -Reason ([string]$b.reason) -Extra @{ binding_ok = [bool]$b.ok; provider_kind = [string]$conf11.provider_kind; note = 'Controlled fixture only; REAL_USER_AUTHENTICATION remains NOT_RUN.' }

$passed = @($results | Where-Object { $_.passed -eq $true }).Count
$failed = @($results | Where-Object { $_.passed -eq $false }).Count
$summary = [ordered]@{
    schema = 'stage36.storage_governance.fix06_user_auth_tests.v1'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-06'
    generated_at_utc = Get-UtcNowString
    total = $results.Count
    passed = $passed
    failed = $failed
    REAL_USER_AUTHENTICATION = 'NOT_RUN'
    classification = 'CONTROLLED_TEST_FIXTURE_NOT_REAL_USER_AUTH'
    provider_assessment = $assessment
    results = $results.ToArray()
    limitations = @(
        'Controlled test fixtures validate only the interactive boundary gate and confirmation-binding logic.',
        'No real Windows Hello/TPM/hardware-key interactive verification provider is provisioned in this environment; REAL_USER_AUTHENTICATION = NOT_RUN.',
        'Digital signature verification proves key possession, not that a human user confirmed the operation while sharing the same Windows account.'
    )
}
Write-JsonFile -Path (Join-Path $Evidence 'user_auth_tests_results.json') -Object $summary
if (-not $KeepTestRoot) { try { if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force } } catch { } }
Write-Output "SUMMARY total=$($results.Count) passed=$passed failed=$failed"
if ($failed -gt 0) { exit 1 } else { exit 0 }