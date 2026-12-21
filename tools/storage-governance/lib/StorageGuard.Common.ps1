#requires -Version 7.0
Set-StrictMode -Version Latest

$script:GuardSchema = 'stage36.storage_governance.guard.v1'

function Get-UtcNowString {
    [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
}

function ConvertTo-UtcDateTimeValue {
    param($Value)
    if ($null -eq $Value) { return $null }
    if ($Value -is [DateTime]) {
        $d = [DateTime]$Value
        if ($d.Kind -eq [DateTimeKind]::Unspecified) { return [DateTime]::SpecifyKind($d, [DateTimeKind]::Utc) }
        return $d.ToUniversalTime()
    }
    $s = [string]$Value
    if ([string]::IsNullOrWhiteSpace($s)) { return $null }
    $d = [DateTime]::Parse($s, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind)
    if ($d.Kind -eq [DateTimeKind]::Unspecified) { $d = [DateTime]::SpecifyKind($d, [DateTimeKind]::Utc) }
    return $d.ToUniversalTime()
}

function ConvertTo-UtcString {
    param([Parameter(Mandatory)][DateTime]$Value)
    $d = ConvertTo-UtcDateTimeValue $Value
    $d.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
}

function Remove-ProcessEnvironmentVariable {
    param([Parameter(Mandatory)][string]$Name)
    Remove-Item -Path ("Env:" + $Name) -ErrorAction SilentlyContinue
}

function Test-TextFileContainsAnyTerm {
    param([string]$Path, [string[]]$Terms)
    if (-not $Terms -or $Terms.Count -eq 0) { return $false }
    try {
        $fi = [IO.FileInfo]::new($Path)
        if (-not $fi.Exists) { return $false }
        if ($fi.Length -gt 262144) {
            $fs = $fi.OpenRead()
            try {
                $buf = New-Object byte[] 262144
                $n = $fs.Read($buf, 0, $buf.Length)
                $txt = [Text.Encoding]::UTF8.GetString($buf, 0, $n)
            } finally { $fs.Close() }
        } else {
            $txt = [IO.File]::ReadAllText($Path)
        }
        $low = $txt.ToLowerInvariant()
        foreach ($t in $Terms) {
            if ([string]::IsNullOrWhiteSpace([string]$t)) { continue }
            if ($low.Contains([string]$t.ToLowerInvariant())) { return $true }
        }
        return $false
    } catch {
        return $false
    }
}

function Get-ObjectPropertyValue {
    param($Obj, [string]$Name, $Default = $null)
    if ($null -eq $Obj) { return $Default }
    $p = $Obj.PSObject.Properties[$Name]
    if ($null -eq $p) { return $Default }
    return $p.Value
}

function Get-Prop {
    param($Obj, [string]$Name, $Default = $null)
    return (Get-ObjectPropertyValue -Obj $Obj -Name $Name -Default $Default)
}

function Write-Utf8NoBom {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$Text)
    $dir = Split-Path -Parent $Path
    if ($dir -and -not (Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    [IO.File]::WriteAllText($Path, $Text, [Text.UTF8Encoding]::new($false))
}

function Write-JsonFile {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)]$Object, [int]$Depth = 12)
    $json = $Object | ConvertTo-Json -Depth $Depth
    Write-Utf8NoBom -Path $Path -Text ($json + "`n")
}

function Write-JsonLine {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)]$Object)
    $line = ($Object | ConvertTo-Json -Depth 10 -Compress)
    $dir = Split-Path -Parent $Path
    if ($dir -and -not (Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
    }
    [IO.File]::AppendAllText($Path, $line + "`n", [Text.UTF8Encoding]::new($false))
}

function Get-NormalizedFullPath {
    param([Parameter(Mandatory)][string]$Path)
    $full = [IO.Path]::GetFullPath($Path)
    if ($full.Length -gt 3) {
        $full = $full.TrimEnd('\', '/')
    }
    return $full
}

function Test-PathInside {
    param([Parameter(Mandatory)][string]$Child, [Parameter(Mandatory)][string]$Parent)
    try {
        $c = Get-NormalizedFullPath $Child
        $p = Get-NormalizedFullPath $Parent
        if ($c.Equals($p, [StringComparison]::OrdinalIgnoreCase)) { return $true }
        $rel = [IO.Path]::GetRelativePath($p, $c)
        if ([string]::IsNullOrEmpty($rel) -or $rel -eq '.') { return $true }
        if ($rel -eq '..' -or $rel.StartsWith('..' + [IO.Path]::DirectorySeparatorChar) -or $rel.StartsWith('../') -or [IO.Path]::IsPathRooted($rel)) {
            return $false
        }
        return $true
    }
    catch {
        return $false
    }
}

function Get-NormalizedDrive {
    param([Parameter(Mandatory)][string]$DriveOrRoot)
    $d = $DriveOrRoot.Trim()
    if ($d -match '^[A-Za-z]:$') { $d = $d + '\' }
    return $d.ToUpperInvariant()
}

function Test-AllowedDrive {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$AllowedDrive)
    try {
        $root = [IO.Path]::GetPathRoot((Get-NormalizedFullPath $Path))
        return ((Get-NormalizedDrive $root) -eq (Get-NormalizedDrive $AllowedDrive))
    }
    catch {
        return $false
    }
}

function Get-DefaultProjectContext {
    param([Parameter(Mandatory)][string]$ScriptDirectory)
    $scriptDir = Get-NormalizedFullPath $ScriptDirectory
    $m = [regex]::Match($scriptDir, '^(?<root>.*?)[\\/]\.worktrees[\\/](?<wt>[^\\/]+)(?:[\\/]|$)')
    if ($m.Success) {
        $root = $m.Groups['root'].Value
        if ($root -match '^[A-Za-z]:$') { $root = $root + '\' }
        $root = Get-NormalizedFullPath $root
        $wt = Get-NormalizedFullPath (Join-Path (Join-Path $root '.worktrees') $m.Groups['wt'].Value)
        return [pscustomobject]@{DetectedProjectRoot = $root; DetectedWorktreeRoot = $wt; Method = 'worktree_path'}
    }
    $cur = [IO.DirectoryInfo]::new($scriptDir)
    while ($null -ne $cur) {
        $gitPath = Join-Path $cur.FullName '.git'
        if (Test-Path -LiteralPath $gitPath) {
            return [pscustomobject]@{DetectedProjectRoot = (Get-NormalizedFullPath $cur.FullName); DetectedWorktreeRoot = (Get-NormalizedFullPath $cur.FullName); Method = 'git_ancestor'}
        }
        $cur = $cur.Parent
    }
    throw "Unable to detect project root from script directory: $scriptDir"
}

function Get-GovernanceContext {
    param(
        [Parameter(Mandatory)][string]$ScriptDirectory,
        [string]$ProjectRoot,
        [string]$RuntimeRoot,
        [string]$PolicyPath,
        [switch]$ControlledFixture
    )
    $detected = Get-DefaultProjectContext -ScriptDirectory $ScriptDirectory
    $detectedRoot = Get-NormalizedFullPath $detected.DetectedProjectRoot
    $project = $detectedRoot
    $worktree = Get-NormalizedFullPath $detected.DetectedWorktreeRoot
    if (-not [string]::IsNullOrWhiteSpace($ProjectRoot)) {
        $candidate = Get-NormalizedFullPath $ProjectRoot
        if (-not $ControlledFixture -and -not $candidate.Equals($detectedRoot, [StringComparison]::OrdinalIgnoreCase)) {
            throw "ProjectRoot override requires -ControlledFixture and must not bypass detected project root."
        }
        if (-not (Test-Path -LiteralPath $candidate)) { throw "ProjectRoot does not exist: $candidate" }
        $project = $candidate
        $worktree = $candidate
    }
    if (-not (Test-Path -LiteralPath $project)) { throw "ProjectRoot does not exist: $project" }
    $policyFile = if (-not [string]::IsNullOrWhiteSpace($PolicyPath)) {
        Get-NormalizedFullPath $PolicyPath
    } else {
        Get-NormalizedFullPath (Join-Path $ScriptDirectory 'storage-policy.json')
    }
    if (-not (Test-Path -LiteralPath $policyFile)) { throw "Policy file not found: $policyFile" }
    $policy = Get-Content -LiteralPath $policyFile -Raw -Encoding utf8 | ConvertFrom-Json
    $allowedDrive = [string]$policy.allowed_drive
    if (-not (Test-AllowedDrive -Path $project -AllowedDrive $allowedDrive)) {
        throw "ProjectRoot is outside allowed drive ${allowedDrive}: $project"
    }
    if (-not $ControlledFixture -and [string]::IsNullOrWhiteSpace($ProjectRoot)) {
        if (-not (Test-PathInside -Child $policyFile -Parent $detectedRoot)) {
            throw "Policy file must be inside project root: $policyFile"
        }
    } else {
        if (-not (Test-AllowedDrive -Path $policyFile -AllowedDrive $allowedDrive)) {
            throw "Controlled fixture policy must still be on allowed drive ${allowedDrive}: $policyFile"
        }
    }
    $runtimeRelative = [string]$policy.runtime.runtime_root_rel
    $runtime = if (-not [string]::IsNullOrWhiteSpace($RuntimeRoot)) {
        Get-NormalizedFullPath $RuntimeRoot
    } else {
        Get-NormalizedFullPath (Join-Path $worktree $runtimeRelative)
    }
    if ($ControlledFixture) {
        if (-not (Test-AllowedDrive -Path $runtime -AllowedDrive $allowedDrive)) {
            throw "RuntimeRoot must be on allowed drive ${allowedDrive}: $runtime"
        }
        if (-not (Test-PathInside -Child $runtime -Parent $detectedRoot)) {
            throw "Controlled fixture RuntimeRoot must remain inside detected project root: $runtime"
        }
    } elseif (-not (Test-PathInside -Child $runtime -Parent $project)) {
        throw "RuntimeRoot must be inside project root: $runtime"
    }
    $runs = Join-Path $runtime ([string]$policy.runtime.runs_subdir)
    $active = Join-Path $runtime ([string]$policy.runtime.active_runs_subdir)
    return [pscustomobject]@{
        Schema = $script:GuardSchema
        ProjectRoot = $project
        DetectedProjectRoot = $detectedRoot
        WorktreeRoot = $worktree
        ScriptDirectory = Get-NormalizedFullPath $ScriptDirectory
        PolicyPath = $policyFile
        Policy = $policy
        AllowedDrive = $allowedDrive
        RuntimeRoot = $runtime
        RunsRoot = Get-NormalizedFullPath $runs
        ActiveRunsRoot = Get-NormalizedFullPath $active
        ControlledFixture = [bool]$ControlledFixture
        DetectionMethod = $detected.Method
    }
}

function Measure-Tree {
    param([string]$Path)
    $result = [ordered]@{exists = $false; bytes = [int64]0; files = 0; directories = 0}
    if ([string]::IsNullOrWhiteSpace($Path)) { return [pscustomobject]$result }
    try { $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop } catch { return [pscustomobject]$result }
    if (-not $item.PSIsContainer) {
        $result.exists = $true
        $result.bytes = [int64]$item.Length
        $result.files = 1
        return [pscustomobject]$result
    }
    $result.exists = $true
    $stack = [System.Collections.Generic.Stack[System.IO.DirectoryInfo]]::new()
    $stack.Push([System.IO.DirectoryInfo]::new($item.FullName))
    $bytes = [int64]0
    $files = 0
    $dirs = 0
    while ($stack.Count -gt 0) {
        $dir = $stack.Pop()
        $dirs++
        try { $entries = $dir.GetFileSystemInfos() } catch { continue }
        foreach ($entry in $entries) {
            try {
                if (($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                if ($entry -is [IO.DirectoryInfo]) {
                    $stack.Push($entry)
                } elseif ($entry -is [IO.FileInfo]) {
                    $bytes += [int64]$entry.Length
                    $files++
                }
            } catch { }
        }
    }
    $result.bytes = $bytes
    $result.files = $files
    $result.directories = $dirs
    return [pscustomobject]$result
}

function Get-FreeSpaceBytes {
    param([Parameter(Mandatory)][string]$DriveOrRoot)
    $root = [IO.Path]::GetPathRoot((Get-NormalizedFullPath $DriveOrRoot))
    if (-not $root) { $root = $DriveOrRoot }
    $di = [System.IO.DriveInfo]::new($root)
    return [int64]$di.AvailableFreeSpace
}

function Expand-PolicyString {
    param([Parameter(Mandatory)][string]$Text, [Parameter(Mandatory)]$Context)
    $out = $Text
    $map = @{
        '${PROJECT_ROOT}' = $Context.ProjectRoot
        '${USERPROFILE}' = $env:USERPROFILE
        '${HOME}' = $env:USERPROFILE
        '${LOCALAPPDATA}' = $env:LOCALAPPDATA
        '${APPDATA}' = $env:APPDATA
        '${TEMP}' = $env:TEMP
        '${TMP}' = $env:TMP
    }
    foreach ($key in $map.Keys) {
        $val = $map[$key]
        if ($null -ne $val) {
            $replacement = ([string]$val).Replace('$', '$$')
            $out = [regex]::Replace($out, [regex]::Escape($key), $replacement, [Text.RegularExpressions.RegexOptions]::IgnoreCase)
        }
    }
    return $out
}

function Get-ProcessEnvSnapshot {
    param([Parameter(Mandatory)][string[]]$Names)
    $snap = @{}
    foreach ($name in $Names) {
        $val = [Environment]::GetEnvironmentVariable($name, 'Process')
        $snap[$name] = [pscustomobject]@{exists = ($null -ne $val); value = $val}
    }
    return $snap
}

function Restore-ProcessEnv {
    param([Parameter(Mandatory)]$Snapshot)
    foreach ($name in $Snapshot.Keys) {
        $entry = $Snapshot[$name]
        if ($entry.exists) {
            [Environment]::SetEnvironmentVariable($name, [string]$entry.value, 'Process')
        } else {
            Remove-ProcessEnvironmentVariable -Name $name
        }
    }
}

function Get-ManagedEnvNames {
    @(
        'TEMP', 'TMP', 'TMPDIR',
        'npm_config_cache', 'NPM_CONFIG_CACHE',
        'npm_config_logs_dir', 'NPM_CONFIG_LOGS_DIR',
        'npm_config_logs_max', 'npm_config_fund', 'npm_config_audit',
        'npm_config_update_notifier', 'NPM_CONFIG_UPDATE_NOTIFIER', 'NO_UPDATE_NOTIFIER',
        'npm_config_prefer_offline', 'XDG_CACHE_HOME', 'PIP_CACHE_DIR', 'PYTHONDONTWRITEBYTECODE'
    )
}

function ConvertTo-NativeArgument {
    param([AllowNull()][string]$Arg)
    if ($null -eq $Arg) { return '""' }
    if ($Arg.Length -eq 0) { return '""' }
    if ($Arg -notmatch '[\s"]') { return $Arg }
    $sb = [Text.StringBuilder]::new()
    [void]$sb.Append('"')
    $backslashes = 0
    foreach ($ch in $Arg.ToCharArray()) {
        if ($ch -eq '\') {
            $backslashes++
        } elseif ($ch -eq '"') {
            [void]$sb.Append('\', ($backslashes * 2 + 1))
            [void]$sb.Append('"')
            $backslashes = 0
        } else {
            if ($backslashes -gt 0) { [void]$sb.Append('\', $backslashes); $backslashes = 0 }
            [void]$sb.Append($ch)
        }
    }
    if ($backslashes -gt 0) { [void]$sb.Append('\', ($backslashes * 2)) }
    [void]$sb.Append('"')
    return $sb.ToString()
}

function Resolve-ExecutablePath {
    param([Parameter(Mandatory)][string]$FilePath)
    $path = $null
    if (Test-Path -LiteralPath $FilePath) {
        $item = Get-Item -LiteralPath $FilePath -ErrorAction Stop
        if (-not $item.PSIsContainer) { $path = $item.FullName }
    }
    if (-not $path) {
        $cmd = Get-Command -Name $FilePath -ErrorAction Stop | Select-Object -First 1
        $path = $cmd.Source
        if (-not $path) { $path = $cmd.Path }
    }
    if (-not $path) { throw "Unable to resolve executable: $FilePath" }
    if ($path.EndsWith('.ps1', [StringComparison]::OrdinalIgnoreCase)) {
        foreach ($ext in '.cmd', '.exe') {
            $alt = [IO.Path]::ChangeExtension($path, $ext)
            if (Test-Path -LiteralPath $alt) { return $alt }
        }
    }
    return $path
}

function Get-LiveProcess {
    param([int]$ProcessId)
    try { return Get-Process -Id $ProcessId -ErrorAction Stop } catch { return $null }
}

function Get-ActiveRunEntries {
    param([Parameter(Mandatory)]$Context, [string]$ExcludeRunId, [int]$ExcludePid = 0)
    $list = @()
    if (-not (Test-Path -LiteralPath $Context.ActiveRunsRoot)) { return $list }
    foreach ($file in Get-ChildItem -LiteralPath $Context.ActiveRunsRoot -Filter '*.json' -File -ErrorAction SilentlyContinue) {
        try {
            $entry = Get-Content -LiteralPath $file.FullName -Raw -Encoding utf8 | ConvertFrom-Json
            if ($ExcludeRunId -and $entry.run_id -eq $ExcludeRunId) { continue }
            if ($entry.pid -and $ExcludePid -and [int]$entry.pid -eq $ExcludePid) { continue }
            $proc = Get-LiveProcess -ProcessId ([int]$entry.pid)
            if ($null -ne $proc) {
                $list += [pscustomobject]@{
                    run_id = $entry.run_id
                    pid = [int]$entry.pid
                    operation = $entry.operation
                    started_utc = $entry.started_utc
                    marker_path = $file.FullName
                }
            }
        } catch { }
    }
    return $list
}

function Get-NodeNpmCacheCandidates {
    $candidates = New-Object System.Collections.Generic.List[string]
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($nodeCmd -and $nodeCmd.Source) {
        $cur = [IO.DirectoryInfo]::new((Split-Path -Parent $nodeCmd.Source))
        for ($i = 0; $i -lt 6 -and $null -ne $cur; $i++) {
            $p1 = Join-Path $cur.FullName '.cache\node\npm-cache'
            if (Test-Path -LiteralPath $p1) { $candidates.Add((Get-NormalizedFullPath $p1)) }
            $p2 = Join-Path $cur.FullName '.cache\npm-cache'
            if (Test-Path -LiteralPath $p2) { $candidates.Add((Get-NormalizedFullPath $p2)) }
            $cur = $cur.Parent
        }
    }
    return $candidates.ToArray()
}

function Get-NpmCacheWatchCandidates {
    param([Parameter(Mandatory)]$Context, [Parameter(Mandatory)][hashtable]$OriginalEnv)
    $raw = New-Object System.Collections.Generic.List[object]
    if ($OriginalEnv.ContainsKey('npm_config_cache') -and $OriginalEnv['npm_config_cache'].exists -and $OriginalEnv['npm_config_cache'].value) {
        $raw.Add([pscustomobject]@{path = (Get-NormalizedFullPath ([string]$OriginalEnv['npm_config_cache'].value)); source = 'original_env_npm_config_cache'})
    }
    if ($env:LOCALAPPDATA) {
        $p = Join-Path $env:LOCALAPPDATA 'npm-cache'
        if (Test-Path -LiteralPath $p) { $raw.Add([pscustomobject]@{path = (Get-NormalizedFullPath $p); source = 'localappdata_npm_cache'}) }
    }
    if ($env:APPDATA) {
        $p = Join-Path $env:APPDATA 'npm-cache'
        if (Test-Path -LiteralPath $p) { $raw.Add([pscustomobject]@{path = (Get-NormalizedFullPath $p); source = 'appdata_npm_cache'}) }
    }
    foreach ($p in (Get-NodeNpmCacheCandidates)) {
        if (Test-Path -LiteralPath $p) { $raw.Add([pscustomobject]@{path = $p; source = 'node_runtime_discovered_cache'}) }
    }
    $seen = @{}
    $out = @()
    foreach ($item in $raw) {
        $key = $item.path.ToLowerInvariant()
        if (-not $seen.ContainsKey($key)) {
            $seen[$key] = $true
            $out += $item
        }
    }
    return $out
}

function Get-TermList {
    param([Parameter(Mandatory)]$Policy, [switch]$IncludeRuntimeTerms)
    $terms = @()
    foreach ($t in $Policy.external_guard.project_terms) { $terms += ([string]$t).ToLowerInvariant() }
    if ($IncludeRuntimeTerms) {
        foreach ($t in $Policy.external_guard.runtime_terms) { $terms += ([string]$t).ToLowerInvariant() }
    }
    return @($terms | Select-Object -Unique)
}

function Test-NameHasTerm {
    param([string]$Path, [string[]]$Terms)
    $low = $Path.ToLowerInvariant()
    foreach ($t in $Terms) {
        if ($low.Contains($t)) { return $true }
    }
    return $false
}

function Get-TreeFileEntries {
    param([Parameter(Mandatory)][string]$Root, [int]$MaxDepth = 3, [int]$MaxEntries = 200000)
    $files = New-Object System.Collections.Generic.List[object]
    $errors = New-Object System.Collections.Generic.List[string]
    if (-not (Test-Path -LiteralPath $Root)) { return [pscustomobject]@{exists = $false; files = @(); errors = @(); entries_seen = 0} }
    $rootFull = Get-NormalizedFullPath $Root
    $stack = [System.Collections.Generic.Stack[object]]::new()
    $stack.Push([pscustomobject]@{dir = [IO.DirectoryInfo]::new($rootFull); depth = 0})
    $entriesSeen = 0
    while ($stack.Count -gt 0) {
        $node = $stack.Pop()
        $dir = $node.dir
        $depth = [int]$node.depth
        try { $entries = $dir.GetFileSystemInfos() } catch {
            if ($errors.Count -lt 20) { $errors.Add("$($dir.FullName): $($_.Exception.Message)") }
            continue
        }
        foreach ($e in $entries) {
            $entriesSeen++
            if ($entriesSeen -gt $MaxEntries) { break }
            try {
                if (($e.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                if ($e -is [IO.DirectoryInfo]) {
                    if ($depth -lt $MaxDepth) { $stack.Push([pscustomobject]@{dir = $e; depth = ($depth + 1)}) }
                } elseif ($e -is [IO.FileInfo]) {
                    $files.Add([pscustomobject]@{
                        path = $e.FullName
                        bytes = [int64]$e.Length
                        mtime_ticks = $e.LastWriteTimeUtc.Ticks
                        mtime_utc = (ConvertTo-UtcString $e.LastWriteTimeUtc)
                    })
                }
            } catch { }
        }
    }
    return [pscustomobject]@{exists = $true; files = $files.ToArray(); errors = $errors.ToArray(); entries_seen = $entriesSeen}
}

function Get-WorktreesOutsideRoot {
    param([Parameter(Mandatory)][string]$ProjectRoot)
    $violations = @()
    $gitWorktrees = Join-Path $ProjectRoot '.git\worktrees'
    if (-not (Test-Path -LiteralPath $gitWorktrees)) { return $violations }
    foreach ($dir in Get-ChildItem -LiteralPath $gitWorktrees -Directory -ErrorAction SilentlyContinue) {
        $gitdirFile = Join-Path $dir.FullName 'gitdir'
        if (-not (Test-Path -LiteralPath $gitdirFile)) { continue }
        try {
            $line = (Get-Content -LiteralPath $gitdirFile -Raw -Encoding utf8).Trim()
            if ($line.EndsWith('\'.Trim() + '.git') -or $line.EndsWith('/.git')) {
                $wtPath = $line.Substring(0, $line.Length - 4)
            } else {
                $wtPath = Split-Path -Parent $line
            }
            $wtPath = Get-NormalizedFullPath $wtPath
            if (-not (Test-PathInside -Child $wtPath -Parent $ProjectRoot)) {
                $violations += [pscustomobject]@{worktree = $wtPath; gitdir_file = $gitdirFile; reason = 'worktree_outside_project_root'}
            }
        } catch { }
    }
    return $violations
}

function New-ExternalWatchSpec {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][hashtable]$OriginalEnv,
        [string[]]$ExtraWatchRoots = @(),
        [string[]]$AttributionTerms = @()
    )
    $policy = $Context.Policy
    $projectTerms = Get-TermList -Policy $policy
    $runtimeTerms = @()
    if ($policy.external_guard.PSObject.Properties.Name -contains 'runtime_terms') {
        foreach ($t in @($policy.external_guard.runtime_terms)) {
            $lt = ([string]$t).ToLowerInvariant()
            if (-not [string]::IsNullOrWhiteSpace($lt) -and ($runtimeTerms -notcontains $lt)) { $runtimeTerms += $lt }
        }
    }
    $attrAll = New-Object System.Collections.Generic.List[string]
    foreach ($raw in @($Context.ProjectRoot, $Context.DetectedProjectRoot, $Context.WorktreeRoot, $Context.RuntimeRoot, $Context.PolicyPath) + @($AttributionTerms)) {
        if ([string]::IsNullOrWhiteSpace([string]$raw)) { continue }
        $lt = ([string]$raw).Trim().ToLowerInvariant()
        if ($lt.Length -ge 4 -and -not $attrAll.Contains($lt)) { $attrAll.Add($lt) }
    }
    $descriptors = New-Object System.Collections.Generic.List[object]
    $seen = @{}
    $add = {
        param([string]$kind, [string]$path, [bool]$strict, [string[]]$terms, [int]$depth, [bool]$simulated = $false, [bool]$watchDirMtime = $false)
        $full = Get-NormalizedFullPath $path
        $dedupeKey = ($kind + '|' + $full).ToLowerInvariant()
        if ($seen.ContainsKey($dedupeKey)) { return }
        $seen[$dedupeKey] = $true
        $script:descCounter = [int]$script:descCounter + 1
        $descriptors.Add([pscustomobject]@{
            id = "watch-$($script:descCounter)"
            kind = $kind
            path = $full
            strict = $strict
            simulated = $simulated
            terms = @($terms)
            depth = $depth
            watch_dir_mtime = $watchDirMtime
        })
    }
    $script:descCounter = 0
    foreach ($cache in (Get-NpmCacheWatchCandidates -Context $Context -OriginalEnv $OriginalEnv)) {
        if (Test-Path -LiteralPath $cache.path) {
            $logs = Join-Path $cache.path '_logs'
            if (Test-Path -LiteralPath $logs) {
                & $add 'npm_cache_logs' $logs $true @() 4 $false $false
            }
            & $add 'npm_cache_root' $cache.path $true @() 1 $false $true
        }
    }
    foreach ($raw in $policy.external_guard.candidate_watch_dirs) {
        $expanded = Expand-PolicyString -Text ([string]$raw) -Context $Context
        if ([string]::IsNullOrWhiteSpace($expanded)) { continue }
        $full = Get-NormalizedFullPath $expanded
        if (-not (Test-Path -LiteralPath $full)) { continue }
        $low = $full.ToLowerInvariant()
        if ($low.EndsWith('\npm-cache') -or $low.EndsWith('/npm-cache')) {
            $logs = Join-Path $full '_logs'
            if (Test-Path -LiteralPath $logs) { & $add 'npm_cache_logs' $logs $true @() 4 $false $false }
            & $add 'npm_cache_root' $full $true @() 1 $false $true
        } elseif ($low.Contains('remotion')) {
            & $add 'remotion_cache' $full $true @() 3 $false $false
        } elseif ($full -match '(?i)temp$') {
            & $add 'temp_root' $full $false $projectTerms ([int]$policy.external_guard.watch_temp_depth) $false $false
        } else {
            & $add 'user_dir' $full $false $projectTerms ([int]$policy.external_guard.watch_temp_depth) $false $false
        }
    }
    foreach ($raw in $policy.external_guard.watch_temp_roots) {
        $full = Get-NormalizedFullPath ([string]$raw)
        if (Test-Path -LiteralPath $full) {
            & $add 'temp_root' $full $false $projectTerms ([int]$policy.external_guard.watch_temp_depth) $false $false
        }
    }
    foreach ($raw in $ExtraWatchRoots) {
        if ([string]::IsNullOrWhiteSpace($raw)) { continue }
        $full = Get-NormalizedFullPath $raw
        if (-not (Test-Path -LiteralPath $full)) { continue }
        & $add 'simulated_external_root' $full $true @() 6 $true $false
    }
    return [pscustomobject]@{
        schema = 'stage36.storage_governance.external_watch_spec.v2'
        project_terms = $projectTerms
        runtime_observation_terms = $runtimeTerms
        attribution_terms = $attrAll.ToArray()
        original_npm_config_cache = if ($OriginalEnv.ContainsKey('npm_config_cache') -and $OriginalEnv['npm_config_cache'].exists) { [string]$OriginalEnv['npm_config_cache'].value } else { $null }
        descriptors = $descriptors.ToArray()
    }
}

function Get-ExternalSnapshot {
    param([Parameter(Mandatory)]$Spec)
    $snapshots = @()
    foreach ($d in $Spec.descriptors) {
        $files = @{}
        $dirMtimes = @{}
        if ($d.watch_dir_mtime) {
            if (Test-Path -LiteralPath $d.path) {
                try {
                    $rootInfo = [IO.DirectoryInfo]::new($d.path)
                    foreach ($child in $rootInfo.GetFileSystemInfos()) {
                        try {
                            if (($child.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                            $dirMtimes[$child.FullName.ToLowerInvariant()] = [int64]$child.LastWriteTimeUtc.Ticks
                        } catch { }
                    }
                    $dirMtimes[($d.path.ToLowerInvariant())] = [int64]$rootInfo.LastWriteTimeUtc.Ticks
                } catch { }
            }
        } else {
            $scan = Get-TreeFileEntries -Root $d.path -MaxDepth $d.depth
            foreach ($f in $scan.files) {
                $files[$f.path.ToLowerInvariant()] = [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_ticks = $f.mtime_ticks; mtime_utc = $f.mtime_utc}
            }
        }
        $snapshots += [pscustomobject]@{
            id = $d.id
            kind = $d.kind
            path = $d.path
            strict = $d.strict
            simulated = $d.simulated
            terms = $d.terms
            depth = $d.depth
            watch_dir_mtime = $d.watch_dir_mtime
            files = $files
            dir_mtimes = $dirMtimes
        }
    }
    return [pscustomobject]@{
        schema = 'stage36.storage_governance.external_snapshot.v1'
        captured_at_utc = Get-UtcNowString
        descriptors = $snapshots
    }
}

function Compare-ExternalSnapshot {
    param([Parameter(Mandatory)]$Spec, [Parameter(Mandatory)]$Baseline)
    $violations = @()
    $attrTerms = @()
    if ($Spec.PSObject.Properties.Name -contains 'attribution_terms') { $attrTerms = @($Spec.attribution_terms) }
    $baseMap = @{}
    foreach ($b in $Baseline.descriptors) { $baseMap[$b.id] = $b }
    foreach ($d in $Spec.descriptors) {
        if (-not $baseMap.ContainsKey($d.id)) { continue }
        $base = $baseMap[$d.id]
        if ($d.watch_dir_mtime) {
            if (-not (Test-Path -LiteralPath $d.path)) { continue }
            try {
                $rootInfo = [IO.DirectoryInfo]::new($d.path)
                $current = @{}
                foreach ($child in $rootInfo.GetFileSystemInfos()) {
                    try {
                        if (($child.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                        $current[$child.FullName.ToLowerInvariant()] = [int64]$child.LastWriteTimeUtc.Ticks
                    } catch { }
                }
                $current[$d.path.ToLowerInvariant()] = [int64]$rootInfo.LastWriteTimeUtc.Ticks
                foreach ($k in $current.Keys) {
                    $oldTicks = if ($base.dir_mtimes.ContainsKey($k)) { [int64]$base.dir_mtimes[$k] } else { [int64]-1 }
                    if ($current[$k] -ne $oldTicks) {
                        $violations += [pscustomobject]@{
                            descriptor_id = $d.id
                            descriptor_kind = $d.kind
                            path = $k
                            bytes = $null
                            mtime_utc = $null
                            reason = 'external_npm_cache_directory_changed'
                            strict = $true
                            simulated = [bool]$d.simulated
                            auto_deleted = $false
                        }
                    }
                }
            } catch { }
            continue
        }
        $scan = Get-TreeFileEntries -Root $d.path -MaxDepth $d.depth
        $currentPaths = @{}
        foreach ($f in $scan.files) {
            $key = $f.path.ToLowerInvariant()
            $currentPaths[$key] = $true
            $changed = $false
            if (-not $base.files.ContainsKey($key)) {
                $changed = $true
            } else {
                $old = $base.files[$key]
                if ($old.bytes -ne $f.bytes -or $old.mtime_ticks -ne $f.mtime_ticks) { $changed = $true }
            }
            if (-not $changed) { continue }
            if ($d.kind -eq 'npm_cache_logs') {
                # Shared machine: only attribute a new/modified npm log when its content
                # references this guard's project/worktree/run paths.
                if (-not (Test-TextFileContainsAnyTerm -Path $f.path -Terms $attrTerms)) { continue }
            }
            $isViolation = $false
            if ($d.strict) {
                $isViolation = $true
            } elseif (Test-NameHasTerm -Path $f.path -Terms ([string[]]$d.terms)) {
                $isViolation = $true
            }
            if ($isViolation) {
                $reason = if ($d.kind -eq 'npm_cache_logs') { 'npm_cache_log_attributed_to_project' } elseif ($d.strict) { 'new_or_modified_file_in_strict_external_root' } else { 'new_or_modified_project_related_file_in_external_root' }
                $violations += [pscustomobject]@{
                    descriptor_id = $d.id
                    descriptor_kind = $d.kind
                    path = $f.path
                    bytes = $f.bytes
                    mtime_utc = $f.mtime_utc
                    reason = $reason
                    strict = [bool]$d.strict
                    simulated = [bool]$d.simulated
                    auto_deleted = $false
                }
            }
        }
    }
    return $violations
}

function Get-ExternalFullScan {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)]$Spec,
        [Parameter(Mandatory)][DateTime]$SinceUtc,
        [string[]]$ExtraWatchRoots = @()
    )
    $policy = $Context.Policy
    $projectTerms = @(Get-TermList -Policy $policy | ForEach-Object { ([string]$_).ToLowerInvariant() })
    $runtimeTerms = @()
    if ($policy.external_guard.PSObject.Properties.Name -contains 'runtime_terms') {
        foreach ($t in @($policy.external_guard.runtime_terms)) {
            $lt = ([string]$t).ToLowerInvariant()
            if (-not [string]::IsNullOrWhiteSpace($lt) -and ($runtimeTerms -notcontains $lt)) { $runtimeTerms += $lt }
        }
    }
    $attrTerms = @()
    if ($Spec.PSObject.Properties.Name -contains 'attribution_terms') { $attrTerms = @($Spec.attribution_terms) }
    $sinceTicks = (ConvertTo-UtcDateTimeValue $SinceUtc).Ticks
    $newViolations = @()
    $termHitsAll = @()
    $ambiguousSample = @()
    $ambiguousTotal = 0
    $ambiguousNewTotal = 0
    $unattributedSample = @()
    $unattributedTotal = 0
    $scanErrors = @()
    $rootsScanned = @()
    $seenPaths = @{}

    $scanRoots = New-Object System.Collections.Generic.List[object]
    foreach ($d in $Spec.descriptors) {
        if ($d.kind -in @('temp_root', 'user_dir', 'remotion_cache', 'npm_cache_logs', 'simulated_external_root')) {
            $scanRoots.Add([pscustomobject]@{
                path = $d.path
                depth = [math]::Max(3, [int]$d.depth)
                terms = @($projectTerms)
                strict = [bool]($d.simulated -or $d.kind -in @('npm_cache_logs', 'remotion_cache'))
                simulated = [bool]$d.simulated
                kind = [string]$d.kind
            })
        }
    }
    foreach ($raw in $policy.external_guard.candidate_watch_dirs) {
        $full = Expand-PolicyString -Text ([string]$raw) -Context $Context
        if ([string]::IsNullOrWhiteSpace($full) -or -not (Test-Path -LiteralPath $full)) { continue }
        $kindGuess = if ((Get-NormalizedFullPath $full).ToLowerInvariant().Contains('remotion')) { 'remotion_cache' } else { 'user_dir' }
        $scanRoots.Add([pscustomobject]@{path = (Get-NormalizedFullPath $full); depth = [int]$policy.external_guard.explicit_scan_depth; terms = $projectTerms; strict = $false; simulated = $false; kind = $kindGuess})
    }
    foreach ($raw in $policy.external_guard.watch_temp_roots) {
        $full = Get-NormalizedFullPath ([string]$raw)
        if (Test-Path -LiteralPath $full) {
            $scanRoots.Add([pscustomobject]@{path = $full; depth = [int]$policy.external_guard.explicit_scan_depth; terms = $projectTerms; strict = $false; simulated = $false; kind = 'temp_root'})
        }
    }
    foreach ($raw in $ExtraWatchRoots) {
        if ([string]::IsNullOrWhiteSpace($raw)) { continue }
        $full = Get-NormalizedFullPath $raw
        if (Test-Path -LiteralPath $full) {
            $scanRoots.Add([pscustomobject]@{path = $full; depth = 6; terms = @(); strict = $true; simulated = $true; kind = 'simulated_external_root'})
        }
    }

    foreach ($sr in $scanRoots) {
        $key = $sr.path.ToLowerInvariant()
        if ($seenPaths.ContainsKey($key)) { continue }
        $seenPaths[$key] = $true
        $scan = Get-TreeFileEntries -Root $sr.path -MaxDepth ([int]$sr.depth)
        foreach ($err in $scan.errors) { if ($scanErrors.Count -lt 30) { $scanErrors += $err } }
        $rootsScanned += [pscustomobject]@{root = $sr.path; depth = [int]$sr.depth; entries_seen = $scan.entries_seen; files_seen = $scan.files.Count; strict = [bool]$sr.strict; simulated = [bool]$sr.simulated; kind = [string]$sr.kind}
        foreach ($f in $scan.files) {
            $low = $f.path.ToLowerInvariant()
            $isProjectTerm = $false
            foreach ($t in $projectTerms) { if (-not [string]::IsNullOrWhiteSpace($t) -and $low.Contains($t)) { $isProjectTerm = $true; break } }
            $isRuntimeTerm = $false
            if (-not $isProjectTerm) {
                foreach ($t in $runtimeTerms) { if (-not [string]::IsNullOrWhiteSpace($t) -and $low.Contains($t)) { $isRuntimeTerm = $true; break } }
            }
            $isNew = ($f.mtime_ticks -ge $sinceTicks)
            if ($isProjectTerm) {
                if ($termHitsAll.Count -lt 200) {
                    $termHitsAll += [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_utc = $f.mtime_utc; within_window = $isNew; simulated = [bool]$sr.simulated}
                }
            } elseif ($isRuntimeTerm -and -not $sr.strict) {
                # Shared temp/user roots may be used concurrently by unrelated Remotion or
                # browser jobs. Record these as unattributed observations, never as this
                # task's violations.
                $ambiguousTotal++
                if ($isNew) { $ambiguousNewTotal++ }
                if ($ambiguousSample.Count -lt 100) {
                    $ambiguousSample += [pscustomobject]@{
                        path = $f.path
                        bytes = $f.bytes
                        mtime_utc = $f.mtime_utc
                        within_window = $isNew
                        root = $sr.path
                        classification = 'unattributed_generic_runtime_term_in_shared_root'
                        auto_deleted = $false
                    }
                }
            }
            if (-not $isNew) { continue }
            if ($sr.kind -eq 'npm_cache_logs') {
                if (Test-TextFileContainsAnyTerm -Path $f.path -Terms $attrTerms) {
                    $newViolations += [pscustomobject]@{
                        path = $f.path
                        bytes = $f.bytes
                        mtime_utc = $f.mtime_utc
                        root = $sr.path
                        reason = 'npm_cache_log_attributed_to_project'
                        simulated = $false
                        auto_deleted = $false
                    }
                } else {
                    $unattributedTotal++
                    if ($unattributedSample.Count -lt 100) {
                        $unattributedSample += [pscustomobject]@{
                            path = $f.path
                            bytes = $f.bytes
                            mtime_utc = $f.mtime_utc
                            root = $sr.path
                            reason = 'unattributed_npm_log_other_process'
                            content_mentions_guard_attribution_terms = $false
                            auto_deleted = $false
                        }
                    }
                }
                continue
            }
            if ($sr.simulated) {
                $newViolations += [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_utc = $f.mtime_utc; root = $sr.path; reason = 'new_file_in_simulated_external_root'; simulated = $true; auto_deleted = $false}
            } elseif ($sr.strict) {
                $newViolations += [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_utc = $f.mtime_utc; root = $sr.path; reason = 'new_file_in_strict_external_root'; simulated = $false; auto_deleted = $false}
            } elseif ($isProjectTerm) {
                $newViolations += [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_utc = $f.mtime_utc; root = $sr.path; reason = 'new_project_related_file_in_external_root'; simulated = $false; auto_deleted = $false}
            }
        }
    }

    # Shallow scans on non-G drives for project-named artifacts or worktrees.
    $driveRoots = @()
    foreach ($d in $policy.external_guard.shallow_scan_drives) {
        $driveRoots += [pscustomobject]@{path = [string]$d; depth = [int]$policy.external_guard.shallow_scan_depth}
    }
    foreach ($dr in $driveRoots) {
        if (-not (Test-Path -LiteralPath $dr.path)) { continue }
        $scan = Get-TreeFileEntries -Root $dr.path -MaxDepth ([int]$dr.depth)
        foreach ($err in $scan.errors) { if ($scanErrors.Count -lt 50) { $scanErrors += $err } }
        $rootsScanned += [pscustomobject]@{root = $dr.path; depth = [int]$dr.depth; entries_seen = $scan.entries_seen; files_seen = $scan.files.Count; strict = $false; simulated = ($dr.path.StartsWith($Context.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)); kind = 'shallow_drive_scan'}
        foreach ($f in $scan.files) {
            $low = $f.path.ToLowerInvariant()
            $isTerm = $false
            foreach ($t in $projectTerms) { if (-not [string]::IsNullOrWhiteSpace($t) -and $low.Contains($t)) { $isTerm = $true; break } }
            if ($isTerm) {
                if ($termHitsAll.Count -lt 200) {
                    $termHitsAll += [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_utc = $f.mtime_utc; within_window = ($f.mtime_ticks -ge $sinceTicks); simulated = $false}
                }
                if ($f.mtime_ticks -ge $sinceTicks) {
                    $newViolations += [pscustomobject]@{path = $f.path; bytes = $f.bytes; mtime_utc = $f.mtime_utc; root = $dr.path; reason = 'new_project_related_file_on_non_g_or_simulated_root'; simulated = $false; auto_deleted = $false}
                }
            }
        }
    }

    $worktreeViolations = @(Get-WorktreesOutsideRoot -ProjectRoot $Context.ProjectRoot)
    foreach ($w in $worktreeViolations) {
        $newViolations += [pscustomobject]@{path = $w.worktree; bytes = $null; mtime_utc = $null; root = (Join-Path $Context.ProjectRoot '.git\worktrees'); reason = $w.reason; simulated = $false; auto_deleted = $false}
    }

    return [pscustomobject]@{
        schema = 'stage36.storage_governance.external_scan.v2'
        scanned_at_utc = Get-UtcNowString
        since_utc = ConvertTo-UtcString $SinceUtc
        roots_scanned = $rootsScanned
        term_hits_total = $termHitsAll.Count
        term_hits = $termHitsAll
        new_violations = $newViolations
        new_violation_count = $newViolations.Count
        worktree_violations_outside_project = $worktreeViolations
        ambiguous_runtime_activity_total = $ambiguousTotal
        ambiguous_runtime_new_activity_total = $ambiguousNewTotal
        ambiguous_runtime_activity_sample = $ambiguousSample
        unattributed_external_activity_total = $unattributedTotal
        unattributed_external_activity_sample = $unattributedSample
        attribution_note = 'Shared temp/user roots are screened for project-specific terms only. Generic runtime terms (remotion/puppeteer) are recorded as unattributed observations because unrelated concurrent jobs may use shared temp directories. npm cache logs are attributed by log content mentioning this guard project/worktree/run path.'
        attribution_terms_used = $attrTerms
        runtime_observation_terms = $runtimeTerms
        scan_errors_sample = $scanErrors
        simulated_roots_included = @($ExtraWatchRoots | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | ForEach-Object { Get-NormalizedFullPath $_ })
        auto_deleted_any = $false
    }
}

function Get-RemotionCacheWatchPaths {
    param([Parameter(Mandatory)]$Context, [string]$RemotionProject)
    $policy = $Context.Policy
    $projects = New-Object System.Collections.Generic.List[string]
    $candidates = @()
    if (-not [string]::IsNullOrWhiteSpace($RemotionProject)) { $candidates += $RemotionProject }
    $candidates += (Join-Path $Context.WorktreeRoot ([string]$policy.remotion.project_rel))
    $candidates += (Join-Path $Context.ProjectRoot ([string]$policy.remotion.project_rel))
    $candidates += (Join-Path $Context.ProjectRoot ([string]$policy.remotion.installed_project_rel))
    $seen = @{}
    $out = @()
    foreach ($c in $candidates) {
        if ([string]::IsNullOrWhiteSpace($c)) { continue }
        $full = Get-NormalizedFullPath $c
        if ($seen.ContainsKey($full.ToLowerInvariant())) { continue }
        $seen[$full.ToLowerInvariant()] = $true
        if (Test-Path -LiteralPath $full) {
            foreach ($rel in $policy.remotion.forbidden_cache_dirs_rel) {
                $cache = Get-NormalizedFullPath (Join-Path $full ([string]$rel))
                $out += [pscustomobject]@{project = $full; path = $cache; rel = [string]$rel; state = Measure-Tree -Path $cache}
            }
        }
    }
    return $out
}

function Test-RemotionCacheGrowth {
    param([Parameter(Mandatory)]$BaselineStates, [Parameter(Mandatory)]$CurrentStates)
    $violations = @()
    $baseMap = @{}
    foreach ($b in $BaselineStates) { $baseMap[$b.path.ToLowerInvariant()] = $b }
    foreach ($c in $CurrentStates) {
        $key = $c.path.ToLowerInvariant()
        $grew = $false
        if (-not $baseMap.ContainsKey($key)) {
            if ($c.state.exists) { $grew = $true }
        } else {
            $b = $baseMap[$key]
            if ($c.state.exists -and (-not $b.state.exists -or $c.state.bytes -gt $b.state.bytes -or $c.state.files -gt $b.state.files)) { $grew = $true }
        }
        if ($grew) {
            $violations += [pscustomobject]@{
                path = $c.path
                rel = $c.rel
                project = $c.project
                bytes = $c.state.bytes
                files = $c.state.files
                reason = 'remotion_forbidden_cache_growth'
                auto_deleted = $false
            }
        }
    }
    return $violations
}

function Get-CacheSnapshot {
    param([Parameter(Mandatory)]$Context, [Parameter(Mandatory)][hashtable]$OriginalEnv, [string]$RunDirectory)
    $remotionStates = @(Get-RemotionCacheWatchPaths -Context $Context)
    $npmWatches = @()
    foreach ($cache in (Get-NpmCacheWatchCandidates -Context $Context -OriginalEnv $OriginalEnv)) {
        $logs = Join-Path $cache.path '_logs'
        $npmWatches += [pscustomobject]@{
            cache = $cache.path
            source = $cache.source
            cache_state = Measure-Tree -Path $cache.path
            logs_path = $logs
            logs_state = Measure-Tree -Path $logs
        }
    }
    $runtimeState = Measure-Tree -Path $Context.RuntimeRoot
    $runState = if ($RunDirectory) { Measure-Tree -Path $RunDirectory } else { $null }
    $taskTmpCandidates = @()
    foreach ($wtCandidate in @($Context.WorktreeRoot, $Context.ProjectRoot)) {
        $tmp = Join-Path $wtCandidate '.tasktmp'
        if (Test-Path -LiteralPath $tmp) { $taskTmpCandidates += [pscustomobject]@{path = $tmp; state = Measure-Tree -Path $tmp} }
    }
    return [pscustomobject]@{
        schema = 'stage36.storage_governance.cache_snapshot.v1'
        captured_at_utc = Get-UtcNowString
        remotion_cache_dirs = $remotionStates
        external_npm_caches = $npmWatches
        runtime_root = [pscustomobject]@{path = $Context.RuntimeRoot; state = $runtimeState}
        run_directory = if ($RunDirectory) { [pscustomobject]@{path = $RunDirectory; state = $runState} } else { $null }
        tasktmp_candidates = $taskTmpCandidates
    }
}

function Get-NewFilesSince {
    param([Parameter(Mandatory)][string]$Root, [Parameter(Mandatory)][DateTime]$SinceUtc, [string]$ExcludePrefix, [int]$MaxFiles = 300)
    $sinceTicks = $SinceUtc.ToUniversalTime().Ticks
    $items = @()
    $totalCount = 0
    $totalBytes = [int64]0
    $stack = [System.Collections.Generic.Stack[System.IO.DirectoryInfo]]::new()
    $stack.Push([System.IO.DirectoryInfo]::new((Get-NormalizedFullPath $Root)))
    while ($stack.Count -gt 0) {
        $dir = $stack.Pop()
        $skipThisDir = $false
        if ($ExcludePrefix) {
            $exFull = Get-NormalizedFullPath $ExcludePrefix
            if (Test-PathInside -Child $dir.FullName -Parent $exFull) { $skipThisDir = $true }
        }
        if ($skipThisDir) { continue }
        try { $entries = $dir.GetFileSystemInfos() } catch { continue }
        foreach ($e in $entries) {
            try {
                if (($e.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                if ($e -is [IO.DirectoryInfo]) { $stack.Push($e); continue }
                if ($e -is [IO.FileInfo]) {
                    if ($e.LastWriteTimeUtc.Ticks -lt $sinceTicks) { continue }
                    if ($ExcludePrefix) {
                        $exFull = Get-NormalizedFullPath $ExcludePrefix
                        if (Test-PathInside -Child $e.FullName -Parent $exFull) { continue }
                    }
                    $totalCount++
                    $totalBytes += [int64]$e.Length
                    if ($items.Count -lt $MaxFiles) {
                        $rel = [IO.Path]::GetRelativePath((Get-NormalizedFullPath $Root), $e.FullName)
                        $items += [pscustomobject]@{path = $rel; bytes = [int64]$e.Length; mtime_utc = (ConvertTo-UtcString $e.LastWriteTimeUtc)}
                    }
                }
            } catch { }
        }
    }
    return [pscustomobject]@{root = (Get-NormalizedFullPath $Root); since_utc = (ConvertTo-UtcString $SinceUtc); count = $totalCount; bytes = $totalBytes; files_truncated = ($totalCount -gt $items.Count); files = $items}
}

function Invoke-StoragePreflight {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$WorkingDirectory,
        [string]$Operation = 'preflight',
        [long]$ExpectedAdditionalBytes = 0,
        [switch]$HighOccupancy,
        [int]$EstimatedFrames = 0,
        [long]$FrameBytes = -1,
        [long]$EstimatedCacheBytes = 0,
        [long]$EstimatedTempBytes = 0,
        [string]$RunId = '',
        [switch]$IgnoreConcurrent
    )
    $policy = $Context.Policy
    $budgets = $policy.budgets
    $warning = [int64]$budgets.project_root_warning_bytes
    $hard = [int64]$budgets.project_root_hard_limit_bytes
    $wtHard = [int64]$budgets.worktree_peak_hard_limit_bytes
    $gMin = [int64]$budgets.g_free_min_bytes
    $frameEstimate = if ($FrameBytes -ge 0) { $FrameBytes } else { [int64]$policy.runtime.frame_estimate_bytes }
    $estimatedFramesBytes = [int64]$EstimatedFrames * [int64]$frameEstimate
    $expectedTotal = [int64]$ExpectedAdditionalBytes + $estimatedFramesBytes + [int64]$EstimatedCacheBytes + [int64]$EstimatedTempBytes
    if (-not $HighOccupancy -and $expectedTotal -ge [int64]$policy.runtime.high_occupancy_expected_bytes) { $HighOccupancy = $true }
    $result = [ordered]@{
        schema = 'stage36.storage_governance.preflight.v1'
        generated_at_utc = Get-UtcNowString
        operation = $Operation
        run_id = if ($RunId) { $RunId } else { $null }
        project_root = $Context.ProjectRoot
        worktree_root = $Context.WorktreeRoot
        working_directory = $null
        policy_path = $Context.PolicyPath
        controlled_fixture = [bool]$Context.ControlledFixture
        budgets = [ordered]@{
            project_root_warning_bytes = $warning
            project_root_hard_limit_bytes = $hard
            worktree_peak_hard_limit_bytes = $wtHard
            g_free_min_bytes = $gMin
        }
        high_occupancy = [bool]$HighOccupancy
        expected = [ordered]@{
            expected_additional_bytes = [int64]$ExpectedAdditionalBytes
            estimated_frames = [int64]$EstimatedFrames
            frame_bytes = [int64]$frameEstimate
            estimated_frames_bytes = $estimatedFramesBytes
            estimated_cache_bytes = [int64]$EstimatedCacheBytes
            estimated_temp_bytes = [int64]$EstimatedTempBytes
            expected_total_additional_bytes = $expectedTotal
        }
        sizes = $null
        projected = $null
        g_free = $null
        concurrent_active_runs = @()
        checks = [ordered]@{}
        warnings = @()
        blockers = @()
        decision = 'INVALID_PATH'
        exit_code = 5
    }
    try {
        $wd = Get-NormalizedFullPath $WorkingDirectory
        $result.working_directory = $wd
        if (-not (Test-Path -LiteralPath $wd)) {
            $result.blockers += "working_directory_missing: $wd"
            return $result
        }
        if (-not (Test-AllowedDrive -Path $wd -AllowedDrive $Context.AllowedDrive)) {
            $result.blockers += "working_directory_outside_allowed_drive_$($Context.AllowedDrive): $wd"
            return $result
        }
        if (-not (Test-PathInside -Child $wd -Parent $Context.ProjectRoot)) {
            $result.blockers += "working_directory_outside_project_root: $wd"
            return $result
        }
        $rootSize = Measure-Tree -Path $Context.ProjectRoot
        $wtSize = if ($Context.WorktreeRoot.Equals($Context.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $rootSize } else { Measure-Tree -Path $Context.WorktreeRoot }
        $freeBytes = Get-FreeSpaceBytes -DriveOrRoot $Context.AllowedDrive
        $projectedRoot = [int64]$rootSize.bytes + $expectedTotal
        $projectedWorktree = [int64]$wtSize.bytes + $expectedTotal
        $gFreeAfter = [int64]$freeBytes - $expectedTotal
        $result.sizes = [ordered]@{
            project_root_bytes = [int64]$rootSize.bytes
            project_root_files = [int64]$rootSize.files
            worktree_bytes = [int64]$wtSize.bytes
            worktree_files = [int64]$wtSize.files
            warning_headroom_bytes = ($warning - [int64]$rootSize.bytes)
            hard_headroom_bytes = ($hard - [int64]$rootSize.bytes)
        }
        $result.projected = [ordered]@{
            project_root_bytes = $projectedRoot
            worktree_bytes = $projectedWorktree
            g_free_after_bytes = $gFreeAfter
            projected_warning_crossed = ($projectedRoot -ge $warning)
            projected_hard_crossed = ($projectedRoot -ge $hard)
        }
        $result.g_free = [ordered]@{
            allowed_drive = $Context.AllowedDrive
            free_bytes = $freeBytes
            min_required_bytes = $gMin
            projected_free_after_bytes = $gFreeAfter
            ok = ($freeBytes -ge $gMin -and $gFreeAfter -ge $gMin)
        }
        $active = @()
        if (-not $IgnoreConcurrent) {
            $active = @(Get-ActiveRunEntries -Context $Context -ExcludeRunId $RunId)
        }
        $result.concurrent_active_runs = $active
        $result.checks = [ordered]@{
            path_inside_project = $true
            path_on_allowed_drive = $true
            g_free_ok = [bool]$result.g_free.ok
            current_root_below_warning = ([int64]$rootSize.bytes -lt $warning)
            current_root_below_hard = ([int64]$rootSize.bytes -lt $hard)
            projected_root_below_hard = ($projectedRoot -lt $hard)
            projected_worktree_below_hard = ($projectedWorktree -lt $wtHard)
            no_blocking_concurrent_run = (-not ([bool]$HighOccupancy -and $active.Count -gt 0))
        }
        if (-not $result.g_free.ok) {
            $result.blockers += "g_free_below_minimum_or_projection_below_minimum: free=$freeBytes min=$gMin projected=$gFreeAfter"
        }
        if ($active.Count -gt 0) {
            if ($HighOccupancy) {
                $result.blockers += "active_concurrent_high_occupancy_run_detected: count=$($active.Count)"
            } else {
                $result.warnings += "active_concurrent_run_detected_low_occupancy_allowed: count=$($active.Count)"
            }
        }
        if (-not $result.checks.current_root_below_hard -or -not $result.checks.projected_root_below_hard -or -not $result.checks.projected_worktree_below_hard -or $wtSize.bytes -ge $wtHard) {
            $result.blockers += "hard_limit_reached_or_projected: current_root=$($rootSize.bytes) projected_root=$projectedRoot worktree=$($wtSize.bytes) hard=$hard"
        }
        if ($result.blockers.Count -gt 0) {
            if (@($result.blockers | Where-Object { $_ -like 'working_directory_*' }).Count -gt 0) {
                $result.decision = 'INVALID_PATH'; $result.exit_code = 5
            } elseif (@($result.blockers | Where-Object { $_ -like 'g_free_*' }).Count -gt 0) {
                $result.decision = 'BLOCKED_FREE_SPACE'; $result.exit_code = 4
            } elseif (@($result.blockers | Where-Object { $_ -like 'active_concurrent_*' }).Count -gt 0) {
                $result.decision = 'BLOCKED_CONCURRENT_RUN'; $result.exit_code = 6
            } else {
                $result.decision = 'BLOCKED_HARD_LIMIT'; $result.exit_code = 2
            }
            return $result
        }
        if ($projectedRoot -ge $warning -or [int64]$rootSize.bytes -ge $warning) {
            if ($HighOccupancy) {
                $result.blockers += "warning_line_reached_for_high_occupancy_operation: current=$($rootSize.bytes) projected=$projectedRoot warning=$warning"
                $result.decision = 'BLOCKED_WARNING_HIGH_OCCUPANCY'
                $result.exit_code = 3
                return $result
            }
            $result.warnings += "warning_line_reached_low_occupancy_allowed_but_new_high_occupancy_operations_must_stop: current=$($rootSize.bytes) projected=$projectedRoot warning=$warning"
            $result.decision = 'WARNING_ALLOWED'
            $result.exit_code = 0
            return $result
        }
        $result.decision = 'OK'
        $result.exit_code = 0
        return $result
    } catch {
        $result.blockers += "preflight_exception: $($_.Exception.Message)"
        $result.decision = 'INVALID_PATH'
        $result.exit_code = 5
        return $result
    }
}

function Invoke-StoragePostcheck {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$WorkingDirectory,
        [string]$RunDirectory,
        [datetime]$SinceUtc = [DateTime]::MinValue,
        [string[]]$ExtraWatchRoots = @(),
        [string]$RunId = ''
    )
    $policy = $Context.Policy
    $budgets = $policy.budgets
    $warning = [int64]$budgets.project_root_warning_bytes
    $hard = [int64]$budgets.project_root_hard_limit_bytes
    $gMin = [int64]$budgets.g_free_min_bytes
    $nowUtc = [DateTime]::UtcNow
    $result = [ordered]@{
        schema = 'stage36.storage_governance.postcheck.v1'
        generated_at_utc = Get-UtcNowString
        project_root = $Context.ProjectRoot
        worktree_root = $Context.WorktreeRoot
        working_directory = $null
        run_directory = if ($RunDirectory) { Get-NormalizedFullPath $RunDirectory } else { $null }
        controlled_fixture = [bool]$Context.ControlledFixture
        final_sizes = $null
        g_free = $null
        caches = $null
        run_evidence = $null
        process_compliance = [ordered]@{
            run_status = $null
            peak_project_root_bytes = $null
            peak_worktree_bytes = $null
            hard_limit_respected = $null
            warning_triggered = $null
            external_write_clean = $null
            cache_policy_clean = $null
            process_compliant = $null
            warning_only = $null
        }
        external_scan = $null
        new_files = $null
        final_checks = [ordered]@{}
        postcheck_ok = $false
        exit_code = 1
        notes = @()
    }
    try {
        $wd = Get-NormalizedFullPath $WorkingDirectory
        $result.working_directory = $wd
        $since = if ($SinceUtc -ne [DateTime]::MinValue) { $SinceUtc.ToUniversalTime() } else { $nowUtc.AddSeconds(-5) }
        $runData = $null
        $runDirNorm = $null
        if ($RunDirectory) {
            $runDirNorm = Get-NormalizedFullPath $RunDirectory
            $runJsonPath = Join-Path $runDirNorm 'run.json'
            if (Test-Path -LiteralPath $runJsonPath) {
                try {
                    $runData = Get-Content -LiteralPath $runJsonPath -Raw -Encoding utf8 | ConvertFrom-Json
                    $runStartedRaw = Get-ObjectPropertyValue -Obj $runData -Name 'started_utc'
                    $runPeaks = Get-ObjectPropertyValue -Obj $runData -Name 'peaks'
                    $runExternalViol = Get-ObjectPropertyValue -Obj $runData -Name 'external_write_violations' @()
                    $runCacheViol = Get-ObjectPropertyValue -Obj $runData -Name 'cache_violations' @()
                    $result.run_evidence = [pscustomobject]@{
                        run_json_path = $runJsonPath
                        run_id = Get-ObjectPropertyValue -Obj $runData -Name 'run_id'
                        status = Get-ObjectPropertyValue -Obj $runData -Name 'status'
                        exit_code = Get-ObjectPropertyValue -Obj $runData -Name 'exit_code'
                        started_utc = $runStartedRaw
                        ended_utc = Get-ObjectPropertyValue -Obj $runData -Name 'ended_utc'
                        peaks = $runPeaks
                        warnings = Get-ObjectPropertyValue -Obj $runData -Name 'warnings' @()
                        external_write_violations = $runExternalViol
                        cache_violations = $runCacheViol
                        child_command = Get-ObjectPropertyValue -Obj $runData -Name 'child_command'
                    }
                    if ($runStartedRaw) {
                        $runStartedDt = ConvertTo-UtcDateTimeValue $runStartedRaw
                        if ($runStartedDt -and $runStartedDt -lt $since) { $since = $runStartedDt }
                    }
                    $peakRootField = Get-ObjectPropertyValue -Obj $runData -Name 'peak_project_root_bytes'
                    if ($null -ne $peakRootField) {
                        $result.process_compliance.peak_project_root_bytes = [int64]$peakRootField
                    } elseif ($runPeaks) {
                        $nestedPeakRoot = Get-ObjectPropertyValue -Obj $runPeaks -Name 'project_root_bytes'
                        if ($null -ne $nestedPeakRoot) { $result.process_compliance.peak_project_root_bytes = [int64]$nestedPeakRoot }
                    }
                    $peakWtField = Get-ObjectPropertyValue -Obj $runData -Name 'peak_worktree_bytes'
                    if ($null -ne $peakWtField) {
                        $result.process_compliance.peak_worktree_bytes = [int64]$peakWtField
                    } elseif ($runPeaks) {
                        $nestedPeakWt = Get-ObjectPropertyValue -Obj $runPeaks -Name 'worktree_bytes'
                        if ($null -ne $nestedPeakWt) { $result.process_compliance.peak_worktree_bytes = [int64]$nestedPeakWt }
                    }
                } catch {
                    $result.notes += "failed_to_parse_run_json: $($_.Exception.Message)"
                }
            } else {
                $result.notes += "run.json_not_found: $runJsonPath"
            }
        }
        $rootSize = Measure-Tree -Path $Context.ProjectRoot
        $wtSize = if ($Context.WorktreeRoot.Equals($Context.ProjectRoot, [StringComparison]::OrdinalIgnoreCase)) { $rootSize } else { Measure-Tree -Path $Context.WorktreeRoot }
        $freeBytes = Get-FreeSpaceBytes -DriveOrRoot $Context.AllowedDrive
        $result.final_sizes = [ordered]@{
            project_root_bytes = [int64]$rootSize.bytes
            project_root_files = [int64]$rootSize.files
            worktree_bytes = [int64]$wtSize.bytes
            worktree_files = [int64]$wtSize.files
            tasktmp_exists = (Test-Path -LiteralPath (Join-Path $Context.WorktreeRoot '.tasktmp'))
        }
        $result.g_free = [ordered]@{
            allowed_drive = $Context.AllowedDrive
            free_bytes = $freeBytes
            min_required_bytes = $gMin
            ok = ($freeBytes -ge $gMin)
        }
        $origEnv = @{}
        $origEnv['npm_config_cache'] = [pscustomobject]@{exists = ($null -ne $env:npm_config_cache); value = $env:npm_config_cache}
        $runOriginalEnv = Get-ObjectPropertyValue -Obj $runData -Name 'original_env'
        $runOriginalNpmCache = Get-ObjectPropertyValue -Obj $runOriginalEnv -Name 'npm_config_cache'
        if ($runData -and $runOriginalNpmCache) {
            $origEnv['npm_config_cache'] = [pscustomobject]@{exists = $true; value = [string]$runOriginalNpmCache}
        }
        $cacheSnap = Get-CacheSnapshot -Context $Context -OriginalEnv $origEnv -RunDirectory $RunDirectory
        $result.caches = $cacheSnap
        $spec = New-ExternalWatchSpec -Context $Context -OriginalEnv $origEnv -ExtraWatchRoots $ExtraWatchRoots -AttributionTerms @($wd, $RunDirectory, $RunId)
        $externalScan = Get-ExternalFullScan -Context $Context -Spec $spec -SinceUtc $since -ExtraWatchRoots $ExtraWatchRoots
        $result.external_scan = $externalScan
        $exclude = $Context.RuntimeRoot
        if ($RunDirectory) { $exclude = $Context.RuntimeRoot }
        $result.new_files = Get-NewFilesSince -Root $Context.ProjectRoot -SinceUtc $since -ExcludePrefix $exclude
        $remotionCachesAbsent = $true
        foreach ($rc in $cacheSnap.remotion_cache_dirs) { if ($rc.state.exists) { $remotionCachesAbsent = $false } }
        $runStatus = if ($runData) { [string](Get-ObjectPropertyValue -Obj $runData -Name 'status') } else { $null }
        $peakRoot = $result.process_compliance.peak_project_root_bytes
        $peakWt = $result.process_compliance.peak_worktree_bytes
        $runExternalListed = @(Get-ObjectPropertyValue -Obj $runData -Name 'external_write_violations' @())
        $runCacheListed = @(Get-ObjectPropertyValue -Obj $runData -Name 'cache_violations' @())
        $externalViolations = if ($runData) { $runExternalListed.Count } else { $externalScan.new_violation_count }
        $cacheViolations = if ($runData) { $runCacheListed.Count } else { 0 }
        $hardOk = $true
        if ($null -ne $peakRoot -and [int64]$peakRoot -ge $hard) { $hardOk = $false }
        if ($null -ne $peakWt -and [int64]$peakWt -ge [int64]$budgets.worktree_peak_hard_limit_bytes) { $hardOk = $false }
        $warningTriggered = $false
        if ($null -ne $peakRoot -and [int64]$peakRoot -ge $warning) { $warningTriggered = $true }
        $runCompliant = $true
        if ($runData) {
            $allowedStatuses = @('OK', 'COMPLETED_WITH_WARNING')
            $runCompliant = ($allowedStatuses -contains $runStatus) -and $hardOk -and ($externalViolations -eq 0) -and ($cacheViolations -eq 0)
        } else {
            $runCompliant = $null
        }
        $result.process_compliance.run_status = $runStatus
        $result.process_compliance.hard_limit_respected = $hardOk
        $result.process_compliance.warning_triggered = $warningTriggered
        $result.process_compliance.external_write_clean = ($externalViolations -eq 0)
        $result.process_compliance.cache_policy_clean = ($cacheViolations -eq 0)
        $result.process_compliance.process_compliant = $runCompliant
        $result.process_compliance.warning_only = ($warningTriggered -and $hardOk -and $runCompliant)
        $result.final_checks = [ordered]@{
            final_root_below_warning = ([int64]$rootSize.bytes -lt $warning)
            final_root_below_hard = ([int64]$rootSize.bytes -lt $hard)
            g_free_at_least_min = ($freeBytes -ge $gMin)
            remotion_forbidden_caches_absent = $remotionCachesAbsent
            external_new_violations_zero = ($externalScan.new_violation_count -eq 0)
            process_hard_limit_respected = $hardOk
            process_compliant = $runCompliant
            working_directory_inside_project = (Test-PathInside -Child $wd -Parent $Context.ProjectRoot)
        }
        $result.postcheck_ok = ($result.final_checks.final_root_below_hard -and $result.final_checks.g_free_at_least_min -and $result.final_checks.external_new_violations_zero -and ($null -eq $runData -or [bool]$runCompliant))
        $result.exit_code = if ($result.postcheck_ok) { 0 } else { 1 }
        if ($null -eq $runData) {
            $result.notes += 'standalone_postcheck_without_run_json: process_compliance is not evaluated (null), final-state checks still evaluated.'
        }
        return $result
    } catch {
        $result.notes += "postcheck_exception: $($_.Exception.Message)"
        $result.postcheck_ok = $false
        $result.exit_code = 1
        return $result
    }
}

function Remove-TaskTempTreeSafe {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$AllowedRoot)
    $full = Get-NormalizedFullPath $Path
    if (-not (Test-PathInside -Child $full -Parent $AllowedRoot)) {
        throw "Refusing to delete path outside allowed root: $full"
    }
    if (Test-Path -LiteralPath $full) {
        $before = Measure-Tree -Path $full
        Remove-Item -LiteralPath $full -Recurse -Force
        return [pscustomobject]@{path = $full; removed = (-not (Test-Path -LiteralPath $full)); before_bytes = $before.bytes; before_files = $before.files}
    }
    return [pscustomobject]@{path = $full; removed = $false; before_bytes = 0; before_files = 0; note = 'not_present'}
}