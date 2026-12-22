#requires -Version 7.0
<#
STAGE36 TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY.
Fixture Host preflight entry for automated tests. Requires explicit
-ControlledFixture and uses only G:-local test fixtures. Never calls production
storage-preflight.ps1 or reads real external trust anchors.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][switch]$ControlledFixture,
    [string]$WorkingDirectory = (Get-Location).Path,
    [string]$PolicyPath,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [string]$TrustRootFile,
    [string]$Operation = 'preflight',
    [string]$Command = '',
    [string[]]$Arguments = @(),
    [string]$BudgetProfile = '',
    [string]$BudgetFile = '',
    $ExpectedAdditionalBytes = $null,
    $SafetyMarginBytes = $null,
    [switch]$HighOccupancy,
    $EstimatedFrames = $null,
    [long]$FrameBytes = -1,
    $EstimatedCacheBytes = $null,
    $EstimatedTempBytes = $null,
    $Width = $null,
    $Height = $null,
    $DurationSeconds = $null,
    $Fps = $null,
    [string]$Format = '',
    [string]$BudgetApprovalFile = '',
    [string]$RunId = '',
    [string]$OutputJson,
    [switch]$IgnoreConcurrent
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$toolsRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $toolsRoot 'lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.FixtureContext.ps1')

$preflightExit = 5
try {
    $ctx = Get-FixtureGovernanceContext -ScriptDirectory $toolsRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -TrustRootFile $TrustRootFile
    $result = Invoke-StoragePreflight -Context $ctx -WorkingDirectory $WorkingDirectory -Operation $Operation -Command $Command -Arguments $Arguments -BudgetProfile $BudgetProfile -BudgetFile $BudgetFile -ExpectedAdditionalBytes $ExpectedAdditionalBytes -SafetyMarginBytes $SafetyMarginBytes -HighOccupancy:$HighOccupancy -EstimatedFrames $EstimatedFrames -FrameBytes $FrameBytes -EstimatedCacheBytes $EstimatedCacheBytes -EstimatedTempBytes $EstimatedTempBytes -Width $Width -Height $Height -DurationSeconds $DurationSeconds -Fps $Fps -Format $Format -BudgetApprovalFile $BudgetApprovalFile -RunId $RunId -IgnoreConcurrent:$IgnoreConcurrent
    if (-not [string]::IsNullOrWhiteSpace($OutputJson)) {
        $outPath = Get-NormalizedFullPath $OutputJson
        if (-not (Test-PathInside -Child $outPath -Parent $ctx.DetectedProjectRoot) -or -not (Test-AllowedDrive -Path $outPath -AllowedDrive $ctx.AllowedDrive)) {
            throw "OutputJson must be inside allowed project root and on allowed drive: $outPath"
        }
        Write-JsonFile -Path $outPath -Object $result
    }
    $preflightExit = [int]$result.exit_code
    $result | ConvertTo-Json -Depth 14
}
catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.preflight.v2'
        generated_at_utc = Get-UtcNowString
        decision = 'INVALID_CONFIGURATION'
        exit_code = 5
        error = $_.Exception.Message
    }
    $err | ConvertTo-Json -Depth 8
    $preflightExit = 5
}
exit $preflightExit