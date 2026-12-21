#requires -Version 7.0
<#
Storage preflight check for Stage36 storage governance.
Exit codes:
  0  OK or WARNING_ALLOWED (low-occupancy allowed with warning)
  2  BLOCKED_HARD_LIMIT
  3  BLOCKED_WARNING_HIGH_OCCUPANCY
  4  BLOCKED_FREE_SPACE
  5  INVALID_PATH / configuration error
  6  BLOCKED_CONCURRENT_RUN
#>
[CmdletBinding()]
param(
    [string]$WorkingDirectory = (Get-Location).Path,
    [string]$PolicyPath,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [switch]$ControlledFixture,
    [string]$Operation = 'preflight',
    [long]$ExpectedAdditionalBytes = 0,
    [switch]$HighOccupancy,
    [int]$EstimatedFrames = 0,
    [long]$FrameBytes = -1,
    [long]$EstimatedCacheBytes = 0,
    [long]$EstimatedTempBytes = 0,
    [string]$RunId = '',
    [string]$OutputJson,
    [switch]$IgnoreConcurrent
)

. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

$preflightExit = 5
try {
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -ControlledFixture:$ControlledFixture
    $result = Invoke-StoragePreflight -Context $ctx -WorkingDirectory $WorkingDirectory -Operation $Operation -ExpectedAdditionalBytes $ExpectedAdditionalBytes -HighOccupancy:$HighOccupancy -EstimatedFrames $EstimatedFrames -FrameBytes $FrameBytes -EstimatedCacheBytes $EstimatedCacheBytes -EstimatedTempBytes $EstimatedTempBytes -RunId $RunId -IgnoreConcurrent:$IgnoreConcurrent
    if (-not [string]::IsNullOrWhiteSpace($OutputJson)) {
        $outPath = Get-NormalizedFullPath $OutputJson
        if (-not (Test-PathInside -Child $outPath -Parent $ctx.DetectedProjectRoot) -or -not (Test-AllowedDrive -Path $outPath -AllowedDrive $ctx.AllowedDrive)) {
            throw "OutputJson must be inside allowed project root and on allowed drive: $outPath"
        }
        Write-JsonFile -Path $outPath -Object $result
    }
    $preflightExit = [int]$result.exit_code
    $result | ConvertTo-Json -Depth 12
}
catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.preflight.v1'
        generated_at_utc = Get-UtcNowString
        decision = 'INVALID_CONFIGURATION'
        exit_code = 5
        error = $_.Exception.Message
    }
    $err | ConvertTo-Json -Depth 8
    $preflightExit = 5
}
exit $preflightExit