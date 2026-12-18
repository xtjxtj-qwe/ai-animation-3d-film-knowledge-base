#requires -Version 5.1
<#
TASK-SCULTA-02-AGENT-EXEC-04 - stage B launcher (ASCII-only on purpose).
Run by the user in a local Windows PowerShell terminal, NOT via WorkBuddy sandbox.
Uses only the authorized isolated profile; never reads global credentials.
NOTE: this file must stay ASCII-only. PowerShell 5.1 mis-parses BOM-less UTF-8
scripts containing non-ASCII literals (confirmed root cause of attempt_01 failure).
The task prompt itself is read from AGENT_TASK_PROMPT.md with explicit UTF8 encoding.
#>
[CmdletBinding()]
param(
  [ValidateSet('acceptEdits','bypassPermissions','default','plan')]
  [string]$PermissionMode = 'acceptEdits',
  [int]$MaxTurns = 40,
  [string]$Model = 'hy4-flash'
)

$ErrorActionPreference = 'Stop'

# Derive repo paths from script location; no hardcoded personal absolute path.
$SCRIPT_DIR     = Split-Path -Parent $MyInvocation.MyCommand.Path
$TASK_DIR       = Split-Path -Parent $SCRIPT_DIR
$AGENT_EXEC_DIR = Split-Path -Parent $TASK_DIR
$SF02_DIR       = Split-Path -Parent $AGENT_EXEC_DIR
$TOOLS_DIR      = Split-Path -Parent $SF02_DIR
$REPO           = Split-Path -Parent $TOOLS_DIR
Set-Location $REPO

$PROFILE_DIR = Join-Path $AGENT_EXEC_DIR 'agent-exec-02\.local\profile'
$CLI         = Join-Path $AGENT_EXEC_DIR 'agent-exec-02\.local\runner\node_modules\@tencent-ai\codebuddy-code\bin\codebuddy'
$CAPTURE     = Join-Path $AGENT_EXEC_DIR 'agent-exec-02\scripts\capture_usage.mjs'
$PROMPT_FILE = Join-Path $TASK_DIR 'AGENT_TASK_PROMPT.md'
$EVIDENCE    = Join-Path $TASK_DIR 'evidence\agent'
$USAGE       = Join-Path $TASK_DIR 'evidence\usage'

New-Item -ItemType Directory -Force $EVIDENCE, $USAGE | Out-Null

# Preflight: any missing prerequisite is BLOCKED; no fallback to global credentials.
$prereq = @(
  @{ name='CodeBuddy CLI';        path=$CLI },
  @{ name='isolated profile';     path=$PROFILE_DIR },
  @{ name='task prompt';          path=$PROMPT_FILE },
  @{ name='usage capture script'; path=$CAPTURE }
)
foreach ($item in $prereq) {
  if (-not (Test-Path $item.path)) {
    $rel = ($item.path -replace [regex]::Escape($REPO + '\'), '' -replace '\\','/')
    $blocked = @{
      status = 'BLOCKED'
      reason = 'missing prerequisite; no fallback to global credentials'
      missing = $item.name
      checked_path_relative = $rel
      checked_at_utc = (Get-Date).ToUniversalTime().ToString('o')
    }
    $blocked | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $EVIDENCE 'blocked.json') -Encoding UTF8
    throw "BLOCKED: $($item.name) not found at $($item.path)"
  }
}

# Only set the isolated profile (process-scoped env var); do not read global credentials.
$env:CODEBUDDY_CONFIG_DIR = $PROFILE_DIR

# Read prompt as UTF8 explicitly (this file itself stays ASCII-only).
$PROMPT_TEXT = Get-Content -LiteralPath $PROMPT_FILE -Raw -Encoding UTF8

$STDOUT  = Join-Path $EVIDENCE 'stdout.txt'
$STDERR  = Join-Path $EVIDENCE 'stderr.txt'
$JSONL   = Join-Path $EVIDENCE 'session.jsonl'
$META    = Join-Path $EVIDENCE 'run_meta.json'
$SUMMARY = Join-Path $EVIDENCE 'session_summary.json'
$RAW     = Join-Path $USAGE 'raw_result.json'
$URECORD = Join-Path $USAGE 'usage_record.json'

Write-Host '=== EXEC-04 stage B: preflight OK, starting agent ==='
Write-Host "node path  : $((Get-Command node).Source)"
Write-Host "cli path   : $CLI"
Write-Host "config dir : $PROFILE_DIR"
Write-Host "prompt len : $($PROMPT_TEXT.Length)"

$START_UTC = (Get-Date).ToUniversalTime().ToString('o')
$SW = [System.Diagnostics.Stopwatch]::StartNew()

# Real agent run. Raw stream-json stdout is the original JSONL.
& node $CLI -p $PROMPT_TEXT --model $Model --output-format stream-json --max-turns $MaxTurns --permission-mode $PermissionMode 1> $STDOUT 2> $STDERR
$AGENT_EXIT = $LASTEXITCODE

$SW.Stop()
$END_UTC = (Get-Date).ToUniversalTime().ToString('o')

if (Test-Path $STDOUT) { Copy-Item -LiteralPath $STDOUT -Destination $JSONL -Force }

# NOTE: stdout.txt is UTF-16LE (PowerShell 5.1 '1>' default) with some GBK-mojibake
# string values. Do NOT parse it with UTF-8 / ConvertFrom-Json here (that broke
# attempt_01 evidence extraction). Delegate decoding + usage extraction to the
# dedicated script, which reads UTF-16LE and extracts numeric fields by regex.
$EXTRACT = Join-Path $SCRIPT_DIR 'extract_agent_evidence.mjs'
$EXTRACT_STDOUT = Join-Path $EVIDENCE 'extract_stdout.txt'
$EXTRACT_STDERR = Join-Path $EVIDENCE 'extract_stderr.txt'
# FIX-04: original code used an undefined variable (typo of $EVIDENCE); the
# redirect targets never existed and extraction exit code was mislabeled as usage capture.
$EXTRACT_EXIT = 'NOT_RUN'
if (Test-Path $EXTRACT) {
  & node $EXTRACT 1> $EXTRACT_STDOUT 2> $EXTRACT_STDERR
  $EXTRACT_EXIT = $LASTEXITCODE
}

$SID_OUT   = 'UNAVAILABLE'
$MODEL_OUT = 'UNAVAILABLE'
if (Test-Path $SUMMARY) {
  try {
    $sj = Get-Content -LiteralPath $SUMMARY -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($sj.session_id) { $SID_OUT = $sj.session_id }
    if ($sj.actual_model_id) { $MODEL_OUT = $sj.actual_model_id }
  } catch {}
}

@{
  task = 'TASK-SCULTA-02-AGENT-EXEC-04'
  started_at_utc = $START_UTC
  finished_at_utc = $END_UTC
  duration_ms = $SW.ElapsedMilliseconds
  agent_exit_code = $AGENT_EXIT
  model_requested = $Model
  cli_version = '2.191.3'
  permission_mode = $PermissionMode
  max_turns = $MaxTurns
  stdout_exists = (Test-Path $STDOUT)
  stderr_exists = (Test-Path $STDERR)
  cli_path_relative = 'tools/ScultaFoundation02/agent_execution/agent-exec-02/.local/runner/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy'
  config_dir_relative = 'tools/ScultaFoundation02/agent_execution/agent-exec-02/.local/profile'
  extraction_script = 'scripts/extract_agent_evidence.mjs'
  extraction_exit_code = $EXTRACT_EXIT
  extract_stdout_relative = 'evidence/agent/extract_stdout.txt'
  extract_stderr_relative = 'evidence/agent/extract_stderr.txt'
  session_id = $SID_OUT
  actual_model_id = $MODEL_OUT
  # EXEC-02 capture_usage.mjs was NOT run: it cannot parse the UTF-16LE/GBK result line.
  # Usage was normalized by extract_agent_evidence.mjs (same A-class platform fields).
  usage_capture_script_relative = 'tools/ScultaFoundation02/agent_execution/agent-exec-02/scripts/capture_usage.mjs'
  usage_capture_status = 'NOT_RUN'
  usage_capture_exit_code = 'NOT_RUN'
  command = "node <cli> -p <prompt> --model $Model --output-format stream-json --max-turns $MaxTurns --permission-mode $PermissionMode"
} | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $META -Encoding UTF8

Write-Host '=== EXEC-04 agent run finished ==='
Write-Host "session_id : $SID_OUT"
Write-Host "actual model: $MODEL_OUT"
Write-Host "exit code  : $AGENT_EXIT"
Write-Host "duration ms: $($SW.ElapsedMilliseconds)"
Write-Host "stdout     : $(Test-Path $STDOUT)"
Write-Host "stderr     : $(Test-Path $STDERR)"
Write-Host "evidence   : $EVIDENCE"
Write-Host 'Next: hand raw evidence back to WorkBuddy for geometry / Blender / Three.js validation.'
