#requires -Version 7.0
<#
STAGE36 TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY.
Fixture Host postcheck entry for automated tests. Requires explicit
-ControlledFixture and uses only G:-local test fixtures. Never calls production
storage-postcheck.ps1 or reads real external trust anchors.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][switch]$ControlledFixture,
    [string]$WorkingDirectory = (Get-Location).Path,
    [string]$PolicyPath,
    [string]$ProjectRoot,
    [string]$RuntimeRoot,
    [string]$TrustRootFile,
    [string]$RunDirectory,
    [string]$SinceUtc,
    [string[]]$ExtraWatchRoots = @(),
    [string]$RunId = '',
    [string]$Operation = 'postcheck',
    [string]$OutputJson
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$toolsRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
. (Join-Path $toolsRoot 'lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.FixtureContext.ps1')

$postcheckExit = 5
try {
    $ctx = Get-FixtureGovernanceContext -ScriptDirectory $toolsRoot -ProjectRoot $ProjectRoot -RuntimeRoot $RuntimeRoot -PolicyPath $PolicyPath -TrustRootFile $TrustRootFile
    $since = [DateTime]::MinValue
    if (-not [string]::IsNullOrWhiteSpace($SinceUtc)) {
        $since = ConvertTo-UtcDateTimeValue $SinceUtc
    }
    $result = Invoke-StoragePostcheck -Context $ctx -WorkingDirectory $WorkingDirectory -RunDirectory $RunDirectory -SinceUtc $since -ExtraWatchRoots $ExtraWatchRoots -RunId $RunId
    $result['operation'] = $Operation
    if (-not [string]::IsNullOrWhiteSpace($OutputJson)) {
        $outPath = Get-NormalizedFullPath $OutputJson
        if (-not (Test-PathInside -Child $outPath -Parent $ctx.DetectedProjectRoot) -or -not (Test-AllowedDrive -Path $outPath -AllowedDrive $ctx.AllowedDrive)) {
            throw "OutputJson must be inside allowed project root and on allowed drive: $outPath"
        }
        Write-JsonFile -Path $outPath -Object $result
    }
    $postcheckExit = [int]$result.exit_code
    $result | ConvertTo-Json -Depth 12
}
catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.postcheck.v1'
        generated_at_utc = Get-UtcNowString
        postcheck_ok = $false
        exit_code = 5
        error = $_.Exception.Message
    }
    $err | ConvertTo-Json -Depth 8
    $postcheckExit = 5
}
exit $postcheckExit