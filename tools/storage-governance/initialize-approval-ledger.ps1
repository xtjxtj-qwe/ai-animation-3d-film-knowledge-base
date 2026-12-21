#requires -Version 7.0
<#
Initialize the ONE project-level shared approval replay ledger.

This does not create/authorize approvals and does not touch any trust root.
Run by the project owner/operator. The ledger is created under the G: project
root at:
  <ProjectRoot>/.storage-governance-shared/approval-ledger
It is shared by all worktrees; worktree runtimes never own a private ledger.
If the ledger already exists and is valid it is preserved (never reset or
deleted automatically). If it exists but is incomplete/corrupt, this script
refuses to overwrite it.
#>
[CmdletBinding()]
param(
    [string]$PolicyPath
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'lib\StorageGuard.Common.ps1')

try {
    $ctx = Get-GovernanceContext -ScriptDirectory $PSScriptRoot -PolicyPath $PolicyPath
    if ($ctx.ControlledFixture) {
        throw 'initialize-approval-ledger.ps1 is for the real G: project root, not ControlledFixture.'
    }
    $result = Initialize-ApprovalReplayLedger -Context $ctx -InitializedBy 'user_or_operator_project_setup'
    $out = [ordered]@{
        schema = 'stage36.storage_governance.approval_replay_ledger_init.v1'
        initialized_at_utc = Get-UtcNowString
        project_root = $ctx.ProjectRoot
        ledger_path = $result.ledger_dir
        ledger_id = if ($result.PSObject.Properties.Name -contains 'ledger_id') { $result.ledger_id } else { $null }
        initialized = [bool]$result.initialized
        preserved_existing = [bool]$result.preserved_existing
        note = 'Project-level shared single-use approval ledger. Do not delete it to reuse approvals.'
    }
    Write-Output ($out | ConvertTo-Json -Depth 8)
    exit 0
} catch {
    $err = [ordered]@{
        schema = 'stage36.storage_governance.approval_replay_ledger_init.v1'
        ok = $false
        error = $_.Exception.Message
        timestamp_utc = Get-UtcNowString
    }
    Write-Output ($err | ConvertTo-Json -Depth 8)
    exit 1
}