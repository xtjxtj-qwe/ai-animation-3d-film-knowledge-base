#requires -Version 7.0
<#
Stage36 production Remotion launcher entry (FIX-07 hardened).
PRODUCTION entry: exposes only production action, budget, timeout and
monitoring options. Its governance context always comes from the fixed
external signed policy and machine-protected trust root. Test-only
capabilities are outside the production entry chain and are never called,
dot-sourced or referenced here.
Exit codes: guard exit codes, or 30 for wrapper configuration/budget precheck rejection.
All wrapper rejections happen before the target process starts and emit child_started=false.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('compositions', 'render', 'still')]
    [string]$Action,
    [string[]]$RemotionArgs = @(),
    [string]$RunId,
    [string]$WorkingDirectory,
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
    [double]$MonitorIntervalSeconds = 1.0,
    [int]$TimeoutSeconds = 0,
    [switch]$IgnoreConcurrent
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

try {
    $ctx = Get-ProductionGovernanceContext -ScriptDirectory $PSScriptRoot
} catch {
    [ordered]@{
        schema = 'stage36.storage_governance.remotion_wrapper.v1'
        status = 'WRAPPER_ERROR'
        exit_code = 30
        child_started = $false
        error = $_.Exception.Message
        action = $Action
        timestamp_utc = Get-UtcNowString
    } | ConvertTo-Json -Depth 8
    exit 30
}

$runtimeParams = @{
    GovernanceContext = $ctx
    GuardScriptPath = Join-Path $PSScriptRoot 'run-guard.ps1'
    GuardContextArgs = @{}
    Action = $Action
    RemotionArgs = @($RemotionArgs)
    ProjectDir = ''
    RunId = $RunId
    WorkingDirectory = $WorkingDirectory
    BudgetProfile = $BudgetProfile
    BudgetFile = $BudgetFile
    ExpectedAdditionalBytes = $ExpectedAdditionalBytes
    SafetyMarginBytes = $SafetyMarginBytes
    HighOccupancy = $HighOccupancy
    EstimatedFrames = $EstimatedFrames
    FrameBytes = $FrameBytes
    EstimatedCacheBytes = $EstimatedCacheBytes
    EstimatedTempBytes = $EstimatedTempBytes
    Width = $Width
    Height = $Height
    DurationSeconds = $DurationSeconds
    Fps = $Fps
    Format = $Format
    BudgetApprovalFile = $BudgetApprovalFile
    MonitorIntervalSeconds = $MonitorIntervalSeconds
    TimeoutSeconds = $TimeoutSeconds
    IgnoreConcurrent = $IgnoreConcurrent
}
$runtimePath = Join-Path $PSScriptRoot 'lib\StorageGuard.RemotionRuntime.ps1'
& $runtimePath @runtimeParams
$runtimeExit = if ($null -ne $LASTEXITCODE) { [int]$LASTEXITCODE } else { 1 }
exit $runtimeExit