#requires -Version 7.0
<#
Stage36 pipeline validation - reproducible single entry point.
Runs: Node check -> (npm ci) -> typecheck/compositions -> Blender test asset -> browser QA ->
      Blender<->Three.js comparison -> Remotion render -> FFmpeg/frame validation ->
      (repeat render + SSIM) -> Cycles smoke -> asset ledger -> runtime probe -> evidence manifest.

All scratch data goes to <worktree>\.tasktmp (G: drive). No global software is installed or changed.
This validates the tool chain with a generic test scene only. It does NOT start Stage36 and does NOT
create bridge/course assets.
#>
[CmdletBinding()]
param(
  [switch]$SkipInstall,
  [switch]$SkipRepeatability,
  [switch]$SkipCycles,
  [switch]$SkipProbe,
  [switch]$SkipLedger,
  [switch]$KeepTemp,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Delivery = Split-Path -Parent $ScriptDir
$Wt = Split-Path -Parent (Split-Path -Parent $Delivery)
$RemotionDir = Join-Path $Delivery 'src\remotion'
$EvidenceLogs = Join-Path $Delivery 'evidence\logs'
$Temp = Join-Path $Wt '.tasktmp'
$TmpDir = Join-Path $Temp 'tmp'
$NpmCache = Join-Path $Temp 'npm-cache'
$NodeVersionExpected = '22.23.2'
$Blender = if ($env:STAGE36_BLENDER) { $env:STAGE36_BLENDER } else { 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' }
$Chrome = if ($env:STAGE36_CHROME) { $env:STAGE36_CHROME } else { 'C:/Program Files/Google/Chrome/Application/chrome.exe' }

function Write-Plan([string]$Text) { Write-Host "[Stage36PipelineValidation] $Text" }

if ($DryRun) {
  Write-Plan "DRY RUN ONLY (no commands executed, no files written)"
  Write-Plan "Delivery: $Delivery"
  Write-Plan "Worktree scratch: $Temp"
  $steps = @(
    "check node == v$NodeVersionExpected",
    "$(if ($SkipInstall) {'[skipped] npm ci'} else {'npm ci --no-audit --no-fund'}) in src/remotion",
    "tsc --noEmit and remotion compositions in src/remotion",
    "Blender --background --factory-startup --python scripts/generate_test_scene.py",
    "node scripts/threejs_browser_qa.mjs",
    "python scripts/compare_blender_threejs.py",
    "node scripts/render_pipeline.mjs",
    "python scripts/validate_video.py",
    "$(if ($SkipRepeatability) {'[skipped] repeatability render + check_repeatability.py'} else {'repeat Remotion render + python scripts/check_repeatability.py'})",
    "$(if ($SkipCycles) {'[skipped] Cycles smoke'} else {'python scripts/run_cycles_smoke.py'})",
    "$(if ($SkipLedger) {'[skipped] asset ledger update'} else {'python scripts/update_asset_ledger.py'})",
    "$(if ($SkipProbe) {'[skipped] runtime probe'} else {'node scripts/probe_runtime.mjs'})",
    "python scripts/build_evidence_manifest.py && --verify"
  )
  for ($i = 0; $i -lt $steps.Count; $i++) { Write-Plan ("{0}. {1}" -f ($i + 1), $steps[$i]) }
  exit 0
}

if (-not (Test-Path -LiteralPath $Blender)) { throw "Blender executable not found: $Blender (set STAGE36_BLENDER)" }
if (-not (Test-Path -LiteralPath $Chrome)) { throw "Chrome executable not found: $Chrome (set STAGE36_CHROME)" }

# Lock the runtime without changing global Node.
$NodeVersion = (& node --version).Trim()
if ($LASTEXITCODE -ne 0 -or $NodeVersion -ne "v$NodeVersionExpected") {
  throw "This pipeline is locked to Node v$NodeVersionExpected (src/remotion/.node-version). Current PATH node is '$NodeVersion'. Activate Node v$NodeVersionExpected for this process/user; do not upgrade global Node silently."
}

# Redirect TEMP/TMP/npm cache to the G: worktree scratch only.
New-Item -ItemType Directory -Force -Path $TmpDir, $NpmCache, $EvidenceLogs | Out-Null
$env:TEMP = $TmpDir
$env:TMP = $TmpDir
$env:npm_config_cache = $NpmCache
$env:npm_config_update_notifier = 'false'
$env:STAGE36_TEMP_DIR = $Temp
$env:STAGE36_CHROME_PROFILE = Join-Path $Temp 'chrome-qa-profile'
$env:STAGE36_BLENDER = $Blender
$env:STAGE36_CHROME = $Chrome

function Invoke-Native {
  param(
    [Parameter(Mandatory = $true)][string]$File,
    [string[]]$Arguments = @(),
    [Parameter(Mandatory = $true)][string]$LogPath,
    [string]$Cwd = $Delivery,
    [switch]$AllowFail
  )
  $cmdText = (@($File) + $Arguments) -join ' '
  Write-Plan "RUN (cwd=$Cwd): $cmdText"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $LogPath) | Out-Null
  Set-Content -LiteralPath $LogPath -Encoding utf8 -Value @("# command: $cmdText", "# cwd: $Cwd")
  Push-Location -LiteralPath $Cwd
  try {
    & $File @Arguments *>> $LogPath
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
  }
  Add-Content -LiteralPath $LogPath -Encoding utf8 -Value @("# exit_code: $code")
  if ($code -ne 0 -and -not $AllowFail) {
    throw "Command failed with exit code ${code}: $cmdText (see $LogPath)"
  }
  if ($code -ne 0) { throw "Command failed with exit code ${code}: $cmdText (see $LogPath)" }
  Write-Plan "OK exit_code=$code log=$LogPath"
}

function Invoke-BlenderGenerate {
  $logPath = Join-Path $EvidenceLogs 'blender_generate.log'
  $stdoutTmp = Join-Path $Temp 'blender_generate_stdout.log'
  $stderrTmp = Join-Path $Temp 'blender_generate_stderr.log'
  $scriptPath = Join-Path $Delivery 'scripts\generate_test_scene.py'
  $argList = @('--background', '--factory-startup', '--python', $scriptPath)
  Write-Plan "RUN Blender: $Blender $($argList -join ' ')"
  $p = Start-Process -FilePath $Blender -ArgumentList $argList -WorkingDirectory $Delivery -PassThru -Wait -NoNewWindow -RedirectStandardOutput $stdoutTmp -RedirectStandardError $stderrTmp
  $combined = @("# command: `"$Blender`" $($argList -join ' ')", "# cwd: $Delivery")
  if (Test-Path -LiteralPath $stdoutTmp) { $combined += Get-Content -LiteralPath $stdoutTmp }
  if (Test-Path -LiteralPath $stderrTmp) { $combined += Get-Content -LiteralPath $stderrTmp }
  $combined += "# exit_code: $($p.ExitCode)"
  Set-Content -LiteralPath $logPath -Encoding utf8 -Value $combined
  if ($p.ExitCode -ne 0) { throw "Blender test scene generation failed with exit code $($p.ExitCode) (see $logPath)" }
  Write-Plan "OK exit_code=$($p.ExitCode) log=$logPath"
}

$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$node = (Get-Command node -ErrorAction Stop).Source
$remotionCli = Join-Path $RemotionDir 'node_modules\@remotion\cli\remotion-cli.js'
$tscCli = Join-Path $RemotionDir 'node_modules\typescript\bin\tsc'

# 1) dependencies (clean reproduction uses lockfile via npm ci)
if ($SkipInstall) {
  if (-not (Test-Path -LiteralPath $remotionCli)) { throw "node_modules missing and -SkipInstall was given; run without -SkipInstall or run npm ci in src/remotion" }
  Write-Plan "SKIP install (-SkipInstall); using existing src/remotion/node_modules"
} else {
  Invoke-Native -File $npm -Arguments @('ci', '--no-audit', '--no-fund') -LogPath (Join-Path $EvidenceLogs 'npm_ci_reproduction.log') -Cwd $RemotionDir
}

# 2) typecheck + composition registration
Invoke-Native -File $node -Arguments @($tscCli, '--noEmit') -LogPath (Join-Path $EvidenceLogs 'remotion_typecheck.log') -Cwd $RemotionDir
Invoke-Native -File $node -Arguments @($remotionCli, 'compositions', 'src/index.ts') -LogPath (Join-Path $EvidenceLogs 'remotion_compositions.log') -Cwd $RemotionDir

# 3) Blender minimal test asset (.blend + .glb + evidence)
Invoke-BlenderGenerate

# 4) Real Three.js browser QA using the exported GLB
Invoke-Native -File $node -Arguments @((Join-Path $Delivery 'scripts\threejs_browser_qa.mjs')) -LogPath (Join-Path $EvidenceLogs 'browser_qa_stdout.log') -Cwd $Delivery

# 5) Cross-software numeric comparison (Blender vs Three.js)
Invoke-Native -File 'python' -Arguments @((Join-Path $Delivery 'scripts\compare_blender_threejs.py')) -LogPath (Join-Path $EvidenceLogs 'compare_blender_threejs.log') -Cwd $Delivery

# 6) Remotion + Three.js actual MP4 render
Invoke-Native -File $node -Arguments @((Join-Path $Delivery 'scripts\render_pipeline.mjs')) -LogPath (Join-Path $EvidenceLogs 'render_pipeline_stdout.log') -Cwd $Delivery

# 7) Video/FFmpeg validation
Invoke-Native -File 'python' -Arguments @((Join-Path $Delivery 'scripts\validate_video.py')) -LogPath (Join-Path $EvidenceLogs 'validate_video_stdout.log') -Cwd $Delivery

# 8) Optional second render + repeatability comparison (not bit-exact; records SSIM)
if (-not $SkipRepeatability) {
  $repeatVideo = Join-Path $Temp 'pipeline_validation_repeat.mp4'
  $repeatLog = Join-Path $Temp 'repeat_render_log.json'
  $repeatStdoutLog = Join-Path $Temp 'repeat_stdout.log'
  Invoke-Native -File $node -Arguments @((Join-Path $Delivery 'scripts\render_pipeline.mjs'), '--output', $repeatVideo, '--log', $repeatLog, '--log-name', 'remotion_render_repeat.log') -LogPath $repeatStdoutLog -Cwd $Delivery
  Copy-Item -LiteralPath $repeatLog -Destination (Join-Path $EvidenceLogs 'repeat_render_log.json') -Force
  Invoke-Native -File 'python' -Arguments @((Join-Path $Delivery 'scripts\check_repeatability.py'), '--repeat-video', $repeatVideo, '--repeat-log', $repeatLog) -LogPath (Join-Path $EvidenceLogs 'check_repeatability.log') -Cwd $Delivery
  if (-not $KeepTemp) { Remove-Item -LiteralPath $repeatVideo -Force -ErrorAction SilentlyContinue }
} else {
  Write-Plan "SKIP repeatability (-SkipRepeatability)"
}

# 9) Cycles smoke (CPU still + 6-frame sequence; optional tiny GPU attempt)
if (-not $SkipCycles) {
  Invoke-Native -File 'python' -Arguments @((Join-Path $Delivery 'scripts\run_cycles_smoke.py')) -LogPath (Join-Path $EvidenceLogs 'run_cycles_smoke.log') -Cwd $Delivery
} else {
  Write-Plan "SKIP Cycles (-SkipCycles)"
}

# 10) Updated asset ledger
if (-not $SkipLedger) {
  Invoke-Native -File 'python' -Arguments @((Join-Path $Delivery 'scripts\update_asset_ledger.py')) -LogPath (Join-Path $EvidenceLogs 'update_asset_ledger.log') -Cwd $Delivery
} else {
  Write-Plan "SKIP ledger (-SkipLedger)"
}

# 11) Runtime/dependency probe (reads the freshly written render/QA evidence)
if (-not $SkipProbe) {
  Invoke-Native -File $node -Arguments @((Join-Path $Delivery 'scripts\probe_runtime.mjs')) -LogPath (Join-Path $EvidenceLogs 'runtime_probe_stdout.log') -Cwd $Delivery
} else {
  Write-Plan "SKIP runtime probe (-SkipProbe)"
}

# 12) Evidence manifest (must be generated after all other delivery files/logs are final)
$manifestOut = Join-Path $Temp 'build_evidence_manifest_stdout.json'
$verifyOut = Join-Path $Temp 'verify_evidence_manifest_stdout.json'
Push-Location -LiteralPath $Delivery
try {
  & python (Join-Path $Delivery 'scripts\build_evidence_manifest.py') *> $manifestOut
  if ($LASTEXITCODE -ne 0) { throw "Manifest generation failed (exit $LASTEXITCODE); see $manifestOut" }
  & python (Join-Path $Delivery 'scripts\build_evidence_manifest.py') --verify *> $verifyOut
  if ($LASTEXITCODE -ne 0) { throw "Manifest verification failed (exit $LASTEXITCODE); see $verifyOut" }
} finally {
  Pop-Location
}
Write-Plan "Manifest generated and verified: $(Join-Path $Delivery 'EVIDENCE_MANIFEST.json')"
if (Test-Path -LiteralPath $verifyOut) { Get-Content -LiteralPath $verifyOut }

if ($KeepTemp) {
  Write-Plan "TEMP retained (-KeepTemp): $Temp"
} else {
  # Remove only this task's worktree scratch directory on G: drive.
  if (Test-Path -LiteralPath $Temp) { Remove-Item -LiteralPath $Temp -Recurse -Force -ErrorAction SilentlyContinue }
  Write-Plan "Cleaned worktree scratch: $Temp"
}
Write-Plan "DONE. Technical validation only — Stage36 has NOT been started."