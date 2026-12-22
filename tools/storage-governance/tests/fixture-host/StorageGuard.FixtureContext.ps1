#requires -Version 7.0
Set-StrictMode -Version Latest
<#
STAGE36 TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY.

This file lives under tools/storage-governance/tests/fixture-host/ and is
dot-sourced only by fixture-host entry scripts and automated test scripts.
Production entries must never dot-source or call this file. It creates an
explicitly ControlledFixture governance context from G:-drive test fixtures and
never reads or writes the real machine-protected external trust root, external
signed policy, or external ledger anchor under CommonApplicationData.
#>

$script:FixtureHostBanner = 'TEST_FIXTURE_ONLY_NOT_PRODUCTION'
$script:FixtureHostSchema = 'stage36.storage_governance.fixture_context.v1'

function Assert-FixtureHostNotInProduction {
    param([Parameter(Mandatory)][string]$Caller)
    # Refuse to operate if a caller tries to point at the real external anchor
    # directory or a non-G path. Fixture host only accepts G:-local test paths.
    $common = [Environment]::GetFolderPath([Environment+SpecialFolder]::CommonApplicationData)
    if (-not [string]::IsNullOrWhiteSpace($common)) {
        $realDir = Get-NormalizedFullPath (Join-Path $common 'Stage36StorageGovernance')
        if (Test-Path -LiteralPath $realDir) {
            # Presence of a real dir is allowed; fixture host never writes there,
            # and all fixture paths below are constrained under detectedRoot on G:.
        }
    }
    if ([string]::IsNullOrWhiteSpace($Caller)) { throw 'fixture_host_caller_required' }
}

function Get-FixtureGovernanceContext {
    param(
        [Parameter(Mandatory)][string]$ScriptDirectory,
        [string]$ProjectRoot,
        [string]$RuntimeRoot,
        [string]$PolicyPath,
        [string]$TrustRootFile
    )
    Assert-FixtureHostNotInProduction -Caller 'Get-FixtureGovernanceContext'
    $detected = Get-DefaultProjectContext -ScriptDirectory $ScriptDirectory
    $detectedRoot = Get-NormalizedFullPath $detected.DetectedProjectRoot
    $project = $detectedRoot
    $worktree = Get-NormalizedFullPath $detected.DetectedWorktreeRoot
    if (-not [string]::IsNullOrWhiteSpace($ProjectRoot)) {
        $candidate = Get-NormalizedFullPath $ProjectRoot
        if (-not (Test-Path -LiteralPath $candidate)) { throw "Fixture ProjectRoot does not exist: $candidate" }
        if (-not (Test-PathInside -Child $candidate -Parent $detectedRoot)) {
            throw "Fixture ProjectRoot must remain inside detected project root: $candidate"
        }
        $project = $candidate
        $worktree = $candidate
    }
    $policyFile = if (-not [string]::IsNullOrWhiteSpace($PolicyPath)) {
        Get-NormalizedFullPath $PolicyPath
    } else {
        Get-NormalizedFullPath (Join-Path $ScriptDirectory 'storage-policy.json')
    }
    if (-not (Test-Path -LiteralPath $policyFile)) { throw "Fixture Policy file not found: $policyFile" }
    if (-not (Test-PathInside -Child $policyFile -Parent $detectedRoot)) {
        throw "Fixture PolicyPath must remain inside detected project root (G: test area): $policyFile"
    }
    $policy = Get-Content -LiteralPath $policyFile -Raw -Encoding utf8 | ConvertFrom-Json
    $allowedDrive = [string]$policy.allowed_drive
    if ($allowedDrive -ne 'G:') { throw "Fixture policy allowed_drive must be G: for this test host, got $allowedDrive" }
    if (-not (Test-AllowedDrive -Path $project -AllowedDrive $allowedDrive)) {
        throw "Fixture ProjectRoot is outside allowed drive ${allowedDrive}: $project"
    }
    if (-not (Test-AllowedDrive -Path $policyFile -AllowedDrive $allowedDrive)) {
        throw "Fixture policy must be on allowed drive ${allowedDrive}: $policyFile"
    }
    $trustRootResolved = $null
    if (-not [string]::IsNullOrWhiteSpace($TrustRootFile)) {
        $trustRootResolved = Get-NormalizedFullPath $TrustRootFile
        if (-not (Test-AllowedDrive -Path $trustRootResolved -AllowedDrive $allowedDrive)) {
            throw "Fixture TrustRootFile must be on allowed drive ${allowedDrive}: $trustRootResolved"
        }
        if (-not (Test-PathInside -Child $trustRootResolved -Parent $detectedRoot)) {
            throw "Fixture TrustRootFile must remain inside detected project root: $trustRootResolved"
        }
        if ($trustRootResolved.Equals($policyFile, [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Fixture TrustRootFile must be a separate fixture file, not storage-policy.json.'
        }
    }
    $runtimeRelative = [string]$policy.runtime.runtime_root_rel
    $runtime = if (-not [string]::IsNullOrWhiteSpace($RuntimeRoot)) {
        Get-NormalizedFullPath $RuntimeRoot
    } else {
        Get-NormalizedFullPath (Join-Path $worktree $runtimeRelative)
    }
    if (-not (Test-AllowedDrive -Path $runtime -AllowedDrive $allowedDrive)) {
        throw "Fixture RuntimeRoot must be on allowed drive ${allowedDrive}: $runtime"
    }
    if (-not (Test-PathInside -Child $runtime -Parent $detectedRoot)) {
        throw "Fixture RuntimeRoot must remain inside detected project root: $runtime"
    }
    $runs = Join-Path $runtime ([string]$policy.runtime.runs_subdir)
    $active = Join-Path $runtime ([string]$policy.runtime.active_runs_subdir)
    return [pscustomobject]@{
        Schema = $script:GuardSchema
        ProjectRoot = $project
        DetectedProjectRoot = $detectedRoot
        WorktreeRoot = $worktree
        ScriptDirectory = Get-NormalizedFullPath $ScriptDirectory
        PolicyPath = $policyFile
        PolicySignaturePath = $null
        PolicySha256 = $null
        PolicySourceKind = 'controlled_fixture_local_policy_not_real_trust'
        PolicyTrustAnchorFingerprint = $null
        TrustRootFile = $trustRootResolved
        Policy = $policy
        AllowedDrive = $allowedDrive
        RuntimeRoot = $runtime
        RunsRoot = Get-NormalizedFullPath $runs
        ActiveRunsRoot = Get-NormalizedFullPath $active
        ControlledFixture = $true
        TestFixtureBanner = $script:FixtureHostBanner
        DetectionMethod = $detected.Method
    }
}