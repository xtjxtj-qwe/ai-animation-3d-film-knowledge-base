#requires -Version 7.0
<#
FIX-06 WP-03: first-time initialization of the ONE project-level shared
approval replay ledger requires a separate, trusted interactive user
authorization and an external signed ledger identity anchor under
<CommonApplicationData>\Stage36StorageGovernance\approval-ledger-anchor.json.

Normal run entry points NEVER initialize or repair the ledger. Deleting the
ledger directory cannot reset history: an existing anchor makes re-init fail
closed, and missing ledger state fails closed on use.

In an environment without a provisioned real user-verification provider this
script fails closed. REAL_INTERACTIVE_USER_AUTHORIZATION remains NOT_RUN.
#>
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

try {
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot
    if ($ctx.ControlledFixture) {
        throw 'initialize-approval-ledger.ps1 is for the real G: project root, not ControlledFixture.'
    }
    $assessment = Get-Stage36UserAuthenticationProviderAssessment
    if (-not [bool]$assessment.available) {
        throw ("approval_ledger_initialization_requires_trusted_user_authorization: " + [string]$assessment.reason)
    }
    throw 'approval_ledger_initialization_requires_trusted_user_authorization_real_provider_unavailable'
} catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.approval_replay_ledger_init.v2'
        ok = $false
        status = 'INITIALIZATION_REJECTED'
        error = $_.Exception.Message
        child_started = $false
        ledger_created = $false
        anchor_created = $false
        real_user_authentication = 'NOT_RUN'
        timestamp_utc = Get-UtcNowString
    }
    Write-Output ($err | ConvertTo-Json -Depth 8)
    exit 1
}