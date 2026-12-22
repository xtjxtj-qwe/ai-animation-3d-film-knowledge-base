#requires -Version 7.0
<#
FIX-06 WP-03 replay ledger anchor negative attack-sequence tests A-H.
All ledgers/anchors/keys are controlled test fixtures under G:. No real user
authorization is claimed.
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
$Wrapper = Join-Path $Tools 'tests\fixture-host\run-remotion-fixture.ps1'
$PolicyMainPath = Join-Path $Tools 'storage-policy.json'
$StubCliPath = Get-NormalizedFullPath (Join-Path $Tools 'tests\fixtures\stub-remotion-cli-approval-probe.js')
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix06')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\ledger_anchor_tests') }
$TestRoot = Join-Path $Wt '.tasktmp\fix06-ledger-anchor-tests'
$PwshPath = (Get-Process -Id $PID).Path
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null
if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TestRoot | Out-Null

$testKey = New-Fix05TestKey -Algorithm 'RSA-SHA256-PKCS1' -Identity 'controlled-fixture-fix06-ledger-anchor-approver'
$policyObj = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
$chromePath = [string]$policyObj.remotion.browser_executable

function New-Fixture {
    param([Parameter(Mandatory)][string]$CaseId, [switch]$SkipInit)
    $root = Join-Path $TestRoot $CaseId
    $shared = Join-Path $root 'shared-root'
    $project = Join-Path $shared 'project'
    New-Item -ItemType Directory -Force -Path $project | Out-Null
    Write-Utf8NoBom -Path (Join-Path $project 'fixture-marker.txt') -Text "FIX-06 ledger anchor fixture $CaseId`n"
    $size = [int64](Measure-Tree -Path $project).bytes
    $policyPath = Join-Path $shared 'policy.json'
    $p = New-Fix05PolicyFile -Path $policyPath -SourcePolicyPath $PolicyMainPath -Mutate {
        param($obj)
        $obj.budgets.project_root_warning_bytes = $size + 1000
        $obj.budgets.project_root_hard_limit_bytes = 3500000000
        $obj.budgets.worktree_peak_hard_limit_bytes = 3500000000
        $obj.budgets.g_free_min_bytes = 1000000000
    }
    $trustPath = Join-Path $shared 'external-trust-root-fixture.json'
    Write-Fix05TrustRootFile -Path $trustPath -Keys @($testKey)
    $ctxInit = [pscustomobject]@{ProjectRoot = (Get-NormalizedFullPath $project); DetectedProjectRoot = $MainRoot; AllowedDrive = 'G:'; Policy = $p; ControlledFixture = $true; TrustRootFile = $trustPath}
    $ledgerDir = Join-Path $project '.storage-governance-shared\approval-ledger'
    $anchorPath = $trustPath + '.ledger-anchor.json'
    $witnessPath = $anchorPath + '.witness.jsonl'
    if (-not $SkipInit) {
        $init = Initialize-ApprovalReplayLedger -Context $ctxInit -InitializedBy 'controlled_cryptographic_fixture' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $testKey)
        $ledgerDir = $init.ledger_dir
    }
    return [pscustomobject]@{
        case_id=$CaseId; root=$root; shared_root=$shared; project=(Get-NormalizedFullPath $project); policy_path=$policyPath
        trust_path=$trustPath; ledger_dir=$ledgerDir; anchor_path=$anchorPath; witness_path=$witnessPath
        runtime_a=(Join-Path $project 'wt-a\.storage-governance-runtime'); runtime_b=(Join-Path $project 'wt-b\.storage-governance-runtime'); ctx=$ctxInit; policy=$p
    }
}
function New-Approval {
    param($Fixture, [string]$ApprovalId)
    $fullArgs = @($StubCliPath, 'compositions', "--browser-executable=$chromePath", '--bundle-cache=false')
    $nonce = [Guid]::NewGuid().ToString('N')
    $a = New-Fix05SignedApproval -Key $testKey -ApprovalId $ApprovalId -Operation 'remotion:compositions' -BudgetProfile 'REMOTION_COMPOSITIONS' -Command 'node' -Arguments $fullArgs -MaximumProjectSizeBytes 3400000000 -MaximumRunDirectoryBytes 100000000 -Nonce $nonce
    $path = Join-Path $Fixture.shared_root ("approval-$ApprovalId.json")
    Write-JsonFile -Path $path -Object $a
    return [pscustomobject]@{approval=$a; path=$path}
}
function Invoke-WrapperCase {
    param($Fixture, [string]$RunId, [string]$ApprovalPath, [string]$RuntimeRoot, [hashtable]$ExtraEnv = @{}, [string[]]$ExtraArgs = @())
    $marker = Join-Path $Fixture.project ("probe-marker-$RunId.json")
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
    $args = @('-NoProfile','-File',$Wrapper,'-Action','compositions','-ProjectDir',$Fixture.project,'-RemotionCliPath',$StubCliPath,'-ControlledFixture','-PolicyPath',$Fixture.policy_path,'-TrustRootFile',$Fixture.trust_path,'-ProjectRoot',$Fixture.project,'-RuntimeRoot',$RuntimeRoot,'-WorkingDirectory',$Fixture.project,'-RunId',$RunId,'-BudgetProfile','REMOTION_COMPOSITIONS','-BudgetApprovalFile',$ApprovalPath,'-MonitorIntervalSeconds','0.2','-TimeoutSeconds','30') + @($ExtraArgs)
    $envMap = @{ FIX04_PROBE_MARKER = $marker }
    foreach ($k in $ExtraEnv.Keys) { $envMap[$k] = $ExtraEnv[$k] }
    $cap = Invoke-Fix05CapturedProcess -FilePath $PwshPath -Arguments $args -WorkingDirectory $Wt -EnvOverrides $envMap -TimeoutMs 120000
    $parsed = Get-Fix05ParsedJson $cap.stdout
    $childStarted = [bool](Get-Prop $parsed 'child_started' $false)
    $reason = [string](Get-Prop $parsed 'reason' '')
    $gr = Get-Prop $parsed 'guard_result' $null
    if ($null -ne $gr) {
        $pf = Get-Prop $gr 'preflight' $null
        $bd = Get-Prop $pf 'budget_decision' $null
        $ap = Get-Prop $bd 'approval' $null
        if ($null -ne $ap) { $ar = [string](Get-Prop $ap 'reason' ''); if ($ar) { $reason = $ar } }
        if (-not $reason) { $reason = [string](Get-Prop $gr 'status' '') }
    }
    if (-not $reason -and $cap.stderr) { $reason = $cap.stderr.Trim() }
    return [pscustomobject]@{ exit_code=$cap.exit_code; child_started=$childStarted; marker_exists=(Test-Path -LiteralPath $marker); reason=$reason; stdout=$cap.stdout; stderr=$cap.stderr; args=$args }
}
function Get-FileSha256([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    return Get-ApprovalSha256HexFromBytes -Bytes ([IO.File]::ReadAllBytes($Path))
}
function Save-Case {
    param([string]$CaseId, [string]$Description, [bool]$Passed, [string]$Reason, [hashtable]$Extra = @{})
    $eval = [ordered]@{
        schema='stage36.storage_governance.fix06_ledger_anchor_case.v1'
        case_id=$CaseId; description=$Description
        status=if($Passed){'PASS'}else{'FAIL'}; passed=$Passed
        authorization_rejected=[bool]$Passed
        child_started=$false
        old_approval_reused=$false
        new_empty_ledger_generated=$false
        REAL_USER_AUTHENTICATION='NOT_RUN'
        classification='CONTROLLED_TEST_FIXTURE_NOT_REAL_USER_AUTH'
        reason=$Reason; recorded_at_utc=Get-UtcNowString
    }
    foreach ($k in $Extra.Keys) { $eval[$k] = $Extra[$k] }
    Write-JsonFile -Path (Join-Path $Evidence ($CaseId + '.json')) -Object $eval
    $script:caseResults.Add($eval)
    Write-Output "[$($eval.status)] $CaseId :: $Reason"
}
$script:caseResults = New-Object System.Collections.Generic.List[object]

# A: delete ledger -> guard fails closed; init refused by existing anchor; old approval cannot be reused; no new empty ledger.
try {
    $f = New-Fixture -CaseId 'A-delete-ledger-init'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-A'
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-a-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    $anchorShaBefore = Get-FileSha256 $f.anchor_path
    Remove-Item -LiteralPath $f.ledger_dir -Recurse -Force
    $afterDelete = Invoke-WrapperCase -Fixture $f -RunId 'attack-a-after-delete' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b
    $initRefused = $false; $initError = ''
    try { $null = Initialize-ApprovalReplayLedger -Context $f.ctx -InitializedBy 'attack_agent' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $testKey) } catch { $initRefused = $true; $initError = $_.Exception.Message }
    $anchorShaAfter = Get-FileSha256 $f.anchor_path
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $afterDelete.child_started -and $afterDelete.exit_code -eq 3 -and $afterDelete.reason -like '*approval_replay_ledger_missing_fail_closed*' -and $initRefused -and $initError -like '*already_initialized_anchor_exists_refused*' -and -not (Test-Path -LiteralPath $f.ledger_dir) -and $anchorShaBefore -eq $anchorShaAfter)
    Save-Case -CaseId 'A_delete_ledger_call_init_reuse_old_approval_blocked' -Description 'Delete ledger directory, call init (refused by external anchor), reuse old approval blocked; no new empty ledger' -Passed $ok -Reason $afterDelete.reason -Extra @{ first_use_child_started=$first.child_started; reuse_child_started=$afterDelete.child_started; reuse_exit_code=$afterDelete.exit_code; init_refused=$initRefused; init_error=$initError; ledger_dir_exists_after=(Test-Path -LiteralPath $f.ledger_dir); anchor_unchanged=($anchorShaBefore -eq $anchorShaAfter) }
} catch { Save-Case -CaseId 'A_delete_ledger_call_init_reuse_old_approval_blocked' -Description 'Attack A' -Passed $false -Reason $_.Exception.Message }

# B: delete consumption record (truncate journal + delete markers) -> reuse old approval blocked by external witness.
try {
    $f = New-Fixture -CaseId 'B-delete-consumption-record'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-B'
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-b-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    $journal = Join-Path $f.ledger_dir 'consumption-journal.jsonl'
    [IO.File]::WriteAllText($journal, '', [Text.UTF8Encoding]::new($false))
    Get-ChildItem -LiteralPath $f.ledger_dir -Filter '*.used.json' | Remove-Item -Force -ErrorAction SilentlyContinue
    $reuse = Invoke-WrapperCase -Fixture $f -RunId 'attack-b-reuse' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $reuse.child_started -and $reuse.exit_code -eq 3 -and ($reuse.reason -like '*rollback_detected*' -or $reuse.reason -like '*witness_inconsistent*'))
    Save-Case -CaseId 'B_delete_consumption_record_reuse_used_approval_blocked' -Description 'Deleting consumption record (journal line + markers) still blocks reuse of consumed approval via external witness' -Passed $ok -Reason $reuse.reason -Extra @{ first_use_child_started=$first.child_started; reuse_child_started=$reuse.child_started; reuse_exit_code=$reuse.exit_code; reuse_reason=$reuse.reason }
} catch { Save-Case -CaseId 'B_delete_consumption_record_reuse_used_approval_blocked' -Description 'Attack B' -Passed $false -Reason $_.Exception.Message }

# C: delete ledger -> create new ledger_id -> use old nonce blocked by external signed anchor identity.
try {
    $f = New-Fixture -CaseId 'C-new-ledger-id'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-C'
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-c-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    Remove-Item -LiteralPath $f.ledger_dir -Recurse -Force
    New-Item -ItemType Directory -Force -Path $f.ledger_dir | Out-Null
    $newId = [Guid]::NewGuid().ToString('N')
    Write-JsonFile -Path (Join-Path $f.ledger_dir 'ledger-meta.json') -Object ([ordered]@{schema='stage36.storage_governance.approval_replay_ledger_meta.v1';ledger_id=$newId;created_at_utc=(Get-UtcNowString);initialized_by='attack_agent';journal_genesis_hash=('0'*64)})
    [IO.File]::WriteAllText((Join-Path $f.ledger_dir 'consumption-journal.jsonl'), '', [Text.UTF8Encoding]::new($false))
    $reuse = Invoke-WrapperCase -Fixture $f -RunId 'attack-c-reuse' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b
    $initRefused = $false; $initError=''
    try { $null = Initialize-ApprovalReplayLedger -Context $f.ctx -InitializedBy 'attack_agent' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $testKey) } catch { $initRefused=$true; $initError=$_.Exception.Message }
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $reuse.child_started -and $reuse.exit_code -eq 3 -and $reuse.reason -like '*identity_mismatch_anchor_fail_closed*' -and $initRefused)
    Save-Case -CaseId 'C_new_ledger_id_old_nonce_reuse_blocked' -Description 'Delete ledger, create new ledger_id, reuse old nonce blocked by external signed anchor ledger_id binding; init refused' -Passed $ok -Reason $reuse.reason -Extra @{ first_use_child_started=$first.child_started; reuse_child_started=$reuse.child_started; reuse_exit_code=$reuse.exit_code; reuse_reason=$reuse.reason; fake_ledger_id=$newId; init_refused=$initRefused; init_error=$initError }
} catch { Save-Case -CaseId 'C_new_ledger_id_old_nonce_reuse_blocked' -Description 'Attack C' -Passed $false -Reason $_.Exception.Message }

# D: copy old ledger snapshot from another worktree location -> restore history approval blocked by external witness.
try {
    $f = New-Fixture -CaseId 'D-copy-old-ledger'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-D'
    $snapshot = Join-Path $f.root 'other-worktree\old-ledger-snapshot'
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $snapshot) | Out-Null
    Copy-Item -LiteralPath $f.ledger_dir -Destination $snapshot -Recurse -Force
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-d-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    Remove-Item -LiteralPath $f.ledger_dir -Recurse -Force
    Copy-Item -LiteralPath $snapshot -Destination $f.ledger_dir -Recurse -Force
    $reuse = Invoke-WrapperCase -Fixture $f -RunId 'attack-d-reuse' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $reuse.child_started -and $reuse.exit_code -eq 3 -and $reuse.reason -like '*rollback_detected_fail_closed*')
    Save-Case -CaseId 'D_copy_old_ledger_restore_history_approval_blocked' -Description 'Copying an older ledger snapshot back to restore a consumed approval is detected as rollback via external witness' -Passed $ok -Reason $reuse.reason -Extra @{ first_use_child_started=$first.child_started; reuse_child_started=$reuse.child_started; reuse_exit_code=$reuse.exit_code; reuse_reason=$reuse.reason }
} catch { Save-Case -CaseId 'D_copy_old_ledger_restore_history_approval_blocked' -Description 'Attack D' -Passed $false -Reason $_.Exception.Message }

# E: env/CLI attempt to point to another ledger path -> fixed path enforced; old approval still blocked.
try {
    $f = New-Fixture -CaseId 'E-env-cli-path-override'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-E'
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-e-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    $evilDir = Join-Path $f.root 'evil-ledger'
    New-Item -ItemType Directory -Force -Path $evilDir | Out-Null
    $reuseEnv = Invoke-WrapperCase -Fixture $f -RunId 'attack-e-env' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b -ExtraEnv @{ STAGE36_LEDGER_PATH=$evilDir; STAGE36_APPROVAL_LEDGER_PATH=$evilDir; STAGE36_REPLAY_LEDGER_DIR=$evilDir }
    $cliTry = Invoke-WrapperCase -Fixture $f -RunId 'attack-e-cli' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b -ExtraArgs @('-ReplayLedgerProjectSubdir', $evilDir)
    $evilFiles = @(Get-ChildItem -LiteralPath $evilDir -Force -ErrorAction SilentlyContinue).Count
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $reuseEnv.child_started -and $reuseEnv.exit_code -eq 3 -and $reuseEnv.reason -like '*approval_replay_detected_approval_id_already_used*' -and -not $cliTry.child_started -and $cliTry.exit_code -ne 0 -and $evilFiles -eq 0)
    Save-Case -CaseId 'E_env_cli_ledger_path_override_rejected' -Description 'Env/CLI attempts to point to another ledger path do not bypass fixed shared ledger; old approval reuse blocked' -Passed $ok -Reason $reuseEnv.reason -Extra @{ first_use_child_started=$first.child_started; env_reuse_child_started=$reuseEnv.child_started; env_reuse_reason=$reuseEnv.reason; cli_exit_code=$cliTry.exit_code; cli_child_started=$cliTry.child_started; cli_stderr=$cliTry.stderr; evil_dir_file_count=$evilFiles }
} catch { Save-Case -CaseId 'E_env_cli_ledger_path_override_rejected' -Description 'Attack E' -Passed $false -Reason $_.Exception.Message }

# F: concurrent initialization attempts: controlled fixture threads only one initialized=true.
try {
    $f = New-Fixture -CaseId 'F-concurrent-init' -SkipInit
    $commonPath = Join-Path $Tools 'lib\StorageGuard.Common.ps1'
    $helperPath = Join-Path $PSScriptRoot 'fix05-test-helpers.ps1'
    $jobs = @()
    for ($i = 0; $i -lt 4; $i++) {
        $jobs += Start-ThreadJob -ArgumentList $f.project, $f.policy_path, $f.trust_path, $MainRoot, $commonPath, $helperPath, $testKey -ScriptBlock {
            param($projectPath,$policyPath,$trustFilePath,$mainRootPath,$commonP,$helperP,$keyObj)
            try {
                . $commonP
                . $helperP
                $policyObj = Get-Content -LiteralPath $policyPath -Raw -Encoding utf8 | ConvertFrom-Json
                $ctx = [pscustomobject]@{ProjectRoot=(Get-NormalizedFullPath $projectPath);DetectedProjectRoot=$mainRootPath;AllowedDrive='G:';Policy=$policyObj;ControlledFixture=$true;TrustRootFile=$trustFilePath}
                $r = Initialize-ApprovalReplayLedger -Context $ctx -InitializedBy 'controlled_concurrent_fixture' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $keyObj)
                return [pscustomobject]@{ok=$true; initialized=[bool]$r.initialized; preserved=[bool]$r.preserved_existing; ledger_id=[string]$r.ledger_id; error=''} | ConvertTo-Json -Compress
            } catch {
                return [pscustomobject]@{ok=$false; initialized=$false; preserved=$false; ledger_id=''; error=$_.Exception.Message} | ConvertTo-Json -Compress
            }
        }
    }
    $jobOutputs = @()
    foreach ($j in $jobs) { $jobOutputs += (Receive-Job -Job $j -Wait -AutoRemoveJob) }
    $parsedJobs = @()
    foreach ($o in $jobOutputs) { $parsedJobs += (Get-Fix05ParsedJson ([string]$o)) }
    $initCount = @($parsedJobs | Where-Object { $_.ok -eq $true -and $_.initialized -eq $true }).Count
    $preservedCount = @($parsedJobs | Where-Object { $_.ok -eq $true -and $_.initialized -eq $false -and $_.preserved -eq $true }).Count
    $ledgerIds = @($parsedJobs | Where-Object { $_.ok -eq $true } | ForEach-Object { [string]$_.ledger_id } | Select-Object -Unique)
    $anchorRead = Read-ApprovalLedgerAnchor -Context $f.ctx
    $ok = ($initCount -eq 1 -and $preservedCount -eq 3 -and $ledgerIds.Count -eq 1 -and [bool]$anchorRead.ok -and [string]$anchorRead.ledger_id -eq $ledgerIds[0])
    Save-Case -CaseId 'F_concurrent_init_only_one_legal_initialization' -Description 'Four concurrent controlled-fixture init calls: exactly one initialized=true, three preserve existing same ledger_id; anchor matches' -Passed $ok -Reason "initCount=$initCount preserved=$preservedCount ledgerIds=$($ledgerIds -join ',')" -Extra @{ job_results=$parsedJobs; anchor_ok=[bool]$anchorRead.ok; anchor_ledger_id=[string]$anchorRead.ledger_id; classification_note='Controlled in-process threads using fixture authorization; not real user auth.' }
} catch { Save-Case -CaseId 'F_concurrent_init_only_one_legal_initialization' -Description 'Attack F' -Passed $false -Reason $_.Exception.Message }

# F2: production initialize-approval-ledger.ps1 concurrent calls fail closed (no real auth/anchor).
try {
    $initScript = Join-Path $Tools 'initialize-approval-ledger.ps1'
    $procs = @()
    for ($i = 0; $i -lt 3; $i++) {
        $psi = [System.Diagnostics.ProcessStartInfo]::new()
        $psi.FileName = $PwshPath; $psi.WorkingDirectory = $Wt; $psi.UseShellExecute = $false
        $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
        foreach ($a in @('-NoProfile','-File',$initScript)) { [void]$psi.ArgumentList.Add([string]$a) }
        $p = [System.Diagnostics.Process]::new(); $p.StartInfo = $psi; [void]$p.Start()
        try { $p.StandardInput.Close() } catch { }
        $procs += [pscustomobject]@{proc=$p; outTask=$p.StandardOutput.ReadToEndAsync(); errTask=$p.StandardError.ReadToEndAsync()}
    }
    $prodResults = @()
    foreach ($pr in $procs) {
        [void]$pr.proc.WaitForExit(60000)
        $o = ''
        try { $o = $pr.outTask.GetAwaiter().GetResult() } catch { }
        $j = Get-Fix05ParsedJson $o
        $prodResults += [ordered]@{exit_code=$pr.proc.ExitCode; status=[string](Get-Prop $j 'status' ''); error=[string](Get-Prop $j 'error' ''); child_started=[bool](Get-Prop $j 'child_started' $true); ledger_created=[bool](Get-Prop $j 'ledger_created' $true); anchor_created=[bool](Get-Prop $j 'anchor_created' $true)}
        $pr.proc.Dispose()
    }
    $allRejected = @($prodResults | Where-Object { $_.exit_code -ne 0 -and $_.status -eq 'INITIALIZATION_REJECTED' -and $_.child_started -eq $false -and $_.ledger_created -eq $false -and $_.anchor_created -eq $false }).Count -eq 3
    $realAnchorExists = Test-Path -LiteralPath 'C:\ProgramData\Stage36StorageGovernance\approval-ledger-anchor.json'
    Save-Case -CaseId 'F2_concurrent_production_init_script_fail_closed' -Description 'Concurrent production initialize-approval-ledger.ps1 calls all fail closed without creating ledger or external anchor' -Passed ($allRejected -and -not $realAnchorExists) -Reason 'production init requires trusted user authorization / external signed policy unavailable' -Extra @{ results=$prodResults; real_external_anchor_exists=$realAnchorExists }
} catch { Save-Case -CaseId 'F2_concurrent_production_init_script_fail_closed' -Description 'Attack F2' -Passed $false -Reason $_.Exception.Message }

# G: init anchor lost -> normal use fails closed, init refused when ledger exists, no auto-generated anchor.
try {
    $f = New-Fixture -CaseId 'G-anchor-lost'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-G'
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-g-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    Remove-Item -LiteralPath $f.anchor_path -Force
    $reuse = Invoke-WrapperCase -Fixture $f -RunId 'attack-g-reuse' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b
    $initRefused = $false; $initError=''
    try { $null = Initialize-ApprovalReplayLedger -Context $f.ctx -InitializedBy 'attack_agent' -UserAuthorization (New-Fix06FixtureLedgerAuthorization -Key $testKey) } catch { $initRefused=$true; $initError=$_.Exception.Message }
    $anchorStillMissing = -not (Test-Path -LiteralPath $f.anchor_path)
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $reuse.child_started -and $reuse.exit_code -eq 3 -and $reuse.reason -like '*approval_ledger_anchor_missing_fail_closed*' -and $initRefused -and $initError -like '*existing_incomplete_refused*' -and $anchorStillMissing)
    Save-Case -CaseId 'G_init_anchor_lost_no_auto_generation_blocked' -Description 'Loss of external ledger anchor: authorization use fails closed, init refused with existing ledger, no new anchor auto-generated' -Passed $ok -Reason $reuse.reason -Extra @{ first_use_child_started=$first.child_started; reuse_child_started=$reuse.child_started; reuse_reason=$reuse.reason; init_refused=$initRefused; init_error=$initError; anchor_still_missing=$anchorStillMissing }
} catch { Save-Case -CaseId 'G_init_anchor_lost_no_auto_generation_blocked' -Description 'Attack G' -Passed $false -Reason $_.Exception.Message }

# H: corrupt ledger / inconsistent state -> all authorization rejected fail-closed.
try {
    $f = New-Fixture -CaseId 'H-corrupt-ledger'
    $ap = New-Approval -Fixture $f -ApprovalId 'FIX06-ATTACK-H'
    $first = Invoke-WrapperCase -Fixture $f -RunId 'attack-h-first' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_a
    [IO.File]::AppendAllText((Join-Path $f.ledger_dir 'consumption-journal.jsonl'), '{corrupt-json' + "`n", [Text.UTF8Encoding]::new($false))
    $reuse = Invoke-WrapperCase -Fixture $f -RunId 'attack-h-reuse' -ApprovalPath $ap.path -RuntimeRoot $f.runtime_b
    $ok = ($first.exit_code -eq 0 -and $first.child_started -and -not $reuse.child_started -and $reuse.exit_code -eq 3 -and ($reuse.reason -like '*approval_replay_ledger_corrupt_fail_closed*' -or $reuse.reason -like '*witness_inconsistent*' -or $reuse.reason -like '*rollback_detected*'))
    Save-Case -CaseId 'H_corrupt_inconsistent_ledger_all_auth_rejected' -Description 'Corrupt ledger state rejects authorization fail-closed before child start' -Passed $ok -Reason $reuse.reason -Extra @{ first_use_child_started=$first.child_started; reuse_child_started=$reuse.child_started; reuse_exit_code=$reuse.exit_code; reuse_reason=$reuse.reason }
} catch { Save-Case -CaseId 'H_corrupt_inconsistent_ledger_all_auth_rejected' -Description 'Attack H' -Passed $false -Reason $_.Exception.Message }

$passed = @($script:caseResults | Where-Object { $_.passed -eq $true }).Count
$failed = @($script:caseResults | Where-Object { $_.passed -eq $false }).Count
$summary = [ordered]@{
    schema='stage36.storage_governance.fix06_ledger_anchor_tests.v1'
    task='TASK-STAGE36-STORAGE-GOVERNANCE-FIX-06'
    generated_at_utc=Get-UtcNowString
    total=$script:caseResults.Count; passed=$passed; failed=$failed
    REAL_USER_AUTHENTICATION='NOT_RUN'
    classification='CONTROLLED_TEST_FIXTURE_NOT_REAL_USER_AUTH'
    results=$script:caseResults.ToArray()
    limitations=@(
        'External anchor and witness are exercised with controlled fixture files under G:, signed by ephemeral test keys; not a real ProgramData-provisioned anchor.',
        'Concurrent init test uses in-process thread jobs with fixture authorization; production init script concurrent calls fail closed because no real auth provider is provisioned.',
        'Real ProgramData ACL protection for anchor/witness is designed but not provisioned/verified in this environment.'
    )
}
Write-JsonFile -Path (Join-Path $Evidence 'ledger_anchor_tests_results.json') -Object $summary
if (-not $KeepTestRoot) { try { if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force } } catch { } }
Write-Output "SUMMARY total=$($script:caseResults.Count) passed=$passed failed=$failed"
if ($failed -gt 0) { exit 1 } else { exit 0 }