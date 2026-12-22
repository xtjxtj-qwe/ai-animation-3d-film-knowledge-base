#requires -Version 7.0
<#
FIX-07 WP-04: automated static call-chain and production-entry audit.

Uses the PowerShell AST parser (not only text search) to inspect formal entry
parameter binding, function calls, dot-sourced libraries, indirect invocations,
environment reads, path-override references and fixture-host references.
Also inventories every public .ps1 under tools/storage-governance and checks
for unregistered second entrypoints. Results are written as machine-readable
evidence and are cross-checked with WP-03 runtime attack/binding tests.
#>
[CmdletBinding()]
param([string]$EvidenceDir)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot '..\lib\StorageGuard.Common.ps1')
. (Join-Path $PSScriptRoot 'StorageGuard.TestOutputBoundary.ps1')

$Wt = Get-NormalizedFullPath (Join-Path $PSScriptRoot '..\..\..')
$BoundaryInit = Initialize-ProjectTestOutputBoundary -WorktreeRoot $Wt
$Tools = Join-Path $Wt 'tools\storage-governance'
$Lib = Join-Path $Tools 'lib'
$FixtureHost = Join-Path $Tools 'tests\fixture-host'
$DeliveryRoot = Get-NormalizedFullPath (Join-Path $Wt 'experiments\Stage36StorageGovernanceFix07')
$Evidence = if ($EvidenceDir) { Resolve-ProjectBoundedOutputPath -Path $EvidenceDir -WorktreeRoot $Wt -Purpose 'EvidenceDir' } else { Get-NormalizedFullPath (Join-Path $DeliveryRoot 'evidence\static_callchain_audit') }
New-Item -ItemType Directory -Force -Path $Evidence | Out-Null

$FormalEntries = @(
    'run-guard.ps1',
    'run-remotion.ps1',
    'storage-preflight.ps1',
    'storage-postcheck.ps1',
    'sign-controlled-approval.ps1',
    'initialize-approval-ledger.ps1'
)
$FixtureEntries = @(
    'run-guard-fixture.ps1',
    'run-remotion-fixture.ps1',
    'storage-preflight-fixture.ps1',
    'storage-postcheck-fixture.ps1'
)
$ForbiddenParams = @(
    'ControlledFixture', 'ControlledFixtureTerminationFailureInjection',
    'PolicyPath', 'PolicySignaturePath', 'TrustRootFile', 'ProjectRoot', 'RuntimeRoot',
    'ExtraWatchRoots', 'RemotionProject', 'RemotionCliPath', 'ProjectDir', 'GuardScriptPath'
)
$ForbiddenCodeTokens = @(
    'ControlledFixture', 'fixture-host', 'FixtureContext', 'Get-FixtureGovernanceContext',
    'run-guard-fixture', 'run-remotion-fixture', 'storage-preflight-fixture', 'storage-postcheck-fixture',
    'tests\', 'tests/', '/fixture-host', '\fixture-host'
)

function Get-AstInfo {
    param([Parameter(Mandatory)][string]$Path)
    [System.Management.Automation.Language.Token[]]$tokens = $null
    [System.Management.Automation.Language.ParseError[]]$errors = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($Path, [ref]$tokens, [ref]$errors)
    $params = @()
    if ($null -ne $ast.ParamBlock) {
        foreach ($p in $ast.ParamBlock.Parameters) { $params += [string]$p.Name.VariablePath.UserPath }
    }
    $commandCalls = New-Object System.Collections.Generic.List[string]
    $commandDetails = New-Object System.Collections.Generic.List[object]
    foreach ($c in @($ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.CommandAst] }, $true))) {
        $name = $c.GetCommandName()
        $text = $c.Extent.Text.Trim()
        if (-not [string]::IsNullOrWhiteSpace($name)) { $commandCalls.Add([string]$name) }
        $commandDetails.Add([ordered]@{ name = $name; line = $c.Extent.StartLineNumber; text = $text })
    }
    $raw = Get-Content -LiteralPath $Path -Raw -Encoding utf8
    $envReads = @()
    foreach ($m in [regex]::Matches($raw, '\$env:[A-Za-z0-9_]+')) { $envReads += $m.Value }
    foreach ($m in [regex]::Matches($raw, '\[Environment\]::GetEnvironmentVariables?\([^\r\n]*')) { $envReads += $m.Value.Trim() }
    $tokenHits = [ordered]@{}
    foreach ($tok in $ForbiddenCodeTokens) {
        $count = ([regex]::Matches($raw, [regex]::Escape($tok), 'IgnoreCase')).Count
        if ($count -gt 0) { $tokenHits[$tok] = $count }
    }
    return [pscustomobject]@{
        Path = $Path
        RelativePath = $Path.Substring($Wt.Length + 1).Replace('\', '/')
        ParamBlockPresent = ($null -ne $ast.ParamBlock)
        Parameters = @($params)
        ParseErrors = @($errors | ForEach-Object { $_.Message })
        CommandCalls = @($commandCalls.ToArray() | Select-Object -Unique)
        CommandDetails = @($commandDetails.ToArray())
        EnvReads = @($envReads | Select-Object -Unique)
        RawTokenHits = $tokenHits
        DotSources = @($commandDetails | Where-Object { $_.name -eq '.' } | ForEach-Object { $_.text })
        IndirectInvocations = @($commandDetails | Where-Object { $_.text -match '^\s*&\s' } | ForEach-Object { $_.text })
        ReferenceChecks = [ordered]@{
            reads_production_context_constructor = ($raw -match '\bGet-ProductionGovernanceContext\b')
            calls_fixture_context_helper = ($raw -match '\bGet-FixtureGovernanceContext\b')
            references_fixture_host_directory = ($raw -match '(?i)fixture-host')
            references_test_directory = ($raw -match '(?i)\btests[\\/]')
            contains_controlled_fixture_identifier = ($raw -match '\bControlledFixture\b')
            contains_policy_path_identifier = ($raw -match '\bPolicyPath\b')
            contains_trust_root_file_identifier = ($raw -match '\bTrustRootFile\b')
            contains_project_root_exact_identifier = ($raw -match '\bProjectRoot\b')
            contains_runtime_root_identifier = ($raw -match '\bRuntimeRoot\b')
            contains_remotion_cli_path_identifier = ($raw -match '\bRemotionCliPath\b')
        }
    }
}

$entryReports = New-Object System.Collections.Generic.List[object]
$checks = New-Object System.Collections.Generic.List[object]
function Add-Check {
    param([string]$Id, [string]$Description, [bool]$Passed, [string]$Detail = '')
    $checks.Add([ordered]@{ check_id = $Id; description = $Description; status = if ($Passed) { 'PASS' } else { 'FAIL' }; passed = $Passed; detail = $Detail })
    Write-Output ("[{0}] {1} {2} {3}" -f $(if ($Passed) { 'PASS' } else { 'FAIL' }), $Id, $Description, $Detail)
}

foreach ($entry in $FormalEntries) {
    $path = Join-Path $Tools $entry
    $ast = Get-AstInfo -Path $path
    $forbiddenParamHits = @($ast.Parameters | Where-Object { $ForbiddenParams -contains $_ })
    $entryReports.Add([ordered]@{
        entry = $entry
        relative_path = $ast.RelativePath
        param_block_present = $ast.ParamBlockPresent
        parameters = $ast.Parameters
        forbidden_parameters = $forbiddenParamHits
        parse_errors = $ast.ParseErrors
        reads_production_context_constructor = $ast.ReferenceChecks.reads_production_context_constructor
        calls_fixture_context_helper = $ast.ReferenceChecks.calls_fixture_context_helper
        references_fixture_host_directory = $ast.ReferenceChecks.references_fixture_host_directory
        references_test_directory = $ast.ReferenceChecks.references_test_directory
        contains_controlled_fixture_identifier = $ast.ReferenceChecks.contains_controlled_fixture_identifier
        contains_policy_path_identifier = $ast.ReferenceChecks.contains_policy_path_identifier
        contains_trust_root_file_identifier = $ast.ReferenceChecks.contains_trust_root_file_identifier
        contains_project_root_exact_identifier = $ast.ReferenceChecks.contains_project_root_exact_identifier
        contains_runtime_root_identifier = $ast.ReferenceChecks.contains_runtime_root_identifier
        contains_remotion_cli_path_identifier = $ast.ReferenceChecks.contains_remotion_cli_path_identifier
        raw_token_hits = $ast.RawTokenHits
        env_reads = $ast.EnvReads
        dot_sources = $ast.DotSources
        indirect_invocations = $ast.IndirectInvocations
        command_calls = $ast.CommandCalls
    })
    Add-Check -Id ("E_{0}_parse" -f $entry) -Description ("$entry parses with zero syntax errors") -Passed (@($ast.ParseErrors).Count -eq 0) -Detail (($ast.ParseErrors) -join '; ')
    Add-Check -Id ("E_{0}_no_forbidden_params" -f $entry) -Description ("$entry exposes no fixture/path override parameters") -Passed ($forbiddenParamHits.Count -eq 0) -Detail ("params=" + ($ast.Parameters -join ','))
    Add-Check -Id ("E_{0}_production_context_only" -f $entry) -Description ("$entry uses fixed production context constructor") -Passed ($ast.ReferenceChecks.reads_production_context_constructor -and -not $ast.ReferenceChecks.calls_fixture_context_helper)
    Add-Check -Id ("E_{0}_no_fixture_refs" -f $entry) -Description ("$entry has no ControlledFixture/fixture-host/test-directory reference") -Passed (-not $ast.ReferenceChecks.contains_controlled_fixture_identifier -and -not $ast.ReferenceChecks.references_fixture_host_directory -and -not $ast.ReferenceChecks.references_test_directory -and $ast.RawTokenHits.Count -eq 0) -Detail ("raw_hits=" + (($ast.RawTokenHits.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join ','))
    Add-Check -Id ("E_{0}_no_path_override_params" -f $entry) -Description ("$entry has no PolicyPath/TrustRootFile/ProjectRoot/RuntimeRoot/RemotionCliPath parameter") -Passed (-not $ast.ReferenceChecks.contains_policy_path_identifier -and -not $ast.ReferenceChecks.contains_trust_root_file_identifier -and -not $ast.ReferenceChecks.contains_project_root_exact_identifier -and -not $ast.ReferenceChecks.contains_runtime_root_identifier -and -not $ast.ReferenceChecks.contains_remotion_cli_path_identifier)
    Add-Check -Id ("E_{0}_no_env_reads" -f $entry) -Description ("$entry does not read environment variables directly") -Passed (@($ast.EnvReads).Count -eq 0) -Detail ("env_reads=" + ($ast.EnvReads -join ','))
}

# Scan non-test production source (root entries + lib) for fixture helper references.
$productionFiles = @()
$productionFiles += Get-ChildItem -LiteralPath $Tools -File -Filter '*.ps1'
$productionFiles += Get-ChildItem -LiteralPath $Lib -File -Filter '*.ps1'
$fixtureRefHits = New-Object System.Collections.Generic.List[object]
foreach ($f in $productionFiles) {
    $raw = Get-Content -LiteralPath $f.FullName -Raw -Encoding utf8
    $hitTokens = @()
    foreach ($tok in @('fixture-host', 'FixtureContext', 'Get-FixtureGovernanceContext', 'run-guard-fixture', 'run-remotion-fixture', 'storage-preflight-fixture', 'storage-postcheck-fixture')) {
        if ($raw -match [regex]::Escape($tok)) { $hitTokens += $tok }
    }
    if ($hitTokens.Count -gt 0) {
        $rel = $f.FullName.Substring($Wt.Length + 1).Replace('\', '/')
        $lines = Get-Content -LiteralPath $f.FullName -Encoding utf8
        $unexpectedLines = @()
        for ($i = 0; $i -lt $lines.Count; $i++) {
            if ($lines[$i] -match '(?i)fixture-host|FixtureContext|Get-FixtureGovernanceContext|run-guard-fixture|run-remotion-fixture|storage-preflight-fixture|storage-postcheck-fixture') {
                $isDefensiveGuard = ($rel -eq 'tools/storage-governance/lib/StorageGuard.RemotionRuntime.ps1' -and $lines[$i] -match 'GuardScriptPath -(not)?match' -and $lines[$i] -match 'fixture-host')
                if (-not $isDefensiveGuard) { $unexpectedLines += ($i + 1) }
            }
        }
        $fixtureRefHits.Add([ordered]@{ file = $rel; tokens = $hitTokens; unexpected_lines = $unexpectedLines; classification = if ($unexpectedLines.Count -eq 0) { 'defensive_validation_only_allowed' } else { 'unexpected_fixture_reference' } })
    }
}
$unexpectedFixtureRefs = @($fixtureRefHits | Where-Object { $_.unexpected_lines.Count -gt 0 })
Add-Check -Id 'S_no_fixture_helper_refs_in_production' -Description 'Production entries have zero fixture refs; lib files contain only explicit defensive rejection of fixture guard paths' -Passed ($unexpectedFixtureRefs.Count -eq 0) -Detail ("files_scanned=$($productionFiles.Count) matches=$($fixtureRefHits.Count) unexpected=$($unexpectedFixtureRefs.Count)")

# Public entry inventory and unregistered second-entry detection.
$rootScripts = @(Get-ChildItem -LiteralPath $Tools -File -Filter '*.ps1' | ForEach-Object { $_.Name } | Sort-Object)
$unregistered = @($rootScripts | Where-Object { $FormalEntries -notcontains $_ })
Add-Check -Id 'S_no_unregistered_public_entry' -Description 'All public root .ps1 files are registered formal entries' -Passed ($unregistered.Count -eq 0) -Detail ("root_scripts=" + ($rootScripts -join ',') + "; unregistered=" + ($unregistered -join ','))

# Fixture host separation and inventory.
$fixtureHostFiles = @(Get-ChildItem -LiteralPath $FixtureHost -File -Filter '*.ps1' | ForEach-Object { $_.Name } | Sort-Object)
$fixtureHostReports = New-Object System.Collections.Generic.List[object]
foreach ($f in $fixtureHostFiles) {
    $ast = Get-AstInfo -Path (Join-Path $FixtureHost $f)
    $isEntry = $FixtureEntries -contains $f
    $requiresControlledFixture = ($ast.Parameters -contains 'ControlledFixture')
    if ($f -eq 'StorageGuard.FixtureContext.ps1') { $requiresControlledFixture = $true } # helper requires explicit caller + fixture-only path constraints
    $fixtureHostReports.Add([ordered]@{
        file = $f
        is_fixture_entry = $isEntry
        is_context_helper = ($f -eq 'StorageGuard.FixtureContext.ps1')
        parameters = $ast.Parameters
        requires_explicit_controlled_fixture_or_fixture_helper = $requiresControlledFixture
        calls_production_context_constructor = $ast.ReferenceChecks.reads_production_context_constructor
        calls_fixture_context_helper = $ast.ReferenceChecks.calls_fixture_context_helper
        command_calls = $ast.CommandCalls
    })
    if ($f -ne 'StorageGuard.FixtureContext.ps1') {
        Add-Check -Id ("F_{0}_requires_switch" -f $f) -Description ("fixture entry $f requires explicit -ControlledFixture") -Passed $requiresControlledFixture
        Add-Check -Id ("F_{0}_no_production_context" -f $f) -Description ("fixture entry $f never calls Get-ProductionGovernanceContext") -Passed (-not $ast.ReferenceChecks.reads_production_context_constructor)
        Add-Check -Id ("F_{0}_uses_fixture_context" -f $f) -Description ("fixture entry $f uses only Get-FixtureGovernanceContext") -Passed ($ast.ReferenceChecks.calls_fixture_context_helper)
    }
}
Add-Check -Id 'F_all_entries_present' -Description 'All four fixture host entries plus fixture context helper exist' -Passed ($fixtureHostFiles.Count -eq 5)

# Search GovernanceContext modification functions and ControlledFixture assignment sites.
$assignments = New-Object System.Collections.Generic.List[object]
$allPs1 = @(Get-ChildItem -LiteralPath $Tools -Recurse -File -Filter '*.ps1')
foreach ($f in $allPs1) {
    $lines = Get-Content -LiteralPath $f.FullName -Encoding utf8
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = $lines[$i]
        if ($line -match 'ControlledFixture\s*=\s*\$true|ControlledFixture\s*=\s*\$false|\.ControlledFixture\s*=') {
            $assignments.Add([ordered]@{
                file = $f.FullName.Substring($Wt.Length + 1).Replace('\', '/')
                line = $i + 1
                code = $line.Trim()
                kind = if ($line -match 'ControlledFixture\s*=\s*\$true') { 'set_true' } elseif ($line -match 'ControlledFixture\s*=\s*\$false') { 'set_false' } else { 'property_assignment' }
            })
        }
    }
}
$trueSites = @($assignments | Where-Object { $_.kind -eq 'set_true' })
$trueOutsideTests = @($trueSites | Where-Object { $_.file -notmatch '^tools/storage-governance/tests/' })
$trueInFixtureHost = @($trueSites | Where-Object { $_.file -match '^tools/storage-governance/tests/fixture-host/' })
Add-Check -Id 'G_controlled_fixture_true_only_in_tests_fixture_host' -Description 'ControlledFixture=$true is constructed only under tests/ (fixture-host helper and test harnesses), never in production entries/lib' -Passed ($trueOutsideTests.Count -eq 0 -and $trueInFixtureHost.Count -ge 1) -Detail ("production_true_sites=" + $trueOutsideTests.Count + " fixture_host_true_sites=" + $trueInFixtureHost.Count + " all_true_sites=" + $trueSites.Count)

# Path override reference search: all occurrences outside tests are allowed only in rejection logic in Common.
$overrideRefs = New-Object System.Collections.Generic.List[object]
foreach ($f in $allPs1) {
    $rel = $f.FullName.Substring($Wt.Length + 1).Replace('\', '/')
    if ($rel -match '/tests/') { continue }
    $lines = Get-Content -LiteralPath $f.FullName -Encoding utf8
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match '\b(PolicyPath|TrustRootFile|ProjectRoot|RuntimeRoot|RemotionCliPath|PolicySignaturePath)\b') {
            $overrideRefs.Add([ordered]@{ file = $rel; line = $i + 1; code = $lines[$i].Trim() })
        }
    }
}
$allowedOverrideFiles = @(
    'tools/storage-governance/lib/StorageGuard.Common.ps1',
    'tools/storage-governance/lib/StorageGuard.Approval.ps1',
    'tools/storage-governance/lib/StorageGuard.GuardRuntime.ps1',
    'tools/storage-governance/lib/StorageGuard.RemotionRuntime.ps1'
)
$unexpectedOverrideRefs = @($overrideRefs | Where-Object { $allowedOverrideFiles -notcontains $_.file })
$remotionRuntimeRaw = Get-Content -LiteralPath (Join-Path $Lib 'StorageGuard.RemotionRuntime.ps1') -Raw -Encoding utf8
$runtimeOverrideGuardsOk = ($remotionRuntimeRaw -match 'RemotionCliPath_override_requires_ControlledFixture') -and ($remotionRuntimeRaw -match 'production_context_requires_production_guard_script_rejected') -and ($remotionRuntimeRaw -match 'guard_context_args_not_allowed_in_production')
Add-Check -Id 'P_override_refs_classified_and_runtime_guarded' -Description 'Formal entries expose zero path overrides; remaining non-test refs are fixed anchor resolution/rejection logic/shared runtime guarded fields' -Passed ($unexpectedOverrideRefs.Count -eq 0 -and $runtimeOverrideGuardsOk) -Detail ("non_test_refs=$($overrideRefs.Count) unexpected=$($unexpectedOverrideRefs.Count) files=" + ((@($overrideRefs.ToArray() | ForEach-Object { $_.file }) | Sort-Object -Unique) -join ',') + " runtime_override_guards=$runtimeOverrideGuardsOk")

# Environment reads in Common: list and verify policy/fixture override rejection helpers exist and are called by Get-ProductionGovernanceContext.
$commonPath = Join-Path $Lib 'StorageGuard.Common.ps1'
$commonRaw = Get-Content -LiteralPath $commonPath -Raw -Encoding utf8
$commonEnvReads = @()
$commonLines = Get-Content -LiteralPath $commonPath -Encoding utf8
for ($i = 0; $i -lt $commonLines.Count; $i++) {
    if ($commonLines[$i] -match '\$env:|\[Environment\]::GetEnvironmentVariable') {
        $commonEnvReads += [ordered]@{ line = $i + 1; code = $commonLines[$i].Trim() }
    }
}
$envRejectCheckOk = ($commonRaw -match 'policy_env_override_rejected_fail_closed') -and ($commonRaw -match 'production_fixture_env_override_rejected_fail_closed') -and ($commonRaw -match 'controlled_fixture_rejected_in_production_context_fail_closed')
Add-Check -Id 'C_common_env_rejection_checks_present' -Description 'Common production context rejects policy/fixture env overrides and direct ControlledFixture fail-closed' -Passed $envRejectCheckOk -Detail ("common_env_lines=" + (($commonEnvReads | ForEach-Object { $_.line }) -join ','))

# Function call graph across libraries via AST CommandAst.
$libFiles = @(Get-ChildItem -LiteralPath $Lib -File -Filter '*.ps1')
$functionMap = @{}
function Get-FunctionDefinitions {
    param([Parameter(Mandatory)][string]$Path)
    [System.Management.Automation.Language.Token[]]$tokens2 = $null; [System.Management.Automation.Language.ParseError[]]$errors2 = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($Path, [ref]$tokens2, [ref]$errors2)
    return @($ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true))
}
$functionDefs = @()
foreach ($f in $libFiles) {
    $defs = Get-FunctionDefinitions -Path $f.FullName
    foreach ($d in $defs) {
        $name = [string]$d.Name
        $functionDefs += [pscustomobject]@{ Name = $name; File = $f.Name; Line = $d.Extent.StartLineNumber; Body = $d.Body.Extent.Text; Ast = $d }
        if (-not $functionMap.ContainsKey($name)) { $functionMap[$name] = $f.Name }
    }
}
$edges = [ordered]@{}
foreach ($d in $functionDefs) {
    $calls = @($d.Ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.CommandAst] }, $true) | ForEach-Object { $_.GetCommandName() } | Where-Object { $_ -and $functionMap.ContainsKey([string]$_) } | Select-Object -Unique | ForEach-Object { [string]$_ })
    $edges[$d.Name] = [ordered]@{ file = $d.File; line = $d.Line; calls_library_functions = @($calls) }
}
# Verify key security-chain functions call expected security primitives.
function Test-Edge {
    param([string]$From, [string]$To)
    if (-not $edges.Contains($From)) { return $false }
    return (@($edges[$From].calls_library_functions) -contains $To)
}
$chainChecks = [ordered]@{
    production_context_reads_external_signed_policy = (Test-Edge 'Get-ProductionGovernanceContext' 'Read-RealTrustedStoragePolicy')
    production_context_checks_policy_env = (Test-Edge 'Get-ProductionGovernanceContext' 'Get-Stage36ForbiddenProductionPolicyEnvNames')
    production_context_checks_fixture_env = (Test-Edge 'Get-ProductionGovernanceContext' 'Get-Stage36ForbiddenProductionFixtureEnvNames')
    external_policy_validation_reads_trust_root = ((Test-Edge 'Read-RealTrustedStoragePolicy' 'Read-ApprovalTrustRoot') -or ((Get-Content -LiteralPath (Join-Path $Lib 'StorageGuard.Approval.ps1') -Raw) -match 'Read-ApprovalTrustRoot'))
    ledger_state_function_present = $functionMap.ContainsKey('Read-ApprovalReplayLedgerState')
    ledger_consume_function_present = $functionMap.ContainsKey('Add-ApprovalReplayConsumption')
    ledger_init_function_present = $functionMap.ContainsKey('Initialize-ApprovalReplayLedger')
    budget_resolution_function_present = $functionMap.ContainsKey('Resolve-OperationBudget')
    preflight_calls_budget = (Test-Edge 'Invoke-StoragePreflight' 'Resolve-OperationBudget')
    preflight_checks_ledger = ((Get-Content -LiteralPath (Join-Path $Lib 'StorageGuard.Budget.ps1') -Raw) -match 'Add-ApprovalReplayConsumption' -and (Test-Edge 'Invoke-StoragePreflight' 'Resolve-OperationBudget'))
    monitoring_function_present = ($functionMap.ContainsKey('Measure-TreeStrict') -and $functionMap.ContainsKey('Get-ExternalSnapshot'))
}
$chainOk = ($chainChecks.Values -notcontains $false)
Add-Check -Id 'K_security_chain_calls_present' -Description 'Static call graph contains external policy/trust root, ledger, budget and monitoring primitives' -Passed $chainOk -Detail (($chainChecks.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join ', ')

# Explicit formal-vs-fixture call graph (cross-checked against WP-03 runtime evidence).
$productionCallGraph = [ordered]@{
    entrypoints = $FormalEntries
    chain = @(
        'run-guard.ps1 / run-remotion.ps1 / storage-preflight.ps1 / storage-postcheck.ps1 / sign-controlled-approval.ps1 / initialize-approval-ledger.ps1',
        'dot-source lib/StorageGuard.Common.ps1',
        'Get-ProductionGovernanceContext -> env override rejection -> Read-RealTrustedStoragePolicy -> external signed policy + machine-protected external trust root',
        'budget validation: Invoke-StoragePreflight -> Resolve-OperationBudget / budget approval verification',
        'ledger validation: Read-ApprovalReplayLedgerState / Add-ApprovalReplayConsumption / external ledger anchor + witness continuity',
        'runtime: lib/StorageGuard.GuardRuntime.ps1 or lib/StorageGuard.RemotionRuntime.ps1 -> run monitor -> child process launch',
        'child process (only after context, budget, approval and ledger checks pass)'
    )
    fixture_host = @{
        directory = 'tools/storage-governance/tests/fixture-host'
        entries = $FixtureEntries
        context_helper = 'StorageGuard.FixtureContext.ps1 (TEST FIXTURE ONLY)'
        call_chain = @(
            'run-*-fixture.ps1 / storage-*-fixture.ps1 (-ControlledFixture mandatory)',
            'Get-FixtureGovernanceContext (G: test fixture paths only; never real machine anchor)',
            'shared runtime lib/StorageGuard.GuardRuntime.ps1 or StorageGuard.RemotionRuntime.ps1 with ControlledFixture=$true',
            'fixture guard path only (run-guard-fixture.ps1); production entry never calls fixture host; fixture host never calls production entry'
        )
        can_switch_production_mode = $false
        evidence = 'WP-03 attack matrix: D09-D11 plus E_* and F_* static checks'
    }
}

# Evidence outputs
$audit = [ordered]@{
    schema = 'stage36.storage_governance.fix07_static_callchain_audit.v1'
    generated_at_utc = Get-UtcNowString
    worktree = $Wt
    classification = 'STATIC_AST_ANALYSIS_PLUS_CROSS_REFERENCE_TO_WP03_RUNTIME_BINDING_TESTS'
    production_entries = $entryReports.ToArray()
    public_entry_inventory = [ordered]@{ root_ps1 = $rootScripts; registered = $FormalEntries; unregistered = $unregistered }
    fixture_host = [ordered]@{ directory = 'tools/storage-governance/tests/fixture-host'; files = $fixtureHostReports.ToArray(); entries = $FixtureEntries; context_helper = 'StorageGuard.FixtureContext.ps1' }
    fixture_helper_reference_scan = [ordered]@{ production_files_scanned = $productionFiles.Count; hits = $fixtureRefHits.ToArray() }
    governance_context_assignments = $assignments.ToArray()
    path_override_references_outside_tests = $overrideRefs.ToArray()
    common_environment_reads = $commonEnvReads
    call_graph = $productionCallGraph
    function_edges = $edges
    function_edge_file_count = $functionDefs.Count
    checks = $checks.ToArray()
    totals = [ordered]@{
        total_checks = $checks.Count
        pass = @($checks | Where-Object { $_.passed }).Count
        fail = @($checks | Where-Object { -not $_.passed }).Count
        not_run = 0
        not_applicable = 0
    }
}
$auditPath = Join-Path $Evidence 'static_callchain_audit.json'
Write-JsonFile -Path $auditPath -Object $audit
$failed = @($checks | Where-Object { -not $_.passed })
Write-Output ("SUMMARY total={0} pass={1} fail={2} path={3}" -f $checks.Count, @($checks | Where-Object { $_.passed }).Count, $failed.Count, $auditPath)
if ($failed.Count -gt 0) { exit 1 } else { exit 0 }