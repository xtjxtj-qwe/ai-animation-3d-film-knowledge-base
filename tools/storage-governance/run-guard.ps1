#requires -Version 7.0
<#
Unified storage-governed command runner for Stage36.
- Auto-detects project root and requires working directory inside it.
- Applies process-level TEMP/TMP/npm cache/npm logs/tool cache redirection
  BEFORE starting the child process.
- Performs preflight budget/free-space/concurrency checks.
- Monitors project size, G free space, external writes and Remotion caches
  during execution; terminates the child tree on hard-limit or violation.
- Records evidence under <worktree>/.storage-governance-runtime/runs/<runId>.
- Restores the caller process environment in finally.

Guard exit codes:
  0    OK or COMPLETED_WITH_WARNING
  2    BLOCKED_HARD_LIMIT (preflight or runtime termination)
  3    BLOCKED_WARNING_HIGH_OCCUPANCY
  4    BLOCKED_FREE_SPACE
  5    INVALID_PATH / configuration error
  6    BLOCKED_CONCURRENT_RUN
  20   VIOLATION_EXTERNAL_WRITE
  21   VIOLATION_REMOTION_CACHE
  124  TIMEOUT
  other child exit code is returned unchanged when child fails
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Command,
    [string[]]$Arguments = @(),
    [string]$Operation = 'command',
    [string]$WorkingDirectory = (Get-Location).Path,
    [string]$PolicyPath,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [switch]$ControlledFixture,
    [string]$RunId,
    [long]$ExpectedAdditionalBytes = 0,
    [switch]$HighOccupancy,
    [int]$EstimatedFrames = 0,
    [long]$FrameBytes = -1,
    [long]$EstimatedCacheBytes = 0,
    [long]$EstimatedTempBytes = 0,
    [double]$MonitorIntervalSeconds = 1.0,
    [int]$TimeoutSeconds = 0,
    [string[]]$ExtraWatchRoots = @(),
    [string]$RemotionProject,
    [switch]$RecordBlocked,
    [switch]$IgnoreConcurrent
)

. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

$guardExit = 5
$runResult = $null
$ctx = $null
$originalEnv = Get-ProcessEnvSnapshot -Names (Get-ManagedEnvNames)
$envApplied = $false
$activeMarkerPath = $null
$runDir = $null
$stage = 'setup'

function Stop-ChildProcessTree {
    param([Parameter(Mandatory)][System.Diagnostics.Process]$Process, [Parameter(Mandatory)][int]$ProcessId)
    try { & taskkill.exe /PID $ProcessId /T /F 2>$null | Out-Null } catch { }
    Start-Sleep -Milliseconds 350
    try { if (-not $Process.HasExited) { $Process.Kill($true) } } catch { }
    try { [void]$Process.WaitForExit(5000) } catch { }
}

function Remove-DirContentsSafely {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$RunDirectory)
    $full = Get-NormalizedFullPath $Path
    if (-not (Test-PathInside -Child $full -Parent $RunDirectory)) { throw "Refusing cleanup outside run directory: $full" }
    if (-not (Test-Path -LiteralPath $full)) { return [pscustomobject]@{path = $full; removed_bytes = 0; removed_files = 0; removed = $false} }
    $before = Measure-Tree -Path $full
    foreach ($child in Get-ChildItem -LiteralPath $full -Force -ErrorAction SilentlyContinue) {
        if ($child.Name -eq '.redirected-marker') { continue }
        Remove-Item -LiteralPath $child.FullName -Recurse -Force -ErrorAction SilentlyContinue
    }
    $after = Measure-Tree -Path $full
    return [pscustomobject]@{path = $full; removed_bytes = [int64]($before.bytes - $after.bytes); removed_files = [int64]($before.files - $after.files); removed = $true; marker_preserved = (Test-Path -LiteralPath (Join-Path $full '.redirected-marker'))}
}

try {
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -ControlledFixture:$ControlledFixture
    $wd = Get-NormalizedFullPath $WorkingDirectory
    $policy = $ctx.Policy
    foreach ($extra in $ExtraWatchRoots) {
        if ([string]::IsNullOrWhiteSpace($extra)) { continue }
        $extraFull = Get-NormalizedFullPath $extra
        if (Test-PathInside -Child $extraFull -Parent $ctx.ProjectRoot) {
            throw "ExtraWatchRoots must be simulated external roots outside the fixture project root: $extraFull"
        }
        if (-not (Test-AllowedDrive -Path $extraFull -AllowedDrive $ctx.AllowedDrive)) {
            throw "ExtraWatchRoots (controlled fixtures) must remain on allowed drive $($ctx.AllowedDrive): $extraFull"
        }
    }
    if ($RunId) {
        $runIdSafe = $RunId -replace '[^A-Za-z0-9._-]', '_'
    } else {
        $runIdSafe = "$(Get-Date).ToString('yyyyMMddTHHmmssfff')-guard-$PID"
    }
    $preflight = Invoke-StoragePreflight -Context $ctx -WorkingDirectory $wd -Operation $Operation -ExpectedAdditionalBytes $ExpectedAdditionalBytes -HighOccupancy:$HighOccupancy -EstimatedFrames $EstimatedFrames -FrameBytes $FrameBytes -EstimatedCacheBytes $EstimatedCacheBytes -EstimatedTempBytes $EstimatedTempBytes -RunId $runIdSafe -IgnoreConcurrent:$IgnoreConcurrent
    if ([int]$preflight.exit_code -ne 0) {
        if ($RecordBlocked) {
            $blockedDir = Join-Path $ctx.RuntimeRoot 'blocked'
            if (-not (Test-Path -LiteralPath $blockedDir)) { New-Item -ItemType Directory -Force -Path $blockedDir | Out-Null }
            $blockedPath = Join-Path $blockedDir "$runIdSafe.json"
            if (-not (Test-PathInside -Child $blockedPath -Parent $ctx.DetectedProjectRoot)) { throw "Blocked evidence path outside project root" }
            Write-JsonFile -Path $blockedPath -Object $preflight
            $blockedPathRecord = $blockedPath
        } else {
            $blockedPathRecord = $null
        }
        $runResult = [pscustomobject]@{
            schema = 'stage36.storage_governance.run.v1'
            run_id = $runIdSafe
            status = 'BLOCKED_BY_PREFLIGHT'
            exit_code = [int]$preflight.exit_code
            guard_exit_code = [int]$preflight.exit_code
            command = $Command
            arguments = @($Arguments)
            operation = $Operation
            working_directory = $wd
            blocked_evidence_path = $blockedPathRecord
            preflight = $preflight
            child_started = $false
            environment_modified = $false
        }
        $guardExit = [int]$preflight.exit_code
    }
    else {
        $stage = 'runtime'
        $runDir = Get-NormalizedFullPath (Join-Path $ctx.RunsRoot $runIdSafe)
        if (Test-Path -LiteralPath $runDir) { throw "Run directory already exists: $runDir" }
        if (-not (Test-PathInside -Child $runDir -Parent $ctx.ProjectRoot) -or -not (Test-AllowedDrive -Path $runDir -AllowedDrive $ctx.AllowedDrive)) {
            throw "Run directory escapes project root or allowed drive: $runDir"
        }
        $subdirs = @{
            root = $runDir
            temp = Join-Path $runDir 'temp'
            npm_cache = Join-Path $runDir 'npm-cache'
            npm_logs = Join-Path $runDir 'npm-logs'
            tools_cache = Join-Path $runDir 'tools-cache'
            cache = Join-Path $runDir 'cache'
            logs = Join-Path $runDir 'logs'
        }
        foreach ($d in $subdirs.Values) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
        # Markers ensure redirected cache directories exist and are observable even for stubs.
        Write-Utf8NoBom -Path (Join-Path $subdirs.npm_cache '.redirected-marker') -Text "npm_config_cache redirected into project run directory`n"
        Write-Utf8NoBom -Path (Join-Path $subdirs.npm_logs '.redirected-marker') -Text "npm_config_logs_dir redirected into project run directory`n"
        Write-Utf8NoBom -Path (Join-Path $subdirs.temp '.redirected-marker') -Text "TEMP/TMP redirected into project run directory`n"

        $eventsPath = Join-Path $subdirs.logs 'events.jsonl'
        $stdoutPath = Join-Path $subdirs.logs 'stdout.log'
        $stderrPath = Join-Path $subdirs.logs 'stderr.log'
        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'guard_initialized'; run_id = $runIdSafe; operation = $Operation; pid = $PID})

        # Apply process-level environment BEFORE spawning the child.
        $envMap = [ordered]@{
            TEMP = $subdirs.temp
            TMP = $subdirs.temp
            TMPDIR = $subdirs.temp
            npm_config_cache = $subdirs.npm_cache
            npm_config_logs_dir = $subdirs.npm_logs
            npm_config_logs_max = '10'
            npm_config_fund = 'false'
            npm_config_audit = 'false'
            npm_config_update_notifier = 'false'
            NO_UPDATE_NOTIFIER = '1'
            npm_config_prefer_offline = 'true'
            XDG_CACHE_HOME = $subdirs.cache
            PIP_CACHE_DIR = $subdirs.tools_cache
            PYTHONDONTWRITEBYTECODE = '1'
        }
        foreach ($k in $envMap.Keys) { [Environment]::SetEnvironmentVariable($k, [string]$envMap[$k], 'Process') }
        $envApplied = $true

        # Active run marker.
        if (-not (Test-Path -LiteralPath $ctx.ActiveRunsRoot)) { New-Item -ItemType Directory -Force -Path $ctx.ActiveRunsRoot | Out-Null }
        $activeMarkerPath = Join-Path $ctx.ActiveRunsRoot "$runIdSafe.json"
        Write-JsonFile -Path $activeMarkerPath -Object ([ordered]@{
            run_id = $runIdSafe
            pid = $PID
            operation = $Operation
            started_utc = Get-UtcNowString
            working_directory = $wd
            run_directory = $runDir
        })

        $startUtc = [DateTime]::UtcNow
        $spec = New-ExternalWatchSpec -Context $ctx -OriginalEnv $originalEnv -ExtraWatchRoots $ExtraWatchRoots -AttributionTerms @($wd, $runDir, $runIdSafe, $Operation, $Command)
        $externalBaseline = Get-ExternalSnapshot -Spec $spec
        $remotionBaselineStates = @(Get-RemotionCacheWatchPaths -Context $ctx -RemotionProject $RemotionProject)
        $cacheBaseline = Get-CacheSnapshot -Context $ctx -OriginalEnv $originalEnv -RunDirectory $runDir
        $rootStart = Measure-Tree -Path $ctx.ProjectRoot
        $wtStart = if ($ctx.WorktreeRoot.Equals($ctx.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $rootStart } else { Measure-Tree -Path $ctx.WorktreeRoot }
        $freeStart = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive

        $exe = Resolve-ExecutablePath -FilePath $Command
        $argParts = @()
        foreach ($a in $Arguments) { $argParts += (ConvertTo-NativeArgument ([string]$a)) }
        $argString = ($argParts -join ' ')
        $launchInfo = [ordered]@{
            command = $Command
            resolved_executable = $exe
            arguments = @($Arguments)
            argument_string = $argString
            working_directory = $wd
            temp_dir = $subdirs.temp
            npm_cache_dir = $subdirs.npm_cache
            npm_logs_dir = $subdirs.npm_logs
            tools_cache_dir = $subdirs.tools_cache
            xdg_cache_dir = $subdirs.cache
        }
        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'env_applied'; env = $envMap; original = $originalEnv})
        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'child_launching'; launch = $launchInfo})

        $startParams = @{
            FilePath = $exe
            WorkingDirectory = $wd
            PassThru = $true
            NoNewWindow = $true
            RedirectStandardOutput = $stdoutPath
            RedirectStandardError = $stderrPath
        }
        if ($argString.Length -gt 0) { $startParams['ArgumentList'] = $argString }
        $childProcess = Start-Process @startParams
        $childPid = [int]$childProcess.Id
        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'child_started'; child_pid = $childPid; executable = $exe})

        $timeout = if ($TimeoutSeconds -gt 0) { $TimeoutSeconds } elseif ($policy.runtime.PSObject.Properties.Name -contains 'default_timeout_seconds') { [int]$policy.runtime.default_timeout_seconds } else { 600 }
        if ($timeout -le 0) { $timeout = 600 }
        $intervalMs = [int]([math]::Max(0.2, $MonitorIntervalSeconds) * 1000)
        $deadline = [DateTime]::UtcNow.AddSeconds($timeout)
        $peaks = [ordered]@{
            project_root_bytes = [int64]$rootStart.bytes
            worktree_bytes = [int64]$wtStart.bytes
            g_free_min_bytes = [int64]$freeStart
            run_dir_bytes = [int64]0
        }
        $warnings = New-Object System.Collections.Generic.List[string]
        $externalViolations = New-Object System.Collections.Generic.List[object]
        $cacheViolations = New-Object System.Collections.Generic.List[object]
        $seenViolationKeys = @{}
        $terminationReason = $null
        $warningLogged = $false
        $tickCount = 0

        $addViolations = {
            param($list, $items)
            foreach ($v in $items) {
                $key = ($v.path.ToString().ToLowerInvariant() + '|' + $v.reason)
                if (-not $seenViolationKeys.ContainsKey($key)) {
                    $seenViolationKeys[$key] = $true
                    $list.Add($v)
                }
            }
        }

        while ($true) {
            if ($childProcess.HasExited) { break }
            Start-Sleep -Milliseconds $intervalMs
            $childProcess.Refresh()
            if ($childProcess.HasExited) { break }
            $tickCount++
            $nowRoot = Measure-Tree -Path $ctx.ProjectRoot
            $nowWt = if ($ctx.WorktreeRoot.Equals($ctx.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $nowRoot } else { Measure-Tree -Path $ctx.WorktreeRoot }
            $nowFree = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive
            $nowRun = Measure-Tree -Path $runDir
            if ([int64]$nowRoot.bytes -gt [int64]$peaks.project_root_bytes) { $peaks.project_root_bytes = [int64]$nowRoot.bytes }
            if ([int64]$nowWt.bytes -gt [int64]$peaks.worktree_bytes) { $peaks.worktree_bytes = [int64]$nowWt.bytes }
            if ([int64]$nowFree -lt [int64]$peaks.g_free_min_bytes) { $peaks.g_free_min_bytes = [int64]$nowFree }
            if ([int64]$nowRun.bytes -gt [int64]$peaks.run_dir_bytes) { $peaks.run_dir_bytes = [int64]$nowRun.bytes }
            $extNow = @(Compare-ExternalSnapshot -Spec $spec -Baseline $externalBaseline)
            & $addViolations $externalViolations $extNow
            $remotionNow = @(Get-RemotionCacheWatchPaths -Context $ctx -RemotionProject $RemotionProject)
            $cacheNowViol = @(Test-RemotionCacheGrowth -BaselineStates $remotionBaselineStates -CurrentStates $remotionNow)
            & $addViolations $cacheViolations $cacheNowViol
            Write-JsonLine -Path $eventsPath -Object ([ordered]@{
                ts_utc = Get-UtcNowString
                type = 'tick'
                tick = $tickCount
                project_root_bytes = [int64]$nowRoot.bytes
                worktree_bytes = [int64]$nowWt.bytes
                g_free_bytes = [int64]$nowFree
                run_dir_bytes = [int64]$nowRun.bytes
                external_violation_count = $externalViolations.Count
                cache_violation_count = $cacheViolations.Count
            })
            if ($cacheViolations.Count -gt 0) {
                $terminationReason = 'CACHE_VIOLATION'
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; violations = $cacheViolations.ToArray()})
                break
            }
            if ($externalViolations.Count -gt 0) {
                $terminationReason = 'EXTERNAL_WRITE'
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; violations = $externalViolations.ToArray()})
                break
            }
            $hard = [int64]$policy.budgets.project_root_hard_limit_bytes
            $wtHard = [int64]$policy.budgets.worktree_peak_hard_limit_bytes
            $warning = [int64]$policy.budgets.project_root_warning_bytes
            if ([int64]$nowRoot.bytes -ge $hard -or [int64]$nowWt.bytes -ge $wtHard) {
                $terminationReason = 'HARD_LIMIT'
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; project_root_bytes = [int64]$nowRoot.bytes; worktree_bytes = [int64]$nowWt.bytes; hard_limit_bytes = $hard})
                break
            }
            if ([int64]$nowRoot.bytes -ge $warning) {
                if (-not $warningLogged) {
                    $warningLogged = $true
                    $msg = "project root reached warning line during run: $($nowRoot.bytes) >= $warning"
                    $warnings.Add($msg)
                    Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'warning'; message = $msg})
                }
                if ($HighOccupancy) {
                    $terminationReason = 'WARNING_HIGH_OCCUPANCY'
                    Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; project_root_bytes = [int64]$nowRoot.bytes; warning_bytes = $warning})
                    break
                }
            }
            if ([DateTime]::UtcNow -ge $deadline) {
                $terminationReason = 'TIMEOUT'
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; timeout_seconds = $timeout})
                break
            }
        }

        if ($terminationReason) {
            Stop-ChildProcessTree -Process $childProcess -ProcessId $childPid
            Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'child_terminated'; reason = $terminationReason; child_pid = $childPid})
        }
        try { $childProcess.Refresh() } catch { }
        try { [void]$childProcess.WaitForExit(5000) } catch { }
        $childExited = $false
        $childExitCode = $null
        try {
            $childExited = $childProcess.HasExited
            if ($childExited) { $childExitCode = [int]$childProcess.ExitCode }
        } catch { }

        # Final checks after child termination, even if loop skipped (fast child).
        $finalExtNow = @(Compare-ExternalSnapshot -Spec $spec -Baseline $externalBaseline)
        & $addViolations $externalViolations $finalExtNow
        $finalRemotionNow = @(Get-RemotionCacheWatchPaths -Context $ctx -RemotionProject $RemotionProject)
        $finalCacheViol = @(Test-RemotionCacheGrowth -BaselineStates $remotionBaselineStates -CurrentStates $finalRemotionNow)
        & $addViolations $cacheViolations $finalCacheViol
        if (-not $terminationReason) {
            if ($cacheViolations.Count -gt 0) { $terminationReason = 'CACHE_VIOLATION' }
            elseif ($externalViolations.Count -gt 0) { $terminationReason = 'EXTERNAL_WRITE' }
        }

        $rootEndPreCleanup = Measure-Tree -Path $ctx.ProjectRoot
        $wtEndPreCleanup = if ($ctx.WorktreeRoot.Equals($ctx.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $rootEndPreCleanup } else { Measure-Tree -Path $ctx.WorktreeRoot }
        if ([int64]$rootEndPreCleanup.bytes -gt [int64]$peaks.project_root_bytes) { $peaks.project_root_bytes = [int64]$rootEndPreCleanup.bytes }
        if ([int64]$wtEndPreCleanup.bytes -gt [int64]$peaks.worktree_bytes) { $peaks.worktree_bytes = [int64]$wtEndPreCleanup.bytes }
        $freeEndPreCleanup = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive
        if ([int64]$freeEndPreCleanup -lt [int64]$peaks.g_free_min_bytes) { $peaks.g_free_min_bytes = [int64]$freeEndPreCleanup }
        $runDirPre = Measure-Tree -Path $runDir
        if ([int64]$runDirPre.bytes -gt [int64]$peaks.run_dir_bytes) { $peaks.run_dir_bytes = [int64]$runDirPre.bytes }

        # Clean only task-owned temporary subdirs inside this run directory.
        $cleanup = @()
        foreach ($d in @($subdirs.temp, $subdirs.tools_cache, $subdirs.cache)) {
            $cleanup += Remove-DirContentsSafely -Path $d -RunDirectory $runDir
        }
        # Keep npm-logs and npm-cache markers/logs as audit evidence; remove bulky cacache if any.
        $npCacheCacache = Join-Path $subdirs.npm_cache '_cacache'
        if (Test-Path -LiteralPath $npCacheCacache) {
            $cleanup += Remove-DirContentsSafely -Path $npCacheCacache -RunDirectory $runDir
        }
        $rootEnd = Measure-Tree -Path $ctx.ProjectRoot
        $wtEnd = if ($ctx.WorktreeRoot.Equals($ctx.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $rootEnd } else { Measure-Tree -Path $ctx.WorktreeRoot }
        $freeEnd = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive
        $cacheEnd = Get-CacheSnapshot -Context $ctx -OriginalEnv $originalEnv -RunDirectory $runDir
        $newFiles = Get-NewFilesSince -Root $ctx.ProjectRoot -SinceUtc $startUtc -ExcludePrefix $ctx.RuntimeRoot

        $status = 'OK'
        $finalExit = 0
        if ($terminationReason -eq 'TIMEOUT') { $status = 'TIMEOUT'; $finalExit = 124 }
        elseif ($terminationReason -eq 'HARD_LIMIT') { $status = 'BLOCKED_HARD_LIMIT'; $finalExit = 2 }
        elseif ($terminationReason -eq 'WARNING_HIGH_OCCUPANCY') { $status = 'BLOCKED_WARNING_HIGH_OCCUPANCY'; $finalExit = 3 }
        elseif ($terminationReason -eq 'EXTERNAL_WRITE') { $status = 'VIOLATION_EXTERNAL_WRITE'; $finalExit = 20 }
        elseif ($terminationReason -eq 'CACHE_VIOLATION') { $status = 'VIOLATION_REMOTION_CACHE'; $finalExit = 21 }
        elseif ($null -ne $childExitCode -and $childExitCode -ne 0) { $status = 'CHILD_NONZERO'; $finalExit = [int]$childExitCode }
        elseif ($warnings.Count -gt 0) { $status = 'COMPLETED_WITH_WARNING'; $finalExit = 0 }
        $guardExit = $finalExit

        $runResult = [ordered]@{
            schema = 'stage36.storage_governance.run.v1'
            run_id = $runIdSafe
            status = $status
            exit_code = $finalExit
            guard_exit_code = $finalExit
            command = $Command
            arguments = @($Arguments)
            operation = $Operation
            working_directory = $wd
            project_root = $ctx.ProjectRoot
            worktree_root = $ctx.WorktreeRoot
            policy_path = $ctx.PolicyPath
            controlled_fixture = [bool]$ctx.ControlledFixture
            run_directory = $runDir
            events_path = $eventsPath
            stdout_path = $stdoutPath
            stderr_path = $stderrPath
            started_utc = ConvertTo-UtcString $startUtc
            ended_utc = Get-UtcNowString
            timeout_seconds = $timeout
            monitor_interval_seconds = [double]$MonitorIntervalSeconds
            monitor_ticks = $tickCount
            child_started = $true
            child_pid = $childPid
            child_exited = $childExited
            child_exit_code = $childExitCode
            termination_reason = $terminationReason
            launch = $launchInfo
            preflight_decision = $preflight.decision
            preflight = [pscustomobject]@{
                decision = $preflight.decision
                exit_code = $preflight.exit_code
                project_root_bytes_before = $preflight.sizes.project_root_bytes
                worktree_bytes_before = $preflight.sizes.worktree_bytes
                g_free_before = $preflight.g_free.free_bytes
                projected_root_bytes = $preflight.projected.project_root_bytes
                warnings = $preflight.warnings
            }
            environment_applied = $envMap
            original_env = $originalEnv
            events_file = $eventsPath
            peaks = $peaks
            final_sizes = [ordered]@{
                project_root_bytes = [int64]$rootEnd.bytes
                project_root_files = [int64]$rootEnd.files
                worktree_bytes = [int64]$wtEnd.bytes
                worktree_files = [int64]$wtEnd.files
                g_free_bytes = [int64]$freeEnd
                run_dir_bytes = [int64](Measure-Tree -Path $runDir).bytes
            }
            warnings = $warnings.ToArray()
            external_write_violations = $externalViolations.ToArray()
            external_write_violation_count = $externalViolations.Count
            cache_violations = $cacheViolations.ToArray()
            cache_violation_count = $cacheViolations.Count
            external_scan_spec = [pscustomobject]@{
                descriptors = @($spec.descriptors | ForEach-Object { [pscustomobject]@{id = $_.id; kind = $_.kind; path = $_.path; strict = $_.strict; simulated = $_.simulated; depth = $_.depth; terms = $_.terms} })
                project_terms = $spec.project_terms
                runtime_observation_terms = $spec.runtime_observation_terms
                attribution_terms = $spec.attribution_terms
                original_npm_config_cache = $spec.original_npm_config_cache
            }
            remotion_watch_baseline = @($remotionBaselineStates | ForEach-Object { [pscustomobject]@{path = $_.path; rel = $_.rel; existed = $_.state.exists; bytes = $_.state.bytes} })
            cache_snapshot_before = $cacheBaseline
            cache_snapshot_after_cleanup = $cacheEnd
            cleanup = $cleanup
            new_files_during_run = $newFiles
            policy_budgets = $policy.budgets
        }
        Write-JsonFile -Path (Join-Path $runDir 'run.json') -Object $runResult
        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'run_finished'; status = $status; exit_code = $finalExit; peaks = $peaks})
        $stage = 'done'
    }
}
catch {
    $code = if ($stage -eq 'setup') { 5 } else { 1 }
    $runResult = [ordered]@{
        schema = 'stage36.storage_governance.run.v1'
        run_id = if ($runId) { $runId -replace '[^A-Za-z0-9._-]', '_' } else { $null }
        status = 'GUARD_ERROR'
        exit_code = $code
        guard_exit_code = $code
        error = $_.Exception.Message
        stage = $stage
        command = $Command
        arguments = @($Arguments)
    }
    $guardExit = $code
}
finally {
    if ($envApplied) {
        Restore-ProcessEnv -Snapshot $originalEnv
        $envApplied = $false
    }
    if ($activeMarkerPath -and (Test-Path -LiteralPath $activeMarkerPath)) {
        Remove-Item -LiteralPath $activeMarkerPath -Force -ErrorAction SilentlyContinue
    }
}

$runResult | ConvertTo-Json -Depth 14
exit $guardExit