#requires -Version 7.0
<#
FIX-06 WP-02 external signed policy trust-anchor negative tests.
Controlled G-drive fixture keys/files only; real external ProgramData trust
anchor is not provisioned and is never created here.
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
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$Guard = Join-Path $Tools 'run-guard.ps1'
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix06')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\policy_anchor_tests') }
$TestRoot = Join-Path $Wt '.tasktmp\fix06-policy-anchor-tests'
$PwshPath = (Get-Process -Id $PID).Path
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null

$key = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-policy-anchor-signer'
$untrustedKey = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-untrusted-signer'
$trustPath = Join-Path $TestRoot 'external-trust-root-fixture.json'
Write-Fix05TrustRootFile -Path $trustPath -Keys @($key)
$trustCtx = [pscustomobject]@{ControlledFixture = $true; TrustRootFile = $trustPath; DetectedProjectRoot = $MainRoot; AllowedDrive = 'G:'; PolicyPath = $null}
$trust = Read-ApprovalTrustRoot -Context $trustCtx

$results = New-Object System.Collections.Generic.List[object]
function Save-Result {
    param([string]$CaseId, [string]$Description, [bool]$Passed, [string]$Reason, [hashtable]$Extra = @{})
    $eval = [ordered]@{
        schema = 'stage36.storage_governance.fix06_policy_anchor_case.v1'
        case_id = $CaseId; description = $Description
        status = if ($Passed) { 'PASS' } else { 'FAIL' }; passed = $Passed
        child_started = $false
        real_user_authentication = 'NOT_RUN'
        classification = 'CONTROLLED_TEST_FIXTURE_NOT_REAL_TRUST_ANCHOR'
        reason = $Reason; recorded_at_utc = Get-UtcNowString
    }
    foreach ($k in $Extra.Keys) { $eval[$k] = $Extra[$k] }
    Write-JsonFile -Path (Join-Path $Evidence ($CaseId + '.json')) -Object $eval
    $results.Add($eval)
    Write-Output "[$($eval.status)] $CaseId :: $Reason"
}

function New-FixturePolicyPair {
    param([string]$Name, [scriptblock]$Mutate = $null, [switch]$SignWithUntrusted, [switch]$DoNotSign)
    $dir = Join-Path $TestRoot $Name
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $pp = Join-Path $dir 'storage-policy.json'
    $sp = Join-Path $dir 'storage-policy.json.sig'
    $null = New-Fix05PolicyFile -Path $pp -SourcePolicyPath $PolicyMainPath -Mutate $Mutate
    Write-JsonFile -Path $pp -Object (Get-Content -LiteralPath $pp -Raw -Encoding utf8 | ConvertFrom-Json)
    if (-not $DoNotSign) {
        $signKey = if ($SignWithUntrusted) { $untrustedKey } else { $key }
        Write-Fix06PolicySignature -PolicyPath $pp -SignaturePath $sp -Key $signKey | Out-Null
    }
    return [pscustomobject]@{dir=$dir; policy_path=$pp; signature_path=$sp}
}

# P00 positive fixture verification (fixture validity only).
$fx0 = New-FixturePolicyPair -Name 'P00-valid'
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx0.policy_path -SignaturePath $fx0.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P00_controlled_fixture_signed_policy_positive' -Description 'Controlled fixture signed policy verifies with fixture external trust root; proves fixture logic only' -Passed ([bool]$r.ok) -Reason ([string]$r.reason) -Extra @{ policy_sha256 = $r.policy_sha256; public_key_fingerprint = $r.public_key_fingerprint; note = 'Controlled fixture only; real external policy trust anchor NOT provisioned.' }

# P01 modify allowed_drive after signing -> reject
$fx1 = New-FixturePolicyPair -Name 'P01-allowed-drive'
$txt = Get-Content -LiteralPath $fx1.policy_path -Raw -Encoding utf8
$txt = $txt -replace '"allowed_drive":\s*"G:"', '"allowed_drive": "C:"'
[IO.File]::WriteAllText($fx1.policy_path, $txt, [Text.UTF8Encoding]::new($false))
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx1.policy_path -SignaturePath $fx1.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P01_modify_allowed_drive_rejected' -Description 'Modified allowed_drive after signing is rejected' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P02 modify hard capacity limit -> reject
$fx2 = New-FixturePolicyPair -Name 'P02-hard-limit'
$txt = (Get-Content -LiteralPath $fx2.policy_path -Raw -Encoding utf8) -replace '"project_root_hard_limit_bytes":\s*3500000000', '"project_root_hard_limit_bytes": 4500000000'
[IO.File]::WriteAllText($fx2.policy_path, $txt, [Text.UTF8Encoding]::new($false))
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx2.policy_path -SignaturePath $fx2.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P02_modify_hard_limit_rejected' -Description 'Modified hard capacity limit after signing is rejected' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P03 modify budget template -> reject
$fx3 = New-FixturePolicyPair -Name 'P03-budget-template'
$txt = (Get-Content -LiteralPath $fx3.policy_path -Raw -Encoding utf8) -replace '"default_expected_additional_bytes":\s*67108864', '"default_expected_additional_bytes": 107108864'
[IO.File]::WriteAllText($fx3.policy_path, $txt, [Text.UTF8Encoding]::new($false))
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx3.policy_path -SignaturePath $fx3.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P03_modify_budget_template_rejected' -Description 'Modified budget template after signing is rejected' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P04 modify allowed operations list -> reject
$fx4 = New-FixturePolicyPair -Name 'P04-allowed-operations'
$txt = (Get-Content -LiteralPath $fx4.policy_path -Raw -Encoding utf8) -replace '"remotion:compositions"', '"remotion:render"'
[IO.File]::WriteAllText($fx4.policy_path, $txt, [Text.UTF8Encoding]::new($false))
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx4.policy_path -SignaturePath $fx4.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P04_modify_allowed_operations_rejected' -Description 'Modified allowed operation list after signing is rejected' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P05 modify runtime path -> reject
$fx5 = New-FixturePolicyPair -Name 'P05-runtime-path'
$txt = (Get-Content -LiteralPath $fx5.policy_path -Raw -Encoding utf8) -replace '"runtime_root_rel":\s*"\.storage-governance-runtime"', '"runtime_root_rel": ".evil-runtime"'
[IO.File]::WriteAllText($fx5.policy_path, $txt, [Text.UTF8Encoding]::new($false))
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx5.policy_path -SignaturePath $fx5.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P05_modify_runtime_path_rejected' -Description 'Modified runtime path after signing is rejected' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P06 single-byte whitespace/format change -> reject (full content integrity)
$fx6 = New-FixturePolicyPair -Name 'P06-byte-change'
$raw = [IO.File]::ReadAllBytes($fx6.policy_path)
$raw2 = New-Object byte[] ($raw.Length + 1)
[Array]::Copy($raw, 0, $raw2, 0, $raw.Length)
$raw2[$raw.Length] = 10
[IO.File]::WriteAllBytes($fx6.policy_path, $raw2)
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx6.policy_path -SignaturePath $fx6.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P06_any_byte_change_rejected' -Description 'Any byte change in policy (trailing newline) is rejected by byte hash/signature verification' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P07 replace policy file with different content -> reject
$fx7a = New-FixturePolicyPair -Name 'P07-source-a'
$fx7b = New-FixturePolicyPair -Name 'P07-source-b' -Mutate { param($o) $o.budgets.project_root_warning_bytes = 3100000000 }
Copy-Item -LiteralPath $fx7b.policy_path -Destination $fx7a.policy_path -Force
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx7a.policy_path -SignaturePath $fx7a.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P07_replace_policy_file_rejected' -Description 'Replacing policy file with another policy while keeping old signature is rejected' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*hash_mismatch*') -Reason ([string]$r.reason)

# P08 PolicyPath override in real context rejected
$realOut = & $PwshPath -NoProfile -Command "& { . '$(Join-Path $Tools 'lib\StorageGuard.Common.ps1')'; try { `$null = Get-ProductionGovernanceContext -ScriptDirectory '$Tools' -PolicyPath '$($fx0.policy_path)'; [pscustomobject]@{rejected=`$false; error=''} | ConvertTo-Json -Compress } catch { [pscustomobject]@{rejected=`$true; error=`$_.Exception.Message} | ConvertTo-Json -Compress } }" 2>&1
$ro = Get-Fix05ParsedJson ($realOut -join "`n")
$ok = ($null -ne $ro -and [bool]$ro.rejected -eq $true -and [string]$ro.error -like '*policy_path_override_rejected_fail_closed*')
Save-Result -CaseId 'P08_real_context_policy_path_override_rejected' -Description 'Real context rejects explicit PolicyPath override fail-closed' -Passed $ok -Reason ([string](Get-Prop $ro 'error' 'no parsed output')) -Extra @{ parsed = $ro }

# P09 environment override attempt rejected
$envOut = & $PwshPath -NoProfile -Command "& { `$env:STAGE36_STORAGE_POLICY_PATH='$($fx0.policy_path)'; . '$(Join-Path $Tools 'lib\StorageGuard.Common.ps1')'; try { `$null = Get-ProductionGovernanceContext -ScriptDirectory '$Tools'; [pscustomobject]@{rejected=`$false; error=''} | ConvertTo-Json -Compress } catch { [pscustomobject]@{rejected=`$true; error=`$_.Exception.Message} | ConvertTo-Json -Compress } }" 2>&1
$eo = Get-Fix05ParsedJson ($envOut -join "`n")
$ok = ($null -ne $eo -and [bool]$eo.rejected -eq $true -and [string]$eo.error -like '*policy_env_override_rejected_fail_closed*')
Save-Result -CaseId 'P09_env_policy_override_rejected' -Description 'Environment variable policy override in real context is rejected' -Passed $ok -Reason ([string](Get-Prop $eo 'error' 'no parsed output')) -Extra @{ parsed = $eo }

# P10 real run-guard with PolicyPath never starts child and fails closed
$p10out = Join-Path $TestRoot 'p10-output.json'
$marker = Join-Path $TestRoot 'p10-probe-marker.json'
$guardArgs = @('-NoProfile','-File',$Guard,'-Command','node','-Arguments',(Join-Path $Tools 'tests\fixtures\stub-remotion-cli.js'),'-Operation','remotion:compositions','-WorkingDirectory',$Wt,'-PolicyPath',$fx0.policy_path,'-RunId','fix06-p10','-BudgetProfile','REMOTION_COMPOSITIONS','-RecordBlocked','-MonitorIntervalSeconds','0.2','-TimeoutSeconds','20')
$cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $guardArgs -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER=$marker} -TimeoutMs 60000
$combined = ($cap.stdout + "`n" + $cap.stderr)
$p10Rejected = ($combined -like '*PolicyPath*') -or ($combined -like '*policy_path_override_rejected_fail_closed*')
$ok = ($cap.exit_code -ne 0 -and -not (Test-Path -LiteralPath $p10out) -and -not (Test-Path -LiteralPath $marker) -and $p10Rejected)
Save-Result -CaseId 'P10_real_guard_policy_path_override_no_child_started' -Description 'FIX-07 real production run-guard rejects substitute PolicyPath before child start: override parameter removed, PowerShell parameter binding rejects before script/context runs; no child started' -Passed $ok -Reason 'PolicyPath override rejected at production entry parameter binding (fail-closed before context and child launch)' -Extra @{ exit_code=$cap.exit_code; probe_marker_exists=(Test-Path -LiteralPath $marker); adaptation='FIX-07 removed formal PolicyPath parameter; rejection moved earlier from context layer to parameter binding. Negative boundary strengthened; no child started.'; stdout=$cap.stdout; stderr=$cap.stderr }

# P11 signature missing -> reject
$fx11 = New-FixturePolicyPair -Name 'P11-missing-signature' -DoNotSign
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx11.policy_path -SignaturePath $fx11.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P11_policy_signature_missing_rejected' -Description 'Missing policy signature file fails closed' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*signature_missing*') -Reason ([string]$r.reason)

# P12 signature corrupt -> reject
$fx12 = New-FixturePolicyPair -Name 'P12-corrupt-signature'
[IO.File]::WriteAllText($fx12.signature_path, '{not-json', [Text.UTF8Encoding]::new($false))
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx12.policy_path -SignaturePath $fx12.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P12_policy_signature_corrupt_rejected' -Description 'Corrupt policy signature JSON fails closed' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*signature_invalid*') -Reason ([string]$r.reason)

# P13 signature made by untrusted key -> reject
$fx13 = New-FixturePolicyPair -Name 'P13-untrusted-key' -SignWithUntrusted
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx13.policy_path -SignaturePath $fx13.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P13_untrusted_policy_signing_key_rejected' -Description 'Policy signed by untrusted key fails closed' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*key_not_trusted*') -Reason ([string]$r.reason)

# P14 external trust anchor unavailable -> reject
$badTrust = [pscustomobject]@{ok=$false; reason='approval_external_trust_root_missing_fail_closed'; trust_root_sha256=$null; entries=@()}
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx0.policy_path -SignaturePath $fx0.signature_path -TrustRoot $badTrust -SkipAclCheck
Save-Result -CaseId 'P14_external_trust_anchor_unavailable_rejected' -Description 'External trust anchor unavailable fails closed' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*trust_root_unavailable*') -Reason ([string]$r.reason)

# P15 policy missing -> reject
$fx15 = New-FixturePolicyPair -Name 'P15-missing-policy'
Remove-Item -LiteralPath $fx15.policy_path -Force
$r = Test-ApprovalPolicyAnchorFile -PolicyPath $fx15.policy_path -SignaturePath $fx15.signature_path -TrustRoot $trust -SkipAclCheck
Save-Result -CaseId 'P15_policy_missing_rejected' -Description 'Missing policy file fails closed' -Passed (-not [bool]$r.ok -and [string]$r.reason -like '*policy_missing*') -Reason ([string]$r.reason)

# P16 real external anchor missing (current environment) fails closed, no creation on C:
$before = Test-Path -LiteralPath 'C:\ProgramData\Stage36StorageGovernance\storage-policy.json'
$rr = Read-RealTrustedStoragePolicy -DetectedProjectRoot $MainRoot
$after = Test-Path -LiteralPath 'C:\ProgramData\Stage36StorageGovernance\storage-policy.json'
$ok = (-not [bool]$rr.ok -and -not $after -and -not $before)
Save-Result -CaseId 'P16_real_external_policy_anchor_missing_fail_closed' -Description 'Real external signed policy is missing in current environment; real context fails closed and creates nothing on C:' -Passed $ok -Reason ([string]$rr.reason) -Extra @{ external_policy_path=$rr.policy_path; existed_before=$before; existed_after=$after }

$passed = @($results | Where-Object { $_.passed -eq $true }).Count
$failed = @($results | Where-Object { $_.passed -eq $false }).Count
$summary = [ordered]@{
    schema = 'stage36.storage_governance.fix06_policy_anchor_tests.v1'
    task = 'TASK-STAGE36-STORAGE-GOVERNANCE-FIX-06'
    generated_at_utc = Get-UtcNowString
    total = $results.Count; passed = $passed; failed = $failed
    REAL_USER_AUTHENTICATION = 'NOT_RUN'
    REAL_EXTERNAL_POLICY_TRUST_ANCHOR = 'NOT_RUN / NOT_PROVISIONED'
    classification = 'CONTROLLED_TEST_FIXTURE_NOT_REAL_TRUST_ANCHOR'
    results = $results.ToArray()
    limitations = @(
        'Signed policy fixtures use an ephemeral in-memory test key and fixture trust-root file under G:. They are not a real user-provisioned ProgramData policy anchor.',
        'Real external signed policy under <CommonApplicationData>\Stage36StorageGovernance is not provisioned; real context fails closed.'
    )
}
Write-JsonFile -Path (Join-Path $Evidence 'policy_anchor_tests_results.json') -Object $summary
if (-not $KeepTestRoot) { try { if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force } } catch { } }
Write-Output "SUMMARY total=$($results.Count) passed=$passed failed=$failed"
if ($failed -gt 0) { exit 1 } else { exit 0 }