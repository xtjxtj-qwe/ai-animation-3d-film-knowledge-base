#requires -Version 7.0
# Stage36 storage governance monitoring and startup path helpers (fix-02).

function Get-ActualNonAllowedDriveRoots {
    param([Parameter(Mandatory)][string]$AllowedDrive)
    $out = @()
    $allowed = (Get-NormalizedDrive $AllowedDrive)
    foreach ($di in [System.IO.DriveInfo]::GetDrives()) {
        try {
            if (-not $di.IsReady) { continue }
            $root = $di.RootDirectory.FullName
            $drive = Get-NormalizedDrive $root
            if ($drive -eq $allowed) { continue }
            $out += [pscustomobject]@{
                root = $root
                drive = $drive
                drive_type = [string]$di.DriveType
                label = [string]$di.DriveFormat
                total_size_bytes = [int64]$di.TotalSize
                free_bytes = [int64]$di.AvailableFreeSpace
            }
        } catch { }
    }
    return @($out)
}

function Get-ProcessTable {
    $rows = @()
    try {
        foreach ($p in Get-CimInstance Win32_Process -ErrorAction Stop) {
            $created = $null
            try { if ($p.CreationDate) { $created = ConvertTo-UtcString ([DateTime]$p.CreationDate) } } catch { }
            $rows += [pscustomobject]@{
                pid = [int]$p.ProcessId
                parent_pid = [int]$p.ParentProcessId
                name = [string]$p.Name
                command_line = [string]$p.CommandLine
                creation_utc = $created
            }
        }
    } catch {
        foreach ($p in Get-Process -ErrorAction SilentlyContinue) {
            $rows += [pscustomobject]@{pid = [int]$p.Id; parent_pid = 0; name = [string]$p.ProcessName; command_line = ''; creation_utc = $null}
        }
    }
    return @($rows)
}

function Get-DescendantProcessTable {
    param([int]$RootPid, [int[]]$KnownPids = @())
    $table = @(Get-ProcessTable)
    $byParent = @{}
    $byPid = @{}
    foreach ($p in $table) {
        $byPid[$p.pid] = $p
        $key = [int]$p.parent_pid
        if (-not $byParent.ContainsKey($key)) { $byParent[$key] = New-Object System.Collections.Generic.List[object] }
        $byParent[$key].Add($p)
    }
    $seen = @{}
    $queue = New-Object System.Collections.Generic.Queue[object]
    if ($RootPid -gt 0) { $queue.Enqueue([pscustomobject]@{pid = $RootPid; depth = 0}) }
    foreach ($kp in $KnownPids) {
        if ($kp -gt 0 -and -not $seen.ContainsKey($kp)) { $queue.Enqueue([pscustomobject]@{pid = $kp; depth = 1}) }
    }
    $out = @()
    $guardIterations = 0
    while ($queue.Count -gt 0 -and $guardIterations -lt 5000) {
        $guardIterations++
        $item = $queue.Dequeue()
        $pidValue = [int]$item.pid
        if ($seen.ContainsKey($pidValue)) { continue }
        $seen[$pidValue] = $true
        if (-not $byPid.ContainsKey($pidValue)) { continue }
        $proc = $byPid[$pidValue]
        $out += [pscustomobject]@{
            pid = $proc.pid
            parent_pid = $proc.parent_pid
            name = $proc.name
            command_line = $proc.command_line
            creation_utc = $proc.creation_utc
            depth = [int]$item.depth
        }
        if ($byParent.ContainsKey($pidValue)) {
            foreach ($child in $byParent[$pidValue]) {
                if (-not $seen.ContainsKey($child.pid)) { $queue.Enqueue([pscustomobject]@{pid = $child.pid; depth = ([int]$item.depth + 1)}) }
            }
        }
    }
    return @($out)
}

function Test-LaunchPathSafety {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$WorkingDirectory,
        [string[]]$Arguments = @()
    )
    $policy = $Context.Policy
    $flags = @()
    if ($policy.external_guard.PSObject.Properties.Name -contains 'startup_output_and_config_flags') {
        $flags = @($policy.external_guard.startup_output_and_config_flags | ForEach-Object { ([string]$_).ToLowerInvariant() })
    }
    $issues = New-Object System.Collections.Generic.List[string]
    $checked = New-Object System.Collections.Generic.List[object]
    $wd = Get-NormalizedFullPath $WorkingDirectory
    $checkValue = {
        param([string]$flag, [string]$value)
        if ([string]::IsNullOrWhiteSpace($value)) { return }
        $v = $value.Trim()
        $looksLikePath = ($v -match '^[A-Za-z]:[\\/]') -or ($v -match '^\\\\') -or ($v -match '[\\/]') -or ($v -match '^\.\.?$') -or ($v -match '^\.\.?[\\/]')
        if (-not $looksLikePath) { return }
        $candidate = if ([IO.Path]::IsPathRooted($v)) { $v } else { Join-Path $wd $v }
        try { $full = Get-NormalizedFullPath $candidate } catch { $script:unused = $null; return }
        $onAllowed = Test-AllowedDrive -Path $full -AllowedDrive $Context.AllowedDrive
        $insideProject = Test-PathInside -Child $full -Parent $Context.DetectedProjectRoot
        $checked.Add([pscustomobject]@{flag = $flag; value = $value; resolved = $full; on_allowed_drive = $onAllowed; inside_project_root = $insideProject})
        if (-not $onAllowed) {
            $issues.Add("unsafe_launch_path_argument_non_allowed_drive: flag=$flag value=$value resolved=$full")
        } elseif (-not $insideProject) {
            $issues.Add("unsafe_launch_path_argument_outside_project_root: flag=$flag value=$value resolved=$full")
        }
    }
    for ($i = 0; $i -lt $Arguments.Count; $i++) {
        $a = [string]$Arguments[$i]
        $low = $a.ToLowerInvariant()
        $matchedEq = [regex]::Match($a, '^(?<flag>--?[^=]+)=(?<value>.*)$')
        if ($matchedEq.Success -and $flags -contains $matchedEq.Groups['flag'].Value.ToLowerInvariant()) {
            & $checkValue $matchedEq.Groups['flag'].Value $matchedEq.Groups['value'].Value
        } elseif ($flags -contains $low -and ($i + 1) -lt $Arguments.Count) {
            & $checkValue $a ([string]$Arguments[$i + 1])
        }
    }
    return [pscustomobject]@{
        ok = ($issues.Count -eq 0)
        issues = @($issues.ToArray())
        checked_arguments = @($checked.ToArray())
        recognized_flags = @($flags)
        note = 'Startup path check inspects working directory (validated separately) and recognized output/config/download flags only. Arbitrary application configuration file contents are not interpreted; refused if a recognized path resolves outside G: project root.'
    }
}

function Test-EnvironmentRedirectMapInsideRun {
    param(
        [Parameter(Mandatory)]$EnvMap,
        [Parameter(Mandatory)][string]$RunDirectory,
        [Parameter(Mandatory)][string]$AllowedDrive
    )
    $failures = @()
    $checked = @()
    $runFull = Get-NormalizedFullPath $RunDirectory
    foreach ($k in $EnvMap.Keys) {
        $v = [string]$EnvMap[$k]
        $isPathVar = ($v.Contains(':') -or $v.Contains('\') -or $v.Contains('/'))
        if (-not $isPathVar) { continue }
        $full = $null
        try { $full = Get-NormalizedFullPath $v } catch { $failures += "env_path_invalid: $k=$v"; continue }
        $onDrive = Test-AllowedDrive -Path $full -AllowedDrive $AllowedDrive
        $insideRun = Test-PathInside -Child $full -Parent $runFull
        $checked += [pscustomobject]@{name = [string]$k; value = $v; resolved = $full; on_allowed_drive = $onDrive; inside_run_directory = $insideRun}
        if (-not $onDrive -or -not $insideRun) {
            $failures += "env_redirect_outside_run_directory: $k=$v resolved=$full allowed_drive=$AllowedDrive"
        }
    }
    return [pscustomobject]@{
        ok = ($failures.Count -eq 0)
        failures = @($failures)
        checked = @($checked)
        validated_before_child_launch = $true
    }
}