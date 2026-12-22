#requires -Version 7.0
<#
Stage36 production storage guard entry (FIX-07 hardened).
This is a PRODUCTION entry. It exposes only production command, budget,
timeout, monitoring and output options. Its governance context is always
built by Get-ProductionGovernanceContext from the fixed external signed
policy and machine-protected trust root. Test-only capabilities are outside
the production entry chain and are never called, dot-sourced or referenced here.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Command,
    [string[]]$Arguments = @(),
    [string]$Operation = 'command',
    [string]$WorkingDirectory = (Get-Location).Path,
    [string]$RunId,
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
    [switch]$RecordBlocked,
    [switch]$IgnoreConcurrent
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

try {
    $ctx = Get-ProductionGovernanceContext -ScriptDirectory $PSScriptRoot
} catch {
    $err = $_.Exception.Message
    [ordered]@{
        schema = 'stage36.storage_governance.run.v2'
        run_id = if ($RunId) { $RunId -replace '[^A-Za-z0-9._-]', '_' } else { $null }
        status = 'GUARD_ERROR'
        exit_code = 5
        guard_exit_code = 5
        error = $err
        stage = 'setup'
        command = $Command
        arguments = @($Arguments)
        child_started = $false
    } | ConvertTo-Json -Depth 18
    exit 5
}

$runtimeParams = @{
    GovernanceContext = $ctx
    Command = $Command
    Arguments = @($Arguments)
    Operation = $Operation
    WorkingDirectory = $WorkingDirectory
    RunId = $RunId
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
    RecordBlocked = $RecordBlocked
    IgnoreConcurrent = $IgnoreConcurrent
}
$runtimePath = Join-Path $PSScriptRoot 'lib\StorageGuard.GuardRuntime.ps1'
& $runtimePath @runtimeParams
$runtimeExit = if ($null -ne $LASTEXITCODE) { [int]$LASTEXITCODE } else { 1 }
exit $runtimeExit