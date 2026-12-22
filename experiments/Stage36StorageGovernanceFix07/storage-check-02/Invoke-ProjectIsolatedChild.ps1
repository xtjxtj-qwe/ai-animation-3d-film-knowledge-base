[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$ChildScript,
  [string[]]$ChildArgs = @()
)

$ErrorActionPreference = 'Stop'

function Assert-ProjectPath {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Boundary,
    [Parameter(Mandatory = $true)][string]$Label
  )
  $full = [IO.Path]::GetFullPath($Path)
  $boundaryFull = [IO.Path]::GetFullPath($Boundary).TrimEnd('\')
  $prefix = $boundaryFull + '\'
  if (-not $full.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw "$Label is outside project boundary: $full"
  }
  if (-not ([IO.Path]::GetPathRoot($full).Equals('G:\', [StringComparison]::OrdinalIgnoreCase))) {
    throw "$Label is not on G: drive: $full"
  }
  $cursor = $full
  while ($cursor.Length -gt [IO.Path]::GetPathRoot($cursor).Length) {
    if (Test-Path -LiteralPath $cursor) {
      $item = Get-Item -LiteralPath $cursor -Force
      if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "$Label traverses a reparse point: $cursor"
      }
    }
    $parent = [IO.Path]::GetDirectoryName($cursor)
    if (-not $parent -or $parent -eq $cursor) { break }
    $cursor = $parent
  }
  return $full
}

$RuntimeRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$ProjectRoot = [IO.Path]::GetFullPath((Join-Path $RuntimeRoot '..'))
if (-not ([IO.Path]::GetPathRoot($ProjectRoot).Equals('G:\', [StringComparison]::OrdinalIgnoreCase))) {
  throw "Project root is not on G: drive: $ProjectRoot"
}
$RuntimeRoot = Assert-ProjectPath -Path $RuntimeRoot -Boundary $ProjectRoot -Label 'runtime_root'
$ChildFull = Assert-ProjectPath -Path $ChildScript -Boundary $ProjectRoot -Label 'child_script'
if (-not (Test-Path -LiteralPath $ChildFull -PathType Leaf)) {
  throw "Child script not found: $ChildFull"
}

$dirs = [ordered]@{
  tmp = Join-Path $RuntimeRoot 'tmp'
  logs = Join-Path $RuntimeRoot 'logs'
  cache = Join-Path $RuntimeRoot 'cache'
  npm = Join-Path $RuntimeRoot 'cache\npm'
  remotion = Join-Path $RuntimeRoot 'tmp\remotion'
}
foreach ($entry in $dirs.GetEnumerator()) {
  [void][IO.Directory]::CreateDirectory($entry.Value)
  $null = Assert-ProjectPath -Path $entry.Value -Boundary $ProjectRoot -Label "runtime_$($entry.Key)"
}

# Child-only process environment. Global user/machine environment is never modified.
$env:TEMP = $dirs.tmp
$env:TMP = $dirs.tmp
$env:TMPDIR = $dirs.tmp
$env:XDG_CACHE_HOME = $dirs.cache
$env:NPM_CONFIG_CACHE = $dirs.npm
$env:npm_config_cache = $dirs.npm
$env:REMOTION_TEMP_DIR = $dirs.remotion
$env:PROJECT_LOG_DIR = $dirs.logs

$stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
$stdoutLog = Join-Path $dirs.logs "child-$stamp.stdout.log"
$stderrLog = Join-Path $dirs.logs "child-$stamp.stderr.log"
$null = Assert-ProjectPath -Path $stdoutLog -Boundary $ProjectRoot -Label 'stdout_log'
$null = Assert-ProjectPath -Path $stderrLog -Boundary $ProjectRoot -Label 'stderr_log'

$pwshPath = (Get-Process -Id $PID).Path
$argList = @('-NoProfile', '-NonInteractive', '-File', $ChildFull) + $ChildArgs
$proc = Start-Process -FilePath $pwshPath -ArgumentList $argList -WorkingDirectory $ProjectRoot -NoNewWindow -PassThru -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog
$proc.WaitForExit()

$summary = [ordered]@{
  launcher_pid = $PID
  runtime_root = $RuntimeRoot
  project_root = $ProjectRoot
  working_directory = $ProjectRoot
  child_script = $ChildFull
  child_exit_code = $proc.ExitCode
  stdout_log = $stdoutLog
  stderr_log = $stderrLog
  child_env = [ordered]@{
    TEMP = $dirs.tmp
    TMP = $dirs.tmp
    TMPDIR = $dirs.tmp
    XDG_CACHE_HOME = $dirs.cache
    NPM_CONFIG_CACHE = $dirs.npm
    REMOTION_TEMP_DIR = $dirs.remotion
    PROJECT_LOG_DIR = $dirs.logs
  }
}
$summary | ConvertTo-Json -Depth 6