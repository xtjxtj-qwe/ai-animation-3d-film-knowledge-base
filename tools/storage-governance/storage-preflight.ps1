#requires -Version 7.0
<#
Storage preflight check for Stage36 storage governance (FIX-07 hardened production entry).
PRODUCTION entry: exposes only production preflight/budget options. Its
governance context always comes from the fixed external signed policy and
machine-protected trust root. Test-only capabilities are outside the
production entry chain and are never called or referenced here.
Requires an explicit operation budget profile or budget file; missing/unknown/
malformed budgets are rejected with exit code 7 (or 8 for non-executable
DEPENDENCY_OPERATION policy definition).

Exit codes:
  0  OK / WARNING_ALLOWED (low-occupancy or approved controlled validation)
  2  BLOCKED_HARD_LIMIT
  3  BLOCKED_WARNING_HIGH_OCCUPANCY
  4  BLOCKED_FREE_SPACE
  5  INVALID_PATH / configuration error
  6  BLOCKED_CONCURRENT_RUN
  7  BLOCKED_BUDGET_MISSING / BLOCKED_BUDGET_INVALID / BLOCKED_SAFETY_MARGIN_INSUFFICIENT
  8  BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED
#>
[CmdletBinding()]
param(
    [string]$WorkingDirectory = (Get-Location).Path,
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

. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

$preflightExit = 5
try {
    $ctx = Get-ProductionGovernanceContext -ScriptDirectory $PSScriptRoot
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