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

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$MainRoot = Get-NormalizedFullPath (Join-Path $Wt '..\..')
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix')
$Evidence = if ($EvidenceDir) { Get-NormalizedFullPath $EvidenceDir } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\tests') }
$Tools = Join-Path $Wt 'tools\storage-governance'
$Preflight = Join-Path $Tools 'storage-preflight.ps1'
$Postcheck = Join-Path $Tools 'storage-postcheck.ps1'
$Guard = Join-Path $Tools 'run-guard.ps1'
$Wrapper = Join-Path $Tools 'run-remotion.ps1'
$Fixtures = Join-Path $Tools 'tests\fixtures'
$StubPrintEnv = Join-Path $Fixtures 'stub-print-env.js'
$StubFail = Join-Path $Fixtures 'stub-fail.js'
$StubLong = Join-Path $Fixtures 'stub-long.js'
$StubRemotionCli = Join-Path $Fixtures 'stub-remotion-cli.js'
$StubCacheLeak = Join-Path $Fixtures 'stub-remotion-cache-leak.js'
$StubWriteFile = Join-Path $Fixtures 'stub-write-file.js'
$StubBurst = Join-Path $Fixtures 'stub-write-temp-burst.js'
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

# T01 normal real preflight on G drive
try {
    $t01ev = Join-Path $Evidence 't01_preflight_g_drive.json'
    $r = Invoke-PreflightCase -Params @{ Operation = 't01-normal-g-drive'; WorkingDirectory = $Wt } -EvidenceFile $t01ev
    $o = $r.obj
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$($r.code)")
    if ($r.code -ne 0) { $fails.Add("expected exit 0 got $($r.code)") }
    if ((Get-Prop $o 'decision') -ne 'OK') { $fails.Add("decision not OK: $(Get-Prop $o 'decision')") }
    $rootBytes = [int64](Get-Prop (Get-Prop $o 'sizes') 'project_root_bytes' 0)
    $gFree = [int64](Get-Prop (Get-Prop $o 'g_free') 'free_bytes' 0)
    $checks.Add("project_root_bytes=$rootBytes")
    $checks.Add("g_free_bytes=$gFree")
    if ($rootBytes -le 0) { $fails.Add('root size not measured') }
    if ($rootBytes -ge 3200000000) { $fails.Add("real project root is not below warning: $rootBytes") }
    if ($gFree -lt 10000000000) { $fails.Add("G free below 10GB: $gFree") }
    if ((Get-Prop $o 'controlled_fixture') -ne $false) { $fails.Add('controlled_fixture should be false') }
    Finish-Test 'T01' 'Normal preflight on real G drive project root' 'REAL_G_DRIVE_PREFLIGHT' $checks $fails ([ordered]@{exit_code = $r.code; decision = Get-Prop $o 'decision'; project_root_bytes = $rootBytes; g_free_bytes = $gFree; warning_headroom_bytes = Get-Prop (Get-Prop $o 'sizes') 'warning_headroom_bytes'}) @($r.evidence)
}
catch {
    Add-TestResult -Id 'T01' -Name 'Normal preflight on real G drive project root' -Classification 'REAL_G_DRIVE_PREFLIGHT' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details $null -EvidenceFiles @()
}

# T02 invalid project/working paths
try {
    $evA = Join-Path $Evidence 't02a_invalid_working_external_drive.json'
    $rA = Invoke-PreflightCase -Params @{ Operation = 't02a-invalid-wd'; WorkingDirectory = 'C:\Windows\System32' } -EvidenceFile $evA
    $evB = Join-Path $Evidence 't02b_invalid_working_missing.json'
    $rB = Invoke-PreflightCase -Params @{ Operation = 't02b-missing-wd'; WorkingDirectory = (Join-Path $TestRoot 'does-not-exist') } -EvidenceFile $evB
    $evC = Join-Path $Evidence 't02c_invalid_projectroot_override.json'
    $rawC = & $Preflight -Operation 't02c-projectroot-override' -WorkingDirectory $Wt -ProjectRoot 'C:\' 2>&1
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
        Operation = 't03-free-space-logic'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy; ControlledFixture = $true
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
    }
    $common = @{ WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy; ControlledFixture = $true; ExpectedAdditionalBytes = 300 }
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
    }
    $common = @{ WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy; ControlledFixture = $true }
    $evProj = Join-Path $Evidence 't05_hard_limit_projected.json'
    $rProj = Invoke-PreflightCase -Params ($common + @{ Operation = 't05-hard-projected'; EstimatedFrames = 2; FrameBytes = 100; EstimatedTempBytes = 50 }) -EvidenceFile $evProj
    $policy2 = New-FixturePolicy -Path (Join-Path $fx.root 'policy-current.json') -Mutate {
        param($p)
        $p.budgets.project_root_hard_limit_bytes = 1
        $p.budgets.worktree_peak_hard_limit_bytes = 1
        $p.budgets.g_free_min_bytes = 1000000000
    }
    $evCur = Join-Path $Evidence 't05_hard_limit_current.json'
    $rCur = Invoke-PreflightCase -Params @{ Operation = 't05-hard-current'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); PolicyPath = $policy2; ControlledFixture = $true } -EvidenceFile $evCur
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

# T06 TEMP/TMP/npm cache/logs redirection
try {
    $rt = Join-Path $TestRuntime 't06'
    $p = @{ Command = 'node'; Arguments = @($StubPrintEnv); Operation = 't06-env-redirect'; WorkingDirectory = $Wt; RuntimeRoot = $rt; RunId = 't06-env-redirect'; MonitorIntervalSeconds = 0.5; TimeoutSeconds = 60 }
    $out = & $Guard @p
    $code = $LASTEXITCODE
    $obj = try { ($out | Out-String | ConvertFrom-Json) } catch { $null }
    $runDir = Get-Prop $obj 'run_directory' ''
    $stdoutPath = Get-Prop $obj 'stdout_path' ''
    $stdoutObj = $null
    if ($stdoutPath -and (Test-Path -LiteralPath $stdoutPath)) { $stdoutObj = Get-Content -LiteralPath $stdoutPath -Raw -Encoding utf8 | ConvertFrom-Json }
    $envObs = Get-Prop $stdoutObj 'env'
    $copied = if ($runDir -and (Test-Path -LiteralPath $runDir)) { Copy-RunEvidence -RunDir $runDir -Name 't06-env-redirect' } else { @() }
    $rawPath = Join-Path $Evidence 't06_guard_output.json'; Write-JsonFile -Path $rawPath -Object $obj
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $checks.Add("exit=$code status=$(Get-Prop $obj 'status') runDir=$runDir")
    if ($code -ne 0 -or (Get-Prop $obj 'status') -ne 'OK') { $fails.Add("guard did not finish OK: exit=$code status=$(Get-Prop $obj 'status')") }
    $expectedDirs = @{ TEMP = 'temp'; TMP = 'temp'; TMPDIR = 'temp'; npm_config_cache = 'npm-cache'; npm_config_logs_dir = 'npm-logs'; XDG_CACHE_HOME = 'cache'; PIP_CACHE_DIR = 'tools-cache' }
    foreach ($k in $expectedDirs.Keys) {
        $actual = [string](Get-Prop $envObs $k '')
        $expected = Get-NormalizedFullPath (Join-Path $runDir $expectedDirs[$k])
        $checks.Add("$k=$actual")
        if (-not $actual -or -not $actual.Equals($expected, [StringComparison]::OrdinalIgnoreCase)) { $fails.Add("$k not redirected: actual=$actual expected=$expected") }
    }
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
    Finish-Test 'T06' 'TEMP/TMP/npm cache/npm logs/tool cache redirected to project run directory before child launch' 'REAL_G_DRIVE_GUARD_STUB_CHILD' $checks $fails ([ordered]@{exit_code = $code; status = Get-Prop $obj 'status'; observed_env = $envObs; run_directory = $runDir}) @(($copied + @((Get-Rel $rawPath))))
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
    $p = @{ Command = 'npm'; Arguments = @('config', 'get', 'cache'); Operation = 't07-real-npm-cache-redirect'; WorkingDirectory = $Wt; RuntimeRoot = $rt; RunId = 't07-real-npm-cache-redirect'; MonitorIntervalSeconds = 1; TimeoutSeconds = 60 }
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
    $checks.Add("c_drive_logs_unchanged=$cUnchanged files_before=$(@($before.Keys).Count) files_after=$(@($after.Keys).Count)")
    $checks.Add("redirected_npm_log_files=$($nonMarkerLogs.Count)")
    if ($code -ne 0 -or (Get-Prop $obj 'status') -ne 'OK') { $fails.Add("guard/npm failed exit=$code status=$(Get-Prop $obj 'status') error=$(Get-Prop $obj 'error')") }
    if (-not $expectedCache -or -not ([string]$lastLine).Equals($expectedCache, [StringComparison]::OrdinalIgnoreCase)) { $fails.Add("npm cache not redirected: reported='$lastLine' expected='$expectedCache'") }
    if (-not $cUnchanged) { $fails.Add('original C-drive npm cache _logs changed during guarded npm query') }
    if ((Get-Prop $obj 'external_write_violation_count' 0) -ne 0) { $fails.Add("external write violation count=$((Get-Prop $obj 'external_write_violation_count'))") }
    if ($nonMarkerLogs.Count -lt 1) { $fails.Add('no npm debug log files written to redirected npm-logs dir') }
    Finish-Test 'T07' 'Real npm config query via guard redirects npm cache/logs and leaves original C-drive npm _logs unchanged' 'REAL_G_DRIVE_REAL_NPM_QUERY' $checks $fails ([ordered]@{exit_code = $code; status = Get-Prop $obj 'status'; npm_cache_reported = $lastLine; expected_redirected_cache = $expectedCache; original_npm_cache = $OriginalNpmCacheValue; c_drive_logs_before = $before; c_drive_logs_after = $after; c_drive_logs_unchanged = $cUnchanged; redirected_npm_log_files = @($nonMarkerLogs | ForEach-Object { Get-Rel $_ })}) @(($copied + @((Get-Rel $beforePath), (Get-Rel $afterPath), (Get-Rel $rawPath))))
}
catch {
    Add-TestResult -Id 'T07' -Name 'Real npm cache redirect' -Classification 'REAL_G_DRIVE_REAL_NPM_QUERY' -Passed $false -Checks @() -Failures @($_.Exception.Message) -Details @() -EvidenceFiles @()
}

# T08 Remotion wrapper configuration: fixed system Chrome + bundle-cache=false + gl/concurrency
try {
    $fx = New-FixtureProject -Name 'remotion-config-fixture'
    $rem = Join-Path $fx.project 'remotion'
    New-Item -ItemType Directory -Force -Path $rem | Out-Null
    $policyObj = Get-Content -LiteralPath $PolicyMainPath -Raw -Encoding utf8 | ConvertFrom-Json
    $compOut = & $Wrapper -Action compositions -RemotionArgs @('src/index.ts') -ProjectDir $rem -RemotionCliPath $StubRemotionCli -ControlledFixture -ProjectRoot $fx.project -RunId 't08-remotion-compositions-config' -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
    $compCode = $LASTEXITCODE
    $compObj = try { ($compOut | Out-String | ConvertFrom-Json) } catch { $null }
    $renderOut = & $Wrapper -Action render -RemotionArgs @('src/index.ts', 'PipelineValidation', 'out.mp4') -ProjectDir $rem -RemotionCliPath $StubRemotionCli -ControlledFixture -ProjectRoot $fx.project -RunId 't08-remotion-render-config' -MonitorIntervalSeconds 0.5 -TimeoutSeconds 60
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
    $existingRun = if ($ExistingRealRemotionRunDirectory) { Get-NormalizedFullPath $ExistingRealRemotionRunDirectory } else { Join-Path $DefaultRuntimeRoot 'runs\remotion-compositions-real-01' }
    $runJsonPath = Join-Path $existingRun 'run.json'
    if (-not (Test-Path -LiteralPath $runJsonPath)) {
        $fallback = Join-Path $Evidence 'runs\remotion-compositions-real-01\run.json'
        if (Test-Path -LiteralPath $fallback) {
            $existingRun = Join-Path $Evidence 'runs\remotion-compositions-real-01'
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
        $copied = Copy-RunEvidence -RunDir $existingRun -Name 'remotion-compositions-real-01'
        $oldProject = Join-Path $MainRoot '.worktrees\stage36-dependency-installation-01\experiments\Stage36PipelineValidation\src\remotion'
        $checks = New-Object System.Collections.Generic.List[string]
        $fails = New-Object System.Collections.Generic.List[string]
        $checks.Add("status=$(Get-Prop $run 'status') exit=$(Get-Prop $run 'exit_code') ticks=$(Get-Prop $run 'monitor_ticks')")
        $checks.Add("launch_args=$($launchArgs -join ' ')")
        if ((Get-Prop $run 'status') -ne 'OK' -or (Get-Prop $run 'exit_code') -ne 0) { $fails.Add('real Remotion run status/exit not OK/0') }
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
    $fx = New-FixtureProject -Name 'cache-watchdog-fixture'
    $rem = Join-Path $fx.project 'remotion'
    New-Item -ItemType Directory -Force -Path $rem | Out-Null
    $o = & $Wrapper -Action compositions -RemotionArgs @($rem) -ProjectDir $rem -RemotionCliPath $StubCacheLeak -ControlledFixture -ProjectRoot $fx.project -RunId 't11-remotion-cache-leak' -MonitorIntervalSeconds 0.2 -TimeoutSeconds 30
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
    $p = @{ Command = 'node'; Arguments = @($StubWriteFile, $target, '5000'); Operation = 't12-simulated-external-write'; WorkingDirectory = $fxProject; ProjectRoot = $fxProject; RuntimeRoot = (Join-Path $fxProject '.storage-governance-runtime'); ControlledFixture = $true; RunId = 't12-simulated-external-write'; ExtraWatchRoots = @($simExt); MonitorIntervalSeconds = 0.2; TimeoutSeconds = 30 }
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
    $p = @{ Command = 'node'; Arguments = @($StubLong); Operation = 't13-timeout'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); ControlledFixture = $true; RunId = 't13-timeout-log'; MonitorIntervalSeconds = 0.2; TimeoutSeconds = 2 }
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
    $names = @('TEMP', 'TMP', 'TMPDIR', 'npm_config_cache', 'npm_config_logs_dir', 'XDG_CACHE_HOME', 'PIP_CACHE_DIR', 'NO_UPDATE_NOTIFIER', 'PYTHONDONTWRITEBYTECODE')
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
    $p = @{ Command = 'node'; Arguments = @($StubFail); Operation = 't14-child-nonzero'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = (Join-Path $fx.project '.storage-governance-runtime'); ControlledFixture = $true; RunId = 't14-child-nonzero-env-restore'; MonitorIntervalSeconds = 0.5; TimeoutSeconds = 30 }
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
    $warningThreshold = [int64]$size + 35000
    $hardThreshold = [int64]$size + 200000
    $policy = New-FixturePolicy -Path (Join-Path $fx.root 'policy.json') -Mutate {
        param($p)
        $p.budgets.project_root_warning_bytes = $warningThreshold
        $p.budgets.project_root_hard_limit_bytes = $hardThreshold
        $p.budgets.worktree_peak_hard_limit_bytes = $hardThreshold
        $p.budgets.g_free_min_bytes = 10000000000
    }
    $rt = Join-Path $fx.project '.storage-governance-runtime'
    $burstTarget = Join-Path $fx.project 'burst.bin'
    $p = @{ Command = 'node'; Arguments = @($StubBurst, $burstTarget, '4000', '3500', '60000'); Operation = 't15-warning-peak'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = $rt; PolicyPath = $policy; ControlledFixture = $true; RunId = 't15-warning-peak-final-small'; MonitorIntervalSeconds = 0.2; TimeoutSeconds = 30 }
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
    $common = @{ WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = $rt; PolicyPath = $policy; ControlledFixture = $true }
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
    $mainCtx = Get-GovernanceContext -ScriptDirectory $Tools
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
    $checks.Add("roots_scanned=$(@($scan.roots_scanned).Count) new_violations=$($scan.new_violation_count) term_hits_total=$($scan.term_hits_total) worktree_outside=$(@($scan.worktree_violations_outside_project).Count) ambiguous_runtime_new=$($scan.ambiguous_runtime_new_activity_total) unattributed_external=$($scan.unattributed_external_activity_total)")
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
    $out = & $Postcheck -Operation 't19-postcheck-real' -WorkingDirectory $Wt -RuntimeRoot $TestRuntime -RunDirectory $t06Run -SinceUtc (ConvertTo-UtcString $sinceT06) -OutputJson $ev
    $code = $LASTEXITCODE
    $pc = if (Test-Path -LiteralPath $ev) { Get-Content -LiteralPath $ev -Raw -Encoding utf8 | ConvertFrom-Json } else { try { ($out | Out-String | ConvertFrom-Json) } catch { $null } }
    $pcomp = Get-Prop $pc 'process_compliance'
    $fcheck = Get-Prop $pc 'final_checks'
    $checks = New-Object System.Collections.Generic.List[string]
    $fails = New-Object System.Collections.Generic.List[string]
    $peaks = Get-Prop $pc 'final_sizes'
    $checks.Add("exit=$code ok=$(Get-Prop $pc 'postcheck_ok') run_status=$(Get-Prop $pcomp 'run_status') process_compliant=$(Get-Prop $pcomp 'process_compliant') final_root=$(Get-Prop $peaks 'project_root_bytes')")
    if ($code -ne 0 -or (Get-Prop $pc 'postcheck_ok') -ne $true) { $fails.Add("real postcheck failed exit=$code ok=$(Get-Prop $pc 'postcheck_ok')") }
    if ((Get-Prop $pcomp 'run_status') -ne 'OK' -or (Get-Prop $pcomp 'process_compliant') -ne $true) { $fails.Add('process compliance not OK/true for T06 run') }
    if ((Get-Prop $fcheck 'final_root_below_warning') -ne $true -or (Get-Prop $fcheck 'external_new_violations_zero') -ne $true) { $fails.Add('final checks not clean') }
    if ((Get-Prop $fcheck 'remotion_forbidden_caches_absent') -ne $true) { $fails.Add('remotion forbidden caches present') }
    Finish-Test 'T19' 'Real postcheck on guarded T06 run reports process compliance and clean final state separately' 'REAL_G_DRIVE_POSTCHECK' $checks $fails ([ordered]@{postcheck_exit = $code; postcheck_ok = Get-Prop $pc 'postcheck_ok'; process_compliance = $pcomp; final_checks = $fcheck; final_sizes = $peaks; g_free = Get-Prop $pc 'g_free'}) @((Get-Rel $ev))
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
    }
    $rt = Join-Path $fx.project '.storage-governance-runtime'
    $burstTarget = Join-Path $fx.project 'hard-burst.bin'
    $p = @{ Command = 'node'; Arguments = @($StubBurst, $burstTarget, '8000', '6000', '150000'); Operation = 't20-hard-limit'; WorkingDirectory = $fx.project; ProjectRoot = $fx.project; RuntimeRoot = $rt; PolicyPath = $policy; ControlledFixture = $true; RunId = 't20-hard-limit-block'; MonitorIntervalSeconds = 0.2; TimeoutSeconds = 30 }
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