#requires -Version 7.0
<#
FIX-08 TEST-ONLY logged command runner.

Solves the FIX-07 incident class where an Agent PowerShell redirection used
Join-Path $env:TEMP 'gov_run.log' and $env:TEMP pointed to E:\Temp.

Guarantees:
  - LogFile must resolve inside the current G: project worktree; otherwise
    the runner rejects before starting the child process.
  - Child TEMP/TMP/TMPDIR are pinned to a validated project-local temp dir.
  - Child WorkingDirectory must be inside the current worktree.
  - Output is written only to the validated G: log path.
  - No project output is ever created on C:/D:/E:/F:.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$LogFile,
    [Parameter(Mandatory)][string]$FilePath,
    [string[]]$Arguments = @(),
    [string]$WorkingDirectory,
    [int]$TimeoutSeconds = 0
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.TestOutputBoundary.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$resolvedLog = Resolve-ProjectBoundedOutputPath -Path $LogFile -WorktreeRoot $Wt -Purpose 'runner_log'
$logParent = Split-Path -Parent $resolvedLog
if ($logParent) { [void](New-ProjectBoundedOutputDirectory -Path $logParent -WorktreeRoot $Wt -Purpose 'runner_log_parent') }
$wd = if ($WorkingDirectory) { Resolve-ProjectBoundedOutputPath -Path $WorkingDirectory -WorktreeRoot $Wt -Purpose 'runner_working_directory' } else { $Wt }
if (-not (Test-Path -LiteralPath $wd -PathType Container)) { throw "RUNNER_WORKING_DIRECTORY_MISSING: $wd" }

$psi = [System.Diagnostics.ProcessStartInfo]::new()
$psi.FileName = $FilePath
$psi.WorkingDirectory = $wd
$psi.UseShellExecute = $false
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.StandardOutputEncoding = [Text.UTF8Encoding]::new($false)
$psi.StandardErrorEncoding = [Text.UTF8Encoding]::new($false)
$psi.RedirectStandardInput = $true
$psi.CreateNoWindow = $true
foreach ($a in $Arguments) { [void]$psi.ArgumentList.Add([string]$a) }
$tempRoot = Get-ProjectLocalTempRoot -WorktreeRoot $Wt -Create
foreach ($n in 'TEMP', 'TMP', 'TMPDIR') { $psi.Environment[$n] = $tempRoot }

$startedUtc = Get-UtcNowString
$sw = [Diagnostics.Stopwatch]::StartNew()
$p = [System.Diagnostics.Process]::new()
$p.StartInfo = $psi
[void]$p.Start()
try { $p.StandardInput.Close() } catch { }
$outTask = $p.StandardOutput.ReadToEndAsync()
$errTask = $p.StandardError.ReadToEndAsync()
$exited = $true
if ($TimeoutSeconds -gt 0) {
    $exited = $p.WaitForExit($TimeoutSeconds * 1000)
    if (-not $exited) { try { $p.Kill($true) } catch { }; try { [void]$p.WaitForExit(3000) } catch { } }
} else {
    $p.WaitForExit()
}
$sw.Stop()
$stdout = ''
$stderr = ''
try { $stdout = $outTask.GetAwaiter().GetResult() } catch { }
try { $stderr = $errTask.GetAwaiter().GetResult() } catch { }
$exitCode = if ($exited) { [int]$p.ExitCode } else { -1 }
$p.Dispose()

$text = @(
    "runner_schema=stage36.storage_governance.fix08_logged_runner.v1"
    "started_utc=$startedUtc"
    "finished_utc=$(Get-UtcNowString)"
    "worktree_root=$Wt"
    "log_file=$resolvedLog"
    "working_directory=$wd"
    "file_path=$FilePath"
    "arguments=$(@($Arguments | ForEach-Object { [string]$_ }) -join ' ')"
    "child_temp_root=$tempRoot"
    "exit_code=$exitCode"
    "timed_out=$(-not $exited)"
    "duration_ms=$([math]::Round($sw.Elapsed.TotalMilliseconds, 1))"
    "----- STDOUT -----"
    $stdout
    "----- STDERR -----"
    $stderr
    "----- END -----"
    ""
) -join "`n"
[IO.File]::WriteAllText($resolvedLog, $text, [Text.UTF8Encoding]::new($false))
Write-Output ("RUNNER_OK exit={0} log={1} bytes={2}" -f $exitCode, $resolvedLog, ([IO.FileInfo]::new($resolvedLog)).Length)
exit $exitCode