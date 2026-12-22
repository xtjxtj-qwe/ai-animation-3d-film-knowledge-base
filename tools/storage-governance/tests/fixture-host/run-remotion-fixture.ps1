#requires -Version 7.0
<#
STAGE36 TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY.
Fixture Host Remotion launcher for automated tests. Requires explicit
-ControlledFixture, builds only a ControlledFixture context from G:-local test
fixtures, and invokes ONLY the fixture guard host (run-guard-fixture.ps1).
It never invokes production run-remotion.ps1 or run-guard.ps1 and never touches
real external trust roots, signed policy, or production ledger anchors.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][switch]$ControlledFixture,
    [Parameter(Mandatory)]
    [ValidateSet('compositions', 'render', 'still')]
    [string]$Action,
    [string[]]$RemotionArgs = @(),
    [string]$ProjectDir,
    [string]$RemotionCliPath,
    [string]$PolicyPath,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [string]$TrustRootFile,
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
    [string[]]$ExtraWatchRoots = @(),
    [switch]$IgnoreConcurrent
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$toolsRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $toolsRoot 'lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.FixtureContext.ps1')

try {
    $ctx = Get-FixtureGovernanceContext -ScriptDirectory $toolsRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -TrustRootFile $TrustRootFile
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

$guardContextArgs = @{ ControlledFixture = $true }
if (-not [string]::IsNullOrWhiteSpace($PolicyPath)) { $guardContextArgs['PolicyPath'] = $PolicyPath }
if (-not [string]::IsNullOrWhiteSpace($TrustRootFile)) { $guardContextArgs['TrustRootFile'] = $TrustRootFile }
if (-not [string]::IsNullOrWhiteSpace($ProjectRoot)) { $guardContextArgs['ProjectRoot'] = $ProjectRoot }
if (-not [string]::IsNullOrWhiteSpace($RuntimeRoot)) { $guardContextArgs['RuntimeRoot'] = $RuntimeRoot }

$runtimeParams = @{
    GovernanceContext = $ctx
    GuardScriptPath = Join-Path $PSScriptRoot 'run-guard-fixture.ps1'
    GuardContextArgs = $guardContextArgs
    Action = $Action
    RemotionArgs = @($RemotionArgs)
    RemotionCliPath = $RemotionCliPath
    ProjectDir = $ProjectDir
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
    ExtraWatchRoots = @($ExtraWatchRoots)
    IgnoreConcurrent = $IgnoreConcurrent
}
$runtimePath = Join-Path $toolsRoot 'lib\StorageGuard.RemotionRuntime.ps1'
& $runtimePath @runtimeParams
$runtimeExit = if ($null -ne $LASTEXITCODE) { [int]$LASTEXITCODE } else { 1 }
exit $runtimeExit