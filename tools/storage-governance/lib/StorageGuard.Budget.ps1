#requires -Version 7.0
# Stage36 storage governance budget resolution and operation/template enforcement (fix-03).
# All functions are dot-sourced by StorageGuard.Common.ps1 and rely on its helpers at call time.

function Get-BudgetTemplateNames {
    param([Parameter(Mandatory)]$Policy)
    $t = Get-Prop (Get-Prop $Policy 'budget_policy' $null) 'templates' $null
    if ($null -eq $t) { return @() }
    return @($t.PSObject.Properties.Name)
}

function Get-NormalizedOperationName {
    param([string]$Operation)
    if ([string]::IsNullOrWhiteSpace($Operation)) { return '' }
    return $Operation.Trim().ToLowerInvariant()
}

function Get-RequiredBudgetTemplateForOperation {
    param([Parameter(Mandatory)]$Policy, [string]$Operation)
    $normalized = Get-NormalizedOperationName $Operation
    # Code-level canonical bindings for ALL known Remotion operations. Policy
    # cannot remap these to a weaker template and unknown remotion:* operations
    # are rejected below in Resolve-OperationBudget.
    switch ($normalized) {
        'remotion:render' { return 'REMOTION_RENDER' }
        'remotion:still' { return 'REMOTION_RENDER' }
        'remotion:compositions' { return 'REMOTION_COMPOSITIONS' }
    }
    $bp = Get-Prop $Policy 'budget_policy' $null
    $rules = Get-Prop $bp 'operation_required_templates' $null
    if ($null -ne $rules) {
        foreach ($prop in $rules.PSObject.Properties) {
            if ((Get-NormalizedOperationName ([string]$prop.Name)) -eq $normalized) {
                $v = [string]$prop.Value
                if (-not [string]::IsNullOrWhiteSpace($v)) { return $v }
            }
        }
    }
    return $null
}

function Get-RemotionActionFromInvocation {
    param([string]$Command = '', [string[]]$Arguments = @())
    $actionSet = @('compositions', 'render', 'still')
    $tokens = @()
    if (-not [string]::IsNullOrWhiteSpace($Command)) { $tokens += [string]$Command }
    foreach ($a in @($Arguments)) { if ($null -ne $a) { $tokens += [string]$a } }
    for ($i = 0; $i -lt $tokens.Count; $i++) {
        $raw = $tokens[$i].Trim().Trim('"').Trim("'")
        if ([string]::IsNullOrWhiteSpace($raw)) { continue }
        $lower = $raw.Replace('\', '/').ToLowerInvariant()
        $leaf = ($lower -split '/')[-1]
        $isRemotionLauncher = $false
        if ($leaf -match '^remotion-cli\.(js|cjs|mjs)$' -or $leaf -match '^stub-remotion-cli\.js$') { $isRemotionLauncher = $true }
        elseif ($leaf -in @('remotion', 'remotion.cmd', 'remotion.exe', 'remotion.ps1')) { $isRemotionLauncher = $true }
        elseif ($lower -match '@remotion/cli' -and $lower -match 'remotion') { $isRemotionLauncher = $true }
        elseif ($i -gt 0 -and (($tokens[$i - 1].Trim().ToLowerInvariant() -in @('npx', 'npm', 'pnpm', 'yarn')) -or ($tokens[0].Trim().ToLowerInvariant() -in @('npx', 'npm', 'pnpm', 'yarn'))) -and $leaf -eq 'remotion') { $isRemotionLauncher = $true }
        if (-not $isRemotionLauncher) { continue }
        for ($j = $i + 1; $j -lt $tokens.Count; $j++) {
            $cand = $tokens[$j].Trim().Trim('"').Trim("'").ToLowerInvariant()
            if ([string]::IsNullOrWhiteSpace($cand) -or $cand.StartsWith('-')) { continue }
            if ($cand -in $actionSet) { return $cand }
            break
        }
    }
    return $null
}

function ConvertTo-StrictLongField {
    param($Value, [string]$Field, [bool]$AllowNegative = $false, [switch]$AllowNumericString)
    if ($null -eq $Value) { return [pscustomobject]@{present = $false; ok = $true; value = $null; error = $null} }
    if ($Value -is [string]) {
        if ($AllowNumericString) {
            $parsed = [int64]0
            if ([int64]::TryParse($Value.Trim(), [System.Globalization.NumberStyles]::Integer, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$parsed)) {
                if (-not $AllowNegative -and $parsed -lt 0) {
                    return [pscustomobject]@{present = $true; ok = $false; value = $parsed; error = "$Field must not be negative"}
                }
                return [pscustomobject]@{present = $true; ok = $true; value = $parsed; error = $null}
            }
        }
        return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be an integer, got format String"}
    }
    if ($Value -is [bool] -or $Value -is [DateTime]) {
        return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be an integer, got format $($Value.GetType().Name)"}
    }
    try {
        $d = [double]$Value
        if ([double]::IsNaN($d) -or [double]::IsInfinity($d) -or [math]::Floor($d) -ne $d) {
            return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be an integer"}
        }
        if ([math]::Abs($d) -gt 9223372036854774784.0) {
            return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field is out of int64 range"}
        }
        $v = [int64]$d
    } catch {
        return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field is not a valid integer: $($_.Exception.Message)"}
    }
    if (-not $AllowNegative -and $v -lt 0) {
        return [pscustomobject]@{present = $true; ok = $false; value = $v; error = "$Field must not be negative"}
    }
    return [pscustomobject]@{present = $true; ok = $true; value = $v; error = $null}
}

function ConvertTo-StrictDoubleField {
    param($Value, [string]$Field, [switch]$AllowNumericString)
    if ($null -eq $Value) { return [pscustomobject]@{present = $false; ok = $true; value = $null; error = $null} }
    if ($Value -is [string]) {
        if ($AllowNumericString) {
            $parsed = [double]0
            if ([double]::TryParse($Value.Trim(), [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$parsed)) {
                if ([double]::IsNaN($parsed) -or [double]::IsInfinity($parsed) -or $parsed -lt 0) {
                    return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be a non-negative number"}
                }
                return [pscustomobject]@{present = $true; ok = $true; value = $parsed; error = $null}
            }
        }
        return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be numeric"}
    }
    if ($Value -is [bool] -or $Value -is [DateTime]) {
        return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be numeric"}
    }
    try {
        $d = [double]$Value
        if ([double]::IsNaN($d) -or [double]::IsInfinity($d) -or $d -lt 0) {
            return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field must be a non-negative number"}
        }
        return [pscustomobject]@{present = $true; ok = $true; value = $d; error = $null}
    } catch {
        return [pscustomobject]@{present = $true; ok = $false; value = $null; error = "$Field is not numeric"}
    }
}

function Get-NullableLongField {
    param($Value, [string]$Field, [bool]$AllowNegative = $false)
    $r = ConvertTo-StrictLongField -Value $Value -Field $Field -AllowNegative $AllowNegative
    return [pscustomobject]@{ok = $r.ok; value = $r.value; error = $r.error}
}

function Get-NullableDoubleField {
    param($Value, [string]$Field)
    $r = ConvertTo-StrictDoubleField -Value $Value -Field $Field
    return [pscustomobject]@{ok = $r.ok; value = $r.value; error = $r.error}
}

function Read-BudgetFileDocument {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$Path
    )
    $res = [ordered]@{
        ok = $false
        error = $null
        path = $null
        json = $null
        profile = $null
        profile_source = $null
        overrides = [ordered]@{}
        present = [ordered]@{}
    }
    try { $p = Get-NormalizedFullPath $Path } catch { $res.error = "budget_file_invalid_path: $Path"; return [pscustomobject]$res }
    $res.path = $p
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { $res.error = "budget_file_not_found: $p"; return [pscustomobject]$res }
    if (-not (Test-AllowedDrive -Path $p -AllowedDrive $Context.AllowedDrive) -or -not (Test-PathInside -Child $p -Parent $Context.DetectedProjectRoot)) {
        $res.error = "budget_file_outside_allowed_project_drive: $p"; return [pscustomobject]$res
    }
    if ((Get-Item -LiteralPath $p).Length -gt 1048576) { $res.error = 'budget_file_too_large'; return [pscustomobject]$res }
    try {
        $text = Get-Content -LiteralPath $p -Raw -Encoding utf8
        if ([string]::IsNullOrWhiteSpace($text)) { throw 'empty budget file' }
        $json = $text | ConvertFrom-Json -ErrorAction Stop
        if ($null -eq $json -or $json -is [string] -or $json -is [array]) { throw 'budget file root must be a JSON object' }
    } catch {
        $res.error = "budget_file_malformed_json: $($_.Exception.Message)"; return [pscustomobject]$res
    }
    $res.json = $json
    $bpProp = $json.PSObject.Properties['budget_profile']
    $otProp = $json.PSObject.Properties['operation_type']
    $bpVal = if ($null -ne $bpProp -and $null -ne $bpProp.Value) { ([string]$bpProp.Value).Trim() } else { '' }
    $otVal = if ($null -ne $otProp -and $null -ne $otProp.Value) { ([string]$otProp.Value).Trim() } else { '' }
    if (-not [string]::IsNullOrWhiteSpace($bpVal) -and -not [string]::IsNullOrWhiteSpace($otVal) -and -not [string]::Equals($bpVal, $otVal, [StringComparison]::OrdinalIgnoreCase)) {
        $res.error = "budget_file_conflicting_profile_fields: budget_profile=$bpVal operation_type=$otVal"; return [pscustomobject]$res
    }
    if (-not [string]::IsNullOrWhiteSpace($bpVal)) { $res.profile = $bpVal; $res.profile_source = 'budget_profile' }
    elseif (-not [string]::IsNullOrWhiteSpace($otVal)) { $res.profile = $otVal; $res.profile_source = 'operation_type' }
    if ([string]::IsNullOrWhiteSpace([string]$res.profile)) { $res.error = 'budget_file_profile_missing: budget_profile or operation_type is required'; return [pscustomobject]$res }

    $map = @(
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
        @('estimated_temp_bytes', 'estimated_temp_bytes'),
        @('high_occupancy', 'high_occupancy')
    )
    foreach ($m in $map) {
        $prop = $json.PSObject.Properties[$m[0]]
        if ($null -eq $prop) { continue }
        $canonical = $m[1]
        if ($res.present.Contains($canonical)) {
            $oldJson = $res.overrides[$canonical] | ConvertTo-Json -Compress -Depth 4
            $newJson = $prop.Value | ConvertTo-Json -Compress -Depth 4
            if ($oldJson -ne $newJson) {
                $res.error = "budget_file_conflicting_field_alias: $($m[0]) conflicts with previously supplied $canonical"; return [pscustomobject]$res
            }
        }
        $res.overrides[$canonical] = $prop.Value
        $res.present[$canonical] = $true
    }
    $res.ok = $true
    return [pscustomobject]$res
}

function Initialize-BudgetDecisionFields {
    param([string]$Operation, [string]$BudgetProfile, [string]$PolicyVersion)
    return [ordered]@{
        operation = $Operation
        budget_profile = if ([string]::IsNullOrWhiteSpace($BudgetProfile)) { $null } else { $BudgetProfile }
        required_budget_profile = $null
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
    $profileName = if ([string]::IsNullOrWhiteSpace($BudgetProfile)) { '' } else { $BudgetProfile.Trim() }
    $fields = Initialize-BudgetDecisionFields -Operation $Operation -BudgetProfile $profileName -PolicyVersion $version
    $requiredProfile = Get-RequiredBudgetTemplateForOperation -Policy $policy -Operation $Operation
    $fields.required_budget_profile = $requiredProfile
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
    $fromFile = @{}
    if (-not [string]::IsNullOrWhiteSpace($BudgetFile)) {
        if (-not [string]::IsNullOrWhiteSpace($BudgetProfile)) {
            $failed = $true
            $blockers.Add('both_budget_profile_and_budget_file_provided')
        } else {
            $doc = Read-BudgetFileDocument -Context $Context -Path $BudgetFile
            if (-not $doc.ok) {
                $failed = $true
                $blockers.Add([string]$doc.error)
            } else {
                $profileName = [string]$doc.profile
                $fields.budget_profile = $profileName
                foreach ($k in @($doc.overrides.Keys)) {
                    $req[$k] = $doc.overrides[$k]
                }
                foreach ($k in @($doc.present.Keys)) { $fromFile[$k] = $true }
                if ($doc.present.Contains('high_occupancy')) { $req.high_occupancy = [bool]$req.high_occupancy }
            }
        }
    }
    $normalizedOperation = Get-NormalizedOperationName $Operation
    if (-not $failed -and $null -eq $requiredProfile -and $normalizedOperation -match '^remotion(:|$)') {
        $failed = $true
        $failDecision = 'BLOCKED_BUDGET_INVALID'
        $failExit = 7
        $blockers.Add("unknown_remotion_operation_not_allowed: $Operation")
    }
    if ([string]::IsNullOrWhiteSpace($profileName) -and -not $failed) {
        $failed = $true
        $failDecision = 'BLOCKED_BUDGET_MISSING'
        $blockers.Add('missing_budget_profile_or_budget_file')
        if ($requiredProfile) { $blockers.Add("operation_requires_budget_template: operation=$Operation required=$requiredProfile") }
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
            $profileName = [string]$tp.Name
            $template = $tp.Value
            $fields.budget_profile = $profileName
        }
    }
    if (-not $failed -and $template -and $requiredProfile) {
        if (-not [string]::Equals($profileName, $requiredProfile, [StringComparison]::OrdinalIgnoreCase)) {
            $failed = $true
            $failDecision = 'BLOCKED_BUDGET_INVALID'
            $failExit = 7
            $blockers.Add("operation_budget_template_mismatch: operation=$Operation required=$requiredProfile provided=$profileName")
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
    $expectedIn = $null; $safetyIn = $null; $widthIn = $null; $heightIn = $null; $framesIn = $null; $durIn = $null; $fpsIn = $null; $cacheIn = $null; $tempIn = $null
    if (-not $failed -and $template) {
        $expectedIn = ConvertTo-StrictLongField -Value $req.expected_additional_bytes -Field 'expected_additional_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('expected_additional_bytes'))
        if (-not $expectedIn.ok) { $blockers.Add($expectedIn.error); $failed = $true }
        $safetyIn = ConvertTo-StrictLongField -Value $req.safety_margin_bytes -Field 'safety_margin_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('safety_margin_bytes'))
        if (-not $safetyIn.ok) { $blockers.Add($safetyIn.error); $failed = $true }
        $widthIn = ConvertTo-StrictLongField -Value $req.width -Field 'width' -AllowNumericString:(-not $fromFile.ContainsKey('width'))
        if (-not $widthIn.ok) { $blockers.Add($widthIn.error); $failed = $true }
        $heightIn = ConvertTo-StrictLongField -Value $req.height -Field 'height' -AllowNumericString:(-not $fromFile.ContainsKey('height'))
        if (-not $heightIn.ok) { $blockers.Add($heightIn.error); $failed = $true }
        $framesIn = ConvertTo-StrictLongField -Value $req.estimated_frames -Field 'estimated_frames' -AllowNumericString:(-not $fromFile.ContainsKey('estimated_frames'))
        if (-not $framesIn.ok) { $blockers.Add($framesIn.error); $failed = $true }
        $durIn = ConvertTo-StrictDoubleField -Value $req.duration_seconds -Field 'duration_seconds' -AllowNumericString:(-not $fromFile.ContainsKey('duration_seconds'))
        if (-not $durIn.ok) { $blockers.Add($durIn.error); $failed = $true }
        $fpsIn = ConvertTo-StrictDoubleField -Value $req.fps -Field 'fps' -AllowNumericString:(-not $fromFile.ContainsKey('fps'))
        if (-not $fpsIn.ok) { $blockers.Add($fpsIn.error); $failed = $true }
        $cacheIn = ConvertTo-StrictLongField -Value $req.estimated_cache_bytes -Field 'estimated_cache_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('estimated_cache_bytes'))
        if (-not $cacheIn.ok) { $blockers.Add($cacheIn.error); $failed = $true }
        $tempIn = ConvertTo-StrictLongField -Value $req.estimated_temp_bytes -Field 'estimated_temp_bytes' -AllowNumericString:(-not $fromFile.ContainsKey('estimated_temp_bytes'))
        if (-not $tempIn.ok) { $blockers.Add($tempIn.error); $failed = $true }
        if ($req.format -isnot [string] -and $null -ne $req.format) {
            $blockers.Add('format must be a string'); $failed = $true
        }
        if ($failed) { $failDecision = 'BLOCKED_BUDGET_INVALID'; $failExit = 7 }
    }
    if (-not $failed -and $template) {
        $method = [string](Get-Prop $template 'budget_method' 'fixed')
        $templateHigh = [bool](Get-Prop $template 'high_occupancy' $false)
        $minSafety = [int64](Get-Prop $template 'min_safety_margin_bytes' 0)
        $defaultSafety = [int64](Get-Prop $template 'safety_margin_bytes' $minSafety)
        $safety = if ($safetyIn.present) { [int64]$safetyIn.value } else { $defaultSafety }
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
        $high = $false
        if (-not $failed) {
            if ($method -eq 'render_formula') {
                if ($expectedIn.present) {
                    $failed = $true
                    $blockers.Add('explicit_expected_additional_bytes_not_allowed_for_render_formula')
                } else {
                    $missing = New-Object System.Collections.Generic.List[string]
                    $invalid = New-Object System.Collections.Generic.List[string]
                    $widthVal = [int64]0
                    $heightVal = [int64]0
                    $framesVal = [int64]0
                    $cacheVal = [int64]0
                    $tempVal = [int64]0
                    $fmt = ''
                    if (-not $widthIn.present) { $missing.Add('Width') }
                    elseif ([int64]$widthIn.value -le 0) { $invalid.Add('width_must_be_positive') }
                    else { $widthVal = [int64]$widthIn.value }
                    if (-not $heightIn.present) { $missing.Add('Height') }
                    elseif ([int64]$heightIn.value -le 0) { $invalid.Add('height_must_be_positive') }
                    else { $heightVal = [int64]$heightIn.value }
                    if ($framesIn.present) {
                        if ([int64]$framesIn.value -le 0) { $invalid.Add('estimated_frames_must_be_positive') }
                        else { $framesVal = [int64]$framesIn.value }
                        if ($durIn.present -and $durIn.value -le 0) { $invalid.Add('duration_seconds_must_be_positive') }
                        if ($fpsIn.present -and $fpsIn.value -le 0) { $invalid.Add('fps_must_be_positive') }
                    } else {
                        if ($durIn.present -and $durIn.value -le 0) { $invalid.Add('duration_seconds_must_be_positive') }
                        if ($fpsIn.present -and $fpsIn.value -le 0) { $invalid.Add('fps_must_be_positive') }
                        if ($durIn.present -and $fpsIn.present -and $durIn.value -gt 0 -and $fpsIn.value -gt 0) {
                            $derived = [double]$durIn.value * [double]$fpsIn.value
                            if ([double]::IsNaN($derived) -or [double]::IsInfinity($derived) -or $derived -gt 9223372036854774784.0) { $invalid.Add('derived_frames_out_of_range') }
                            else {
                                $framesVal = [int64][math]::Ceiling($derived)
                                if ($framesVal -le 0) { $invalid.Add('estimated_frames_must_be_positive') }
                            }
                        } else {
                            $missing.Add('EstimatedFrames_or_DurationSeconds+Fps')
                        }
                    }
                    if ([string]::IsNullOrWhiteSpace([string]$req.format)) { $missing.Add('Format') }
                    else {
                        $fmt = ([string]$req.format).Trim().ToLowerInvariant()
                        $bppTableTmp = Get-Prop $template 'format_bytes_per_pixel' $null
                        if ($null -eq $bppTableTmp -or $null -eq $bppTableTmp.PSObject.Properties[$fmt]) {
                            $invalid.Add("unsupported_render_format_in_budget_template: $fmt")
                        }
                    }
                    $minCache = [int64](Get-Prop $template 'estimated_cache_bytes' 0)
                    $minTemp = [int64](Get-Prop $template 'estimated_temp_bytes' 0)
                    if (-not $cacheIn.present) { $missing.Add('EstimatedCacheBytes') }
                    else {
                        $cacheVal = [int64]$cacheIn.value
                        if ($cacheVal -le 0) { $invalid.Add('cache_estimate_must_be_positive') }
                        elseif ($cacheVal -lt $minCache) { $invalid.Add("cache_estimate_below_template_minimum: provided=$cacheVal minimum=$minCache") }
                    }
                    if (-not $tempIn.present) { $missing.Add('EstimatedTempBytes') }
                    else {
                        $tempVal = [int64]$tempIn.value
                        if ($tempVal -le 0) { $invalid.Add('temp_estimate_must_be_positive') }
                        elseif ($tempVal -lt $minTemp) { $invalid.Add("temp_estimate_below_template_minimum: provided=$tempVal minimum=$minTemp") }
                    }
                    if ($missing.Count -gt 0) { $blockers.Add("render_budget_inputs_required: missing " + ($missing.ToArray() -join ',')) }
                    foreach ($iv in $invalid.ToArray()) { $blockers.Add($iv) }
                    if ($missing.Count -gt 0 -or $invalid.Count -gt 0) {
                        $failed = $true
                    } else {
                        try {
                            $bppTable = Get-Prop $template 'format_bytes_per_pixel' $null
                            $bpp = [double]$bppTable.PSObject.Properties[$fmt].Value
                            $pixels = [double]$widthVal * [double]$heightVal * [double]$framesVal
                            $outputD = $pixels * $bpp
                            if ([double]::IsNaN($outputD) -or [double]::IsInfinity($outputD) -or $outputD -gt 9223372036854774784.0) { throw 'render output byte estimate out of range' }
                            $outputBytes = [int64][math]::Ceiling($outputD)
                            $interFactor = [double](Get-Prop $template 'intermediate_factor' 1.5)
                            $interD = [double]$outputBytes * $interFactor
                            if ([double]::IsNaN($interD) -or [double]::IsInfinity($interD) -or $interD -gt 9223372036854774784.0) { throw 'render intermediate byte estimate out of range' }
                            $intermediateBytes = [int64][math]::Ceiling($interD)
                            $expectedD = [double]$outputBytes + [double]$intermediateBytes + [double]$cacheVal + [double]$tempVal
                            if ($expectedD -gt 9223372036854774784.0) { throw 'render total byte estimate out of range' }
                            $expected = [int64]$expectedD
                            $components = [ordered]@{
                                width = [int64]$widthVal
                                height = [int64]$heightVal
                                frames = [int64]$framesVal
                                fps = if ($fpsIn.present) { $fpsIn.value } else { $null }
                                duration_seconds = if ($durIn.present) { $durIn.value } else { $null }
                                format = $fmt
                                bytes_per_pixel_per_frame = $bpp
                                output_bytes = $outputBytes
                                intermediate_factor = $interFactor
                                intermediate_bytes = $intermediateBytes
                                estimated_cache_bytes = $cacheVal
                                estimated_temp_bytes = $tempVal
                                bundle_cache = [bool]$policy.remotion.bundle_cache
                                cache_policy = 'bundle_cache_false_fixed_by_governance'
                                formula = 'ceil(width*height*frames*bytes_per_pixel) + ceil(output*intermediate_factor) + cache_bytes + temp_bytes'
                            }
                            $renderInputs = [ordered]@{width = [int64]$widthVal; height = [int64]$heightVal; frames = [int64]$framesVal; format = $fmt; cache_bytes = $cacheVal; temp_bytes = $tempVal}
                        } catch {
                            $failed = $true
                            $blockers.Add("render_budget_calculation_invalid: $($_.Exception.Message)")
                        }
                    }
                }
            } else {
                $defaultExpected = [int64](Get-Prop $template 'default_expected_additional_bytes' 0)
                $minExpected = [int64](Get-Prop $template 'min_expected_additional_bytes' 0)
                $maxExpected = [int64](Get-Prop $template 'max_expected_additional_bytes' 0)
                $expected = if ($expectedIn.present) { [int64]$expectedIn.value } else { $defaultExpected }
                if ($expected -lt 0) { $failed = $true; $blockers.Add('negative_expected_additional_bytes') }
                elseif ($expected -lt $minExpected) { $failed = $true; $blockers.Add("expected_additional_bytes_below_template_minimum: provided=$expected minimum=$minExpected") }
                elseif ($maxExpected -gt 0 -and $expected -gt $maxExpected) { $failed = $true; $blockers.Add("expected_additional_bytes_above_template_maximum: provided=$expected maximum=$maxExpected") }
                $components = [ordered]@{
                    method = 'fixed_template'
                    template_default_expected_additional_bytes = $defaultExpected
                    min_expected_additional_bytes = $minExpected
                    max_expected_additional_bytes = if ($maxExpected -gt 0) { $maxExpected } else { $null }
                    template_high_occupancy = $templateHigh
                }
                $cal = Get-Prop $template 'calibration' $null
                if ($null -ne $cal) { $components['calibration'] = $cal }
            }
        }
        if ($failed) {
            if ($failDecision -eq 'BLOCKED_BUDGET_INVALID') { $failExit = 7 }
        } elseif (-not $failed) {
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
    if ($failDecision -eq 'BLOCKED_BUDGET_INVALID') { $failExit = 7 }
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
        [Parameter(Mandatory)][int64]$HardLimitBytes,
        [string]$Command = '',
        [string[]]$Arguments = @(),
        $BudgetExpectedTotalBytes = $null,
        [switch]$ConsumeOnSuccess
    )
    $bp = Get-Prop $Context.Policy 'budget_policy' $null
    $approvalPolicy = Get-Prop $bp 'approval_policy' $null
    $record = [ordered]@{
        provided = $true
        valid = $false
        path = $null
        reason = $null
        approval = $null
        protocol_version = [string](Get-Prop $approvalPolicy 'protocol_version' 'UNKNOWN')
        legacy_approval = $false
        legacy_approval_fields_present = @()
        trust_root = [ordered]@{
            ok = $false
            source_kind = 'not_loaded'
            path = $null
            trusted_key_count = 0
            trust_root_sha256 = $null
            acl_checked = $false
            acl_check_skipped_reason = $null
            reason = $null
        }
        identity_authentication = [ordered]@{
            verified = $false
            reason = 'not_evaluated'
            authentication_method = 'digital_signature_pinned_public_key'
            trusted_key_configured = $false
            approver_identity = $null
            public_key_fingerprint = $null
            signature_algorithm = $null
            signature_verified = $false
            legacy_unsigned_approval_accepted = $false
        }
        operation_authorization = [ordered]@{
            verified = $false
            reason = 'not_evaluated'
            operation = $Operation
            approved_operation = $null
            budget_profile = $BudgetProfile
            required_budget_template = $null
            approved_required_budget_template = $null
            task_id = $null
            policy_version = $null
            approval_version = $null
            controlled_validation_scope = $null
            approved_command_hash = $null
            actual_command_hash = $null
            approved_arguments_hash = $null
            actual_arguments_hash = $null
            nonce = $null
            valid_window_ok = $false
            not_before_utc = $null
            expires_utc = $null
            replay_ok = $false
        }
        capacity_budget = [ordered]@{
            verified = $false
            reason = 'not_evaluated'
            projected_root_bytes = $ProjectedRootBytes
            maximum_project_size_bytes = $null
            maximum_run_directory_bytes = $null
            maximum_run_directory_bytes_limit = [int64](Get-Prop $approvalPolicy 'maximum_run_directory_bytes_limit' 0)
            warning_bytes = $WarningBytes
            hard_limit_bytes = $HardLimitBytes
            budget_expected_total_bytes = $BudgetExpectedTotalBytes
        }
        replay_protection = [ordered]@{
            checked = $false
            consumed = $false
            ledger_dir = $null
            ledger_id = $null
            approval_id_hash = $null
            nonce_hash = $null
            journal_entry_count = 0
            reason = $null
        }
    }
    $ident = $record.identity_authentication
    $opAuth = $record.operation_authorization
    $capBudget = $record.capacity_budget
    $replay = $record.replay_protection
    $fail = {
        param([string]$Reason, [string]$IdentityReason = '', [string]$OperationReason = '', [string]$CapacityReason = '')
        $record['reason'] = $Reason
        if ($IdentityReason) { $ident['reason'] = $IdentityReason }
        if ($OperationReason) { $opAuth['reason'] = $OperationReason }
        if ($CapacityReason) { $capBudget['reason'] = $CapacityReason }
        return [pscustomobject]$record
    }
    if ($ProjectedRootBytes -ge $HardLimitBytes) {
        $capBudget['reason'] = 'approval_cannot_override_hard_limit'
        return (& $fail 'approval_cannot_override_hard_limit' '' '' 'approval_cannot_override_hard_limit')
    }
    if (-not $Context.ControlledFixture) {
        $allowReal = [bool](Get-Prop $approvalPolicy 'allow_real_context_controlled_validation' $false)
        $allowedOps = @(Get-Prop $approvalPolicy 'real_context_allowed_operations' @())
        if (-not $allowReal -or $allowedOps -notcontains $Operation) {
            $opAuth['reason'] = 'approval_not_allowed_in_real_context_for_operation'
            return (& $fail 'approval_not_allowed_in_real_context_for_operation' '' 'approval_not_allowed_in_real_context_for_operation')
        }
    }
    if ([bool](Get-Prop $approvalPolicy 'require_digital_signature' $false) -ne $true) {
        $ident['reason'] = 'policy_does_not_require_digital_signature_fail_closed'
        return (& $fail 'policy_does_not_require_digital_signature_fail_closed' 'policy_does_not_require_digital_signature_fail_closed')
    }
    if ((Get-ApprovalPropertyValue -Object $approvalPolicy -Name 'trusted_public_keys').present) {
        $ident['reason'] = 'approval_policy_inline_trusted_public_keys_forbidden_fail_closed'
        return (& $fail 'approval_policy_inline_trusted_public_keys_forbidden_fail_closed' 'approval_policy_inline_trusted_public_keys_forbidden_fail_closed')
    }
    try {
        $p = Get-NormalizedFullPath $Path
        $record['path'] = $p
        if (-not (Test-AllowedDrive -Path $p -AllowedDrive $Context.AllowedDrive) -or -not (Test-PathInside -Child $p -Parent $Context.DetectedProjectRoot)) {
            return (& $fail 'approval_file_outside_allowed_project_drive')
        }
        if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return (& $fail 'approval_file_not_found') }
        $a = Get-Content -LiteralPath $p -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable -DateKind String -Depth 20 -ErrorAction Stop
        if ($null -eq $a) { return (& $fail 'approval_file_empty') }
        if ($a -isnot [System.Collections.IDictionary]) { return (& $fail 'approval_root_must_be_json_object') }

        # FIX-03 and older approval JSON files were unsigned trusted-by-assertion files.
        # They must never authorize a high-occupancy operation again.
        $legacyPresent = @()
        foreach ($lf in $script:ApprovalProtocolLegacyFields) {
            if ($a.Contains($lf)) { $legacyPresent += $lf }
        }
        $record['legacy_approval_fields_present'] = @($legacyPresent)
        if ($legacyPresent.Count -gt 0) {
            $record['legacy_approval'] = $true
            $ident['reason'] = 'legacy_unsigned_approval_format_rejected'
            return (& $fail 'legacy_unsigned_approval_format_rejected' 'legacy_unsigned_approval_format_rejected')
        }

        # Reject unexpected / unsigned extra fields (protocol has an exact signed field set).
        $allowedFields = @($script:ApprovalProtocolAllFields)
        $unknown = @()
        foreach ($k in @($a.Keys)) {
            if ($allowedFields -notcontains [string]$k) { $unknown += [string]$k }
        }
        if ($unknown.Count -gt 0) {
            return (& $fail ("approval_unexpected_field_" + $unknown[0]))
        }

        # Required fields presence and basic type checks.
        foreach ($field in $script:ApprovalProtocolAllFields) {
            if (-not $a.Contains($field) -or $null -eq $a[$field]) {
                $identityReason = if ($field -in @('signature', 'public_key_fingerprint', 'signature_algorithm', 'approver_identity')) { "approval_missing_field_$field" } else { '' }
                return (& $fail "approval_missing_field_$field" $identityReason)
            }
            if ($field -in @('maximum_project_size_bytes', 'maximum_run_directory_bytes')) {
                $v = $a[$field]
                $isInteger = ($v -is [int]) -or ($v -is [long]) -or ($v -is [int16]) -or ($v -is [byte]) -or ($v -is [uint32]) -or ($v -is [uint64])
                if (-not $isInteger) {
                    $capBudget['reason'] = "approval_field_type_invalid_$field"
                    return (& $fail "approval_field_type_invalid_$field" '' '' "approval_field_type_invalid_$field")
                }
            } else {
                if ($a[$field] -isnot [string] -or [string]::IsNullOrWhiteSpace([string]$a[$field])) {
                    return (& $fail "approval_field_type_invalid_$field")
                }
            }
        }

        $approvalId = [string]$a['approval_id']
        $approvalVersion = [string]$a['approval_version']
        $taskId = [string]$a['task_id']
        $policyVersion = [string]$a['policy_version']
        $approverIdentity = [string]$a['approver_identity']
        $approvalTimestampRaw = [string]$a['approval_timestamp']
        $expirationTimestampRaw = [string]$a['expiration_timestamp']
        $approvedOperation = [string]$a['approved_operation']
        $approvedRequiredTemplate = [string]$a['required_budget_template']
        $maxProjectBytes = [int64]$a['maximum_project_size_bytes']
        $maxRunDirBytes = [int64]$a['maximum_run_directory_bytes']
        $controlledScope = [string]$a['controlled_validation_scope']
        $approvedCommandHash = [string]$a['approved_command_hash']
        $approvedArgumentsHash = [string]$a['approved_arguments_hash']
        $nonce = [string]$a['nonce']
        $publicKeyFingerprint = [string]$a['public_key_fingerprint']
        $signatureAlgorithm = [string]$a['signature_algorithm']
        $signatureRaw = [string]$a['signature']

        $opAuth['approved_operation'] = $approvedOperation
        $opAuth['approved_required_budget_template'] = $approvedRequiredTemplate
        $opAuth['task_id'] = $taskId
        $opAuth['policy_version'] = $policyVersion
        $opAuth['approval_version'] = $approvalVersion
        $opAuth['controlled_validation_scope'] = $controlledScope
        $opAuth['approved_command_hash'] = $approvedCommandHash
        $opAuth['approved_arguments_hash'] = $approvedArgumentsHash
        $opAuth['nonce'] = $nonce
        $ident['approver_identity'] = $approverIdentity
        $ident['public_key_fingerprint'] = $publicKeyFingerprint
        $ident['signature_algorithm'] = $signatureAlgorithm
        $capBudget['maximum_project_size_bytes'] = $maxProjectBytes
        $capBudget['maximum_run_directory_bytes'] = $maxRunDirBytes

        if ($approvalId -notmatch '^[A-Za-z0-9._:-]{1,256}$') { return (& $fail 'approval_id_format_invalid') }
        if ($nonce -notmatch '^[A-Za-z0-9._:-]{16,256}$') { return (& $fail 'approval_nonce_format_invalid') }
        if ($publicKeyFingerprint -notmatch '^[0-9a-f]{64}$') {
            $ident['reason'] = 'approval_public_key_fingerprint_format_invalid'
            return (& $fail 'approval_public_key_fingerprint_format_invalid' 'approval_public_key_fingerprint_format_invalid')
        }
        if ($approvedCommandHash -notmatch '^sha256:[0-9a-f]{64}$') { return (& $fail 'approval_command_hash_format_invalid') }
        if ($approvedArgumentsHash -notmatch '^sha256:[0-9a-f]{64}$') { return (& $fail 'approval_arguments_hash_format_invalid') }
        if ($signatureRaw -notmatch '^base64:[A-Za-z0-9+/]+={0,2}$') {
            $ident['reason'] = 'approval_signature_format_invalid'
            return (& $fail 'approval_signature_format_invalid' 'approval_signature_format_invalid')
        }
        $signatureB64 = $signatureRaw.Substring(7)
        try { $sigBytes = [Convert]::FromBase64String($signatureB64); if ($sigBytes.Length -eq 0) { throw 'empty' } }
        catch { $ident['reason'] = 'approval_signature_format_invalid'; return (& $fail 'approval_signature_format_invalid' 'approval_signature_format_invalid') }

        $dtRegex = '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,7})?Z$'
        if ($approvalTimestampRaw -notmatch $dtRegex -or $expirationTimestampRaw -notmatch $dtRegex) {
            $opAuth['reason'] = 'approval_timestamp_format_invalid'
            return (& $fail 'approval_timestamp_format_invalid' '' 'approval_timestamp_format_invalid')
        }
        try {
            $approvalTime = [DateTime]::Parse($approvalTimestampRaw, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind).ToUniversalTime()
            $expirationTime = [DateTime]::Parse($expirationTimestampRaw, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind).ToUniversalTime()
        } catch {
            $opAuth['reason'] = 'approval_timestamp_parse_failed'
            return (& $fail 'approval_timestamp_parse_failed' '' 'approval_timestamp_parse_failed')
        }
        $opAuth['not_before_utc'] = $approvalTimestampRaw
        $opAuth['expires_utc'] = $expirationTimestampRaw

        # Identity authentication: load external trust root, find pinned trusted key,
        # verify signature over exact canonical payload. Policy is never a trust root.
        $trustRoot = Read-ApprovalTrustRoot -Context $Context
        $record['trust_root'] = [ordered]@{
            ok = [bool]$trustRoot.ok
            source_kind = [string]$trustRoot.source_kind
            path = $trustRoot.path
            trusted_key_count = [int]$trustRoot.trusted_key_count
            trust_root_sha256 = $trustRoot.trust_root_sha256
            acl_checked = [bool]$trustRoot.acl_checked
            acl_check_skipped_reason = $trustRoot.acl_check_skipped_reason
            reason = $trustRoot.reason
            error = $trustRoot.error
        }
        if (-not $trustRoot.ok) {
            $reason = [string]$trustRoot.reason
            $ident['reason'] = $reason
            return (& $fail $reason $reason)
        }
        $keyEntry = Find-ApprovalTrustedPublicKey -TrustRoot $trustRoot -PublicKeyFingerprint $publicKeyFingerprint
        if ($null -eq $keyEntry) {
            $reason = 'approval_public_key_fingerprint_not_trusted'
            $ident['reason'] = $reason
            return (& $fail $reason $reason)
        }
        $ident['trusted_key_configured'] = $true
        $fStatus = Get-ApprovalPropertyValue -Object $keyEntry -Name 'status'
        $fSpki = Get-ApprovalPropertyValue -Object $keyEntry -Name 'public_key_spki_base64'
        $fIdentity = Get-ApprovalPropertyValue -Object $keyEntry -Name 'identity'
        $fAlgos = Get-ApprovalPropertyValue -Object $keyEntry -Name 'allowed_algorithms'
        $keyStatus = if ($fStatus.present) { [string]$fStatus.value } else { '' }
        $keySpki = if ($fSpki.present) { [string]$fSpki.value } else { '' }
        $keyIdentity = if ($fIdentity.present) { [string]$fIdentity.value } else { '' }
        $keyAlgorithms = if ($fAlgos.present) { @($fAlgos.value) } else { @() }
        $keyAlgorithmList = @($keyAlgorithms)
        $allowedAlgorithms = @(Get-Prop $approvalPolicy 'allowed_signature_algorithms' @())
        if ($script:ApprovalProtocolSupportedAlgorithms -notcontains $signatureAlgorithm -or $allowedAlgorithms -notcontains $signatureAlgorithm -or ($keyAlgorithmList.Count -gt 0 -and $keyAlgorithmList -notcontains $signatureAlgorithm)) {
            $ident['reason'] = 'approval_unsupported_or_disallowed_signature_algorithm'
            return (& $fail 'approval_unsupported_or_disallowed_signature_algorithm' 'approval_unsupported_or_disallowed_signature_algorithm')
        }
        if ([string]::IsNullOrWhiteSpace($keySpki)) {
            $ident['reason'] = 'approval_trusted_key_material_missing'
            return (& $fail 'approval_trusted_key_material_missing' 'approval_trusted_key_material_missing')
        }
        $computedKeyFp = $null
        try { $computedKeyFp = Get-ApprovalPublicKeyFingerprint -PublicKeySpkiBase64 $keySpki } catch {
            $ident['reason'] = 'approval_trusted_key_material_invalid'
            return (& $fail 'approval_trusted_key_material_invalid' 'approval_trusted_key_material_invalid')
        }
        if ($computedKeyFp -ne $publicKeyFingerprint) {
            $ident['reason'] = 'approval_trusted_key_material_fingerprint_mismatch'
            return (& $fail 'approval_trusted_key_material_fingerprint_mismatch' 'approval_trusted_key_material_fingerprint_mismatch')
        }
        $payloadBytes = $null
        try { $payloadBytes = Get-ApprovalSigningPayloadBytes -Approval $a } catch {
            $ident['reason'] = 'approval_signing_payload_invalid'
            return (& $fail 'approval_signing_payload_invalid' 'approval_signing_payload_invalid')
        }
        $sigOk = Test-ApprovalSignatureValue -PublicKeySpkiBase64 $keySpki -SignatureAlgorithm $signatureAlgorithm -PayloadBytes $payloadBytes -SignatureBase64 $signatureB64
        if (-not $sigOk) {
            $ident['reason'] = 'approval_signature_invalid'
            $ident['signature_verified'] = $false
            return (& $fail 'approval_signature_invalid' 'approval_signature_invalid')
        }
        $ident['signature_verified'] = $true
        if ($keyStatus -ne 'trusted') {
            $ident['reason'] = 'approval_trusted_key_not_active'
            return (& $fail 'approval_trusted_key_not_active' 'approval_trusted_key_not_active')
        }
        $fNotBefore = Get-ApprovalPropertyValue -Object $keyEntry -Name 'not_before_utc'
        $fNotAfter = Get-ApprovalPropertyValue -Object $keyEntry -Name 'not_after_utc'
        $keyNotBefore = if ($fNotBefore.present) { $fNotBefore.value } else { $null }
        $keyNotAfter = if ($fNotAfter.present) { $fNotAfter.value } else { $null }
        $now = [DateTime]::UtcNow
        if ($null -ne $keyNotBefore) {
            try { if ($now -lt (ConvertTo-UtcDateTimeValue $keyNotBefore)) { $ident['reason'] = 'approval_trusted_key_not_yet_valid'; return (& $fail 'approval_trusted_key_not_yet_valid' 'approval_trusted_key_not_yet_valid') } } catch { $ident['reason'] = 'approval_trusted_key_validity_invalid'; return (& $fail 'approval_trusted_key_validity_invalid' 'approval_trusted_key_validity_invalid') }
        }
        if ($null -ne $keyNotAfter) {
            try { if ($now -ge (ConvertTo-UtcDateTimeValue $keyNotAfter)) { $ident['reason'] = 'approval_trusted_key_expired'; return (& $fail 'approval_trusted_key_expired' 'approval_trusted_key_expired') } } catch { $ident['reason'] = 'approval_trusted_key_validity_invalid'; return (& $fail 'approval_trusted_key_validity_invalid' 'approval_trusted_key_validity_invalid') }
        }
        if ($keyIdentity -ne $approverIdentity) {
            $ident['reason'] = 'approval_approver_identity_mismatch_trusted_key'
            return (& $fail 'approval_approver_identity_mismatch_trusted_key' 'approval_approver_identity_mismatch_trusted_key')
        }
        $ident['verified'] = $true
        $ident['reason'] = $null

        # Approval validity window.
        $skew = [int](Get-Prop $approvalPolicy 'max_clock_skew_seconds' 300)
        $maxValidity = [int](Get-Prop $approvalPolicy 'max_validity_seconds' 3600)
        if ($maxValidity -le 0) { return (& $fail 'approval_policy_max_validity_invalid' '' 'approval_policy_max_validity_invalid') }
        if ($approvalTime -gt $now.AddSeconds($skew)) { return (& $fail 'approval_timestamp_in_future' '' 'approval_timestamp_in_future') }
        if ($expirationTime -le $approvalTime) { return (& $fail 'approval_expiration_not_after_timestamp' '' 'approval_expiration_not_after_timestamp') }
        if (($expirationTime - $approvalTime).TotalSeconds -gt ($maxValidity + $skew)) { return (& $fail 'approval_validity_window_exceeds_policy_maximum' '' 'approval_validity_window_exceeds_policy_maximum') }
        if ($now -ge $expirationTime) { return (& $fail 'approval_expired' '' 'approval_expired') }
        $opAuth['valid_window_ok'] = $true

        # Replay protection pre-check (single-use consumption happens after all checks pass).
        $replayCheck = Test-ApprovalReplayMarkers -Context $Context -ApprovalId $approvalId -Nonce $nonce
        $replay['checked'] = $true
        $replay['ledger_dir'] = $replayCheck.ledger_dir
        if (-not [bool](Get-Prop $replayCheck 'integrity_ok' $false)) {
            $r = [string](Get-Prop $replayCheck 'reason' 'approval_replay_ledger_corrupt_fail_closed')
            $replay['reason'] = $r
            $opAuth['replay_ok'] = $false
            return (& $fail $r '' $r)
        }
        if ($replayCheck.replayed) {
            $r = if ($replayCheck.approval_id_already_used) { 'approval_replay_detected_approval_id_already_used' } else { 'approval_replay_detected_nonce_already_used' }
            $replay['reason'] = $r
            $opAuth['replay_ok'] = $false
            return (& $fail $r '' $r)
        }
        $opAuth['replay_ok'] = $true

        # Operation authorization binding: version/task/scope/operation/template/command/arguments.
        $protocolVersionExpected = [string](Get-Prop $approvalPolicy 'protocol_version' '')
        $taskIdExpected = [string](Get-Prop $approvalPolicy 'task_id' '')
        $policyVersionExpected = [string](Get-Prop $bp 'policy_version' '')
        $scopeExpected = [string](Get-Prop $approvalPolicy 'required_real_context_validation_scope' 'controlled_validation')
        $requiredProfile = Get-RequiredBudgetTemplateForOperation -Policy $Context.Policy -Operation $Operation
        $opAuth['required_budget_template'] = $requiredProfile
        if ($approvalVersion -ne $protocolVersionExpected) { return (& $fail 'approval_version_mismatch' '' 'approval_version_mismatch') }
        if ([string]::IsNullOrWhiteSpace($taskIdExpected) -or $taskId -ne $taskIdExpected) { return (& $fail 'approval_task_id_mismatch' '' 'approval_task_id_mismatch') }
        if ([string]::IsNullOrWhiteSpace($policyVersionExpected) -or $policyVersion -ne $policyVersionExpected) { return (& $fail 'approval_policy_version_mismatch' '' 'approval_policy_version_mismatch') }
        if ($controlledScope -ne $scopeExpected) { return (& $fail 'approval_validation_scope_mismatch' '' 'approval_validation_scope_mismatch') }
        if ($approvedOperation -ne $Operation) { return (& $fail 'approval_operation_mismatch' '' 'approval_operation_mismatch') }
        if ($approvedRequiredTemplate -ne $BudgetProfile) { return (& $fail 'approval_budget_template_mismatch' '' 'approval_budget_template_mismatch') }
        if ($requiredProfile -and $approvedRequiredTemplate -ne $requiredProfile) { return (& $fail 'approval_required_budget_template_not_policy_mapping' '' 'approval_required_budget_template_not_policy_mapping') }
        if ([string]::IsNullOrWhiteSpace($Command)) { return (& $fail 'approval_actual_command_missing_for_hash_binding' '' 'approval_actual_command_missing_for_hash_binding') }
        $actualCommandHash = Get-ApprovalCommandHash -Command $Command
        $actualArgumentsHash = Get-ApprovalArgumentsHash -Arguments $Arguments
        $opAuth['actual_command_hash'] = $actualCommandHash
        $opAuth['actual_arguments_hash'] = $actualArgumentsHash
        if ($approvedCommandHash -ne $actualCommandHash) { return (& $fail 'approval_command_hash_mismatch' '' 'approval_command_hash_mismatch') }
        if ($approvedArgumentsHash -ne $actualArgumentsHash) { return (& $fail 'approval_arguments_hash_mismatch' '' 'approval_arguments_hash_mismatch') }

        # Capacity budget binding. Hard limit can never be overridden.
        if ($maxProjectBytes -le 0 -or $maxProjectBytes -gt $HardLimitBytes) {
            $capBudget['reason'] = 'approval_maximum_project_size_bytes_exceeds_policy_hard_limit'
            return (& $fail 'approval_maximum_project_size_bytes_exceeds_policy_hard_limit' '' '' 'approval_maximum_project_size_bytes_exceeds_policy_hard_limit')
        }
        $runDirLimit = [int64](Get-Prop $approvalPolicy 'maximum_run_directory_bytes_limit' 0)
        if ($runDirLimit -le 0) {
            $capBudget['reason'] = 'approval_run_directory_limit_not_configured_fail_closed'
            return (& $fail 'approval_run_directory_limit_not_configured_fail_closed' '' '' 'approval_run_directory_limit_not_configured_fail_closed')
        }
        if ($maxRunDirBytes -le 0 -or $maxRunDirBytes -gt $runDirLimit) {
            $capBudget['reason'] = 'approval_maximum_run_directory_bytes_exceeds_policy_limit'
            return (& $fail 'approval_maximum_run_directory_bytes_exceeds_policy_limit' '' '' 'approval_maximum_run_directory_bytes_exceeds_policy_limit')
        }
        if ($null -ne $BudgetExpectedTotalBytes) {
            $expectedTotalVal = [int64]$BudgetExpectedTotalBytes
            if ($maxRunDirBytes -lt $expectedTotalVal) {
                $capBudget['reason'] = 'approval_maximum_run_directory_bytes_below_budget_expected_total'
                return (& $fail 'approval_maximum_run_directory_bytes_below_budget_expected_total' '' '' 'approval_maximum_run_directory_bytes_below_budget_expected_total')
            }
        }
        if ($ProjectedRootBytes -gt $maxProjectBytes) {
            $capBudget['reason'] = 'projected_root_exceeds_approved_maximum'
            return (& $fail 'projected_root_exceeds_approved_maximum' '' '' 'projected_root_exceeds_approved_maximum')
        }
        if ($ProjectedRootBytes -lt $WarningBytes) {
            $capBudget['reason'] = 'approval_not_needed_projection_below_warning'
            return (& $fail 'approval_not_needed_projection_below_warning' '' '' 'approval_not_needed_projection_below_warning')
        }
        $opAuth['verified'] = $true
        $opAuth['reason'] = $null
        $capBudget['verified'] = $true
        $capBudget['reason'] = $null

        if ($ConsumeOnSuccess) {
            $consume = Add-ApprovalReplayConsumption -Context $Context -ApprovalId $approvalId -Nonce $nonce -Operation $Operation -ApprovalPath $p
            $replay['ledger_dir'] = $consume.ledger_dir
            if (-not [bool]$consume.consumed) {
                $r = [string]$consume.reason
                $replay['reason'] = $r
                $opAuth['replay_ok'] = $false
                return (& $fail $r '' $r)
            }
            $replay['consumed'] = $true
            $replay['reason'] = $null
            $replay['ledger_id'] = $consume.ledger_id
            $replay['approval_id_hash'] = $consume.approval_id_hash
            $replay['nonce_hash'] = $consume.nonce_hash
            $replay['journal_entry_count'] = [int]$replayCheck.journal_entry_count + 1
        }

        $record['valid'] = $true
        $record['reason'] = $null
        $approvalObj = [ordered]@{
            approval_id = $approvalId
            approval_version = $approvalVersion
            task_id = $taskId
            policy_version = $policyVersion
            approver_identity = $approverIdentity
            approval_timestamp = $approvalTimestampRaw
            expiration_timestamp = $expirationTimestampRaw
            approved_operation = $approvedOperation
            required_budget_template = $approvedRequiredTemplate
            maximum_project_size_bytes = $maxProjectBytes
            maximum_run_directory_bytes = $maxRunDirBytes
            controlled_validation_scope = $controlledScope
            approved_command_hash = $approvedCommandHash
            approved_arguments_hash = $approvedArgumentsHash
            nonce = $nonce
            public_key_fingerprint = $publicKeyFingerprint
            signature_algorithm = $signatureAlgorithm
            signature_verified = $true
            signature_method = 'pinned_public_key_digital_signature'
            legacy_unsigned_approval_accepted = $false
        }
        $record['approval'] = $approvalObj
        return [pscustomobject]$record
    } catch {
        $record['reason'] = "approval_file_invalid: $($_.Exception.Message)"
        return [pscustomobject]$record
    }
}