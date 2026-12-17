#requires -Version 7.0
param(
  [string]$RepoRoot = ''
)

$ErrorActionPreference = 'Stop'

$scriptDir = $PSScriptRoot
$taskRoot = Split-Path -Parent $scriptDir
if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
  $RepoRoot = (git -C $taskRoot rev-parse --show-toplevel).Trim()
}

$evidenceDir = Join-Path $taskRoot 'evidence\auth'
$logFile = Join-Path $taskRoot 'logs\auth_probe.log'
$probeProfile = Join-Path $taskRoot '.local\auth-probe-profile'
New-Item -ItemType Directory -Force -Path $evidenceDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $logFile) | Out-Null
New-Item -ItemType Directory -Force -Path $probeProfile | Out-Null

$script:LogLines = [System.Collections.Generic.List[string]]::new()
function Write-Log([string]$Message) {
  $line = "[{0}] {1}" -f (Get-Date).ToString('o'), $Message
  $script:LogLines.Add($line) | Out-Null
  Add-Content -LiteralPath $logFile -Value $line -Encoding utf8
}

function Invoke-ProbeCommand {
  param(
    [string]$Name,
    [string]$DisplayCommand,
    [string]$FilePath,
    [string[]]$Arguments,
    [hashtable]$EnvOverrides = @{}
  )
  $startedAt = (Get-Date).ToString('o')
  $stdoutPath = Join-Path $evidenceDir "$Name.stdout.txt"
  $stderrPath = Join-Path $evidenceDir "$Name.stderr.txt"

  $oldEnv = @{}
  foreach ($key in $EnvOverrides.Keys) {
    $oldEnv[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $EnvOverrides[$key], 'Process')
  }

  try {
    & $FilePath @Arguments 1> $stdoutPath 2> $stderrPath
    $exitCode = $LASTEXITCODE
  }
  finally {
    foreach ($key in $oldEnv.Keys) {
      [Environment]::SetEnvironmentVariable($key, $oldEnv[$key], 'Process')
    }
  }

  $completedAt = (Get-Date).ToString('o')
  $stdout = if (Test-Path -LiteralPath $stdoutPath) { Get-Content -Raw -LiteralPath $stdoutPath -ErrorAction SilentlyContinue } else { '' }
  $stderr = if (Test-Path -LiteralPath $stderrPath) { Get-Content -Raw -LiteralPath $stderrPath -ErrorAction SilentlyContinue } else { '' }
  if ($null -eq $stdout) { $stdout = '' }
  if ($null -eq $stderr) { $stderr = '' }

  $record = [ordered]@{
    name = $Name
    command = $DisplayCommand
    started_at = $startedAt
    completed_at = $completedAt
    exit_code = $exitCode
    stdout_file = "evidence/auth/$Name.stdout.txt"
    stderr_file = "evidence/auth/$Name.stderr.txt"
    stdout = $stdout
    stderr = $stderr
    env_overrides = $EnvOverrides
  }
  $record | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $evidenceDir "$Name.cmd.json") -Encoding utf8

  Write-Log ("COMMAND: " + $DisplayCommand)
  Write-Log ("EXIT_CODE: " + $exitCode)
  Write-Log ("STDOUT: " + ($stdout.ToString().TrimEnd()))
  Write-Log ("STDERR: " + ($stderr.ToString().TrimEnd()))
  return $record
}

Set-Content -LiteralPath $logFile -Value '' -Encoding utf8
Write-Log "AUTH PROBE START"
Write-Log "NO LOGIN ATTEMPTED. NO CREDENTIALS READ, COPIED, OR EXPOSED."

$bundledCli = 'D:\Programs\WorkBuddy\versions\5.13.2\resources\app.asar.unpacked\cli\dist\codebuddy-lite-wb.mjs'
$bundledCliDisplay = '%WorkBuddyInstall%\versions\5.13.2\resources\app.asar.unpacked\cli\dist\codebuddy-lite-wb.mjs'

$pathCommands = @(Get-Command codebuddy, cbc -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name)
$versionRecord = Invoke-ProbeCommand -Name 'bundled_cli_version' -DisplayCommand "node `"$bundledCliDisplay`" --version" -FilePath 'node' -Arguments @($bundledCli, '--version')

$npmRecord = Invoke-ProbeCommand -Name 'official_cli_npm_metadata' -DisplayCommand 'npm view @tencent-ai/codebuddy-code version bin dist.unpackedSize --json' -FilePath 'npm' -Arguments @('view', '@tencent-ai/codebuddy-code', 'version', 'bin', 'dist.unpackedSize', '--json')

$probeRecord = Invoke-ProbeCommand -Name 'bundled_cli_headless_minimal' -DisplayCommand "CODEBUDDY_CONFIG_DIR=<task>/.local/auth-probe-profile node `"$bundledCliDisplay`" -p `"只输出 READY，不调用工具。`" --output-format json --max-turns 1" -FilePath 'node' -Arguments @($bundledCli, '-p', '只输出 READY，不调用工具。', '--output-format', 'json', '--max-turns', '1') -EnvOverrides @{ CODEBUDDY_CONFIG_DIR = $probeProfile }

$npmVersion = $null
try {
  $npmMeta = $npmRecord.stdout | ConvertFrom-Json
  if ($npmMeta.version) { $npmVersion = [string]$npmMeta.version }
} catch {
  $npmVersion = $null
}

$authRequired = ($probeRecord.stderr -match 'Authentication required') -or ($probeRecord.stdout -match 'Authentication required')
$status = [ordered]@{
  generated_at = (Get-Date).ToString('o')
  evidence_status = 'INVESTIGATION_ONLY_BLOCKED_BY_AUTH'
  official_runner_recommended = '@tencent-ai/codebuddy-code'
  official_runner_npm_latest_version_observed = $npmVersion
  official_runner_installed_globally = ($pathCommands -contains 'codebuddy') -or ($pathCommands -contains 'cbc')
  bundled_cli_version = ($versionRecord.stdout.ToString().Trim())
  bundled_cli_headless_exit_code = $probeRecord.exit_code
  bundled_cli_auth_required = $authRequired
  bundled_cli_session_id = $null
  bundled_cli_usage = $null
  isolated_probe_profile = '.local/auth-probe-profile'
  isolated_probe_profile_had_existing_auth = $false
  authenticated = (-not $authRequired) -and ($probeRecord.stdout -match '"session_id"')
  credentials_read_or_copied = $false
  notes = 'Only unauthenticated probes were run. A real authorization requires the user to complete the official interactive login flow. No session_id or usage exists until then.'
}
$status | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $evidenceDir 'auth_status.json') -Encoding utf8

Write-Log ("AUTH_STATUS: " + ($status | ConvertTo-Json -Compress -Depth 8))
Write-Log "AUTH PROBE END"
Write-Output ("auth_probe_status=" + $status.evidence_status)
Write-Output ("bundled_cli_auth_required=" + $authRequired)
Write-Output ("official_cli_npm_latest_version=" + $npmVersion)