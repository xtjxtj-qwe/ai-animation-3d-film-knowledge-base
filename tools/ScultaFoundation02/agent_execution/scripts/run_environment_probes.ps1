# TASK-SCULTA-02-AGENT-EXEC-01 environment capability probes (not pilot trials).
# Records actual commands, timestamps, exit codes, stdout/stderr and output hashes under evidence/environment_probe/.
$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$repo = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $root))
$sf2 = Join-Path $repo 'tools\ScultaFoundation02'
$sf1 = Join-Path $repo 'tools\ScultaFoundation01'
$probeRoot = Join-Path $root 'evidence\environment_probe'
$log = Join-Path $root 'logs\environment_probe.log'
$utf8 = New-Object System.Text.UTF8Encoding($false)
if (Test-Path -LiteralPath $log) { Remove-Item -LiteralPath $log -Force }
function LogLine([string]$s) { [System.IO.File]::AppendAllText($log, $s + "`n", $utf8) }
function Sha256([string]$p) { if (Test-Path -LiteralPath $p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() } return $null }

function Invoke-Probe {
  param(
    [string]$ProbeId,
    [string]$Exe,
    [string[]]$Arguments,
    [string]$Cwd,
    [string]$OutDir,
    [string]$MetadataName,
    [string[]]$OutputFiles,
    [string]$Note
  )
  $t0 = Get-Date
  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = $Exe
  foreach ($a in $Arguments) { $psi.ArgumentList.Add($a) }
  $psi.WorkingDirectory = $Cwd
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  LogLine "=== [$ProbeId] START local=$($t0.ToString('yyyy-MM-dd HH:mm:ss.fff zzz')) utc=$($t0.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ'))"
  LogLine ("CWD: " + $Cwd)
  LogLine ("CMD: " + $Exe + " " + ($Arguments -join ' '))
  $p = [System.Diagnostics.Process]::Start($psi)
  $outTask = $p.StandardOutput.ReadToEndAsync()
  $errTask = $p.StandardError.ReadToEndAsync()
  $p.WaitForExit()
  $out = $outTask.Result
  $err = $errTask.Result
  $ec = $p.ExitCode
  $t1 = Get-Date
  $stdoutName = if ($MetadataName -eq 'command.json') { 'stdout.txt' } else { $MetadataName.Replace('.json', '.stdout.txt') }
  $stderrName = if ($MetadataName -eq 'command.json') { 'stderr.txt' } else { $MetadataName.Replace('.json', '.stderr.txt') }
  $stdoutPath = Join-Path $OutDir $stdoutName
  $stderrPath = Join-Path $OutDir $stderrName
  [System.IO.File]::WriteAllText($stdoutPath, $out, $utf8)
  [System.IO.File]::WriteAllText($stderrPath, $err, $utf8)
  $outputs = @()
  foreach ($f in $OutputFiles) {
    $full = Join-Path $OutDir $f
    if (Test-Path -LiteralPath $full) {
      $outputs += [ordered]@{ file = $f; bytes = (Get-Item -LiteralPath $full).Length; sha256 = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLower() }
    }
  }
  $meta = [ordered]@{
    probe_id = $ProbeId
    note = $Note
    executable = $Exe
    arguments = $Arguments
    cwd = $Cwd
    started_at_local = $t0.ToString('yyyy-MM-dd HH:mm:ss.fff zzz')
    started_at_utc = $t0.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
    completed_at_utc = $t1.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
    elapsed_ms = [int]($t1 - $t0).TotalMilliseconds
    exit_code = $ec
    stdout_file = $stdoutName
    stderr_file = $stderrName
    stdout_bytes = (Get-Item -LiteralPath $stdoutPath).Length
    stderr_bytes = (Get-Item -LiteralPath $stderrPath).Length
    output_files = $outputs
  }
  [System.IO.File]::WriteAllText((Join-Path $OutDir $MetadataName), ($meta | ConvertTo-Json -Depth 6) + "`n", $utf8)
  LogLine "EXIT=$ec elapsed_ms=$([int]($t1 - $t0).TotalMilliseconds) stdout_bytes=$($meta.stdout_bytes) stderr_bytes=$($meta.stderr_bytes)"
  LogLine "--- stdout ---"
  LogLine $out.TrimEnd()
  LogLine "--- stderr ---"
  LogLine $err.TrimEnd()
  LogLine "--- end [$ProbeId] ---"
  return $ec
}

$fail = 0
$node = (Get-Command node).Source
$scultaMjs = Join-Path $sf1 '.sculta-env\node_modules\sculta-3d\bin\sculta.mjs'
$scultaCmd = Join-Path $sf1 '.sculta-env\node_modules\.bin\sculta.cmd'
$blender = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
$wbCli = 'D:\Programs\WorkBuddy\versions\5.13.2\resources\app.asar.unpacked\cli\dist\codebuddy-lite-wb.mjs'

LogLine "TASK-SCULTA-02-AGENT-EXEC-01 environment probe log"
LogLine "started_at_utc=$((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')) host=$env:COMPUTERNAME powershell=$($PSVersionTable.PSVersion) node=$(& $node --version)"

# 1) Sculta CLI
$d = Join-Path $probeRoot 'sculta_cli'
if ((Invoke-Probe -ProbeId 'sculta_cli_version' -Exe $node -Arguments @($scultaMjs,'--version') -Cwd $d -OutDir $d -MetadataName 'version_command.json' -OutputFiles @() -Note 'Sculta CLI version check') -ne 0) { $fail++ }
$shimOut = & $scultaCmd --version 2>&1 | Out-String
$shimEc = $LASTEXITCODE
LogLine "=== [sculta_cmd_shim_version] CMD: $scultaCmd --version`nEXIT=$shimEc`n$($shimOut.TrimEnd())"
if ($shimEc -ne 0) { $fail++ }
if ((Invoke-Probe -ProbeId 'sculta_cli_help' -Exe $node -Arguments @($scultaMjs,'--help') -Cwd $d -OutDir $d -MetadataName 'help_command.json' -OutputFiles @() -Note 'Sculta CLI help check') -ne 0) { $fail++ }
if ((Invoke-Probe -ProbeId 'sculta_cli_eval_probe' -Exe $node -Arguments @($scultaMjs,'eval','--scene','--json','--out','probe_model.glb','probe_model.sculta') -Cwd $d -OutDir $d -MetadataName 'command.json' -OutputFiles @('probe_model.glb') -Note 'Tiny capability smoke test only; NOT a pilot trial model') -ne 0) { $fail++ }

# 2) Blender Python
$d = Join-Path $probeRoot 'blender_python'
if ((Invoke-Probe -ProbeId 'blender_version' -Exe $blender -Arguments @('--version') -Cwd $d -OutDir $d -MetadataName 'version_command.json' -OutputFiles @() -Note 'Blender version check') -ne 0) { $fail++ }
if ((Invoke-Probe -ProbeId 'blender_python_probe' -Exe $blender -Arguments @('-b','--factory-startup','--python',(Join-Path $d 'probe_blender.py'),'--',(Join-Path $d 'probe_cube.glb')) -Cwd $d -OutDir $d -MetadataName 'probe_command.json' -OutputFiles @('probe_cube.glb') -Note 'Tiny capability smoke test only; NOT a pilot trial model') -ne 0) { $fail++ }

# 3) WorkBuddy bundled CLI
$d = Join-Path $probeRoot 'workbuddy_cli'
if ((Invoke-Probe -ProbeId 'workbuddy_cli_version' -Exe $node -Arguments @($wbCli,'--version') -Cwd $d -OutDir $d -MetadataName 'version_command.json' -OutputFiles @() -Note 'Bundled WorkBuddy CLI version') -ne 0) { $fail++ }
if ((Invoke-Probe -ProbeId 'workbuddy_cli_help' -Exe $node -Arguments @($wbCli,'--help') -Cwd $d -OutDir $d -MetadataName 'help_command.json' -OutputFiles @() -Note 'Bundled WorkBuddy CLI help; confirms headless/print/output-format/session-id options exist') -ne 0) { $fail++ }
if ((Invoke-Probe -ProbeId 'workbuddy_cli_headless_probe' -Exe $node -Arguments @($wbCli,'-p','只输出 READY，不要调用任何工具，不要解释。','--output-format','json','--max-turns','1') -Cwd $d -OutDir $d -MetadataName 'headless_probe_command.json' -OutputFiles @() -Note 'Headless agent smoke test; expected to reveal authentication availability') -ne 0) { $fail++ }

# 4) Sculta MCP server raw stdio probe
$d = Join-Path $probeRoot 'sculta_mcp_stdio'
if ((Invoke-Probe -ProbeId 'sculta_mcp_stdio_probe' -Exe $node -Arguments @((Join-Path $root 'scripts\probe_sculta_mcp.mjs')) -Cwd $d -OutDir $d -MetadataName 'mcp_command.json' -OutputFiles @('mcp_root\mcp_probe.glb','mcp_probe_result.json','mcp_transcript.jsonl') -Note 'Raw stdio MCP probe; proves local server works, NOT Agent platform discoverability') -ne 0) { $fail++ }

# 5) Agent runtime observations
$d = Join-Path $probeRoot 'agent_runtime'
$traj = 'C:\Users\lms89\AppData\Local\Doubao\User Data\Profile 2\.doubao\agent_mode\workspace\.sessions\38461031731967490\agents\m_0cwrB1nF4oS\system\trajectory.jsonl'
if ((Invoke-Probe -ProbeId 'agent_runtime_observations' -Exe $node -Arguments @((Join-Path $root 'scripts\collect_runtime_observations.mjs'),$traj,(Join-Path $d 'runtime_observations.json')) -Cwd $d -OutDir $d -MetadataName 'obs_command.json' -OutputFiles @('runtime_observations.json') -Note 'Non-sensitive runtime/trajectory schema observation') -ne 0) { $fail++ }

LogLine "=== OVERALL failed_probes=$fail"
Write-Output "OVERALL failed_probes=$fail"
exit $fail