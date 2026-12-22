#requires -Version 7.0
<#
FIX-08 TEST-ONLY output path boundary helper.

Purpose:
  - Keep every project test/log/child-process output inside the current G: project worktree.
  - Normalize and validate paths before any directory/file creation or child process launch.
  - Reject non-G drives, paths outside the worktree, relative paths, '..' traversal,
    environment placeholders, trailing-space/dot segments, UNC paths and reparse-point
    (symlink/junction) escapes.
  - Pin process TEMP/TMP/TMPDIR to a validated project-local temp directory so child
    processes inherit the same boundary.
  - This file belongs to tests only and must never be loaded by production entries.
#>
Set-StrictMode -Version Latest

$script:Stage36TestBoundaryContext = $null
$script:Stage36TestBoundaryPreviousTemp = $null
$script:Stage36TestBoundaryTempRoot = $null

function Get-ProjectTestBoundaryContext {
    param([Parameter(Mandatory)][string]$WorktreeRoot)
    $wt = Get-NormalizedFullPath $WorktreeRoot
    $ctx = Get-DefaultProjectContext -ScriptDirectory $wt
    $project = Get-NormalizedFullPath $ctx.DetectedProjectRoot
    if (-not (Test-AllowedDrive -Path $wt -AllowedDrive 'G:')) {
        throw "PROJECT_OUTPUT_PATH_REJECTED[WorktreeRoot]: reason=allowed_drive_violation path=$wt"
    }
    if (-not (Test-PathInside -Child $wt -Parent $project)) {
        throw "PROJECT_OUTPUT_PATH_REJECTED[WorktreeRoot]: reason=outside_project_root path=$wt"
    }
    if (-not (Test-Path -LiteralPath $wt -PathType Container)) {
        throw "PROJECT_OUTPUT_PATH_REJECTED[WorktreeRoot]: reason=worktree_not_found path=$wt"
    }
    return [pscustomobject]@{ ProjectRoot = $project; WorktreeRoot = $wt; AllowedDrive = 'G:' }
}

function Get-ProjectTestBoundaryContextActive {
    if ($null -eq $script:Stage36TestBoundaryContext) {
        throw 'PROJECT_OUTPUT_PATH_REJECTED[BoundaryContext]: reason=boundary_not_initialized'
    }
    return $script:Stage36TestBoundaryContext
}

function Get-ProjectTestBoundaryWorktreeRoot {
    if ($null -eq $script:Stage36TestBoundaryContext) { return $null }
    return $script:Stage36TestBoundaryContext.WorktreeRoot
}

function Get-RealNormalizedPathNoReparseEscape {
    param([Parameter(Mandatory)][string]$Path)
    $full = Get-NormalizedFullPath $Path
    for ($iter = 0; $iter -lt 40; $iter++) {
        $root = [IO.Path]::GetPathRoot($full)
        if ([string]::IsNullOrEmpty($root)) { throw "path_root_unresolvable:$full" }
        $rel = $full.Substring($root.Length).TrimStart('\', '/')
        if ([string]::IsNullOrEmpty($rel)) { return $full }
        $parts = @($rel -split '[\\/]+' | Where-Object { $_ -ne '' })
        $probe = $root.TrimEnd('\', '/')
        if ([string]::IsNullOrEmpty($probe)) { $probe = $root }
        $restart = $false
        for ($i = 0; $i -lt $parts.Count; $i++) {
            $probe = Join-Path $probe $parts[$i]
            if (-not (Test-Path -LiteralPath $probe)) { break }
            $item = Get-Item -LiteralPath $probe -Force -ErrorAction Stop
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
                $target = $null
                try { $target = $item.ResolveLinkTarget($true) } catch { throw "reparse_point_unresolvable:$probe" }
                if ($null -eq $target) { throw "reparse_point_unresolvable:$probe" }
                $targetFull = Get-NormalizedFullPath $target.FullName
                $remain = @($parts | Select-Object -Skip ($i + 1))
                $candidate = $targetFull
                if ($remain.Count -gt 0) { $candidate = Join-Path $targetFull ($remain -join '\') }
                $full = Get-NormalizedFullPath $candidate
                $restart = $true
                break
            }
        }
        if (-not $restart) { return $full }
    }
    throw "reparse_point_resolution_depth_exceeded:$Path"
}

function Resolve-ProjectBoundedPathInternal {
    param(
        [Parameter(Mandatory)][AllowEmptyString()][string]$Path,
        [Parameter(Mandatory)][string]$WorktreeRoot,
        [Parameter(Mandatory)][string]$Purpose,
        [switch]$AllowOutsideWorktreeInsideProject
    )
    $ctx = Get-ProjectTestBoundaryContext -WorktreeRoot $WorktreeRoot
    if ([string]::IsNullOrWhiteSpace($Path)) {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=empty_path"
    }
    $raw = [string]$Path
    if ($raw -match '[\x00-\x1F]') {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=control_character path=$raw"
    }
    if ($raw -match '%[^%]+%') {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=environment_placeholder_not_allowed path=$raw"
    }
    if ($raw -match '^\\\\|^//') {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=unc_path_rejected path=$raw"
    }
    if ($raw -notmatch '^[A-Za-z]:[\\/]') {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=relative_or_non_drive_absolute_path_rejected path=$raw"
    }
    if ($raw -match '(^|[\\/])\.\.([\\/]|$)') {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=path_traversal_segment_rejected path=$raw"
    }
    $segments = @($raw -split '[\\/]+' | Where-Object { $_ -ne '' -and $_ -notmatch '^[A-Za-z]:$' })
    foreach ($seg in $segments) {
        if ($seg -match '[ .]$') {
            throw "PROJECT_PATH_REJECTED[$Purpose]: reason=path_segment_trailing_space_or_dot_rejected path=$raw"
        }
    }
    $rawDrive = [IO.Path]::GetPathRoot($raw)
    if (-not (Test-AllowedDrive -Path $raw -AllowedDrive $ctx.AllowedDrive)) {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=allowed_drive_violation drive=$rawDrive path=$raw"
    }
    $normalized = Get-NormalizedFullPath $raw
    $real = Get-RealNormalizedPathNoReparseEscape -Path $normalized
    if (-not (Test-AllowedDrive -Path $real -AllowedDrive $ctx.AllowedDrive)) {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=real_path_allowed_drive_violation path=$real"
    }
    $boundRoot = if ($AllowOutsideWorktreeInsideProject) { $ctx.ProjectRoot } else { $ctx.WorktreeRoot }
    if (-not (Test-PathInside -Child $real -Parent $boundRoot)) {
        $boundName = if ($AllowOutsideWorktreeInsideProject) { 'project_root' } else { 'worktree_root' }
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=outside_${boundName} path=$real"
    }
    return $real
}

function Resolve-ProjectBoundedOutputPath {
    param(
        [Parameter(Mandatory)][AllowEmptyString()][string]$Path,
        [Parameter(Mandatory)][string]$WorktreeRoot,
        [string]$Purpose = 'output'
    )
    return Resolve-ProjectBoundedPathInternal -Path $Path -WorktreeRoot $WorktreeRoot -Purpose $Purpose
}

function Resolve-ProjectBoundedReadOnlyPath {
    param(
        [Parameter(Mandatory)][AllowEmptyString()][string]$Path,
        [Parameter(Mandatory)][string]$WorktreeRoot,
        [string]$Purpose = 'readonly_input'
    )
    return Resolve-ProjectBoundedPathInternal -Path $Path -WorktreeRoot $WorktreeRoot -Purpose $Purpose -AllowOutsideWorktreeInsideProject
}

function New-ProjectBoundedOutputDirectory {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$WorktreeRoot,
        [string]$Purpose = 'output_directory'
    )
    $resolved = Resolve-ProjectBoundedOutputPath -Path $Path -WorktreeRoot $WorktreeRoot -Purpose $Purpose
    if (Test-Path -LiteralPath $resolved) {
        $item = Get-Item -LiteralPath $resolved -Force -ErrorAction Stop
        if (-not $item.PSIsContainer) {
            throw "PROJECT_PATH_REJECTED[$Purpose]: reason=existing_path_is_not_directory path=$resolved"
        }
    } else {
        New-Item -ItemType Directory -Force -Path $resolved | Out-Null
    }
    $recheck = Resolve-ProjectBoundedOutputPath -Path $resolved -WorktreeRoot $WorktreeRoot -Purpose $Purpose
    if (-not $recheck.Equals($resolved, [StringComparison]::OrdinalIgnoreCase)) {
        throw "PROJECT_PATH_REJECTED[$Purpose]: reason=post_create_real_path_changed path=$resolved real=$recheck"
    }
    return $resolved
}

function Get-ProjectLocalTempRoot {
    param([Parameter(Mandatory)][string]$WorktreeRoot, [switch]$Create)
    $candidate = Join-Path (Get-NormalizedFullPath $WorktreeRoot) '.tasktmp\process-temp'
    if ($Create) { return New-ProjectBoundedOutputDirectory -Path $candidate -WorktreeRoot $WorktreeRoot -Purpose 'process_temp' }
    return Resolve-ProjectBoundedOutputPath -Path $candidate -WorktreeRoot $WorktreeRoot -Purpose 'process_temp'
}

function Initialize-ProjectTestOutputBoundary {
    param([Parameter(Mandatory)][string]$WorktreeRoot)
    $ctx = Get-ProjectTestBoundaryContext -WorktreeRoot $WorktreeRoot
    $script:Stage36TestBoundaryContext = $ctx
    try {
        [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
        $global:OutputEncoding = [Text.UTF8Encoding]::new($false)
    } catch { }
    $tempRoot = New-ProjectBoundedOutputDirectory -Path (Join-Path $ctx.WorktreeRoot '.tasktmp\process-temp') -WorktreeRoot $ctx.WorktreeRoot -Purpose 'process_temp'
    $prev = @{}
    foreach ($n in 'TEMP', 'TMP', 'TMPDIR') {
        $v = [Environment]::GetEnvironmentVariable($n, 'Process')
        $prev[$n] = [pscustomobject]@{ exists = ($null -ne $v); value = $v }
        [Environment]::SetEnvironmentVariable($n, $tempRoot, 'Process')
    }
    $script:Stage36TestBoundaryPreviousTemp = $prev
    $script:Stage36TestBoundaryTempRoot = $tempRoot
    return [pscustomobject]@{
        project_root = $ctx.ProjectRoot
        worktree_root = $ctx.WorktreeRoot
        allowed_drive = $ctx.AllowedDrive
        temp_root = $tempRoot
        previous_temp = $prev
        boundary = 'TEST_OUTPUT_PATH_BOUNDARY_G_WORKTREE_ONLY'
    }
}

function Restore-ProjectTestOutputBoundaryTemp {
    if ($null -eq $script:Stage36TestBoundaryPreviousTemp) { return }
    foreach ($n in $script:Stage36TestBoundaryPreviousTemp.Keys) {
        $e = $script:Stage36TestBoundaryPreviousTemp[$n]
        if ($e.exists) { [Environment]::SetEnvironmentVariable([string]$n, [string]$e.value, 'Process') }
        else { [Environment]::SetEnvironmentVariable([string]$n, $null, 'Process') }
    }
}

function Test-ProjectTestTempVariableName {
    param([Parameter(Mandatory)][string]$Name)
    return (@('TEMP', 'TMP', 'TMPDIR') -contains $Name.ToUpperInvariant())
}