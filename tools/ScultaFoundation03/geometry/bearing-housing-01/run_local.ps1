# TASK-SCULTA-03-GEOMETRY-02 - user-local execution of the bearing housing verification chain.
# Run in Windows PowerShell (user's own terminal):
#   powershell -ExecutionPolicy Bypass -File .\run_local.ps1
# This script ONLY wraps already-verified commands. It does NOT:
#   call any Agent, read credentials, modify system config, request permissions,
#   install/download anything, or rebuild the model with another engine.
# It saves raw stdout/stderr/exit code and runs the four check scripts.
# Every step propagates a non-zero exit code immediately.

$ErrorActionPreference = 'Continue'
$TASK = $PSScriptRoot
$REPO = [System.IO.Path]::GetFullPath((Join-Path $TASK '..\..\..\..'))
$CLI  = Join-Path $REPO 'tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs'
$NODE = 'node'
$BLENDER = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
$AUTH_SHA = '287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8'

$IN  = Join-Path $TASK 'bearing_housing.sculta'
$RAW = Join-Path $TASK 'evidence\raw\sculta'
$GLB = Join-Path $RAW 'bearing_housing.glb'
New-Item -ItemType Directory -Force -Path $RAW | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $TASK 'evidence\blender') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $TASK 'evidence\threejs') | Out-Null

function Write-Meta($obj, $file) {
  $json = $obj | ConvertTo-Json -Depth 6
  [System.IO.File]::WriteAllText($file, $json, [System.Text.Encoding]::UTF8)
}

Write-Host '=== STEP 0: preflight ==='
if (-not (Test-Path $CLI)) { Write-Host "BLOCKED: Sculta CLI not found: $CLI"; exit 2 }
if (-not (Test-Path $IN))  { Write-Host "BLOCKED: input not found: $IN"; exit 2 }
$inSha = (Get-FileHash -Algorithm SHA256 -LiteralPath $IN).Hash.ToLower()
Write-Host "input_sha256=$inSha"
if ($inSha -ne $AUTH_SHA) { Write-Host "BLOCKED: input SHA256 mismatch (expected $AUTH_SHA)"; exit 2 }
$cliVer = & $NODE $CLI --version 2>&1
Write-Host "sculta_version=$cliVer"
if ("$cliVer" -notmatch '0\.4\.7') { Write-Host 'BLOCKED: Sculta version is not 0.4.7'; exit 2 }

Write-Host '=== STEP 1: Sculta eval -> GLB ==='
$meta = [ordered]@{
  task = 'TASK-SCULTA-03-GEOMETRY-02'
  command = "node $CLI eval --strict --json --critique --scene --out $GLB $IN"
  cli_version = "$cliVer"
  input_path = 'bearing_housing.sculta'
  input_sha256 = $inSha
  glb_path = 'evidence/raw/sculta/bearing_housing.glb'
}
Write-Meta $meta (Join-Path $RAW 'run_meta.json')

& $NODE $CLI eval --strict --json --critique --scene --out $GLB $IN 1> (Join-Path $RAW 'stdout.txt') 2> (Join-Path $RAW 'stderr.txt')
$scultaExit = $LASTEXITCODE
[System.IO.File]::WriteAllText((Join-Path $RAW 'exit_code.txt'), "$scultaExit", [System.Text.Encoding]::ASCII)
Write-Host "sculta_exit=$scultaExit"
if ($scultaExit -ne 0) { exit $scultaExit }

Write-Host '=== STEP 2: independent geometry check ==='
& $NODE (Join-Path $TASK 'scripts\check_geometry.mjs') 1> (Join-Path $TASK 'evidence\geometry_check_run.txt') 2>&1
$geoExit = $LASTEXITCODE
Write-Host "geometry_check_exit=$geoExit"
if ($geoExit -ne 0) { exit $geoExit }

Write-Host '=== STEP 3: Blender import check ==='
if (Test-Path $BLENDER) {
  & $BLENDER --background --python (Join-Path $TASK 'scripts\import_blender.py') -- 'evidence/blender_import.json' 1> (Join-Path $TASK 'evidence\blender\run.log') 2>&1
  $blenderExit = $LASTEXITCODE
  Write-Host "blender_exit=$blenderExit"
  if ($blenderExit -ne 0) { exit $blenderExit }
} else {
  Write-Host "BLENDER NOT FOUND at $BLENDER - mark NOT_TESTED"
  [System.IO.File]::WriteAllText((Join-Path $TASK 'evidence\blender\run.log'), 'BLENDER_NOT_AVAILABLE', [System.Text.Encoding]::ASCII)
  exit 3
}

Write-Host '=== STEP 4: Three.js GLTFLoader parse ==='
& $NODE (Join-Path $TASK 'scripts\parse_threejs.mjs') 1> (Join-Path $TASK 'evidence\threejs\run.log') 2>&1
$threeExit = $LASTEXITCODE
Write-Host "threejs_exit=$threeExit"
if ($threeExit -ne 0) { exit $threeExit }

Write-Host '=== STEP 5: evidence validation + SHA256 manifest ==='
& $NODE (Join-Path $TASK 'scripts\validate_evidence.mjs')
$validateExit = $LASTEXITCODE
Write-Host "validate_exit=$validateExit"
if ($validateExit -ne 0) { exit $validateExit }
Write-Host '=== DONE. Keep evidence/ raw files in place for review. ==='
