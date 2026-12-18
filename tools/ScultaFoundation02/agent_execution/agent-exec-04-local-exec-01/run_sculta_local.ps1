# run_sculta_local.ps1 -- TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01
# Purpose: wrap the ALREADY VERIFIED Sculta 0.4.7 CLI command for manual execution by the user.
# Boundaries: no Agent, no credentials, no system config change, no permission request,
#             no install/download, no other modeling engine, no rebuilding of the model.
# The user must review this script and run it personally in PowerShell.

$ErrorActionPreference = 'Stop'

# Resolve all paths relative to this script (no hard-coded user home / credentials).
$SCRIPT_DIR = Split-Path -Parent $MyInvocation.MyCommand.Definition
$ROOT = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $SCRIPT_DIR))

$NODE = (Get-Command node -ErrorAction Stop).Source
$CLI = Join-Path $ROOT 'ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs'
$INPUT = Join-Path $SCRIPT_DIR 'input\flange_model.sculta'
$OUT_DIR = Join-Path $SCRIPT_DIR 'output'
$RUN_DIR = Join-Path $SCRIPT_DIR 'run'
$GLB = Join-Path $OUT_DIR 'flange_model.glb'
$STDOUT = Join-Path $RUN_DIR 'stdout.txt'
$STDERR = Join-Path $RUN_DIR 'stderr.txt'
$EXITCODE_FILE = Join-Path $RUN_DIR 'exit_code.txt'
$META = Join-Path $RUN_DIR 'run_meta.json'

# Preflight: everything must exist; do NOT auto-install or modify PATH.
foreach ($required in @(@('node', $NODE), @('Sculta CLI', $CLI), @('input script', $INPUT))) {
  if (-not (Test-Path $required[1])) {
    Write-Error ("PREFLIGHT FAILED: $($required[0]) not found: $($required[1])")
    exit 2
  }
}
New-Item -ItemType Directory -Force -Path $OUT_DIR | Out-Null
New-Item -ItemType Directory -Force -Path $RUN_DIR | Out-Null

# Verify input SHA256 before running (expected from INPUT_INTEGRITY.md).
$EXPECTED_SHA = 'f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3'
$ACTUAL_SHA = (Get-FileHash -Algorithm SHA256 -Path $INPUT).Hash.ToLowerInvariant()
if ($ACTUAL_SHA -ne $EXPECTED_SHA) {
  Write-Error "PREFLIGHT FAILED: input SHA256 mismatch. expected=$EXPECTED_SHA actual=$ACTUAL_SHA"
  exit 3
}
Write-Host "PREFLIGHT OK: input SHA256=$ACTUAL_SHA"

# Verified command (see EXECUTION_COMMAND.md). Only this command is wrapped.
# Unit comes from `units("mm")` inside the .sculta script; no --unit override
# (this matches the already-accepted REF-SCULTA-FLANGE-01 command format).
Write-Host "RUN: sculta eval --strict --json --critique --scene --out $GLB $INPUT"
& $NODE $CLI eval --strict --json --critique --scene --out $GLB $INPUT 1> $STDOUT 2> $STDERR
$EXIT_CODE = $LASTEXITCODE

# Always persist exit code and metadata; never delete partial outputs.
[System.IO.File]::WriteAllText($EXITCODE_FILE, "$EXIT_CODE`n", [System.Text.Encoding]::ASCII)
$meta = [ordered]@{
  task = 'TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01'
  executed_by = 'USER (manual, local PowerShell)'
  executed_at_utc = (Get-Date).ToUniversalTime().ToString('o')
  command = "node $CLI eval --strict --json --critique --scene --out $GLB $INPUT"
  input_sha256 = $ACTUAL_SHA
  exit_code = $EXIT_CODE
  glb_path = $GLB
  glb_exists = (Test-Path $GLB)
}
($meta | ConvertTo-Json -Depth 4) | Out-File -FilePath $META -Encoding utf8

if (Test-Path $GLB) {
  $glbSha = (Get-FileHash -Algorithm SHA256 -Path $GLB).Hash.ToLowerInvariant()
  $glbSize = (Get-Item $GLB).Length
  Write-Host "GLB: $GLB ($glbSize bytes, SHA256=$glbSha)"
} else {
  Write-Host "GLB NOT PRODUCED. Keep run/stdout.txt and run/stderr.txt; do not rebuild with other tools."
}
Write-Host "EXIT=$EXIT_CODE"
exit $EXIT_CODE
