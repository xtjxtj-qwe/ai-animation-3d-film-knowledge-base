#requires -Version 7.0
<#
Unified Remotion launcher for Stage36 storage governance.
Enforces:
  - system Chrome only via --browser-executable=<policy.remotion.browser_executable>
  - no Headless Shell / browser auto-download (never runs "browser ensure")
  - --bundle-cache=false on every command
  - render: --gl=angle --concurrency=1
  - still: --gl=angle
  - rejects attempts to override browser-executable, bundle-cache, chrome-mode,
    binaries-directory, gl, concurrency or config through RemotionArgs
  - executes through run-guard.ps1 (preflight, env redirection, monitoring,
    Remotion cache watchdog, post-run evidence)
Exit codes: guard exit codes, or 30 for wrapper configuration rejection.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('compositions', 'render', 'still')]
    [string]$Action,
    [string[]]$RemotionArgs = @(),
    [string]$ProjectDir,
    [string]$RemotionCliPath,
    [switch]$ControlledFixture,
    [string]$PolicyPath,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [string]$RunId,
    [string]$WorkingDirectory,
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
    [switch]$IgnoreConcurrent
)

. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

function Write-WrapperRejection {
    param([string]$Reason, [string]$RunIdValue, [string[]]$OffendingArgs, [string]$ActionName, [string]$BrowserPath)
    $obj = [ordered]@{
        schema = 'stage36.storage_governance.remotion_wrapper.v1'
        status = 'WRAPPER_REJECTED'
        exit_code = 30
        reason = $Reason
        offending_args = @($OffendingArgs)
        action = $ActionName
        browser_executable = $BrowserPath
        timestamp_utc = Get-UtcNowString
    }
    $obj | ConvertTo-Json -Depth 8
}

$wrapperExit = 30
try {
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -ControlledFixture:$ControlledFixture
    $policy = $ctx.Policy
    $browser = [string]$policy.remotion.browser_executable
    if (-not (Test-Path -LiteralPath $browser)) {
        Write-WrapperRejection -Reason "system_chrome_missing: $browser" -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser
        exit 30
    }
    $cliPath = $null
    if (-not [string]::IsNullOrWhiteSpace($RemotionCliPath)) {
        if (-not $ControlledFixture) {
            Write-WrapperRejection -Reason 'RemotionCliPath_override_requires_ControlledFixture' -RunIdValue $RunId -OffendingArgs @($RemotionCliPath) -ActionName $Action -BrowserPath $browser
            exit 30
        }
        $cliPath = Get-NormalizedFullPath $RemotionCliPath
        if (-not (Test-Path -LiteralPath $cliPath)) {
            Write-WrapperRejection -Reason "controlled_remotion_cli_missing: $cliPath" -RunIdValue $RunId -OffendingArgs @($RemotionCliPath) -ActionName $Action -BrowserPath $browser
            exit 30
        }
        if (-not (Test-AllowedDrive -Path $cliPath -AllowedDrive $ctx.AllowedDrive)) {
            Write-WrapperRejection -Reason "controlled_remotion_cli_outside_allowed_drive: $cliPath" -RunIdValue $RunId -OffendingArgs @($RemotionCliPath) -ActionName $Action -BrowserPath $browser
            exit 30
        }
    } else {
        $project = if (-not [string]::IsNullOrWhiteSpace($ProjectDir)) { Get-NormalizedFullPath $ProjectDir } else { Join-Path $ctx.WorktreeRoot ([string]$policy.remotion.project_rel) }
        if (-not (Test-Path -LiteralPath $project)) {
            Write-WrapperRejection -Reason "remotion_project_dir_missing: $project" -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser
            exit 30
        }
        if (-not (Test-AllowedDrive -Path $project -AllowedDrive $ctx.AllowedDrive) -or -not (Test-PathInside -Child $project -Parent $ctx.DetectedProjectRoot)) {
            Write-WrapperRejection -Reason "remotion_project_dir_outside_project_or_allowed_drive: $project" -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser
            exit 30
        }
        $cliPath = Get-NormalizedFullPath (Join-Path $project ([string]$policy.remotion.cli_rel))
        if (-not (Test-Path -LiteralPath $cliPath)) {
            Write-WrapperRejection -Reason "remotion_cli_missing_in_project: $cliPath" -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser
            exit 30
        }
        $ProjectDir = $project
    }
    if ([string]::IsNullOrWhiteSpace($ProjectDir)) {
        $ProjectDir = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $cliPath)))
    }
    $ProjectDir = Get-NormalizedFullPath $ProjectDir

    $forbiddenRegex = '^--(browser-executable|bundle-cache|chrome-mode|binaries-directory|gl|concurrency|config)(=.*)?$'
    $offending = @()
    foreach ($a in $RemotionArgs) {
        if ([string]$a -match '(?i)' + $forbiddenRegex) { $offending += [string]$a }
    }
    if ($offending.Count -gt 0) {
        Write-WrapperRejection -Reason 'forbidden_override_argument_rejected_by_storage_governance' -RunIdValue $RunId -OffendingArgs $offending -ActionName $Action -BrowserPath $browser
        exit 30
    }

    # Explicit operation budget handling (fix-02): no zero-budget default.
    $effectiveBudgetProfile = $BudgetProfile
    $effectiveBudgetFile = $BudgetFile
    $budgetInputs = [ordered]@{
        action = $Action
        budget_profile = $BudgetProfile
        budget_file = $BudgetFile
        expected_additional_bytes = $ExpectedAdditionalBytes
        safety_margin_bytes = $SafetyMarginBytes
        width = $Width
        height = $Height
        estimated_frames = $EstimatedFrames
        duration_seconds = $DurationSeconds
        fps = $Fps
        format = $Format
        estimated_cache_bytes = $EstimatedCacheBytes
        estimated_temp_bytes = $EstimatedTempBytes
        high_occupancy = [bool]$HighOccupancy
    }
    if ($Action -in @('render', 'still')) {
        $missing = @()
        if ($null -eq $Width -or [int64]$Width -le 0) { $missing += 'Width' }
        if ($null -eq $Height -or [int64]$Height -le 0) { $missing += 'Height' }
        $hasFrames = ($null -ne $EstimatedFrames -and [int64]$EstimatedFrames -gt 0)
        $hasDurationFps = ($null -ne $DurationSeconds -and [double]$DurationSeconds -gt 0 -and $null -ne $Fps -and [double]$Fps -gt 0)
        if (-not $hasFrames -and -not $hasDurationFps) { $missing += 'EstimatedFrames_or_DurationSeconds+Fps' }
        if ([string]::IsNullOrWhiteSpace($Format)) { $missing += 'Format' }
        if ($missing.Count -gt 0) {
            Write-WrapperRejection -Reason ("remotion_render_budget_inputs_required: missing " + ($missing -join ',')) -RunIdValue $RunId -OffendingArgs @($RemotionArgs) -ActionName $Action -BrowserPath $browser
            exit 30
        }
        if ([string]::IsNullOrWhiteSpace($effectiveBudgetProfile) -and [string]::IsNullOrWhiteSpace($effectiveBudgetFile)) {
            $effectiveBudgetProfile = 'REMOTION_RENDER'
        }
        if (-not [string]::IsNullOrWhiteSpace($effectiveBudgetFile) -and -not [string]::IsNullOrWhiteSpace($BudgetProfile)) {
            Write-WrapperRejection -Reason 'budget_profile_and_budget_file_mutually_exclusive' -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser
            exit 30
        }
    } elseif ($Action -eq 'compositions') {
        if ([string]::IsNullOrWhiteSpace($effectiveBudgetProfile) -and [string]::IsNullOrWhiteSpace($effectiveBudgetFile)) {
            $effectiveBudgetProfile = 'READ_ONLY'
        }
    }
    $budgetInputs.budget_profile = $effectiveBudgetProfile
    $budgetInputs.budget_file = $effectiveBudgetFile

    $browserVersion = $null
    try {
        $vi = (Get-Item -LiteralPath $browser).VersionInfo
        $browserVersion = $vi.FileVersion
    } catch { }
    $enforced = @()
    $finalArgs = @($cliPath, $Action) + @($RemotionArgs)
    $enforced += "--browser-executable=$browser"
    $enforced += '--bundle-cache=false'
    if ($Action -eq 'render') {
        $enforced += "--gl=$([string]$policy.remotion.gl)"
        $enforced += "--concurrency=$([string]$policy.remotion.concurrency)"
    } elseif ($Action -eq 'still') {
        $enforced += "--gl=$([string]$policy.remotion.gl)"
    }
    $finalArgs += $enforced

    $wd = if (-not [string]::IsNullOrWhiteSpace($WorkingDirectory)) { Get-NormalizedFullPath $WorkingDirectory } else { $ProjectDir }
    if (-not (Test-Path -LiteralPath $wd)) { throw "WorkingDirectory does not exist: $wd" }
    if (-not (Test-AllowedDrive -Path $wd -AllowedDrive $ctx.AllowedDrive)) { throw "WorkingDirectory outside allowed drive: $wd" }
    if (-not (Test-PathInside -Child $wd -Parent $ctx.DetectedProjectRoot)) { throw "WorkingDirectory outside detected project root: $wd" }

    $guarded = [ordered]@{
        schema = 'stage36.storage_governance.remotion_wrapper.v1'
        action = $Action
        status = 'PENDING'
        exit_code = 30
        browser_executable = $browser
        browser_file_version = $browserVersion
        browser_version_policy = [string]$policy.remotion.browser_version_verified
        bundle_cache = 'false'
        gl = if ($Action -eq 'compositions') { $null } else { [string]$policy.remotion.gl }
        concurrency = if ($Action -eq 'render') { [int]$policy.remotion.concurrency } else { $null }
        project_dir = $ProjectDir
        remotion_cli = $cliPath
        working_directory = $wd
        user_remotion_args = @($RemotionArgs)
        enforced_args = @($enforced)
        full_child_arguments = @($finalArgs)
        policy_path = $ctx.PolicyPath
        budget_inputs = $budgetInputs
        budget_policy_version = [string](Get-Prop (Get-Prop $policy 'budget_policy' $null) 'policy_version' 'UNKNOWN')
        note = 'wrapper sets fixed flags; any user override is rejected with exit 30; operation budget profile/file is mandatory (compositions defaults to READ_ONLY, render/still require resolution/frames/format for REMOTION_RENDER formula)'
    }

    $guardScript = Join-Path $PSScriptRoot 'run-guard.ps1'
    $guardArgs = @{}
    if (-not [string]::IsNullOrWhiteSpace($PolicyPath)) { $guardArgs['PolicyPath'] = $PolicyPath }
    if (-not [string]::IsNullOrWhiteSpace($ProjectRoot)) { $guardArgs['ProjectRoot'] = $ProjectRoot }
    if (-not [string]::IsNullOrWhiteSpace($RuntimeRoot)) { $guardArgs['RuntimeRoot'] = $RuntimeRoot }
    if ($ControlledFixture) { $guardArgs['ControlledFixture'] = $true }
    if (-not [string]::IsNullOrWhiteSpace($RunId)) { $guardArgs['RunId'] = $RunId }
    if (-not [string]::IsNullOrWhiteSpace($effectiveBudgetProfile)) { $guardArgs['BudgetProfile'] = $effectiveBudgetProfile }
    if (-not [string]::IsNullOrWhiteSpace($effectiveBudgetFile)) { $guardArgs['BudgetFile'] = $effectiveBudgetFile }
    if ($null -ne $ExpectedAdditionalBytes) { $guardArgs['ExpectedAdditionalBytes'] = $ExpectedAdditionalBytes }
    if ($null -ne $SafetyMarginBytes) { $guardArgs['SafetyMarginBytes'] = $SafetyMarginBytes }
    if ($HighOccupancy) { $guardArgs['HighOccupancy'] = $true }
    if ($null -ne $EstimatedFrames) { $guardArgs['EstimatedFrames'] = $EstimatedFrames }
    $guardArgs['FrameBytes'] = $FrameBytes
    if ($null -ne $EstimatedCacheBytes) { $guardArgs['EstimatedCacheBytes'] = $EstimatedCacheBytes }
    if ($null -ne $EstimatedTempBytes) { $guardArgs['EstimatedTempBytes'] = $EstimatedTempBytes }
    if ($null -ne $Width) { $guardArgs['Width'] = $Width }
    if ($null -ne $Height) { $guardArgs['Height'] = $Height }
    if ($null -ne $DurationSeconds) { $guardArgs['DurationSeconds'] = $DurationSeconds }
    if ($null -ne $Fps) { $guardArgs['Fps'] = $Fps }
    if (-not [string]::IsNullOrWhiteSpace($Format)) { $guardArgs['Format'] = $Format }
    if (-not [string]::IsNullOrWhiteSpace($BudgetApprovalFile)) { $guardArgs['BudgetApprovalFile'] = $BudgetApprovalFile }
    $guardArgs['MonitorIntervalSeconds'] = $MonitorIntervalSeconds
    if ($TimeoutSeconds -gt 0) { $guardArgs['TimeoutSeconds'] = $TimeoutSeconds }
    if ($ExtraWatchRoots.Count -gt 0) { $guardArgs['ExtraWatchRoots'] = $ExtraWatchRoots }
    $guardArgs['RemotionProject'] = $ProjectDir
    if ($IgnoreConcurrent) { $guardArgs['IgnoreConcurrent'] = $true }

    $guardOutput = & $guardScript -Command 'node' -Arguments $finalArgs -Operation "remotion:$Action" -WorkingDirectory $wd @guardArgs
    $guardExit = $LASTEXITCODE
    $guardResult = $null
    try { $guardResult = ($guardOutput | Out-String | ConvertFrom-Json) } catch { }

    $status = if ($guardResult -and $guardResult.status) { [string]$guardResult.status } else { 'WRAPPER_GUARD_OUTPUT_PARSE_ERROR' }
    $guarded.status = $status
    $guarded.exit_code = [int]$guardExit
    $guarded.guard_result = $guardResult
    $guarded.timestamp_utc = Get-UtcNowString
    $wrapperExit = [int]$guardExit
    $guarded | ConvertTo-Json -Depth 16
}
catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.remotion_wrapper.v1'
        status = 'WRAPPER_ERROR'
        exit_code = 30
        error = $_.Exception.Message
        action = $Action
        timestamp_utc = Get-UtcNowString
    }
    $err | ConvertTo-Json -Depth 8
    $wrapperExit = 30
}
exit $wrapperExit