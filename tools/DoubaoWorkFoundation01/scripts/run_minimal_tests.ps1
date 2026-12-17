# TASK-DOUBAO-WORK-01 minimal real tool-call tests.
# Performs only non-destructive local operations inside tools/DoubaoWorkFoundation01.

$ErrorActionPreference = 'Stop'
$taskDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$repoRoot = (Resolve-Path (Join-Path $taskDir '..\..')).Path
$testDir = Join-Path $taskDir 'evidence\minimal_tests'
$inputDir = Join-Path $testDir 'input'
$outputDir = Join-Path $testDir 'output'
$geoDir = Join-Path $testDir 'geometry_probe'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

$privacyNotice = 'REDACTED_FOR_PRIVACY: local Windows user profile paths replaced with <USER_PROFILE>; project absolute paths replaced with repository-relative paths or <REPO_ROOT>. Placeholders are not real execution paths.'

function Protect-Privacy {
    param($Value)
    if ($null -eq $Value) { return $null }
    if ($Value -is [string]) {
        $t = $Value
        $t = $t.Replace($repoRoot + '\', '')
        $t = $t.Replace($repoRoot + '/', '')
        $t = $t.Replace($repoRoot, '<REPO_ROOT>')
        if ($env:USERPROFILE) {
            $t = $t.Replace($env:USERPROFILE + '\', '<USER_PROFILE>\')
            $t = $t.Replace($env:USERPROFILE + '/', '<USER_PROFILE>/')
            $t = $t.Replace($env:USERPROFILE, '<USER_PROFILE>')
        }
        $t = [regex]::Replace($t, '(?i)[A-Za-z]:\\Users\\[^\\\s"'']+', '<USER_PROFILE>')
        $t = [regex]::Replace($t, '(?i)[A-Za-z]:/Users/[^/\s"'']+', '<USER_PROFILE>')
        return $t
    }
    if ($Value -is [System.Collections.IDictionary]) {
        $out = [ordered]@{}
        foreach ($k in $Value.Keys) { $out[$k] = Protect-Privacy $Value[$k] }
        return $out
    }
    if ($Value -is [System.Collections.IEnumerable]) {
        $list = @()
        foreach ($item in $Value) { $list += ,(Protect-Privacy $item) }
        return $list
    }
    return $Value
}

function Get-Sha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Invoke-Capture {
    param([string]$FilePath, [string[]]$Arguments, [string]$WorkingDirectory)
    $started = [DateTimeOffset]::UtcNow
    $psi = [System.Diagnostics.ProcessStartInfo]::new()
    $psi.FileName = $FilePath
    foreach ($a in $Arguments) { $psi.ArgumentList.Add($a) }
    $psi.WorkingDirectory = $WorkingDirectory
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    $stdout = $p.StandardOutput.ReadToEnd()
    $stderr = $p.StandardError.ReadToEnd()
    $p.WaitForExit()
    return [ordered]@{
        command = (@($FilePath) + $Arguments) -join ' '
        executable = $FilePath
        arguments = $Arguments
        working_directory = $WorkingDirectory
        started_at_utc = $started.ToString('o')
        completed_at_utc = [DateTimeOffset]::UtcNow.ToString('o')
        exit_code = $p.ExitCode
        stdout = $stdout.TrimEnd()
        stderr = $stderr.TrimEnd()
    }
}

$nodeExe = (Get-Command node -ErrorAction Stop).Source
$gitExe = (Get-Command git -ErrorAction Stop).Source
$scultaCli = Join-Path $repoRoot 'tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs'

$result = [ordered]@{
    test_suite = 'doubao_work_01_minimal_tool_calls'
    privacy_redaction = $privacyNotice
    generated_at_utc = [DateTimeOffset]::UtcNow.ToString('o')
    note = 'Minimal capability smoke tests only; NOT formal modeling experiments and NOT token experiment samples.'
    executor = 'Doubao desktop current Agent session -> local PowerShell 7.6.4 process'
    tests = [ordered]@{}
}

# Test 1: read a specified local test file
$seedPath = Join-Path $inputDir 'specimen_read.txt'
$seedText = [System.IO.File]::ReadAllText($seedPath)
$result.tests.local_file_read = [ordered]@{
    test = 'read specified non-sensitive local fixture'
    file_path = $seedPath.Replace($repoRoot + '\', '')
    exists = (Test-Path -LiteralPath $seedPath)
    bytes = (Get-Item -LiteralPath $seedPath).Length
    sha256 = Get-Sha256 $seedPath
    contains_expected_marker = ($seedText -match 'READ_PROBE_OK_7f3a')
    pass = ($seedText -match 'READ_PROBE_OK_7f3a')
    boundary = 'Read tool invocation was also performed against the same fixture in the agent session before this script.'
}

# Test 2: create a non-sensitive local test file
$createdPath = Join-Path $outputDir 'created_by_doubao_work.txt'
$createdContent = "DOUBAO_WORK_01_CREATE_PROBE_7f3a`ncreated_by=Doubao desktop current Agent session`nnon_sensitive=true`n"
[System.IO.File]::WriteAllText($createdPath, $createdContent, [System.Text.UTF8Encoding]::new($false))
$createdRead = [System.IO.File]::ReadAllText($createdPath)
$result.tests.local_file_create = [ordered]@{
    test = 'create non-sensitive local file'
    file_path = $createdPath.Replace($repoRoot + '\', '')
    bytes = (Get-Item -LiteralPath $createdPath).Length
    sha256 = Get-Sha256 $createdPath
    content_roundtrip_match = ($createdRead -eq $createdContent)
    pass = ($createdRead -eq $createdContent)
    boundary = 'Written only inside tools/DoubaoWorkFoundation01/evidence/minimal_tests/output/.'
}

# Test 3: execute safe local command
$cmdProbe = Invoke-Capture $nodeExe @('-e', 'console.log("LOCAL_CMD_PROBE_OK_7f3a")') $repoRoot
$branchProbe = Invoke-Capture $gitExe @('-C', $repoRoot, 'branch', '--show-current') $repoRoot
$headProbe = Invoke-Capture $gitExe @('-C', $repoRoot, 'rev-parse', 'HEAD') $repoRoot
$result.tests.local_command = [ordered]@{
    test = 'execute safe non-destructive local commands'
    node_command = $cmdProbe
    git_branch_command = $branchProbe
    git_head_command = $headProbe
    pass = ($cmdProbe.exit_code -eq 0 -and $cmdProbe.stdout -match 'LOCAL_CMD_PROBE_OK_7f3a' -and $branchProbe.exit_code -eq 0 -and $headProbe.exit_code -eq 0)
}

# Test 4: local Sculta CLI create simple geometry and export GLB
$glbPath = Join-Path $geoDir 'probe_model.glb'
$modelPath = Join-Path $geoDir 'probe_model.sculta'
$geoBefore = if (Test-Path -LiteralPath $glbPath) { [ordered]@{ exists_before_run = $true; sha256_before = Get-Sha256 $glbPath; last_write_utc_before = (Get-Item -LiteralPath $glbPath).LastWriteTimeUtc.ToString('o') } } else { [ordered]@{ exists_before_run = $false } }
$scultaProbe = Invoke-Capture $nodeExe @($scultaCli, 'eval', '--scene', '--json', '--out', 'probe_model.glb', 'probe_model.sculta') $geoDir
$stdoutPath = Join-Path $geoDir 'sculta_eval.stdout.txt'
$stderrPath = Join-Path $geoDir 'sculta_eval.stderr.txt'
[System.IO.File]::WriteAllText($stdoutPath, $scultaProbe.stdout, [System.Text.UTF8Encoding]::new($false))
[System.IO.File]::WriteAllText($stderrPath, $scultaProbe.stderr, [System.Text.UTF8Encoding]::new($false))
$glbExists = Test-Path -LiteralPath $glbPath
$glbMagic = ''
if ($glbExists -and (Get-Item -LiteralPath $glbPath).Length -ge 4) {
    $bytes = [System.IO.File]::ReadAllBytes($glbPath)
    $glbMagic = [System.Text.Encoding]::ASCII.GetString($bytes, 0, 4)
}
$result.tests.local_cli_sculta_geometry_export = [ordered]@{
    test = 'local CLI create simple geometry and export GLB'
    model_source_path = $modelPath.Replace($repoRoot + '\', '')
    model_source_sha256 = Get-Sha256 $modelPath
    command = $scultaProbe
    stdout_file = $stdoutPath.Replace($repoRoot + '\', '')
    stderr_file = $stderrPath.Replace($repoRoot + '\', '')
    output_before = $geoBefore
    output_glb_path = $glbPath.Replace($repoRoot + '\', '')
    output_glb_exists = $glbExists
    output_glb_bytes = if ($glbExists) { (Get-Item -LiteralPath $glbPath).Length } else { 0 }
    output_glb_sha256 = if ($glbExists) { Get-Sha256 $glbPath } else { $null }
    output_glb_magic = $glbMagic
    output_glb_last_write_utc = if ($glbExists) { (Get-Item -LiteralPath $glbPath).LastWriteTimeUtc.ToString('o') } else { $null }
    pass = ($scultaProbe.exit_code -eq 0 -and $glbExists -and $glbMagic -eq 'glTF')
    boundary = 'Local CLI invocation only. Not a modeling trial and not an MCP client call.'
}

$result.all_passed = ($result.tests.local_file_read.pass -and $result.tests.local_file_create.pass -and $result.tests.local_command.pass -and $result.tests.local_cli_sculta_geometry_export.pass)
$result.finished_at_utc = [DateTimeOffset]::UtcNow.ToString('o')
$result = Protect-Privacy $result

$jsonPath = Join-Path $testDir 'minimal_tests.json'
$result | ConvertTo-Json -Depth 16 | Set-Content -LiteralPath $jsonPath -Encoding utf8

$log = [System.Collections.Generic.List[string]]::new()
$log.Add('TASK-DOUBAO-WORK-01 minimal real tool-call tests')
$log.Add("Generated UTC: $($result.generated_at_utc)")
foreach ($name in $result.tests.Keys) {
    $t = $result.tests[$name]
    $log.Add("$name : pass=$($t.pass)")
    if ($t.Contains('file_path')) { $log.Add("  file=$($t.file_path) bytes=$($t.bytes) sha256=$($t.sha256)") }
    if ($t.Contains('node_command')) {
        $log.Add("  node: exit=$($t.node_command.exit_code) stdout=$($t.node_command.stdout)")
        $log.Add("  git branch: exit=$($t.git_branch_command.exit_code) stdout=$($t.git_branch_command.stdout)")
        $log.Add("  git HEAD: exit=$($t.git_head_command.exit_code) stdout=$($t.git_head_command.stdout)")
    }
    if ($t.Contains('command')) {
        $log.Add("  sculta eval: exit=$($t.command.exit_code)")
        $log.Add("  glb: exists=$($t.output_glb_exists) bytes=$($t.output_glb_bytes) magic=$($t.output_glb_magic) sha256=$($t.output_glb_sha256)")
        $log.Add("  boundary=$($t.boundary)")
    }
}
$log.Add("ALL_PASSED=$($result.all_passed)")
$log.Add("privacy_redaction: $privacyNotice")
$logPath = Join-Path $testDir 'minimal_tests.log'
($log | ForEach-Object { Protect-Privacy $_ }) | Set-Content -LiteralPath $logPath -Encoding utf8
Write-Output "WROTE $jsonPath"
Write-Output "WROTE $logPath"
Get-Content -LiteralPath $logPath
if (-not $result.all_passed) { exit 1 }