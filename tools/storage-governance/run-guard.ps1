#requires -Version 7.0
<#
Unified storage-governed command runner for Stage36 (fix-02).
- Requires an explicit operation budget profile or budget JSON file; no zero-budget default.
- Auto-detects project root and requires working directory inside it on allowed drive.
- Checks launch path arguments for recognized output/config/download flags outside G: project root.
- Applies process-level TEMP/TMP/npm cache/npm logs/browser/tool cache redirection BEFORE child launch
  and validates all path-valued redirects inside the run directory.
- Monitors project size, G free space, external writes (all actual non-G drive roots plus shared roots),
  Remotion caches, descendant process tree, monitoring health and runtime thresholds.
- Terminates child process tree on hard-limit/violation/monitor error and kills recorded lingering
  descendants after target exit. Polling detection is NOT an OS-level filesystem hard quota.
- Records evidence under <worktree>/.storage-governance-runtime/runs/<runId>.
- Restores caller process environment in finally.

Guard exit codes:
  0    OK or COMPLETED_WITH_WARNING
  2    BLOCKED_HARD_LIMIT (preflight or runtime termination)
  3    BLOCKED_WARNING_HIGH_OCCUPANCY
  4    BLOCKED_FREE_SPACE
  5    INVALID_PATH / configuration error
  6    BLOCKED_CONCURRENT_RUN
  7    BLOCKED_BUDGET_MISSING / BLOCKED_BUDGET_INVALID / BLOCKED_SAFETY_MARGIN_INSUFFICIENT
  8    BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED
  20   VIOLATION_EXTERNAL_WRITE
  21   VIOLATION_REMOTION_CACHE
  22   MONITORING_ERROR
  23   BLOCKED_APPROVED_RUN_DIRECTORY_LIMIT (runtime run-directory cap from validated signed approval exceeded)
  24   TERMINATION_INCOMPLETE_CHILD_ALIVE (post-termination recheck found target/descendant still alive)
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
    [string]$TrustRootFile,
    [switch]$ControlledFixture,
    [string]$RunId,
    [string]$BudgetProfile = '',
    [string]$BudgetFile = '',
    $ExpectedAdditionalBytes = $null,
    $SafetyMarginBytes = $null,
    [switch]$HighOccupancy,
    $EstimatedFrames = $null,
    [long]$FrameBytes = -1,
    $EstimatedCacheBytes = $null,
    $EstimatedTempBytes = $null,
    $Width = $null,
    $Height = $null,
    $DurationSeconds = $null,
    $Fps = $null,
    [string]$Format = '',
    [string]$BudgetApprovalFile = '',
    [double]$MonitorIntervalSeconds = 1.0,
    [int]$TimeoutSeconds = 0,
    [string[]]$ExtraWatchRoots = @(),
    [string]$RemotionProject,
    [switch]$RecordBlocked,
    [switch]$IgnoreConcurrent,
    # Controlled-fixture-only negative-test fault injection: intentionally skip the
    # OS kill so a REAL surviving child tests post-termination recheck fail-closed.
    # Rejected in real context. Never used for approval/budget bypass.
    [switch]$ControlledFixtureTerminationFailureInjection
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

function Get-LiveProcessIds {
    param([int[]]$ProcessIds)
    $live = @()
    foreach ($pidValue in $ProcessIds) {
        if ($pidValue -le 0) { continue }
        $p = Get-Process -Id $pidValue -ErrorAction SilentlyContinue
        if ($null -ne $p) { $live += $pidValue }
    }
    return @($live)
}

function Stop-ChildProcessTree {
    param([Parameter(Mandatory)][System.Diagnostics.Process]$Process, [Parameter(Mandatory)][int]$ProcessId, [int[]]$ExtraProcessIds = @(), [switch]$SkipKillForFaultInjection)
    $sw = [Diagnostics.Stopwatch]::StartNew()
    if ($SkipKillForFaultInjection) {
        Start-Sleep -Milliseconds 100
        $sw.Stop()
        return [pscustomobject]@{
            duration_ms = [math]::Round($sw.Elapsed.TotalMilliseconds, 2)
            root_alive = ((Get-Process -Id $ProcessId -ErrorAction SilentlyContinue) -ne $null)
            extra_alive = @(Get-LiveProcessIds -ProcessIds $ExtraProcessIds)
            fault_injection_skip_kill = $true
        }
    }
    try { & taskkill.exe /PID $ProcessId /T /F 2>$null | Out-Null } catch { }
    foreach ($ep in $ExtraProcessIds) {
        if ($ep -gt 0 -and $ep -ne $ProcessId) { try { & taskkill.exe /PID $ep /T /F 2>$null | Out-Null } catch { } }
    }
    Start-Sleep -Milliseconds 200
    try { if (-not $Process.HasExited) { $Process.Kill($true) } } catch { }
    try { [void]$Process.WaitForExit(5000) } catch { }
    foreach ($ep in $ExtraProcessIds) {
        if ($ep -gt 0 -and $ep -ne $ProcessId) {
            try { $p = Get-Process -Id $ep -ErrorAction SilentlyContinue; if ($null -ne $p) { $p.Kill($true) } } catch { }
        }
    }
    Start-Sleep -Milliseconds 150
    $sw.Stop()
    return [pscustomobject]@{duration_ms = [math]::Round($sw.Elapsed.TotalMilliseconds, 2); root_alive = ((Get-Process -Id $ProcessId -ErrorAction SilentlyContinue) -ne $null); extra_alive = @(Get-LiveProcessIds -ProcessIds $ExtraProcessIds)}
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
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -TrustRootFile $TrustRootFile -ControlledFixture:$ControlledFixture
    if ($ControlledFixtureTerminationFailureInjection -and -not $ControlledFixture) {
        throw 'ControlledFixtureTerminationFailureInjection is only permitted with -ControlledFixture'
    }
    $wd = Get-NormalizedFullPath $WorkingDirectory
    $policy = $ctx.Policy
    foreach ($extra in $ExtraWatchRoots) {
        if ([string]::IsNullOrWhiteSpace($extra)) { continue }
        $extraFull = Get-NormalizedFullPath $extra
        if (Test-PathInside -Child $extraFull -Parent $ctx.ProjectRoot) {
            throw "ExtraWatchRoots must be external roots outside the fixture project root: $extraFull"
        }
        if (-not (Test-Path -LiteralPath $extraFull)) {
            throw "ExtraWatchRoots path does not exist: $extraFull"
        }
    }
    if ($RunId) {
        $runIdSafe = $RunId -replace '[^A-Za-z0-9._-]', '_'
    } else {
        $runIdSafe = "$(Get-Date).ToString('yyyyMMddTHHmmssfff')-guard-$PID"
    }

    # Startup path constraint check (recognized output/config/download flags).
    $launchPathSafety = $null
    if (Test-Path -LiteralPath $wd) {
        $launchPathSafety = Test-LaunchPathSafety -Context $ctx -WorkingDirectory $wd -Arguments $Arguments
        if (-not $launchPathSafety.ok) {
            $runResult = [ordered]@{
                schema = 'stage36.storage_governance.run.v2'
                run_id = $runIdSafe
                status = 'BLOCKED_BY_PATH_SAFETY'
                exit_code = 5
                guard_exit_code = 5
                command = $Command
                arguments = @($Arguments)
                operation = $Operation
                working_directory = $wd
                child_started = $false
                environment_modified = $false
                launch_path_safety = $launchPathSafety
                blockers = @($launchPathSafety.issues)
            }
            $guardExit = 5
            $stage = 'done'
        }
    }

    if ($stage -ne 'done') {
        $preflight = Invoke-StoragePreflight -Context $ctx -WorkingDirectory $wd -Operation $Operation -Command $Command -Arguments $Arguments -BudgetProfile $BudgetProfile -BudgetFile $BudgetFile -ExpectedAdditionalBytes $ExpectedAdditionalBytes -SafetyMarginBytes $SafetyMarginBytes -HighOccupancy:$HighOccupancy -EstimatedFrames $EstimatedFrames -FrameBytes $FrameBytes -EstimatedCacheBytes $EstimatedCacheBytes -EstimatedTempBytes $EstimatedTempBytes -Width $Width -Height $Height -DurationSeconds $DurationSeconds -Fps $Fps -Format $Format -BudgetApprovalFile $BudgetApprovalFile -RunId $runIdSafe -IgnoreConcurrent:$IgnoreConcurrent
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
            $runResult = [ordered]@{
                schema = 'stage36.storage_governance.run.v2'
                run_id = $runIdSafe
                status = if ([string]$preflight.decision -in @('BLOCKED_BUDGET_MISSING', 'BLOCKED_BUDGET_INVALID', 'BLOCKED_SAFETY_MARGIN_INSUFFICIENT', 'BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED')) { [string]$preflight.decision } else { 'BLOCKED_BY_PREFLIGHT' }
                exit_code = [int]$preflight.exit_code
                guard_exit_code = [int]$preflight.exit_code
                command = $Command
                arguments = @($Arguments)
                operation = $Operation
                working_directory = $wd
                blocked_evidence_path = $blockedPathRecord
                preflight = $preflight
                budget_decision = $preflight.budget_decision
                child_started = $false
                environment_modified = $false
                launch_path_safety = $launchPathSafety
            }
            $guardExit = [int]$preflight.exit_code
            $stage = 'done'
        } else {
            # Approved run-directory capacity comes ONLY from a validated signed
            # approval surfaced by preflight. There is no CLI parameter to override it.
            $approvedRunDirLimit = $null
            $approvedRunDirLimitSource = $null
            $approvedRunDirLimitApprovalId = $null
            $preApprovedRaw = Get-Prop $preflight 'approved_run_directory_limit_bytes' $null
            if ($null -ne $preApprovedRaw) {
                try { $approvedRunDirLimit = [int64]$preApprovedRaw } catch { throw 'preflight approved_run_directory_limit_bytes is not an integer' }
                $approvedRunDirLimitSource = [string](Get-Prop $preflight 'approved_run_directory_limit_source' '')
                $approvedRunDirLimitApprovalId = [string](Get-Prop $preflight 'approved_run_directory_limit_approval_id' '')
            }
            $policyRunDirLimit = [int64](Get-Prop (Get-Prop (Get-Prop $policy 'budget_policy' $null) 'approval_policy' $null) 'maximum_run_directory_bytes_limit' 0)
            $isHighPreflight = [bool](Get-Prop $preflight 'high_occupancy' $false)
            if ($isHighPreflight -or $null -ne $approvedRunDirLimit) {
                if ($null -eq $approvedRunDirLimit -or $approvedRunDirLimit -le 0) {
                    throw 'approved_run_directory_limit_missing_for_high_occupancy_or_approved_launch_fail_closed'
                }
                if ($policyRunDirLimit -le 0 -or $approvedRunDirLimit -gt $policyRunDirLimit) {
                    throw 'approved_run_directory_limit_exceeds_policy_or_policy_missing_fail_closed'
                }
                $preExpectedTotal = Get-Prop (Get-Prop $preflight 'expected' $null) 'expected_total_additional_bytes' $null
                if ($null -ne $preExpectedTotal -and $approvedRunDirLimit -lt [int64]$preExpectedTotal) {
                    throw 'approved_run_directory_limit_below_preflight_budget_expected_total_fail_closed'
                }
            }
            $stage = 'runtime'
            $runDir = Get-NormalizedFullPath (Join-Path $ctx.RunsRoot $runIdSafe)
            if (Test-Path -LiteralPath $runDir) { throw "Run directory already exists: $runDir" }
            if (-not (Test-PathInside -Child $runDir -Parent $ctx.ProjectRoot) -or -not (Test-AllowedDrive -Path $runDir -AllowedDrive $ctx.AllowedDrive)) {
                throw "Run directory escapes project root or allowed drive: $runDir"
            }
            $subdirs = [ordered]@{
                root = $runDir
                temp = Join-Path $runDir 'temp'
                npm_cache = Join-Path $runDir 'npm-cache'
                npm_logs = Join-Path $runDir 'npm-logs'
                tools_cache = Join-Path $runDir 'tools-cache'
                cache = Join-Path $runDir 'cache'
                browser_cache = Join-Path $runDir 'browser-cache'
                logs = Join-Path $runDir 'logs'
            }
            foreach ($d in $subdirs.Values) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
            Write-Utf8NoBom -Path (Join-Path $subdirs.npm_cache '.redirected-marker') -Text "npm_config_cache redirected into project run directory`n"
            Write-Utf8NoBom -Path (Join-Path $subdirs.npm_logs '.redirected-marker') -Text "npm_config_logs_dir redirected into project run directory`n"
            Write-Utf8NoBom -Path (Join-Path $subdirs.temp '.redirected-marker') -Text "TEMP/TMP redirected into project run directory`n"
            Write-Utf8NoBom -Path (Join-Path $subdirs.browser_cache '.redirected-marker') -Text "browser cache redirected into project run directory`n"
            Write-Utf8NoBom -Path (Join-Path $subdirs.cache '.redirected-marker') -Text "XDG/browser/tool cache redirected into project run directory`n"
            Write-Utf8NoBom -Path (Join-Path $subdirs.tools_cache '.redirected-marker') -Text "tool cache redirected into project run directory`n"

            $eventsPath = Join-Path $subdirs.logs 'events.jsonl'
            $stdoutPath = Join-Path $subdirs.logs 'stdout.log'
            $stderrPath = Join-Path $subdirs.logs 'stderr.log'
            Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'guard_initialized'; run_id = $runIdSafe; operation = $Operation; pid = $PID; budget_decision = $preflight.budget_decision})

            # Build process-level environment map BEFORE child launch.
            $envMap = [ordered]@{
                TEMP = $subdirs.temp
                TMP = $subdirs.temp
                TMPDIR = $subdirs.temp
                npm_config_cache = $subdirs.npm_cache
                npm_config_logs_dir = $subdirs.npm_logs
                npm_config_logs_max = [string]$policy.environment.npm_config.logs_max
                npm_config_fund = [string]$policy.environment.npm_config.fund
                npm_config_audit = [string]$policy.environment.npm_config.audit
                npm_config_update_notifier = [string]$policy.environment.npm_config.update_notifier
                NO_UPDATE_NOTIFIER = '1'
                npm_config_prefer_offline = [string]$policy.environment.npm_config.prefer_offline
                XDG_CACHE_HOME = $subdirs.cache
                PIP_CACHE_DIR = $subdirs.tools_cache
                PYTHONDONTWRITEBYTECODE = [string]$policy.environment.python_dont_write_bytecode
            }
            if ($policy.environment.PSObject.Properties.Name -contains 'extra_redirects') {
                foreach ($p in $policy.environment.extra_redirects.PSObject.Properties) {
                    $subKey = ([string]$p.Value) -replace '-', '_'
                    if ($subdirs.Contains($subKey)) { $envMap[$p.Name] = $subdirs[$subKey] }
                    else { $envMap[$p.Name] = Join-Path $runDir ([string]$p.Value) }
                }
            }
            if ($policy.environment.PSObject.Properties.Name -contains 'skip_download_env') {
                foreach ($p in $policy.environment.skip_download_env.PSObject.Properties) { $envMap[$p.Name] = [string]$p.Value }
            }
            $envValidation = Test-EnvironmentRedirectMapInsideRun -EnvMap $envMap -RunDirectory $runDir -AllowedDrive $ctx.AllowedDrive
            if (-not $envValidation.ok) {
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'environment_validation_failed'; validation = $envValidation})
                $runResult = [ordered]@{
                    schema = 'stage36.storage_governance.run.v2'
                    run_id = $runIdSafe
                    status = 'BLOCKED_ENV_VALIDATION'
                    exit_code = 5
                    guard_exit_code = 5
                    command = $Command
                    arguments = @($Arguments)
                    operation = $Operation
                    working_directory = $wd
                    run_directory = $runDir
                    child_started = $false
                    environment_modified = $false
                    environment_validation = $envValidation
                    preflight = $preflight
                    budget_decision = $preflight.budget_decision
                }
                Write-JsonFile -Path (Join-Path $runDir 'run.json') -Object $runResult
                $guardExit = 5
                $stage = 'done'
            } else {
                foreach ($k in $envMap.Keys) { [Environment]::SetEnvironmentVariable($k, [string]$envMap[$k], 'Process') }
                $envApplied = $true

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
                    browser_cache_dir = $subdirs.browser_cache
                    puppeteer_cache_dir = $envMap['PUPPETEER_CACHE_DIR']
                    skip_download_env = if ($policy.environment.PSObject.Properties.Name -contains 'skip_download_env') { $policy.environment.skip_download_env } else { $null }
                }
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'env_applied'; env = $envMap; original = $originalEnv; validation = $envValidation})
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'child_launching'; launch = $launchInfo; budget_profile = $preflight.budget_decision.budget_profile})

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
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'child_started'; child_pid = $childPid; executable = $exe; budget_policy_version = $preflight.budget_policy_version})

                $timeout = if ($TimeoutSeconds -gt 0) { $TimeoutSeconds } elseif ($policy.runtime.PSObject.Properties.Name -contains 'default_timeout_seconds') { [int]$policy.runtime.default_timeout_seconds } else { 600 }
                if ($timeout -le 0) { $timeout = 600 }
                $minIntervalSec = if ($policy.runtime.PSObject.Properties.Name -contains 'min_monitor_interval_ms') { [double]$policy.runtime.min_monitor_interval_ms / 1000.0 } else { 0.2 }
                $effectiveIntervalSec = [math]::Max($minIntervalSec, [double]$MonitorIntervalSeconds)
                $intervalMs = [int]($effectiveIntervalSec * 1000)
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
                $unattributedSamples = New-Object System.Collections.Generic.List[object]
                $unattributedSeen = @{}
                $monitoringErrors = New-Object System.Collections.Generic.List[object]
                $monitoringErrorSeen = @{}
                $coverageGapSeen = @{}
                $coverageGapSamples = New-Object System.Collections.Generic.List[object]
                $seenViolationKeys = @{}
                $knownDescendants = @{}
                $terminationReason = $null
                $warningLogged = $false
                $tickCount = 0
                $tickDurations = New-Object System.Collections.Generic.List[double]
                $tickDurationMax = 0.0
                $tickDurationTotal = 0.0
                $rootAtTerminationDetection = $null
                $terminationRecord = $null
                $lingeringInfo = $null
                $lastRootBytes = [int64]$rootStart.bytes
                $lastWtBytes = [int64]$wtStart.bytes
                $lastFreeBytes = [int64]$freeStart
                $lastRunDirBytes = [int64]0
                $lastRunDirBytesBeforeTick = [int64]0
                $runDirBytesBeforeApprovedLimit = $null
                $runDirBytesAtDetection = $null
                $approvedLimitAtDetection = $null
                $terminationDetectedAtUtc = $null
                $terminationStartedAtUtc = $null
                $terminationCompletedAtUtc = $null
                $approvedLimitMonitoringError = $null
                $runDirStrictErrors = New-Object System.Collections.Generic.List[object]

                $addExternalViolations = {
                    param($items, [int]$tickNum)
                    foreach ($v in $items) {
                        $key = ($v.path.ToString().ToLowerInvariant() + '|' + $v.reason)
                        if (-not $seenViolationKeys.ContainsKey($key)) {
                            $seenViolationKeys[$key] = $true
                            $procSnap = @(Get-DescendantProcessTable -RootPid $childPid -KnownPids @($knownDescendants.Keys))
                            $externalViolations.Add([pscustomobject]@{
                                descriptor_id = $v.descriptor_id
                                descriptor_kind = $v.descriptor_kind
                                path = $v.path
                                bytes = $v.bytes
                                mtime_utc = $v.mtime_utc
                                reason = $v.reason
                                strict = $v.strict
                                simulated = $v.simulated
                                observed_at_utc = Get-UtcNowString
                                tick = $tickNum
                                process_tree_snapshot = $procSnap
                                disposition = 'terminate_process_tree_on_detection'
                                auto_deleted = $false
                            })
                        }
                    }
                }
                $addCacheViolations = {
                    param($items)
                    foreach ($v in $items) {
                        $key = ($v.path.ToString().ToLowerInvariant() + '|' + $v.reason)
                        if (-not $seenViolationKeys.ContainsKey($key)) {
                            $seenViolationKeys[$key] = $true
                            $cacheViolations.Add($v)
                        }
                    }
                }
                $trackProcessTree = {
                    $desc = @(Get-DescendantProcessTable -RootPid $childPid -KnownPids @($knownDescendants.Keys))
                    foreach ($dp in $desc) {
                        if ([int]$dp.pid -le 0 -or [int]$dp.pid -eq $childPid) { continue }
                        if (-not $knownDescendants.ContainsKey([int]$dp.pid)) { $knownDescendants[[int]$dp.pid] = $dp }
                    }
                    return @($knownDescendants.Values)
                }
                $recordExternalResult = {
                    param($extResult)
                    foreach ($v in $extResult.violations) {
                        & $addExternalViolations @($v) $tickCount
                    }
                    foreach ($u in $extResult.unattributed_observations) {
                        $uk = ($u.path.ToString().ToLowerInvariant() + '|' + [string]$u.bytes + '|' + [string]$u.mtime_utc)
                        if (-not $unattributedSeen.ContainsKey($uk)) {
                            $unattributedSeen[$uk] = $true
                            if ($unattributedSamples.Count -lt 200) {
                                $unattributedSamples.Add([pscustomobject]@{descriptor_id = $u.descriptor_id; descriptor_kind = $u.descriptor_kind; path = $u.path; bytes = $u.bytes; mtime_utc = $u.mtime_utc; classification = $u.classification; reason = $u.reason; auto_deleted = $false})
                            }
                        }
                    }
                    foreach ($me in $extResult.monitoring_errors) {
                        $mk = ($me.descriptor_id + '|' + $me.reason + '|' + $me.path + '|' + $me.error)
                        if (-not $monitoringErrorSeen.ContainsKey($mk)) {
                            $monitoringErrorSeen[$mk] = $true
                            $monitoringErrors.Add($me)
                        }
                    }
                    foreach ($cg in $extResult.coverage_gaps) {
                        $ck = ($cg.descriptor_id + '|' + $cg.path + '|' + $cg.error)
                        if (-not $coverageGapSeen.ContainsKey($ck) -and $coverageGapSamples.Count -lt 30) {
                            $coverageGapSeen[$ck] = $true
                            $coverageGapSamples.Add($cg)
                        }
                    }
                }

                # Immediate process-tree snapshot after child start (for very short parents).
                & $trackProcessTree | Out-Null

                while ($true) {
                    $childProcess.Refresh()
                    $childHasExited = $childProcess.HasExited
                    if ($childHasExited) { break }
                    Start-Sleep -Milliseconds $intervalMs
                    $childProcess.Refresh()
                    $childHasExited = $childProcess.HasExited
                    if ($childHasExited) { break }
                    $tickCount++
                    $tickSw = [Diagnostics.Stopwatch]::StartNew()
                    $nowRoot = Measure-Tree -Path $ctx.ProjectRoot
                    $nowWt = if ($ctx.WorktreeRoot.Equals($ctx.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $nowRoot } else { Measure-Tree -Path $ctx.WorktreeRoot }
                    $nowFree = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive
                    $runStrict = Measure-TreeStrict -Path $runDir
                    $lastRunDirBytesBeforeTick = $lastRunDirBytes
                    if (-not $runStrict.ok) {
                        $approvedLimitMonitoringError = [string]$runStrict.error
                        $runDirStrictErrors.Add([pscustomobject]@{tick = $tickCount; observed_at_utc = Get-UtcNowString; error = [string]$runStrict.error; approved_run_directory_limit_bytes = $approvedRunDirLimit})
                        $meKey = 'run_directory_monitor|' + [string]$runStrict.error
                        if (-not $monitoringErrorSeen.ContainsKey($meKey)) {
                            $monitoringErrorSeen[$meKey] = $true
                            $monitoringErrors.Add([pscustomobject]@{descriptor_id = 'approved_run_directory_monitor'; descriptor_kind = 'run_directory_strict'; path = $runDir; reason = 'run_directory_strict_measure_failed'; error = [string]$runStrict.error})
                        }
                        $nowRun = [pscustomobject]@{exists = [bool]$runStrict.exists; bytes = [int64]$lastRunDirBytes; files = 0; directories = 0}
                    } else {
                        $nowRun = [pscustomobject]@{exists = [bool]$runStrict.exists; bytes = [int64]$runStrict.bytes; files = [int]$runStrict.files; directories = [int]$runStrict.directories}
                        $lastRunDirBytes = [int64]$runStrict.bytes
                    }
                    $lastRootBytes = [int64]$nowRoot.bytes
                    $lastWtBytes = [int64]$nowWt.bytes
                    $lastFreeBytes = [int64]$nowFree
                    if ([int64]$nowRoot.bytes -gt [int64]$peaks.project_root_bytes) { $peaks.project_root_bytes = [int64]$nowRoot.bytes }
                    if ([int64]$nowWt.bytes -gt [int64]$peaks.worktree_bytes) { $peaks.worktree_bytes = [int64]$nowWt.bytes }
                    if ([int64]$nowFree -lt [int64]$peaks.g_free_min_bytes) { $peaks.g_free_min_bytes = [int64]$nowFree }
                    if ([int64]$nowRun.bytes -gt [int64]$peaks.run_dir_bytes) { $peaks.run_dir_bytes = [int64]$nowRun.bytes }

                    $descNow = @(& $trackProcessTree)
                    $extDetailed = Compare-ExternalSnapshotDetailed -Spec $spec -Baseline $externalBaseline -TickNumber $tickCount
                    & $recordExternalResult $extDetailed
                    $remotionNow = @(Get-RemotionCacheWatchPaths -Context $ctx -RemotionProject $RemotionProject)
                    $cacheNowViol = @(Test-RemotionCacheGrowth -BaselineStates $remotionBaselineStates -CurrentStates $remotionNow)
                    & $addCacheViolations $cacheNowViol

                    $tickSw.Stop()
                    $tickMs = [math]::Round($tickSw.Elapsed.TotalMilliseconds, 2)
                    $tickDurations.Add($tickMs)
                    $tickDurationTotal += $tickMs
                    if ($tickMs -gt $tickDurationMax) { $tickDurationMax = $tickMs }

                    Write-JsonLine -Path $eventsPath -Object ([ordered]@{
                        ts_utc = Get-UtcNowString
                        type = 'tick'
                        tick = $tickCount
                        tick_duration_ms = $tickMs
                        project_root_bytes = [int64]$nowRoot.bytes
                        worktree_bytes = [int64]$nowWt.bytes
                        g_free_bytes = [int64]$nowFree
                        run_dir_bytes = [int64]$nowRun.bytes
                        run_dir_strict_measure_ok = [bool]$runStrict.ok
                        run_dir_strict_measure_error = [string]$runStrict.error
                        approved_run_directory_limit_bytes = $approvedRunDirLimit
                        approved_run_directory_limit_exceeded = ($null -ne $approvedRunDirLimit -and $runStrict.ok -and [int64]$nowRun.bytes -ge [int64]$approvedRunDirLimit)
                        descendants_tracked = $descNow.Count
                        external_violation_count = $externalViolations.Count
                        cache_violation_count = $cacheViolations.Count
                        unattributed_observations_unique = $unattributedSeen.Count
                        monitoring_error_count = $monitoringErrors.Count
                    })

                    if ($monitoringErrors.Count -gt 0) {
                        $terminationReason = 'MONITORING_ERROR'
                        $terminationDetectedAtUtc = Get-UtcNowString
                        $rootAtTerminationDetection = [int64]$nowRoot.bytes
                        $approvedLimitAtDetection = $approvedRunDirLimit
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; monitoring_errors = $monitoringErrors.ToArray(); approved_run_directory_limit_bytes = $approvedRunDirLimit; run_dir_strict_measure_error = [string]$runStrict.error})
                        break
                    }
                    if ($null -ne $approvedRunDirLimit -and $runStrict.ok -and [int64]$nowRun.bytes -ge [int64]$approvedRunDirLimit) {
                        $terminationReason = 'APPROVED_RUN_DIRECTORY_LIMIT'
                        $terminationDetectedAtUtc = Get-UtcNowString
                        $rootAtTerminationDetection = [int64]$nowRoot.bytes
                        $approvedLimitAtDetection = $approvedRunDirLimit
                        $runDirBytesAtDetection = [int64]$nowRun.bytes
                        $runDirBytesBeforeApprovedLimit = [int64]$lastRunDirBytesBeforeTick
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{
                            ts_utc = (Get-UtcNowString)
                            type = 'termination_requested'
                            reason = $terminationReason
                            approved_maximum_run_directory_bytes = $approvedRunDirLimit
                            approved_limit_source = $approvedRunDirLimitSource
                            approval_id = $approvedRunDirLimitApprovalId
                            run_dir_bytes_at_detection = $runDirBytesAtDetection
                            run_dir_bytes_before_tick = $runDirBytesBeforeApprovedLimit
                            tick = $tickCount
                            child_pid = $childPid
                            descendants_tracked = $descNow.Count
                        })
                        break
                    }
                    if ($cacheViolations.Count -gt 0) {
                        $terminationReason = 'CACHE_VIOLATION'
                        $rootAtTerminationDetection = [int64]$nowRoot.bytes
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; violations = $cacheViolations.ToArray()})
                        break
                    }
                    if ($externalViolations.Count -gt 0) {
                        $terminationReason = 'EXTERNAL_WRITE'
                        $rootAtTerminationDetection = [int64]$nowRoot.bytes
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; violations = $externalViolations.ToArray()})
                        break
                    }
                    $hard = [int64]$policy.budgets.project_root_hard_limit_bytes
                    $wtHard = [int64]$policy.budgets.worktree_peak_hard_limit_bytes
                    $warning = [int64]$policy.budgets.project_root_warning_bytes
                    if ([int64]$nowRoot.bytes -ge $hard -or [int64]$nowWt.bytes -ge $wtHard) {
                        $terminationReason = 'HARD_LIMIT'
                        $rootAtTerminationDetection = [int64]$nowRoot.bytes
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
                        $budgetDecisionForWarning = $preflight.budget_decision
                        $approvalRecordForWarning = $null
                        if ($budgetDecisionForWarning -is [System.Collections.IDictionary]) {
                            if ($budgetDecisionForWarning.Contains('approval')) { $approvalRecordForWarning = $budgetDecisionForWarning['approval'] }
                        } else {
                            $approvalRecordForWarning = Get-Prop $budgetDecisionForWarning 'approval' $null
                        }
                        $approvalValidRaw = $false
                        if ($null -ne $approvalRecordForWarning) {
                            if ($approvalRecordForWarning -is [System.Collections.IDictionary]) {
                                if ($approvalRecordForWarning.Contains('valid')) { $approvalValidRaw = [bool]$approvalRecordForWarning['valid'] }
                            } else {
                                $approvalValidRaw = [bool](Get-Prop $approvalRecordForWarning 'valid' $false)
                            }
                        }
                        $approvalValidForWarning = ([string]$preflight.decision -eq 'WARNING_ALLOWED' -and $approvalValidRaw)
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'warning_approval_check'; preflight_decision = [string]$preflight.decision; high_occupancy = [bool]$preflight.high_occupancy; approval_present = ($null -ne $approvalRecordForWarning); approval_valid = $approvalValidRaw; approval_valid_for_warning = $approvalValidForWarning})
                        if ([bool]$preflight.high_occupancy -and -not $approvalValidForWarning) {
                            $terminationReason = 'WARNING_HIGH_OCCUPANCY'
                            $rootAtTerminationDetection = [int64]$nowRoot.bytes
                            Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; project_root_bytes = [int64]$nowRoot.bytes; warning_bytes = $warning})
                            break
                        }
                    }
                    if ([DateTime]::UtcNow -ge $deadline) {
                        $terminationReason = 'TIMEOUT'
                        if ($null -eq $terminationDetectedAtUtc) { $terminationDetectedAtUtc = Get-UtcNowString }
                        if ($null -eq $rootAtTerminationDetection) { $rootAtTerminationDetection = [int64]$nowRoot.bytes }
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; timeout_seconds = $timeout})
                        break
                    }
                }

                # Post-exit check for fast children that exceeded the signed run-directory
                # cap before the first polling tick (or where the run-dir read now fails).
                $runDirPostLoopStrict = Measure-TreeStrict -Path $runDir
                if (-not $terminationReason -and $null -ne $approvedRunDirLimit) {
                    if (-not $runDirPostLoopStrict.ok) {
                        $terminationReason = 'MONITORING_ERROR'
                        $terminationDetectedAtUtc = Get-UtcNowString
                        $approvedLimitAtDetection = $approvedRunDirLimit
                        $approvedLimitMonitoringError = [string]$runDirPostLoopStrict.error
                        $rootAtTerminationDetection = [int64](Measure-Tree -Path $ctx.ProjectRoot).bytes
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; phase = 'post_loop_run_directory_recheck'; approved_run_directory_limit_bytes = $approvedRunDirLimit; run_dir_strict_measure_error = [string]$runDirPostLoopStrict.error})
                    } elseif ([int64]$runDirPostLoopStrict.bytes -ge [int64]$approvedRunDirLimit) {
                        $terminationReason = 'APPROVED_RUN_DIRECTORY_LIMIT'
                        $terminationDetectedAtUtc = Get-UtcNowString
                        $approvedLimitAtDetection = $approvedRunDirLimit
                        $runDirBytesAtDetection = [int64]$runDirPostLoopStrict.bytes
                        $runDirBytesBeforeApprovedLimit = [int64]$lastRunDirBytes
                        $rootAtTerminationDetection = [int64](Measure-Tree -Path $ctx.ProjectRoot).bytes
                        Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'termination_requested'; reason = $terminationReason; phase = 'post_loop_child_already_exited'; approved_maximum_run_directory_bytes = $approvedRunDirLimit; approved_limit_source = $approvedRunDirLimitSource; approval_id = $approvedRunDirLimitApprovalId; run_dir_bytes_at_detection = $runDirBytesAtDetection; run_dir_bytes_before_tick = $runDirBytesBeforeApprovedLimit})
                    }
                }

                if ($terminationReason) {
                    if ($null -eq $terminationDetectedAtUtc) { $terminationDetectedAtUtc = Get-UtcNowString }
                    $descAtTermination = @(Get-DescendantProcessTable -RootPid $childPid -KnownPids @($knownDescendants.Keys))
                    foreach ($dp in $descAtTermination) {
                        if ([int]$dp.pid -gt 0 -and [int]$dp.pid -ne $childPid -and -not $knownDescendants.ContainsKey([int]$dp.pid)) { $knownDescendants[[int]$dp.pid] = $dp }
                    }
                    $extraPids = @(@($knownDescendants.Keys | ForEach-Object { [int]$_ }) + @($descAtTermination | ForEach-Object { [int]$_.pid }) | Where-Object { $_ -gt 0 -and $_ -ne $childPid } | Select-Object -Unique)
                    $terminationStartedAtUtc = Get-UtcNowString
                    $stopRes = Stop-ChildProcessTree -Process $childProcess -ProcessId $childPid -ExtraProcessIds $extraPids -SkipKillForFaultInjection:$ControlledFixtureTerminationFailureInjection
                    $allTargetPids = @(@($childPid) + @($extraPids) | Select-Object -Unique)
                    $remainingPids = @(Get-LiveProcessIds -ProcessIds $allTargetPids)
                    $recheckAttempts = 1
                    $recheckSw = [Diagnostics.Stopwatch]::StartNew()
                    $recheckDeadline = [DateTime]::UtcNow.AddSeconds(2)
                    while ($remainingPids.Count -gt 0 -and [DateTime]::UtcNow -lt $recheckDeadline) {
                        Start-Sleep -Milliseconds 100
                        $remainingPids = @(Get-LiveProcessIds -ProcessIds $allTargetPids)
                        $recheckAttempts++
                    }
                    $recheckSw.Stop()
                    $terminationCompletedAtUtc = Get-UtcNowString
                    $rootAfterTermination = Measure-Tree -Path $ctx.ProjectRoot
                    $freeAfterTermination = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive
                    $runDirAfterStrict = Measure-TreeStrict -Path $runDir
                    $runDirBytesAfterTermination = if ($runDirAfterStrict.ok) { [int64]$runDirAfterStrict.bytes } else { $null }
                    if ($null -eq $runDirBytesAtDetection -and $runDirAfterStrict.ok -and $terminationReason -eq 'APPROVED_RUN_DIRECTORY_LIMIT') { $runDirBytesAtDetection = $runDirBytesAfterTermination }
                    $hardLimit = [int64]$policy.budgets.project_root_hard_limit_bytes
                    $overAtDetection = if ($terminationReason -eq 'HARD_LIMIT' -and $null -ne $rootAtTerminationDetection) { [math]::Max([int64]0, [int64]$rootAtTerminationDetection - $hardLimit) } else { [int64]0 }
                    $addDuringTermination = if ($null -ne $rootAtTerminationDetection) { [int64]$rootAfterTermination.bytes - [int64]$rootAtTerminationDetection } else { [int64]0 }
                    $allTargetsTerminated = ($remainingPids.Count -eq 0)
                    $terminationRecord = [ordered]@{
                        reason = $terminationReason
                        approved_limit_enforced = ($null -ne $approvedLimitAtDetection)
                        approved_maximum_run_directory_bytes = $approvedLimitAtDetection
                        approved_limit_source = $approvedRunDirLimitSource
                        approval_id = $approvedRunDirLimitApprovalId
                        run_dir_bytes_before_limit = $runDirBytesBeforeApprovedLimit
                        run_dir_bytes_at_detection = $runDirBytesAtDetection
                        run_dir_bytes_after_termination = $runDirBytesAfterTermination
                        run_dir_strict_measure_after_termination_ok = [bool]$runDirAfterStrict.ok
                        run_dir_strict_measure_after_termination_error = [string]$runDirAfterStrict.error
                        run_directory_monitoring_error = $approvedLimitMonitoringError
                        detected_at_utc = $terminationDetectedAtUtc
                        termination_started_at_utc = $terminationStartedAtUtc
                        terminated_at_utc = $terminationCompletedAtUtc
                        child_pid = $childPid
                        descendant_pids_targeted = $extraPids
                        termination_duration_ms = $stopRes.duration_ms
                        process_tree_recheck_performed = $true
                        process_tree_recheck_attempts = $recheckAttempts
                        process_tree_recheck_duration_ms = [math]::Round($recheckSw.Elapsed.TotalMilliseconds, 2)
                        child_root_alive_after_kill = $stopRes.root_alive
                        descendants_alive_after_kill = $stopRes.extra_alive
                        process_ids_alive_after_termination = $remainingPids
                        all_target_processes_terminated = $allTargetsTerminated
                        root_bytes_at_detection = $rootAtTerminationDetection
                        root_bytes_after_termination = [int64]$rootAfterTermination.bytes
                        hard_limit_bytes = $hardLimit
                        overshoot_bytes_at_detection = $overAtDetection
                        additional_bytes_written_during_termination_window = $addDuringTermination
                        g_free_bytes_after_termination = [int64]$freeAfterTermination
                        final_status = $null
                        fault_injection_used = [bool]$ControlledFixtureTerminationFailureInjection
                        disposition = if ($allTargetsTerminated) { 'terminated_process_tree_and_recorded_evidence' } else { 'termination_incomplete_survivors_detected_fail_closed' }
                        external_files_auto_deleted = $false
                    }
                    Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'child_terminated'; reason = $terminationReason; child_pid = $childPid; termination = $terminationRecord})
                }

                try { $childProcess.Refresh() } catch { }
                try { [void]$childProcess.WaitForExit(5000) } catch { }

                # Track and terminate lingering descendants after target exit (detached children).
                $descAfterExit = @(Get-DescendantProcessTable -RootPid $childPid -KnownPids @($knownDescendants.Keys))
                $lingeringAll = @()
                foreach ($dp in $descAfterExit) {
                    if ([int]$dp.pid -le 0 -or [int]$dp.pid -eq $childPid) { continue }
                    if ($null -ne (Get-Process -Id ([int]$dp.pid) -ErrorAction SilentlyContinue)) { $lingeringAll += $dp }
                }
                # Also catch known PID records that are still alive but not in current table snapshot.
                foreach ($kp in @($knownDescendants.Keys)) {
                    if (@($lingeringAll | Where-Object { [int]$_.pid -eq [int]$kp }).Count -eq 0 -and $null -ne (Get-Process -Id ([int]$kp) -ErrorAction SilentlyContinue)) {
                        $lingeringAll += $knownDescendants[[int]$kp]
                    }
                }
                if ($lingeringAll.Count -gt 0) {
                    $beforeKill = @($lingeringAll | ForEach-Object { [ordered]@{pid = [int]$_.pid; parent_pid = [int]$_.parent_pid; name = $_.name; command_line = $_.command_line} })
                    Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'lingering_children_detected'; count = $lingeringAll.Count; processes = $beforeKill})
                    $lsw = [Diagnostics.Stopwatch]::StartNew()
                    foreach ($lp in $lingeringAll) {
                        try { & taskkill.exe /PID ([int]$lp.pid) /T /F 2>$null | Out-Null } catch { }
                        try { $pp = Get-Process -Id ([int]$lp.pid) -ErrorAction SilentlyContinue; if ($null -ne $pp) { $pp.Kill($true) } } catch { }
                    }
                    Start-Sleep -Milliseconds 250
                    $lsw.Stop()
                    $afterKillPids = @(Get-LiveProcessIds -ProcessIds @($lingeringAll | ForEach-Object { [int]$_.pid }))
                    $lingeringInfo = [ordered]@{
                        detected = $true
                        count = $lingeringAll.Count
                        processes_before_kill = $beforeKill
                        termination_duration_ms = [math]::Round($lsw.Elapsed.TotalMilliseconds, 2)
                        alive_after_kill = $afterKillPids
                        all_terminated = ($afterKillPids.Count -eq 0)
                        disposition = if ($afterKillPids.Count -eq 0) { 'lingering_descendants_terminated_after_target_exit' } else { 'lingering_descendants_survived_after_kill' }
                    }
                    $warnings.Add("lingering_descendant_processes_found_and_terminated: count=$($lingeringAll.Count) survivors_after_kill=$($afterKillPids.Count)")
                    Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'lingering_children_terminated'; info = $lingeringInfo})
                } else {
                    $lingeringInfo = [ordered]@{detected = $false; count = 0; all_terminated = $true}
                }

                $childExited = $false
                $childExitCode = $null
                try {
                    $childExited = $childProcess.HasExited
                    if ($childExited) { $childExitCode = [int]$childProcess.ExitCode }
                } catch { }

                # Final external scan (all descriptors) after child/descendants exit.
                $finalExtDetailed = Compare-ExternalSnapshotDetailed -Spec $spec -Baseline $externalBaseline -ScanAll
                & $recordExternalResult $finalExtDetailed
                $finalRemotionNow = @(Get-RemotionCacheWatchPaths -Context $ctx -RemotionProject $RemotionProject)
                $finalCacheViol = @(Test-RemotionCacheGrowth -BaselineStates $remotionBaselineStates -CurrentStates $finalRemotionNow)
                & $addCacheViolations $finalCacheViol
                if (-not $terminationReason) {
                    if ($monitoringErrors.Count -gt 0) { $terminationReason = 'MONITORING_ERROR' }
                    elseif ($cacheViolations.Count -gt 0) { $terminationReason = 'CACHE_VIOLATION' }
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

                $cleanup = @()
                foreach ($d in @($subdirs.temp, $subdirs.tools_cache, $subdirs.cache, $subdirs.browser_cache)) {
                    $cleanup += Remove-DirContentsSafely -Path $d -RunDirectory $runDir
                }
                $npCacheCacache = Join-Path $subdirs.npm_cache '_cacache'
                if (Test-Path -LiteralPath $npCacheCacache) {
                    $cleanup += Remove-DirContentsSafely -Path $npCacheCacache -RunDirectory $runDir
                }
                $rootEnd = Measure-Tree -Path $ctx.ProjectRoot
                $wtEnd = if ($ctx.WorktreeRoot.Equals($ctx.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $rootEnd } else { Measure-Tree -Path $ctx.WorktreeRoot }
                $freeEnd = Get-FreeSpaceBytes -DriveOrRoot $ctx.AllowedDrive
                $cacheEnd = Get-CacheSnapshot -Context $ctx -OriginalEnv $originalEnv -RunDirectory $runDir
                $newFiles = Get-NewFilesSince -Root $ctx.ProjectRoot -SinceUtc $startUtc -ExcludePrefix $ctx.RuntimeRoot
                $runDirFinalStrict = Measure-TreeStrict -Path $runDir

                $status = 'OK'
                $finalExit = 0
                if ($terminationReason -eq 'TIMEOUT') { $status = 'TIMEOUT'; $finalExit = 124 }
                elseif ($terminationReason -eq 'HARD_LIMIT') { $status = 'BLOCKED_HARD_LIMIT'; $finalExit = 2 }
                elseif ($terminationReason -eq 'WARNING_HIGH_OCCUPANCY') { $status = 'BLOCKED_WARNING_HIGH_OCCUPANCY'; $finalExit = 3 }
                elseif ($terminationReason -eq 'APPROVED_RUN_DIRECTORY_LIMIT') { $status = 'BLOCKED_APPROVED_RUN_DIRECTORY_LIMIT'; $finalExit = 23 }
                elseif ($terminationReason -eq 'EXTERNAL_WRITE') { $status = 'VIOLATION_EXTERNAL_WRITE'; $finalExit = 20 }
                elseif ($terminationReason -eq 'CACHE_VIOLATION') { $status = 'VIOLATION_REMOTION_CACHE'; $finalExit = 21 }
                elseif ($terminationReason -eq 'MONITORING_ERROR') { $status = 'MONITORING_ERROR'; $finalExit = 22 }
                elseif ($null -ne $childExitCode -and $childExitCode -ne 0) { $status = 'CHILD_NONZERO'; $finalExit = [int]$childExitCode }
                elseif ($warnings.Count -gt 0) { $status = 'COMPLETED_WITH_WARNING'; $finalExit = 0 }
                if (-not $runDirFinalStrict.ok) { $status = 'MONITORING_ERROR'; $finalExit = 22 }
                $lingeringAllTerminated = $true
                if ($lingeringInfo) {
                    if ($lingeringInfo -is [System.Collections.IDictionary]) {
                        if ($lingeringInfo.Contains('all_terminated')) { $lingeringAllTerminated = [bool]$lingeringInfo['all_terminated'] }
                    } else {
                        $lingeringAllTerminated = [bool](Get-Prop $lingeringInfo 'all_terminated' $true)
                    }
                }
                $terminationComplete = $true
                if ($terminationRecord -and -not [bool]$terminationRecord['all_target_processes_terminated']) { $terminationComplete = $false }
                if (-not $lingeringAllTerminated) { $terminationComplete = $false }
                if (-not $terminationComplete) { $status = 'TERMINATION_INCOMPLETE_CHILD_ALIVE'; $finalExit = 24 }
                if ($terminationRecord) { $terminationRecord['final_status'] = $status }
                $guardExit = $finalExit

                $avgTickMs = if ($tickCount -gt 0) { [math]::Round(($tickDurationTotal / $tickCount), 2) } else { 0.0 }
                $effectiveTickMs = [math]::Round($effectiveIntervalSec * 1000.0, 2)
                $terminationMs = if ($terminationRecord) { [double]$terminationRecord.termination_duration_ms } else { 0.0 }
                $lingeringMs = if ($lingeringInfo -and (($lingeringInfo -is [System.Collections.IDictionary] -and $lingeringInfo.Contains('termination_duration_ms')) -or ($lingeringInfo.PSObject.Properties.Name -contains 'termination_duration_ms'))) { [double]$lingeringInfo['termination_duration_ms'] } else { 0.0 }
                $maxDetectionLatencySec = [math]::Round(($effectiveTickMs + $tickDurationMax + $terminationMs + $lingeringMs) / 1000.0, 3)
                $monitorSchedule = @($spec.descriptors | ForEach-Object { [ordered]@{id = $_.id; kind = $_.kind; path = $_.path; depth = $_.depth; strict = $_.strict; simulated = $_.simulated; poll_every_n_ticks = $_.poll_every_n_ticks; effective_interval_seconds = [math]::Round(($effectiveIntervalSec * $_.poll_every_n_ticks), 3); terms = @($_.terms)} })

                $runResult = [ordered]@{
                    schema = 'stage36.storage_governance.run.v2'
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
                    policy_version = [string]$policy.policy_version
                    budget_policy_version = [string]$preflight.budget_policy_version
                    controlled_fixture = [bool]$ctx.ControlledFixture
                    approved_run_directory_limit_bytes = $approvedRunDirLimit
                    approved_run_directory_limit_source = $approvedRunDirLimitSource
                    approved_run_directory_limit_approval_id = $approvedRunDirLimitApprovalId
                    run_directory_limit_enforcement = [ordered]@{
                        approved_limit_bytes = $approvedRunDirLimit
                        approved_limit_source = $approvedRunDirLimitSource
                        approval_id = $approvedRunDirLimitApprovalId
                        enforcement_enabled = ($null -ne $approvedRunDirLimit)
                        monitoring_method = 'Measure-TreeStrict every polling tick plus post-exit strict recheck'
                        detection_rule = 'run_dir_bytes >= approved_limit_bytes'
                        detection_error_behavior = 'strict_read_failure_is_monitoring_error_fail_closed'
                        run_dir_bytes_before_limit = $runDirBytesBeforeApprovedLimit
                        run_dir_bytes_at_detection = $runDirBytesAtDetection
                        run_dir_bytes_after_termination = if ($terminationRecord) { $terminationRecord['run_dir_bytes_after_termination'] } else { $null }
                        termination_reason = $terminationReason
                        termination_detected_at_utc = $terminationDetectedAtUtc
                        termination_started_at_utc = $terminationStartedAtUtc
                        terminated_at_utc = $terminationCompletedAtUtc
                        termination_record = $terminationRecord
                        post_termination_recheck_performed = if ($terminationRecord) { [bool]$terminationRecord['process_tree_recheck_performed'] } else { $false }
                        final_status = $status
                        final_run_dir_bytes = if ($runDirFinalStrict.ok) { [int64]$runDirFinalStrict.bytes } else { $null }
                        final_run_dir_strict_measure_ok = [bool]$runDirFinalStrict.ok
                        final_run_dir_strict_measure_error = [string]$runDirFinalStrict.error
                        controlled_fixture_termination_failure_injection = [bool]$ControlledFixtureTerminationFailureInjection
                    }
                    run_directory = $runDir
                    events_path = $eventsPath
                    stdout_path = $stdoutPath
                    stderr_path = $stderrPath
                    started_utc = ConvertTo-UtcString $startUtc
                    ended_utc = Get-UtcNowString
                    timeout_seconds = $timeout
                    monitor_interval_seconds = $effectiveIntervalSec
                    monitor_interval_seconds_requested = [double]$MonitorIntervalSeconds
                    monitor_min_interval_seconds = $minIntervalSec
                    monitor_ticks = $tickCount
                    monitor_timing = [ordered]@{
                        sampling_interval_ms = $effectiveTickMs
                        min_tick_scan_duration_ms = if ($tickDurations.Count -gt 0) { [math]::Round(($tickDurations | Measure-Object -Minimum).Minimum, 2) } else { 0.0 }
                        max_tick_scan_duration_ms = $tickDurationMax
                        average_tick_scan_duration_ms = $avgTickMs
                        termination_duration_ms = $terminationMs
                        lingering_cleanup_duration_ms = $lingeringMs
                        max_detection_latency_estimate_seconds = $maxDetectionLatencySec
                        max_overrun_window_note = 'Polling interval + tick scan duration + termination duration; not an OS hard quota, overrun can exceed 3.5GB during this window.'
                    }
                    runtime_limit_disclaimer = 'RUNTIME_MONITORING_DETECTION_TERMINATION_THRESHOLD_NOT_OS_FILESYSTEM_QUOTA: runtime polling detects and terminates on hard limit crossing; it cannot guarantee the on-disk size never exceeds 3.5GB between samples. OS_LEVEL_HARD_LIMIT is NOT_IMPLEMENTED.'
                    monitor_schedule = $monitorSchedule
                    monitor_spec = [ordered]@{
                        schema = $spec.schema
                        non_g_drives_covered = @($spec.non_g_drives_covered)
                        actual_non_g_drive_count = $spec.actual_non_g_drive_count
                        drive_scan_poll_every_n_ticks = $spec.drive_scan_poll_every_n_ticks
                        descriptor_count = @($spec.descriptors).Count
                        monitoring_basis = $spec.monitoring_basis
                    }
                    child_started = $true
                    child_pid = $childPid
                    child_exited = $childExited
                    child_exit_code = $childExitCode
                    termination_reason = $terminationReason
                    termination = $terminationRecord
                    lingering_children = $lingeringInfo
                    launch = $launchInfo
                    launch_path_safety = $launchPathSafety
                    environment_validation = $envValidation
                    preflight_decision = $preflight.decision
                    preflight = [pscustomobject]@{
                        decision = $preflight.decision
                        exit_code = $preflight.exit_code
                        project_root_bytes_before = $preflight.sizes.project_root_bytes
                        worktree_bytes_before = $preflight.sizes.worktree_bytes
                        g_free_before = $preflight.g_free.free_bytes
                        projected_root_bytes = $preflight.projected.project_root_bytes
                        approved_run_directory_limit_bytes = Get-Prop $preflight 'approved_run_directory_limit_bytes' $null
                        approved_run_directory_limit_source = Get-Prop $preflight 'approved_run_directory_limit_source' $null
                        warnings = $preflight.warnings
                        budget_decision = $preflight.budget_decision
                    }
                    budget_decision = $preflight.budget_decision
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
                        run_dir_bytes = if ($runDirFinalStrict.ok) { [int64]$runDirFinalStrict.bytes } else { $null }
                        run_dir_strict_measure_ok = [bool]$runDirFinalStrict.ok
                        run_dir_strict_measure_error = [string]$runDirFinalStrict.error
                    }
                    warnings = $warnings.ToArray()
                    external_write_violations = $externalViolations.ToArray()
                    external_write_violation_count = $externalViolations.Count
                    cache_violations = $cacheViolations.ToArray()
                    cache_violation_count = $cacheViolations.Count
                    unattributed_observations_total = $unattributedSeen.Count
                    unattributed_observations_sample = $unattributedSamples.ToArray()
                    monitoring_error_count = $monitoringErrors.Count
                    monitoring_errors = $monitoringErrors.ToArray()
                    coverage_gaps_sample = $coverageGapSamples.ToArray()
                    external_scan_spec = [pscustomobject]@{
                        schema = $spec.schema
                        descriptors = @($spec.descriptors | ForEach-Object { [pscustomobject]@{id = $_.id; kind = $_.kind; path = $_.path; strict = $_.strict; simulated = $_.simulated; depth = $_.depth; poll_every_n_ticks = $_.poll_every_n_ticks; terms = $_.terms} })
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
                Write-JsonLine -Path $eventsPath -Object ([ordered]@{ts_utc = (Get-UtcNowString); type = 'run_finished'; status = $status; exit_code = $finalExit; peaks = $peaks; budget_profile = $preflight.budget_decision.budget_profile; budget_decision = $preflight.budget_decision.budget_decision})
                $stage = 'done'
            }
        }
    }
}
catch {
    $code = if ($stage -eq 'setup') { 5 } else { 1 }
    $runResult = [ordered]@{
        schema = 'stage36.storage_governance.run.v2'
        run_id = if ($RunId) { $RunId -replace '[^A-Za-z0-9._-]', '_' } else { $null }
        status = 'GUARD_ERROR'
        exit_code = $code
        guard_exit_code = $code
        error = $_.Exception.Message
        stage = $stage
        command = $Command
        arguments = @($Arguments)
        child_started = $false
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

$runResult | ConvertTo-Json -Depth 18
exit $guardExit