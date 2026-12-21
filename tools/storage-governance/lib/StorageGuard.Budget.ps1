#requires -Version 7.0
# Stage36 storage governance budget resolution (fix-02).
# All functions are dot-sourced by StorageGuard.Common.ps1 and rely on its helpers at call time.

function Get-BudgetTemplateNames {
    param([Parameter(Mandatory)]$Policy)
    $t = Get-Prop (Get-Prop $Policy 'budget_policy' $null) 'templates' $null
    if ($null -eq $t) { return @() }
    return @($t.PSObject.Properties.Name)
}

function Get-NullableLongField {
    param($Value, [string]$Field, [bool]$AllowNegative = $false)
    if ($null -eq $Value) { return [pscustomobject]@{ok = $true; value = $null; error = $null} }
    if ($Value -is [string] -or $Value -is [bool] -or $Value -is [DateTime]) {
        return [pscustomobject]@{ok = $false; value = $null; error = "$Field must be an integer, got format $($Value.GetType().Name)"}
    }
    try {
        $d = [double]$Value
        if ([double]::IsNaN($d) -or [double]::IsInfinity($d) -or [math]::Floor($d) -ne $d) {
            return [pscustomobject]@{ok = $false; value = $null; error = "$Field must be an integer"}
        }
        $v = [int64]$d
    } catch {
        return [pscustomobject]@{ok = $false; value = $null; error = "$Field is not a valid integer: $($_.Exception.Message)"}
    }
    if (-not $AllowNegative -and $v -lt 0) {
        return [pscustomobject]@{ok = $false; value = $v; error = "$Field must not be negative"}
    }
    return [pscustomobject]@{ok = $true; value = $v; error = $null}
}

function Get-NullableDoubleField {
    param($Value, [string]$Field)
    if ($null -eq $Value) { return [pscustomobject]@{ok = $true; value = $null; error = $null} }
    if ($Value -is [string] -or $Value -is [bool] -or $Value -is [DateTime]) {
        return [pscustomobject]@{ok = $false; value = $null; error = "$Field must be numeric"}
    }
    try {
        $d = [double]$Value
        if ([double]::IsNaN($d) -or [double]::IsInfinity($d) -or $d -lt 0) {
            return [pscustomobject]@{ok = $false; value = $null; error = "$Field must be a non-negative number"}
        }
        return [pscustomobject]@{ok = $true; value = $d; error = $null}
    } catch {
        return [pscustomobject]@{ok = $false; value = $null; error = "$Field is not numeric"}
    }
}

function Initialize-BudgetDecisionFields {
    param([string]$Operation, [string]$BudgetProfile, [string]$PolicyVersion)
    return [ordered]@{
        operation = $Operation
        budget_profile = if ([string]::IsNullOrWhiteSpace($BudgetProfile)) { $null } else { $BudgetProfile }
        budget_policy_version = $PolicyVersion
        budget_method = $null
        high_occupancy = $false
        expected_additional_bytes = $null
        safety_margin_bytes = $null
        min_safety_margin_bytes = $null
        project_root_current_bytes = $null
        project_root_projected_bytes = $null
        worktree_current_bytes = $null
        worktree_projected_bytes = $null
        g_free_bytes = $null
        g_free_after_projection_bytes = $null
        budget_decision = 'NOT_EVALUATED'
        blockers = @()
        warnings = @()
        render_inputs = $null
        components = $null
        approval = $null
        accounting_note = 'Project root projection = project_root_current + expected_additional_bytes + safety_margin_bytes. Worktree projection = worktree_current + expected_additional_bytes + safety_margin_bytes. When the active worktree is inside the project root (normal layout), the same expected write is counted once in project-root projection and once in worktree projection; it is NOT added to both current measurements. G free after = g_free_current - expected_additional_bytes - safety_margin_bytes.'
    }
}

function Resolve-OperationBudget {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$Operation,
        [string]$BudgetProfile = '',
        [string]$BudgetFile = '',
        $ExpectedAdditionalBytes = $null,
        $SafetyMarginBytes = $null,
        $Width = $null,
        $Height = $null,
        $EstimatedFrames = $null,
        $DurationSeconds = $null,
        $Fps = $null,
        [string]$Format = '',
        $EstimatedCacheBytes = $null,
        $EstimatedTempBytes = $null,
        [switch]$HighOccupancy
    )
    $policy = $Context.Policy
    $bp = Get-Prop $policy 'budget_policy' $null
    $version = [string](Get-Prop $bp 'policy_version' 'UNKNOWN')
    $templates = Get-Prop $bp 'templates' $null
    $profileName = $BudgetProfile
    $fields = Initialize-BudgetDecisionFields -Operation $Operation -BudgetProfile $profileName -PolicyVersion $version
    $blockers = New-Object System.Collections.Generic.List[string]
    $warnings = New-Object System.Collections.Generic.List[string]
    $failed = $false
    $failDecision = 'BLOCKED_BUDGET_INVALID'
    $failExit = 7

    $req = [ordered]@{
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
    if (-not [string]::IsNullOrWhiteSpace($BudgetFile)) {
        if (-not [string]::IsNullOrWhiteSpace($BudgetProfile)) {
            $failed = $true
            $blockers.Add('both_budget_profile_and_budget_file_provided')
        } else {
            $bfPath = $null
            try { $bfPath = Get-NormalizedFullPath $BudgetFile } catch { $blockers.Add("budget_file_invalid_path: $BudgetFile"); $failed = $true }
            if (-not $failed) {
                if (-not (Test-Path -LiteralPath $bfPath)) { $blockers.Add("budget_file_not_found: $bfPath"); $failed = $true }
                elseif (-not (Test-AllowedDrive -Path $bfPath -AllowedDrive $Context.AllowedDrive) -or -not (Test-PathInside -Child $bfPath -Parent $Context.DetectedProjectRoot)) {
                    $blockers.Add("budget_file_outside_allowed_project_drive: $bfPath"); $failed = $true
                } elseif ((Get-Item -LiteralPath $bfPath).Length -gt 1048576) {
                    $blockers.Add('budget_file_too_large'); $failed = $true
                } else {
                    try {
                        $text = Get-Content -LiteralPath $bfPath -Raw -Encoding utf8
                        if ([string]::IsNullOrWhiteSpace($text)) { throw 'empty budget file' }
                        $json = $text | ConvertFrom-Json -ErrorAction Stop
                        if ($null -eq $json -or $json -is [string] -or $json -is [array]) { throw 'budget file root must be a JSON object' }
                        $profileFromFile = Get-Prop $json 'budget_profile' ''
                        if ([string]::IsNullOrWhiteSpace([string]$profileFromFile)) { $profileFromFile = Get-Prop $json 'operation_type' '' }
                        if (-not [string]::IsNullOrWhiteSpace([string]$profileFromFile)) { $profileName = [string]$profileFromFile; $fields.budget_profile = $profileName }
                        foreach ($map in @(
                            @('expected_additional_bytes', 'expected_additional_bytes'),
                            @('safety_margin_bytes', 'safety_margin_bytes'),
                            @('width', 'width'),
                            @('height', 'height'),
                            @('frames', 'estimated_frames'),
                            @('estimated_frames', 'estimated_frames'),
                            @('duration_seconds', 'duration_seconds'),
                            @('fps', 'fps'),
                            @('format', 'format'),
                            @('estimated_cache_bytes', 'estimated_cache_bytes'),
                            @('estimated_temp_bytes', 'estimated_temp_bytes')
                        )) {
                            $prop = $json.PSObject.Properties[$map[0]]
                            if ($null -ne $prop) { $req[$map[1]] = $prop.Value }
                        }
                        $hoProp = $json.PSObject.Properties['high_occupancy']
                        if ($null -ne $hoProp) { $req.high_occupancy = [bool]$hoProp.Value }
                    } catch {
                        $blockers.Add("budget_file_malformed_json: $($_.Exception.Message)")
                        $failed = $true
                    }
                }
            }
        }
    }
    if ([string]::IsNullOrWhiteSpace($profileName) -and -not $failed) {
        $failed = $true
        $failDecision = 'BLOCKED_BUDGET_MISSING'
        $blockers.Add('missing_budget_profile_or_budget_file')
    }
    if ($profileName -and $null -eq $templates) {
        $failed = $true
        $blockers.Add('budget_policy_templates_missing')
    }
    $template = $null
    if (-not $failed -and $profileName) {
        $tp = $templates.PSObject.Properties[$profileName]
        if ($null -eq $tp) {
            $failed = $true
            $blockers.Add("unknown_operation_budget_type: $profileName")
        } else {
            $template = $tp.Value
            $fields.budget_profile = $profileName
        }
    }
    if (-not $failed -and $template) {
        if ((Get-Prop $template 'executable' $true) -ne $true) {
            $failed = $true
            $failDecision = 'BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED'
            $failExit = 8
            $blockers.Add("operation_budget_type_not_executable_in_this_task: $profileName")
        }
    }
    if (-not $failed -and $template) {
        $expectedIn = Get-NullableLongField -Value $req.expected_additional_bytes -Field 'expected_additional_bytes'
        if (-not $expectedIn.ok) { $blockers.Add($expectedIn.error); $failed = $true }
        $safetyIn = Get-NullableLongField -Value $req.safety_margin_bytes -Field 'safety_margin_bytes'
        if (-not $safetyIn.ok) { $blockers.Add($safetyIn.error); $failed = $true }
        $widthIn = Get-NullableLongField -Value $req.width -Field 'width'
        if (-not $widthIn.ok) { $blockers.Add($widthIn.error); $failed = $true }
        $heightIn = Get-NullableLongField -Value $req.height -Field 'height'
        if (-not $heightIn.ok) { $blockers.Add($heightIn.error); $failed = $true }
        $framesIn = Get-NullableLongField -Value $req.estimated_frames -Field 'estimated_frames'
        if (-not $framesIn.ok) { $blockers.Add($framesIn.error); $failed = $true }
        $durIn = Get-NullableDoubleField -Value $req.duration_seconds -Field 'duration_seconds'
        if (-not $durIn.ok) { $blockers.Add($durIn.error); $failed = $true }
        $fpsIn = Get-NullableDoubleField -Value $req.fps -Field 'fps'
        if (-not $fpsIn.ok) { $blockers.Add($fpsIn.error); $failed = $true }
        $cacheIn = Get-NullableLongField -Value $req.estimated_cache_bytes -Field 'estimated_cache_bytes'
        if (-not $cacheIn.ok) { $blockers.Add($cacheIn.error); $failed = $true }
        $tempIn = Get-NullableLongField -Value $req.estimated_temp_bytes -Field 'estimated_temp_bytes'
        if (-not $tempIn.ok) { $blockers.Add($tempIn.error); $failed = $true }
        if ($failed) { $failDecision = 'BLOCKED_BUDGET_INVALID'; $failExit = 7 }
    }
    if (-not $failed -and $template) {
        $method = [string](Get-Prop $template 'budget_method' 'fixed')
        $templateHigh = [bool](Get-Prop $template 'high_occupancy' $false)
        $minSafety = [int64](Get-Prop $template 'min_safety_margin_bytes' 0)
        $defaultSafety = [int64](Get-Prop $template 'safety_margin_bytes' $minSafety)
        $safety = if ($null -ne $safetyIn.value) { [int64]$safetyIn.value } else { $defaultSafety }
        $fields.min_safety_margin_bytes = $minSafety
        if ($safety -lt $minSafety) {
            $failed = $true
            $failDecision = 'BLOCKED_SAFETY_MARGIN_INSUFFICIENT'
            $failExit = 7
            $blockers.Add("safety_margin_below_policy_minimum: provided=$safety minimum=$minSafety")
        }
        $expected = $null
        $components = $null
        $renderInputs = $null
        if (-not $failed) {
            if ($method -eq 'render_formula') {
                if ($null -ne $expectedIn.value) {
                    $failed = $true
                    $blockers.Add('explicit_expected_additional_bytes_not_allowed_for_render_formula')
                } else {
                    $width = if ($null -ne $widthIn.value) { [int64]$widthIn.value } else { 0 }
                    $height = if ($null -ne $heightIn.value) { [int64]$heightIn.value } else { 0 }
                    $frames = if ($null -ne $framesIn.value) { [int64]$framesIn.value } else { 0 }
                    if ($frames -le 0 -and $null -ne $durIn.value -and $null -ne $fpsIn.value -and $durIn.value -gt 0 -and $fpsIn.value -gt 0) {
                        $frames = [int64][math]::Ceiling($durIn.value * $fpsIn.value)
                    }
                    $fmt = ([string]$req.format).Trim().ToLowerInvariant()
                    $bppTable = Get-Prop $template 'format_bytes_per_pixel' $null
                    if ($width -le 0 -or $height -le 0 -or $frames -le 0 -or [string]::IsNullOrWhiteSpace($fmt)) {
                        $failed = $true
                        $blockers.Add('render_budget_inputs_required: width, height, frames (or duration_seconds+fps) and format must be provided')
                    } elseif ($null -eq $bppTable -or $null -eq $bppTable.PSObject.Properties[$fmt]) {
                        $failed = $true
                        $blockers.Add("unsupported_render_format_in_budget_template: $fmt")
                    } else {
                        $bpp = [double]$bppTable.PSObject.Properties[$fmt].Value
                        $outputBytes = [int64][math]::Ceiling([double]$width * [double]$height * [double]$frames * $bpp)
                        $interFactor = [double](Get-Prop $template 'intermediate_factor' 1.5)
                        $intermediateBytes = [int64][math]::Ceiling([double]$outputBytes * $interFactor)
                        $minCache = [int64](Get-Prop $template 'estimated_cache_bytes' 0)
                        $minTemp = [int64](Get-Prop $template 'estimated_temp_bytes' 0)
                        $cacheBytes = if ($null -ne $cacheIn.value) { [int64]$cacheIn.value } else { $minCache }
                        $tempBytes = if ($null -ne $tempIn.value) { [int64]$tempIn.value } else { $minTemp }
                        if ($cacheBytes -lt $minCache) {
                            $failed = $true
                            $blockers.Add("cache_estimate_below_template_minimum: provided=$cacheBytes minimum=$minCache")
                        }
                        if ($tempBytes -lt $minTemp) {
                            $failed = $true
                            $blockers.Add("temp_estimate_below_template_minimum: provided=$tempBytes minimum=$minTemp")
                        }
                        if (-not $failed) {
                            $expected = [int64]($outputBytes + $intermediateBytes + $cacheBytes + $tempBytes)
                            $components = [ordered]@{
                                width = [int64]$width
                                height = [int64]$height
                                frames = [int64]$frames
                                fps = $fpsIn.value
                                duration_seconds = $durIn.value
                                format = $fmt
                                bytes_per_pixel_per_frame = $bpp
                                output_bytes = $outputBytes
                                intermediate_factor = $interFactor
                                intermediate_bytes = $intermediateBytes
                                estimated_cache_bytes = $cacheBytes
                                estimated_temp_bytes = $tempBytes
                                bundle_cache = [bool]$policy.remotion.bundle_cache
                                cache_policy = 'bundle_cache_false_fixed_by_governance'
                                formula = 'ceil(width*height*frames*bytes_per_pixel) + ceil(output*intermediate_factor) + cache_bytes + temp_bytes'
                            }
                            $renderInputs = [ordered]@{width = [int64]$width; height = [int64]$height; frames = [int64]$frames; format = $fmt; cache_bytes = $cacheBytes; temp_bytes = $tempBytes}
                        }
                    }
                }
            } else {
                $defaultExpected = [int64](Get-Prop $template 'default_expected_additional_bytes' 0)
                $minExpected = [int64](Get-Prop $template 'min_expected_additional_bytes' 0)
                $maxExpected = [int64](Get-Prop $template 'max_expected_additional_bytes' 0)
                $expected = if ($null -ne $expectedIn.value) { [int64]$expectedIn.value } else { $defaultExpected }
                if ($expected -lt 0) { $failed = $true; $blockers.Add('negative_expected_additional_bytes') }
                elseif ($expected -lt $minExpected) { $failed = $true; $blockers.Add("expected_additional_bytes_below_template_minimum: provided=$expected minimum=$minExpected") }
                elseif ($maxExpected -gt 0 -and $expected -gt $maxExpected) { $failed = $true; $blockers.Add("expected_additional_bytes_above_template_maximum: provided=$expected maximum=$maxExpected") }
                $components = [ordered]@{
                    method = 'fixed_template'
                    template_default_expected_additional_bytes = $defaultExpected
                    min_expected_additional_bytes = $minExpected
                    max_expected_additional_bytes = if ($maxExpected -gt 0) { $maxExpected } else { $null }
                }
            }
        }
        if (-not $failed) {
            $high = [bool]([bool]$req.high_occupancy -or $templateHigh -or ($expected -ge [int64]$policy.runtime.high_occupancy_expected_bytes))
            if ($high -and $expected -le 0) {
                $failed = $true
                $blockers.Add('zero_expected_additional_bytes_for_high_occupancy')
            }
            if ($failed) { $failDecision = 'BLOCKED_BUDGET_INVALID'; $failExit = 7 }
        }
        if (-not $failed) {
            $fields.budget_method = $method
            $fields.high_occupancy = $high
            $fields.expected_additional_bytes = [int64]$expected
            $fields.safety_margin_bytes = [int64]$safety
            $fields.render_inputs = $renderInputs
            $fields.components = $components
            $fields.warnings = @($warnings.ToArray())
            $fields.blockers = @()
            $fields.budget_decision = 'RESOLVED'
            return [pscustomobject]@{
                valid = $true
                decision = 'RESOLVED'
                exit_code = 0
                high_occupancy = $high
                expected_additional_bytes = [int64]$expected
                safety_margin_bytes = [int64]$safety
                blockers = @()
                warnings = @($warnings.ToArray())
                fields = $fields
            }
        }
    }
    $fields.budget_decision = $failDecision
    $fields.blockers = @($blockers.ToArray())
    $fields.warnings = @($warnings.ToArray())
    return [pscustomobject]@{
        valid = $false
        decision = $failDecision
        exit_code = $failExit
        high_occupancy = [bool]$HighOccupancy
        expected_additional_bytes = $null
        safety_margin_bytes = $null
        blockers = @($blockers.ToArray())
        warnings = @($warnings.ToArray())
        fields = $fields
    }
}

function Test-BudgetApprovalFile {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Operation,
        [Parameter(Mandatory)][string]$BudgetProfile,
        [Parameter(Mandatory)][int64]$ProjectedRootBytes,
        [Parameter(Mandatory)][int64]$WarningBytes,
        [Parameter(Mandatory)][int64]$HardLimitBytes
    )
    $record = [ordered]@{provided = $true; valid = $false; path = $null; reason = $null; approval = $null}
    if ($ProjectedRootBytes -ge $HardLimitBytes) {
        $record.reason = 'approval_cannot_override_hard_limit'
        return [pscustomobject]$record
    }
    if (-not $Context.ControlledFixture) {
        $record.reason = 'approval_only_allowed_for_controlled_validation'
        return [pscustomobject]$record
    }
    try {
        $p = Get-NormalizedFullPath $Path
        $record.path = $p
        if (-not (Test-AllowedDrive -Path $p -AllowedDrive $Context.AllowedDrive) -or -not (Test-PathInside -Child $p -Parent $Context.DetectedProjectRoot)) {
            $record.reason = 'approval_file_outside_allowed_project_drive'
            return [pscustomobject]$record
        }
        if (-not (Test-Path -LiteralPath $p)) { $record.reason = 'approval_file_not_found'; return [pscustomobject]$record }
        $a = Get-Content -LiteralPath $p -Raw -Encoding utf8 | ConvertFrom-Json -ErrorAction Stop
        if ($null -eq $a) { $record.reason = 'approval_file_empty'; return [pscustomobject]$record }
        foreach ($field in @('approval_id', 'approver', 'approved_utc', 'operation', 'budget_profile', 'max_projected_root_bytes', 'reason')) {
            if ($null -eq $a.PSObject.Properties[$field] -or [string]::IsNullOrWhiteSpace([string]$a.$field)) {
                $record.reason = "approval_missing_field_$field"
                return [pscustomobject]$record
            }
        }
        if ([string]$a.operation -ne $Operation -or [string]$a.budget_profile -ne $BudgetProfile) {
            $record.reason = 'approval_operation_or_profile_mismatch'
            return [pscustomobject]$record
        }
        $maxProj = [int64]$a.max_projected_root_bytes
        if ($ProjectedRootBytes -gt $maxProj) {
            $record.reason = 'projected_root_exceeds_approved_maximum'
            return [pscustomobject]$record
        }
        if ($ProjectedRootBytes -lt $WarningBytes) {
            $record.reason = 'approval_not_needed_projection_below_warning'
            return [pscustomobject]$record
        }
        $record.valid = $true
        $record.approval = [ordered]@{approval_id = [string]$a.approval_id; approver = [string]$a.approver; approved_utc = [string]$a.approved_utc; operation = [string]$a.operation; budget_profile = [string]$a.budget_profile; max_projected_root_bytes = $maxProj; reason = [string]$a.reason}
        return [pscustomobject]$record
    } catch {
        $record.reason = "approval_file_invalid: $($_.Exception.Message)"
        return [pscustomobject]$record
    }
}