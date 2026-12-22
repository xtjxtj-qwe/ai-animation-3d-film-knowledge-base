#requires -Version 7.0
<#
FIX-05 WP-01 tests: external trust root cannot be replaced through project files;
missing/invalid external trust root fails closed. All negatives use real wrapper
or real run-guard child pwsh processes and record child_started=false.
No file is created under C:/ProgramData; no certificate is created/imported.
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
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix05')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\trust_root_tests') }
$Wrapper = Join-Path $Tools 'run-remotion.ps1'
$Guard = Join-Path $Tools 'run-guard.ps1'
$FixtureWrapper = Join-Path $Tools 'tests\fixture-host\run-remotion-fixture.ps1'
$FixtureGuard = Join-Path $Tools 'tests\fixture-host\run-guard-fixture.ps1'
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$StubCliPath = Get-NormalizedFullPath (Join-Path $Tools 'tests\fixtures\stub-remotion-cli-approval-probe.js')
$TestRoot = Join-Path $Wt '.tasktmp\fix05-trust-root-tests'
$CasesDir = Join-Path $Evidence 'cases'
$LogPath = Join-Path $Evidence 'trust_root_tests_run.txt'
$PwshPath = (Get-Process -Id $PID).Path

New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $CasesDir) { Remove-Item -LiteralPath $CasesDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $CasesDir | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null
if (Test-Path -LiteralPath $LogPath) { Remove-Item -LiteralPath $LogPath -Force }
$HarnessStart = [DateTime]::UtcNow

function Quote-PsSingle { param([AllowEmptyString()][string]$Value) return $Value.Replace("'", "''") }

function Log([string]$Message) {
    $line = "[$(Get-UtcNowString)] $Message"
    [IO.File]::AppendAllText($LogPath, $line + "`n", [Text.UTF8Encoding]::new($false))
    Write-Output $line
}

$testKey = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-fix05-trust-approver'
$realPolicyObj = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
$chromePath = [string]$realPolicyObj.remotion.browser_executable
$results = New-Object System.Collections.Generic.List[object]

function New-TrustFixture {
    param([string]$CaseId, [scriptblock]$PolicyMutate = $null)
    $root = Join-Path $TestRoot $CaseId
    $project = Join-Path $root 'project'
    New-Item -ItemType Directory -Force -Path $project | Out-Null
    Write-Utf8NoBom -Path (Join-Path $project 'fixture-marker.txt') -Text "FIX-05 trust root fixture $CaseId`n"
    $size = [int64](Measure-Tree -Path $project).bytes
    $policyPath = Join-Path $root 'policy.json'
    $p = New-Fix05PolicyFile -Path $policyPath -SourcePolicyPath $PolicyMainPath -Mutate {
        param($obj)
        $obj.budgets.project_root_warning_bytes = $size + 1000
        $obj.budgets.project_root_hard_limit_bytes = 3500000000
        $obj.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $obj.budgets.g_free_min_bytes = 1000000000
        if ($PolicyMutate) { & $PolicyMutate $obj }
    }
    $trustPath = Join-Path $root 'external-trust-root-fixture.json'
    Write-Fix05TrustRootFile -Path $trustPath -Keys @($testKey)
    $rt = Join-Path $project '.storage-governance-runtime'
    return [pscustomobject]@{case_id=$CaseId; root=$root; project=$project; policy_path=$policyPath; trust_path=$trustPath; runtime=$rt; policy=$p}
}

function New-FixtureApproval {
    param($Fixture, [string]$ApprovalId)
    $fullArgs = @($StubCliPath, 'compositions', "--browser-executable=$chromePath", '--bundle-cache=false')
    $a = New-Fix05SignedApproval -Key $testKey -ApprovalId $ApprovalId -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000 -Nonce ([Guid]::NewGuid().ToString('N'))
    $path = Join-Path $Fixture.root ("approval-$ApprovalId.json")
    Write-JsonFile -Path $path -Object $a
    return $path
}

function Save-TrustCase {
    param([string]$CaseId, [string]$Description, [string]$Mode, [string[]]$ArgList, [int]$ExitCode, [string]$Stdout, [string]$Stderr, $Invocation, [string]$ProbeMarker, [string[]]$ExpectedReasonContains = @(), [string]$ExpectedExitCodeNote = '', [int]$ExpectedExitCode = 3)
    $caseDir = Join-Path $CasesDir $CaseId
    New-Item -ItemType Directory -Force -Path $caseDir | Out-Null
    $parsed = Get-Fix05ParsedJson $Stdout
    $childStarted = [bool](Get-Prop $parsed 'child_started' $false)
    $markerExists = ($ProbeMarker -and (Test-Path -LiteralPath $ProbeMarker))
    $reasonText = [string](Get-Prop $parsed 'reason' '')
    $errorText = [string](Get-Prop $parsed 'error' '')
    $gr = Get-Prop $parsed 'guard_result' $null
    if ($null -ne $gr) {
        if ([string](Get-Prop $gr 'error' '')) { $errorText = [string](Get-Prop $gr 'error' '') }
        $pf = Get-Prop $gr 'preflight' $null
        $bd = Get-Prop $pf 'budget_decision' $null
        $ap = Get-Prop $bd 'approval' $null
        if ($null -ne $ap) { $ar = [string](Get-Prop $ap 'reason' ''); if ($ar) { $reasonText = $ar } }
    }
    $checks = New-Object System.Collections.Generic.List[string]
    $failures = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit_code=$ExitCode expected=$ExpectedExitCode")
    if ($ExitCode -ne $ExpectedExitCode) { $failures.Add("exit_code expected=$ExpectedExitCode actual=$ExitCode") }
    $checks.Add("child_started=$childStarted expected=False")
    if ($childStarted) { $failures.Add('child_started is true in a negative trust-root test') }
    if ($markerExists) { $failures.Add('probe marker exists in a negative trust-root test') }
    foreach ($needle in @($ExpectedReasonContains)) {
        $ok = ($reasonText -like "*$needle*") -or ($errorText -like "*$needle*") -or ($Stdout -like "*$needle*") -or ($Stderr -like "*$needle*")
        $checks.Add("contains:$needle=$ok")
        if (-not $ok) { $failures.Add("expected text [$needle] not found; reason=$reasonText error=$errorText") }
    }
    Write-JsonFile -Path (Join-Path $caseDir 'invocation.json') -Object $Invocation
    [IO.File]::WriteAllText((Join-Path $caseDir 'stdout.txt'), $Stdout, [Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText((Join-Path $caseDir 'stderr.txt'), $Stderr, [Text.UTF8Encoding]::new($false))
    if ($null -ne $parsed) { Write-JsonFile -Path (Join-Path $caseDir 'parsed_output.json') -Object $parsed }
    $eval = [ordered]@{
        schema='stage36.storage_governance.fix05_trust_root_case.v1'; case_id=$CaseId; description=$Description; mode=$Mode
        status=if($failures.Count -eq 0){'PASS'}else{'FAIL'}; passed=($failures.Count -eq 0)
        exit_code=$ExitCode; child_started=$childStarted; probe_marker_exists=$markerExists; parsed_reason=$reasonText; parsed_error=$errorText
        checks=$checks.ToArray(); failures=$failures.ToArray(); recorded_at_utc=Get-UtcNowString
    }
    Write-JsonFile -Path (Join-Path $caseDir 'evaluation.json') -Object $eval
    $extra = if ($failures.Count) { ' :: ' + ($failures -join '; ') } else { '' }
    Log ("$CaseId => $($eval.status) exit=$ExitCode child_started=$childStarted reason=$reasonText error=$errorText$extra")
    $results.Add($eval)
}

function Invoke-WrapperTrustCase {
    param([string]$CaseId, [string]$Description, $Fixture, [string]$ApprovalPath, [string]$TrustRootFile = $Fixture.trust_path, [bool]$IncludeTrustRootFile = $true, [string[]]$ExpectedReasonContains = @())
    $runId = $CaseId.ToLowerInvariant().Replace('_','-')
    $marker = Join-Path $Fixture.project ("probe-marker-$runId.json")
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $args = @('-NoProfile','-File',$FixtureWrapper,'-Action','compositions','-ProjectDir',$Fixture.project,'-RemotionCliPath',$StubCliPath,'-ControlledFixture','-PolicyPath',$Fixture.policy_path,'-ProjectRoot',$Fixture.project,'-RuntimeRoot',$Fixture.runtime,'-WorkingDirectory',$Fixture.project,'-RunId',$runId,'-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetApprovalFile',$ApprovalPath,'-MonitorIntervalSeconds','0.2','-TimeoutSeconds','30')
    if ($IncludeTrustRootFile) { $args += @('-TrustRootFile', $TrustRootFile) }
    $started = Get-UtcNowString
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $args -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER=$marker} -TimeoutMs 120000
    $ended = Get-UtcNowString
    $inv = [ordered]@{case_id=$CaseId;mode='wrapper';executable=$PwshPath;arguments=@($args);working_directory=$Wt;project=$Fixture.project;policy=$Fixture.policy_path;trust_root=if($IncludeTrustRootFile){$TrustRootFile}else{$null};approval_file=$ApprovalPath;probe_marker=$marker;started_utc=$started;ended_utc=$ended}
    Save-TrustCase -CaseId $CaseId -Description $Description -Mode 'wrapper' -ArgList $args -ExitCode $cap.exit_code -Stdout $cap.stdout -Stderr $cap.stderr -Invocation $inv -ProbeMarker $marker -ExpectedReasonContains $ExpectedReasonContains
}

try {
    # T01 policy contains inline trusted_public_keys -> rejected even with a valid fixture trust file.
    $f = New-TrustFixture -CaseId 'T01-policy-inline-trust-key' -PolicyMutate { param($obj) $obj.budget_policy.approval_policy | Add-Member -NotePropertyName trusted_public_keys -NotePropertyValue @([ordered]@{identity=$testKey.Identity; public_key_fingerprint=$testKey.Fingerprint; public_key_spki_base64=$testKey.PublicKeySpkiBase64; status='trusted'; allowed_algorithms=@($testKey.Algorithm)}) -Force }
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T01-INLINE-POLICY'
    Invoke-WrapperTrustCase -CaseId 'T01_policy_inline_trusted_public_keys_rejected' -Description 'storage-policy.json containing inline trusted_public_keys is rejected fail-closed; policy is never a trust root' -Fixture $f -ApprovalPath $apath -ExpectedReasonContains @('approval_policy_inline_trusted_public_keys_forbidden_fail_closed')

    # T02 controlled fixture without TrustRootFile -> fail closed.
    $f = New-TrustFixture -CaseId 'T02-missing-trust-argument'
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T02-NO-TRUST'
    Invoke-WrapperTrustCase -CaseId 'T02_controlled_fixture_without_trust_root_file_fail_closed' -Description 'controlled fixture without explicit external fixture trust-root file fails closed' -Fixture $f -ApprovalPath $apath -IncludeTrustRootFile $false -ExpectedReasonContains @('approval_controlled_fixture_trust_root_not_configured_fail_closed')

    # T03 trust root file uses legacy fingerprint_sha256 field -> fail closed.
    $f = New-TrustFixture -CaseId 'T03-legacy-fingerprint-field'
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T03-LEGACY-FIELD'
    Write-JsonFile -Path $f.trust_path -Object ([ordered]@{schema='stage36.storage_governance.approval_trust_root.v1';root_version=1;provisioned_by='controlled_cryptographic_fixture_INVALID_LEGACY';created_at_utc=Get-UtcNowString;trusted_public_keys=@([ordered]@{identity=$testKey.Identity;fingerprint_sha256=$testKey.Fingerprint;public_key_spki_base64=$testKey.PublicKeySpkiBase64;status='trusted';allowed_algorithms=@($testKey.Algorithm)})})
    Invoke-WrapperTrustCase -CaseId 'T03_trust_root_legacy_fingerprint_sha256_rejected' -Description 'external trust root with legacy fingerprint_sha256 field is rejected; only public_key_fingerprint is accepted' -Fixture $f -ApprovalPath $apath -ExpectedReasonContains @('approval_external_trust_root_invalid_fail_closed','legacy_field_fingerprint_sha256_rejected')

    # T04 fingerprint mismatch between declared fingerprint and key material -> fail closed.
    $f = New-TrustFixture -CaseId 'T04-fingerprint-mismatch'
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T04-FP-MISMATCH'
    $badJson = [ordered]@{schema='stage36.storage_governance.approval_trust_root.v1';root_version=1;provisioned_by='controlled_cryptographic_fixture_INVALID_FP';created_at_utc=Get-UtcNowString;trusted_public_keys=@([ordered]@{identity=$testKey.Identity;public_key_fingerprint=('0'*64);public_key_spki_base64=$testKey.PublicKeySpkiBase64;status='trusted';allowed_algorithms=@($testKey.Algorithm)})}
    Write-JsonFile -Path $f.trust_path -Object $badJson
    Invoke-WrapperTrustCase -CaseId 'T04_trust_root_fingerprint_mismatch_fail_closed' -Description 'trust root entry whose declared fingerprint does not match public key material is rejected fail-closed' -Fixture $f -ApprovalPath $apath -ExpectedReasonContains @('approval_external_trust_root_invalid_fail_closed','public_key_fingerprint_mismatch')

    # T05 missing trust root file -> fail closed.
    $f = New-TrustFixture -CaseId 'T05-missing-trust-file'
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T05-MISSING-FILE'
    Remove-Item -LiteralPath $f.trust_path -Force
    Invoke-WrapperTrustCase -CaseId 'T05_controlled_fixture_trust_root_file_missing_fail_closed' -Description 'explicit controlled fixture trust-root file missing fails closed before child start' -Fixture $f -ApprovalPath $apath -TrustRootFile $f.trust_path -ExpectedReasonContains @('approval_controlled_fixture_trust_root_missing_fail_closed')

    # T06 real context (no ControlledFixture) rejects TrustRootFile override.
    $f = New-TrustFixture -CaseId 'T06-real-context-override'
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T06-REAL-OVERRIDE'
    $marker = Join-Path $f.project 'probe-marker-t06.json'
    $runId = 'fix05-t06-real-context-trust-override'
    $guardArgs = @('-NoProfile','-File',$Guard,'-Command','node','-Arguments',$StubCliPath,'-Operation','remotion:compositions','-WorkingDirectory',$Wt,'-TrustRootFile',$f.trust_path,'-RunId',$runId,'-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetApprovalFile',$apath,'-RecordBlocked','-MonitorIntervalSeconds','0.2','-TimeoutSeconds','30')
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $guardArgs -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER=$marker} -TimeoutMs 120000
    Save-TrustCase -CaseId 'T06_real_context_trust_root_override_rejected' -Description 'FIX-07 production run-guard entry rejects -TrustRootFile at parameter binding before any governance context or child launch; production entry has no trust-root override parameter' -Mode 'direct-guard' -ArgList $guardArgs -ExitCode $cap.exit_code -Stdout $cap.stdout -Stderr $cap.stderr -Invocation ([ordered]@{case_id='T06';mode='direct-guard';executable=$PwshPath;arguments=@($guardArgs);working_directory=$Wt;probe_marker=$marker;started_utc=Get-UtcNowString;ended_utc=Get-UtcNowString}) -ProbeMarker $marker -ExpectedReasonContains @('TrustRootFile') -ExpectedExitCode 1

    # T07a real context trust-root resolver directly returns fail-closed when machine-protected external trust root is absent.
    $realResolverCmd = "& { . '$(Quote-PsSingle (Join-Path $Tools 'lib\StorageGuard.Common.ps1'))'; `$ctx = [pscustomobject]@{ControlledFixture=`$false; DetectedProjectRoot='$(Quote-PsSingle $MainRoot)'; TrustRootFile=`$null; AllowedDrive='G:'; PolicyPath=`$null; ProjectRoot='$(Quote-PsSingle $MainRoot)'}; `$r = Read-ApprovalTrustRoot -Context `$ctx; [pscustomobject]@{controlled_fixture=`$false; trust_root_path=`$r.path; ok=`$r.ok; reason=`$r.reason; acl_checked=`$r.acl_checked; source_kind=`$r.source_kind; error=`$r.error} | ConvertTo-Json -Depth 10 }"
    $resolverArgs = @('-NoProfile','-Command',$realResolverCmd)
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $resolverArgs -WorkingDirectory $Wt -TimeoutMs 60000
    $rp = Get-Fix05ParsedJson $cap.stdout
    $rOk = ($cap.exit_code -eq 0 -and $null -ne $rp -and [bool]$rp.ok -eq $false -and [string]$rp.reason -eq 'approval_external_trust_root_missing_fail_closed' -and [bool]$rp.controlled_fixture -eq $false)
    $rDir = Join-Path $CasesDir 'T07a_real_context_trust_root_resolver_missing_fail_closed'; New-Item -ItemType Directory -Force -Path $rDir | Out-Null
    Write-JsonFile -Path (Join-Path $rDir 'invocation.json') -Object ([ordered]@{case_id='T07a';mode='direct-real-context-resolver';executable=$PwshPath;arguments=@($resolverArgs);working_directory=$Wt})
    [IO.File]::WriteAllText((Join-Path $rDir 'stdout.txt'), $cap.stdout, [Text.UTF8Encoding]::new($false)); [IO.File]::WriteAllText((Join-Path $rDir 'stderr.txt'), $cap.stderr, [Text.UTF8Encoding]::new($false))
    if ($null -ne $rp) { Write-JsonFile -Path (Join-Path $rDir 'parsed_output.json') -Object $rp }
    $rEval = [ordered]@{schema='stage36.storage_governance.fix05_trust_root_case.v1';case_id='T07a_real_context_trust_root_resolver_missing_fail_closed';description='real run-guard context (ControlledFixture=false) Read-ApprovalTrustRoot resolves fixed ProgramData trust root missing and returns ok=false reason=approval_external_trust_root_missing_fail_closed';mode='direct-real-context-resolver';status=if($rOk){'PASS'}else{'FAIL'};passed=$rOk;exit_code=$cap.exit_code;child_started=$false;parser_result=$rp;failures=if($rOk){@()}else{@('resolver did not return expected missing fail-closed result')};recorded_at_utc=Get-UtcNowString}
    Write-JsonFile -Path (Join-Path $rDir 'evaluation.json') -Object $rEval; $results.Add($rEval)
    Log "T07a_real_context_trust_root_resolver_missing_fail_closed => $($rEval.status) exit=$($cap.exit_code) reason=$($rp.reason) controlled_fixture=$($rp.controlled_fixture) path=$($rp.trust_root_path)"

    # T07b real context preflight with real policy: current G project root 3.43GB + REMOTION_COMPOSITIONS projection crosses 3.5GB hard limit -> fail-closed before approval trust root. No child launched.
    $fReal = New-TrustFixture -CaseId 'T07-real-missing-external-trust'
    $realRunId = 'fix05-t07b-real-hard-limit-before-trust'
    $fullArgs = @($StubCliPath, 'compositions', "--browser-executable=$chromePath", '--bundle-cache=false')
    $aReal = New-Fix05SignedApproval -Key $testKey -ApprovalId 'FIX05-T07B-REAL-HARD-LIMIT' -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullArgs -MaximumProjectSizeBytes 3490000000 -MaximumRunDirectoryBytes 100000000 -Nonce ([Guid]::NewGuid().ToString('N'))
    $apReal = Join-Path $fReal.root 'approval-real-missing-trust.json'; Write-JsonFile -Path $apReal -Object $aReal
    $marker = Join-Path $fReal.project 'probe-marker-t07b.json'
    $argExpr = '@(' + ((@($fullArgs) | ForEach-Object { "'" + (Quote-PsSingle ([string]$_)) + "'" }) -join ',') + ')'
    $cmdText = "& '$(Quote-PsSingle $Guard)' -Command 'node' -Arguments $argExpr -Operation 'remotion:compositions' -WorkingDirectory '$(Quote-PsSingle $Wt)' -RunId '$(Quote-PsSingle $realRunId)' -BudgetProfile 'REMOTION_COMPOSITIONS' -BudgetApprovalFile '$(Quote-PsSingle $apReal)' -RecordBlocked -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30; exit `$LASTEXITCODE"
    $realGuardArgs = @('-NoProfile','-Command',$cmdText)
    $cap2 = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $realGuardArgs -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER=$marker} -TimeoutMs 120000
    Save-TrustCase -CaseId 'T07b_real_context_fail_closed_without_external_signed_policy' -Description 'real run-guard context without external signed policy/trust anchor fails closed before child start (FIX-06 WP-02); hard-limit behavior remains covered by controlled fixture tests' -Mode 'direct-guard-real-context' -ArgList $realGuardArgs -ExitCode $cap2.exit_code -Stdout $cap2.stdout -Stderr $cap2.stderr -Invocation ([ordered]@{case_id='T07b';mode='direct-guard-real-context';executable=$PwshPath;arguments=@($realGuardArgs);working_directory=$Wt;probe_marker=$marker;note='No -ControlledFixture/TrustRootFile/policy override; real context requires externally signed policy anchor.';started_utc=Get-UtcNowString;ended_utc=Get-UtcNowString}) -ProbeMarker $marker -ExpectedReasonContains @('trusted_external_storage_policy_unavailable_fail_closed') -ExpectedExitCode 5
    # T08 controlled fixture TrustRootFile outside allowed G drive rejected (no C write attempted).
    $f = New-TrustFixture -CaseId 'T08-outside-allowed-drive'
    $apath = New-FixtureApproval -Fixture $f -ApprovalId 'FIX05-T08-OUTSIDE-G'
    $marker = Join-Path $f.project 'probe-marker-t08.json'
    $runId = 'fix05-t08-outside-drive'
    $guardArgs = @('-NoProfile','-File',$FixtureGuard,'-Command','node','-Arguments',$StubCliPath,'-Operation','remotion:compositions','-WorkingDirectory',$f.project,'-ProjectRoot',$f.project,'-RuntimeRoot',$f.runtime,'-PolicyPath',$f.policy_path,'-TrustRootFile','C:\ProgramData\Fix05ForbiddenTrustRootNeverCreated\trusted-public-keys.json','-ControlledFixture','-RunId',$runId,'-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetApprovalFile',$apath,'-RecordBlocked','-MonitorIntervalSeconds','0.2','-TimeoutSeconds','30')
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $guardArgs -WorkingDirectory $Wt -EnvOverrides @{FIX04_PROBE_MARKER=$marker} -TimeoutMs 120000
    $cPathExists = Test-Path -LiteralPath 'C:\ProgramData\Fix05ForbiddenTrustRootNeverCreated'
    $t08dir = Join-Path $CasesDir 'T08_controlled_trust_root_outside_allowed_drive_rejected'
    Save-TrustCase -CaseId 'T08_controlled_trust_root_outside_allowed_drive_rejected' -Description 'controlled fixture TrustRootFile outside G drive is rejected before use; nothing is created on C drive' -Mode 'direct-guard' -ArgList $guardArgs -ExitCode $cap.exit_code -Stdout $cap.stdout -Stderr $cap.stderr -Invocation ([ordered]@{case_id='T08';mode='direct-guard';executable=$PwshPath;arguments=@($guardArgs);working_directory=$Wt;probe_marker=$marker;c_drive_forbidden_path_exists=$cPathExists;started_utc=Get-UtcNowString;ended_utc=Get-UtcNowString}) -ProbeMarker $marker -ExpectedReasonContains @('TrustRootFile must be on allowed drive G:') -ExpectedExitCode 5
    $evalPath = Join-Path $t08dir 'evaluation.json'
    if ($cPathExists) {
        $ej = Get-Content -LiteralPath $evalPath -Raw | ConvertFrom-Json; $ej.passed = $false; $ej.status = 'FAIL'; $ej.failures = @($ej.failures) + 'forbidden C-drive path unexpectedly exists'; Write-JsonFile -Path $evalPath -Object $ej
    }

    # T09 supplementary ACL checker unit evidence: user-owned/writable file fails real trust-root ACL policy.
    $aclProbePath = Join-Path $TestRoot 'acl-probe-user-owned.json'
    Write-Utf8NoBom -Path $aclProbePath -Text '{"schema":"probe"}'
    $aclResult = Test-ApprovalTrustRootAcl -FilePath $aclProbePath
    $t09eval = [ordered]@{
        schema='stage36.storage_governance.fix05_trust_root_case.v1'
        case_id='T09_acl_checker_rejects_user_owned_writable_file'; description='real-context ACL checker rejects a normal user-owned file (not SYSTEM/Administrators owner); supplementary static/unit evidence'
        mode='function-unit'; status=if(-not $aclResult.ok){'PASS'}else{'FAIL'}; passed=(-not $aclResult.ok)
        actual=$aclResult; expected='ok=false with owner/ACL failure'; recorded_at_utc=Get-UtcNowString
    }
    $t09dir = Join-Path $CasesDir 'T09_acl_checker_rejects_user_owned_writable_file'; New-Item -ItemType Directory -Force -Path $t09dir | Out-Null
    Write-JsonFile -Path (Join-Path $t09dir 'acl_check.json') -Object $aclResult
    Write-JsonFile -Path (Join-Path $t09dir 'evaluation.json') -Object $t09eval
    $results.Add($t09eval)
    Log "T09_acl_checker_rejects_user_owned_writable_file => $($t09eval.status) ok=$($aclResult.ok) reason=$($aclResult.reason)"
} catch {
    $errDir = Join-Path $CasesDir 'harness_exception'; New-Item -ItemType Directory -Force -Path $errDir | Out-Null
    $errObj = [ordered]@{schema='stage36.storage_governance.fix05_trust_root_case.v1';case_id='harness_exception';status='FAIL';passed=$false;error=$_.Exception.Message;stack=$_.ScriptStackTrace;recorded_at_utc=Get-UtcNowString}
    Write-JsonFile -Path (Join-Path $errDir 'evaluation.json') -Object $errObj; $results.Add($errObj); Log "HARNESS_EXCEPTION $($_.Exception.Message)"
} finally {
    try { if ($null -ne $testKey -and $null -ne $testKey.PrivateKey) { $testKey.PrivateKey.Dispose() } } catch { }
}

$passedCount = @($results | Where-Object { $_.passed -eq $true }).Count
$failedCount = @($results | Where-Object { $_.passed -eq $false }).Count
$totalCount = $results.Count
$summary = [ordered]@{
    schema='stage36.storage_governance.fix05_trust_root_tests.v1'; task='TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05'
    generated_at_utc=Get-UtcNowString; harness_started_utc=ConvertTo-UtcString $HarnessStart; worktree=$Wt; evidence_directory=$Evidence
    total=$totalCount; passed=$passedCount; failed=$failedCount; results=$results.ToArray()
    classification='CONTROLLED_CRYPTOGRAPHIC_FIXTURE_TRUST_ROOT_NEGATIVE_TESTS_PLUS_REAL_MISSING_TRUST_ROOT_FAIL_CLOSED'
    real_user_trust_root_status='NOT_RUN_BLOCKED: no user code-signing certificate/private key in CurrentUser\\My; no externally provisioned C:\\ProgramData\\Stage36StorageGovernance\\trusted-public-keys.json; user must initialize interactively'
    limitations=@('Controlled fixture trust-root files are test fixtures only and are not real user identity authorization.','Real context tests prove only fail-closed behavior when the external machine-protected trust root is absent; no certificate or trust root was created, imported or written to C drive.','T09 is supplementary function-level ACL checker evidence; it is not a real ProgramData trust-root provisioning test.')
}
Write-JsonFile -Path (Join-Path $Evidence 'trust_root_tests_results.json') -Object $summary
Log "SUMMARY total=$totalCount passed=$passedCount failed=$failedCount summary=$(Join-Path $Evidence 'trust_root_tests_results.json')"
if (-not $KeepTestRoot) {
    try { if (Test-Path -LiteralPath $TestRoot) { $tr = Measure-Tree -Path $TestRoot; Remove-Item -LiteralPath $TestRoot -Recurse -Force; Log "test_root_cleanup removed=$(-not (Test-Path -LiteralPath $TestRoot)) bytes=$($tr.bytes) files=$($tr.files)" } } catch { Log "test_root_cleanup_error $($_.Exception.Message)" }
}
if ($failedCount -gt 0) { exit 1 } else { exit 0 }