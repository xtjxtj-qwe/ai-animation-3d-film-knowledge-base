#requires -Version 7.0
<#
Storage postcheck for Stage36 storage governance (FIX-07 hardened production entry).
PRODUCTION entry: exposes only production postcheck options. Its governance
context always comes from the fixed external signed policy and machine-protected
trust root. Test-only capabilities are outside the production entry chain and
are never called or referenced here.
Postcheck evaluates final state and process compliance separately. A final
project size below 3.2GB never masks a process peak that hit 3.5GB.
Exit codes:
  0  postcheck_ok = true
  1  postcheck_ok = false
  5  configuration error
#>
[CmdletBinding()]
param(
    [string]$WorkingDirectory = (Get-Location).Path,
    [string]$RunDirectory,
    [string]$SinceUtc,
    [string]$RunId = '',
    [string]$Operation = 'postcheck',
    [string]$OutputJson
)

. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

$postcheckExit = 5
try {
    $ctx = Get-ProductionGovernanceContext -ScriptDirectory $PSScriptRoot
    $since = [DateTime]::MinValue
    if (-not [string]::IsNullOrWhiteSpace($SinceUtc)) {
        $since = ConvertTo-UtcDateTimeValue $SinceUtc
    }
    $result = Invoke-StoragePostcheck -Context $ctx -WorkingDirectory $WorkingDirectory -RunDirectory $RunDirectory -SinceUtc $since -ExtraWatchRoots @() -RunId $RunId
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