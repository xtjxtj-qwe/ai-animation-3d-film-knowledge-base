#requires -Version 7.0
<#
Unified Remotion launcher for Stage36 storage governance (fix-03).
Enforces:
  - system Chrome only via --browser-executable=<policy.remotion.browser_executable>
  - no Headless Shell / browser auto-download (never runs "browser ensure")
  - --bundle-cache=false on every command
  - render: --gl=angle --concurrency=1
  - still: --gl=angle
  - rejects attempts to override browser-executable, bundle-cache, chrome-mode,
    binaries-directory, gl, concurrency or config through RemotionArgs
  - explicit operation budget is mandatory (never defaults to READ_ONLY or REMOTION_RENDER):
      render/still -> REMOTION_RENDER render formula with explicit width, height,
                      frames or duration+fps, format, cache estimate and temp estimate
      compositions -> REMOTION_COMPOSITIONS calibrated fixed budget
  - parses and validates any budget file template before launch
  - executes through run-guard.ps1 (preflight, env redirection, monitoring,
    Remotion cache watchdog, post-run evidence)
Exit codes: guard exit codes, or 30 for wrapper configuration/budget precheck rejection.
All wrapper rejections happen before the target process starts and emit child_started=false.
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
    [string]$TrustRootFile,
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
    param(
        [string]$Reason,
        [string]$RunIdValue,
        [string[]]$OffendingArgs,
        [string]$ActionName,
        [string]$BrowserPath,
        [string]$RequiredBudgetProfile = '',
        $BudgetInputs = $null
    )
    $obj = [ordered]@{
        schema = 'stage36.storage_governance.remotion_wrapper.v1'
        status = 'WRAPPER_REJECTED'
        exit_code = 30
        reason = $Reason
        offending_args = @($OffendingArgs)
        action = $ActionName
        browser_executable = $BrowserPath
        child_started = $false
        required_budget_profile = if ([string]::IsNullOrWhiteSpace($RequiredBudgetProfile)) { $null } else { $RequiredBudgetProfile }
        budget_inputs = $BudgetInputs
        run_id = $RunIdValue
        timestamp_utc = Get-UtcNowString
    }
    $obj | ConvertTo-Json -Depth 12
}

$wrapperExit = 30
$guardInvoked = $false
try {
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -TrustRootFile $TrustRootFile -ControlledFixture:$ControlledFixture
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

    # Operation-to-template binding and explicit budget handling (fix-03).
    $requiredProfile = Get-RequiredBudgetTemplateForOperation -Policy $policy -Operation "remotion:$Action"
    if ([string]::IsNullOrWhiteSpace($requiredProfile)) {
        Write-WrapperRejection -Reason "policy_missing_required_budget_template_for_remotion_action: $Action" -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser
        exit 30
    }
    $hasProfile = -not [string]::IsNullOrWhiteSpace($BudgetProfile)
    $hasFile = -not [string]::IsNullOrWhiteSpace($BudgetFile)
    $effectiveBudgetProfile = ''
    $effectiveBudgetFile = ''
    $budgetDoc = $null
    $fromFile = @{}
    $budgetInputs = [ordered]@{
        action = $Action
        required_budget_profile = $requiredProfile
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
        budget_file_profile = $null
        effective_source = $null
    }
    if ($hasProfile -and $hasFile) {
        Write-WrapperRejection -Reason 'budget_profile_and_budget_file_mutually_exclusive' -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser -RequiredBudgetProfile $requiredProfile -BudgetInputs $budgetInputs
        exit 30
    }
    if (-not $hasProfile -and -not $hasFile) {
        Write-WrapperRejection -Reason "budget_profile_or_budget_file_required_for_remotion_${Action}: required=$requiredProfile" -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser -RequiredBudgetProfile $requiredProfile -BudgetInputs $budgetInputs
        exit 30
    }
    if ($hasProfile) {
        $requestedProfile = $BudgetProfile.Trim()
        if (-not [string]::Equals($requestedProfile, $requiredProfile, [StringComparison]::OrdinalIgnoreCase)) {
            Write-WrapperRejection -Reason "remotion_budget_profile_mismatch: action=$Action required=$requiredProfile provided=$requestedProfile" -RunIdValue $RunId -OffendingArgs @($BudgetProfile) -ActionName $Action -BrowserPath $browser -RequiredBudgetProfile $requiredProfile -BudgetInputs $budgetInputs
            exit 30
        }
        $effectiveBudgetProfile = $requestedProfile
        $budgetInputs.effective_source = 'budget_profile'
    } else {
        $budgetDoc = Read-BudgetFileDocument -Context $ctx -Path $BudgetFile
        if (-not $budgetDoc.ok) {
            Write-WrapperRejection -Reason ("budget_file_invalid: " + [string]$budgetDoc.error) -RunIdValue $RunId -OffendingArgs @($BudgetFile) -ActionName $Action -BrowserPath $browser -RequiredBudgetProfile $requiredProfile -BudgetInputs $budgetInputs
            exit 30
        }
        $fileProfile = ([string]$budgetDoc.profile).Trim()
        $budgetInputs.budget_file_profile = $fileProfile
        if (-not [string]::Equals($fileProfile, $requiredProfile, [StringComparison]::OrdinalIgnoreCase)) {
            Write-WrapperRejection -Reason "remotion_budget_file_profile_mismatch: action=$Action required=$requiredProfile provided=$fileProfile" -RunIdValue $RunId -OffendingArgs @($BudgetFile) -ActionName $Action -BrowserPath $browser -RequiredBudgetProfile $requiredProfile -BudgetInputs $budgetInputs
            exit 30
        }
        $effectiveBudgetFile = [string]$budgetDoc.path
        $budgetInputs.effective_source = 'budget_file'
        foreach ($k in @($budgetDoc.present.Keys)) { $fromFile[$k] = $true }
    }
    $budgetInputs.budget_profile = $effectiveBudgetProfile
    $budgetInputs.budget_file = $effectiveBudgetFile

    if ($Action -in @('render', 'still')) {
        $template = Get-Prop (Get-Prop (Get-Prop $policy 'budget_policy' $null) 'templates' $null) $requiredProfile $null
        if ($null -eq $template) { throw "policy template missing: $requiredProfile" }
        $eff = [ordered]@{
            width = $Width
            height = $Height
            estimated_frames = $EstimatedFrames
            duration_seconds = $DurationSeconds
            fps = $Fps
            format = $Format
            estimated_cache_bytes = $EstimatedCacheBytes
            estimated_temp_bytes = $EstimatedTempBytes
            expected_additional_bytes = $ExpectedAdditionalBytes
        }
        if ($null -ne $budgetDoc) {
            foreach ($k in @($budgetDoc.overrides.Keys)) {
                if ($eff.Contains($k)) { $eff[$k] = $budgetDoc.overrides[$k] }
            }
        }
        $missing = New-Object System.Collections.Generic.List[string]
        $invalid = New-Object System.Collections.Generic.List[string]
        $wIn = ConvertTo-StrictLongField -Value $eff.width -Field 'width' -AllowNumericString:(-not $fromFile.ContainsKey('width'))
        if (-not $wIn.present) { $missing.Add('Width') }
        elseif (-not $wIn.ok) { $invalid.Add($wIn.error) }
        elseif ([int64]$wIn.value -le 0) { $invalid.Add('width_must_be_positive') }
        $hIn = ConvertTo-StrictLongField -Value $eff.height -Field 'height' -AllowNumericString:(-not $fromFile.ContainsKey('height'))
        if (-not $hIn.present) { $missing.Add('Height') }
        elseif (-not $hIn.ok) { $invalid.Add($hIn.error) }
        elseif ([int64]$hIn.value -le 0) { $invalid.Add('height_must_be_positive') }
        $fIn = ConvertTo-StrictLongField -Value $eff.estimated_frames -Field 'estimated_frames' -AllowNumericString:(-not $fromFile.ContainsKey('estimated_frames'))
        $dIn = ConvertTo-StrictDoubleField -Value $eff.duration_seconds -Field 'duration_seconds' -AllowNumericString:(-not $fromFile.ContainsKey('duration_seconds'))
        $fpIn = ConvertTo-StrictDoubleField -Value $eff.fps -Field 'fps' -AllowNumericString:(-not $fromFile.ContainsKey('fps'))
        if ($fIn.present) {
            if (-not $fIn.ok) { $invalid.Add($fIn.error) }
            elseif ([int64]$fIn.value -le 0) { $invalid.Add('estimated_frames_must_be_positive') }
            if ($dIn.present) {
                if (-not $dIn.ok) { $invalid.Add($dIn.error) }
                elseif ([double]$dIn.value -le 0) { $invalid.Add('duration_seconds_must_be_positive') }
            }
            if ($fpIn.present) {
                if (-not $fpIn.ok) { $invalid.Add($fpIn.error) }
                elseif ([double]$fpIn.value -le 0) { $invalid.Add('fps_must_be_positive') }
            }
        } else {
            $durOk = $false; $fpsOk = $false
            if ($dIn.present) {
                if (-not $dIn.ok) { $invalid.Add($dIn.error) }
                elseif ([double]$dIn.value -le 0) { $invalid.Add('duration_seconds_must_be_positive') }
                else { $durOk = $true }
            }
            if ($fpIn.present) {
                if (-not $fpIn.ok) { $invalid.Add($fpIn.error) }
                elseif ([double]$fpIn.value -le 0) { $invalid.Add('fps_must_be_positive') }
                else { $fpsOk = $true }
            }
            if ($durOk -and $fpsOk) {
                $derived = [double]$dIn.value * [double]$fpIn.value
                if ([double]::IsNaN($derived) -or [double]::IsInfinity($derived) -or $derived -gt 9223372036854774784.0) { $invalid.Add('derived_frames_out_of_range') }
                elseif ([int64][math]::Ceiling($derived) -le 0) { $invalid.Add('estimated_frames_must_be_positive') }
            } else {
                $missing.Add('EstimatedFrames_or_DurationSeconds+Fps')
            }
        }
        $fmtRaw = $eff.format
        if ($null -eq $fmtRaw -or [string]::IsNullOrWhiteSpace([string]$fmtRaw)) { $missing.Add('Format') }
        elseif ($fmtRaw -isnot [string]) { $invalid.Add('format must be a string') }
        else {
            $fmt = $fmtRaw.Trim().ToLowerInvariant()
            $bppTable = Get-Prop $template 'format_bytes_per_pixel' $null
            if ($null -eq $bppTable -or $null -eq $bppTable.PSObject.Properties[$fmt]) { $invalid.Add("unsupported_render_format_in_budget_template: $fmt") }
        }
        $minCache = [int64](Get-Prop $template 'estimated_cache_bytes' 0)
        $minTemp = [int64](Get-Prop $template 'estimated_temp_bytes' 0)
        $cIn = ConvertTo-StrictLongField -Value $eff.estimated_cache_bytes -Field 'estimated_cache_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('estimated_cache_bytes'))
        if (-not $cIn.present) { $missing.Add('EstimatedCacheBytes') }
        elseif (-not $cIn.ok) { $invalid.Add($cIn.error) }
        elseif ([int64]$cIn.value -lt $minCache) { $invalid.Add("cache_estimate_below_template_minimum: provided=$($cIn.value) minimum=$minCache") }
        $tIn = ConvertTo-StrictLongField -Value $eff.estimated_temp_bytes -Field 'estimated_temp_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('estimated_temp_bytes'))
        if (-not $tIn.present) { $missing.Add('EstimatedTempBytes') }
        elseif (-not $tIn.ok) { $invalid.Add($tIn.error) }
        elseif ([int64]$tIn.value -lt $minTemp) { $invalid.Add("temp_estimate_below_template_minimum: provided=$($tIn.value) minimum=$minTemp") }
        if ($null -ne $eff.expected_additional_bytes) {
            $eIn = ConvertTo-StrictLongField -Value $eff.expected_additional_bytes -Field 'expected_additional_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('expected_additional_bytes'))
            if (-not $eIn.ok) { $invalid.Add($eIn.error) }
            else { $invalid.Add('explicit_expected_additional_bytes_not_allowed_for_render_formula') }
        }
        if ($missing.Count -gt 0 -or $invalid.Count -gt 0) {
            $reason = if ($missing.Count -gt 0) {
                "remotion_render_budget_inputs_required: missing " + ($missing.ToArray() -join ',') + $(if ($invalid.Count -gt 0) { '; invalid ' + ($invalid.ToArray() -join '; ') } else { '' })
            } else {
                "remotion_render_budget_inputs_invalid: " + ($invalid.ToArray() -join '; ')
            }
            Write-WrapperRejection -Reason $reason -RunIdValue $RunId -OffendingArgs @() -ActionName $Action -BrowserPath $browser -RequiredBudgetProfile $requiredProfile -BudgetInputs $budgetInputs
            exit 30
        }
        $budgetInputs.width = $eff.width
        $budgetInputs.height = $eff.height
        $budgetInputs.estimated_frames = $eff.estimated_frames
        $budgetInputs.duration_seconds = $eff.duration_seconds
        $budgetInputs.fps = $eff.fps
        $budgetInputs.format = $eff.format
        $budgetInputs.estimated_cache_bytes = $eff.estimated_cache_bytes
        $budgetInputs.estimated_temp_bytes = $eff.estimated_temp_bytes
    }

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
        required_budget_profile = $requiredProfile
        status = 'PENDING'
        exit_code = 30
        child_started = $null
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
        note = 'wrapper sets fixed flags; any user override is rejected with exit 30; operation budget profile/file is mandatory and bound to operation (render/still -> REMOTION_RENDER render formula; compositions -> REMOTION_COMPOSITIONS calibrated fixed template)'
    }

    $guardScript = Join-Path $PSScriptRoot 'run-guard.ps1'
    $guardArgs = @{}
    if (-not [string]::IsNullOrWhiteSpace($PolicyPath)) { $guardArgs['PolicyPath'] = $PolicyPath }
    if (-not [string]::IsNullOrWhiteSpace($TrustRootFile)) { $guardArgs['TrustRootFile'] = $TrustRootFile }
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

    $guardInvoked = $true
    $guardOutput = & $guardScript -Command 'node' -Arguments $finalArgs -Operation "remotion:$Action" -WorkingDirectory $wd @guardArgs
    $guardExit = $LASTEXITCODE
    $guardResult = $null
    try { $guardResult = ($guardOutput | Out-String | ConvertFrom-Json) } catch { }

    $status = if ($guardResult -and $guardResult.status) { [string]$guardResult.status } else { 'WRAPPER_GUARD_OUTPUT_PARSE_ERROR' }
    $guarded.status = $status
    $guarded.exit_code = [int]$guardExit
    if ($null -ne $guardResult -and $guardResult.PSObject.Properties['child_started']) { $guarded.child_started = [bool]$guardResult.child_started }
    else { $guarded.child_started = $false }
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
        child_started = if ($guardInvoked) { $null } else { $false }
        error = $_.Exception.Message
        action = $Action
        timestamp_utc = Get-UtcNowString
    }
    $err | ConvertTo-Json -Depth 8
    $wrapperExit = 30
}
exit $wrapperExit