#requires -Version 7.0
<#
STAGE36 TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY.
Fixture Host guard entry for automated tests. It requires an explicit
-ControlledFixture switch, uses only G:-local test fixtures via
Get-FixtureGovernanceContext, and never calls production run-guard.ps1 or
reads/writes the real external trust root or production ledger anchor.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][switch]$ControlledFixture,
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
    [string[]]$ExtraWatchRoots = @(),
    [string]$RemotionProject,
    [switch]$RecordBlocked,
    [switch]$IgnoreConcurrent,
    [string]$PolicyPath,
    [string]$TrustRootFile,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [switch]$ControlledFixtureTerminationFailureInjection
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$toolsRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $toolsRoot 'lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.FixtureContext.ps1')

try {
    $ctx = Get-FixtureGovernanceContext -ScriptDirectory $toolsRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -TrustRootFile $TrustRootFile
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
    ExtraWatchRoots = @($ExtraWatchRoots)
    RemotionProject = $RemotionProject
    RecordBlocked = $RecordBlocked
    IgnoreConcurrent = $IgnoreConcurrent
    TerminationFailureInjection = $ControlledFixtureTerminationFailureInjection
}
$runtimePath = Join-Path $toolsRoot 'lib\StorageGuard.GuardRuntime.ps1'
& $runtimePath @runtimeParams
$runtimeExit = if ($null -ne $LASTEXITCODE) { [int]$LASTEXITCODE } else { 1 }
exit $runtimeExit