# TASK-DOUBAO-WORK-01 client capability/provenance probe.
# Read-only. Does NOT install software, log in, or read credentials/config content.

$ErrorActionPreference = 'Stop'
$taskDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$repoRoot = (Resolve-Path (Join-Path $taskDir '..\..')).Path
$outDir = Join-Path $taskDir 'evidence\client'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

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

function Invoke-Capture {
    param([string]$FilePath, [string[]]$Arguments = @(), [string]$WorkingDirectory = $repoRoot)
    try {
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
        return [ordered]@{ command = (@($FilePath) + $Arguments) -join ' '; exit_code = $p.ExitCode; stdout = $stdout.Trim(); stderr = $stderr.Trim(); ok = ($p.ExitCode -eq 0) }
    } catch {
        return [ordered]@{ command = (@($FilePath) + $Arguments) -join ' '; exit_code = -1; stdout = ''; stderr = $_.Exception.Message; ok = $false }
    }
}

$startedUtc = [DateTimeOffset]::UtcNow
$result = [ordered]@{
    probe_id = 'doubao_work_01_client_probe'
    privacy_redaction = $privacyNotice
    generated_at_utc = $startedUtc.ToString('o')
    generated_at_local = $startedUtc.ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss zzz')
    note = 'Read-only metadata probe. No credentials, cookies, tokens, or private config files were read.'
    desktop_client = [ordered]@{}
    installed_program_entries = @()
    standalone_cli = [ordered]@{}
    skill_roots = [ordered]@{}
    standalone_mcp_processes = @()
}

# 1) Running Doubao client processes metadata
$procs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^Doubao$' })
$result.desktop_client.running_process_count = $procs.Count
$result.desktop_client.running_processes = @(
    $procs | Select-Object -First 3 | ForEach-Object {
        $vi = $null
        try { $vi = (Get-Item -LiteralPath $_.Path).VersionInfo } catch {}
        [ordered]@{
            process_name = $_.ProcessName
            executable_path = $_.Path
            file_version = $_.FileVersion
            product_version = $_.ProductVersion
            product_name = if ($vi) { $vi.ProductName } else { $null }
            company_name = if ($vi) { $vi.CompanyName } else { $null }
            file_description = if ($vi) { $vi.FileDescription } else { $null }
        }
    }
)
$exePath = if ($procs.Count -gt 0 -and $procs[0].Path) { $procs[0].Path } else { 'D:\Program Files\Doubao\app\Doubao.exe' }
$result.desktop_client.install_dir = Split-Path -Parent $exePath
if (Test-Path -LiteralPath $exePath) {
    $vi = (Get-Item -LiteralPath $exePath).VersionInfo
    $result.desktop_client.exe_metadata = [ordered]@{
        product_name = $vi.ProductName
        product_version = $vi.ProductVersion
        file_version = $vi.FileVersion
        company_name = $vi.CompanyName
        file_description = $vi.FileDescription
    }
}

# Observable installed artifacts only (presence is NOT treated as verified capability).
$installDir = Split-Path -Parent $exePath
$artifactNames = @('terminal_conpty', 'mcp_helper.dll', 'task-mode-resource', 'cloud-desktop', 'model', 'launcher', 'sbox', 'agent_infra.dll')
$artifacts = [ordered]@{}
foreach ($a in $artifactNames) { $artifacts[$a] = Test-Path -LiteralPath (Join-Path $installDir $a) }
$result.desktop_client.install_artifacts_present = $artifacts
$result.desktop_client.install_artifacts_note = 'Presence of binaries/resources is only structural evidence; capability claims require separate functional verification.'

# 2) Uninstall registry entries (product names/versions only)
$regPaths = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$entries = @()
foreach ($rp in $regPaths) {
    try {
        $entries += Get-ItemProperty -Path $rp -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match 'Doubao|豆包' } | ForEach-Object {
            [ordered]@{ display_name = $_.DisplayName; display_version = $_.DisplayVersion; publisher = $_.Publisher; install_location = $_.InstallLocation }
        }
    } catch {}
}
$result.installed_program_entries = $entries

# 3) Standalone official CLI availability (no install)
$cmd = Get-Command doubao -ErrorAction SilentlyContinue
$result.standalone_cli.command_on_path = if ($cmd) { $cmd.Source } else { $null }
$result.standalone_cli.invocation_probe = Invoke-Capture 'cmd.exe' @('/c', 'doubao --version')
$npmExe = (Get-Command 'npm.cmd' -ErrorAction SilentlyContinue).Source
if (-not $npmExe) { $npmExe = (Get-Command npm -ErrorAction SilentlyContinue).Source }
if ($npmExe) {
    $result.standalone_cli.npm_global_ls = Invoke-Capture $npmExe @('ls', '-g', '--depth=0')
    $result.standalone_cli.npm_view_official = Invoke-Capture $npmExe @('view', '@bytedance/doubao-cli', 'version', 'bin', 'dist.unpackedSize', '--json')
    $prefix = Invoke-Capture $npmExe @('prefix', '-g')
    $result.standalone_cli.npm_global_prefix = $prefix
    $candidateCmd = Join-Path ($prefix.stdout.Trim()) 'doubao.cmd'
    $result.standalone_cli.installed_doubao_cmd_path = $candidateCmd
    $result.standalone_cli.installed_doubao_cmd_exists = Test-Path -LiteralPath $candidateCmd
}
$result.standalone_cli.unpacked_npm_package = Invoke-Capture $npmExe @('view', '@bytedance/doubao-cli', 'version', 'bin', 'dist.unpackedSize', '--json')

# 4) Skill roots presence/names (directory names only; no file contents read)
$skillRootList = @(
    [ordered]@{ label = 'user_doubao_skills'; path = (Join-Path $env:USERPROFILE 'Doubao\skills') },
    [ordered]@{ label = 'user_agents_skills'; path = (Join-Path $env:USERPROFILE '.agents\skills') },
    [ordered]@{ label = 'workspace_builtin_skills'; path = (Join-Path $env:USERPROFILE 'AppData\Local\Doubao\User Data\Profile 2\.doubao\agent_mode\workspace\.skills') }
)
foreach ($sr in $skillRootList) {
    $names = @()
    if (Test-Path -LiteralPath $sr.path) {
        $names = @(Get-ChildItem -LiteralPath $sr.path -Directory -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name | Sort-Object)
    }
    $result.skill_roots[$sr.label] = [ordered]@{ path = $sr.path; exists = (Test-Path -LiteralPath $sr.path); directory_count = $names.Count; directory_names = $names }
}

# 5) Any standalone MCP stdio process currently running (name-based only)
$mcpProcs = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'sculta|mcp' -or ($_.CommandLine -and $_.CommandLine -match 'sculta-mcp') } | Select-Object Name, ProcessId)
$result.standalone_mcp_processes = $mcpProcs
$result.finished_at_utc = [DateTimeOffset]::UtcNow.ToString('o')
$result = Protect-Privacy $result

$jsonPath = Join-Path $outDir 'client_probe.json'
$result | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $jsonPath -Encoding utf8

$log = [System.Collections.Generic.List[string]]::new()
$log.Add('TASK-DOUBAO-WORK-01 client capability/provenance probe')
$log.Add("Generated UTC: $($result.generated_at_utc)")
$log.Add("Desktop client process count: $($procs.Count)")
$log.Add("Executable: $exePath")
if ($result.desktop_client.exe_metadata) {
    $m = $result.desktop_client.exe_metadata
    $log.Add("Client metadata: ProductName=$($m.product_name) FileVersion=$($m.file_version) Company=$($m.company_name)")
}
$log.Add('Installed artifacts (presence only): ' + (($artifacts.Keys | ForEach-Object { "$_=$($artifacts[$_])" }) -join ', '))
if ($entries.Count -eq 0) { $log.Add('Uninstall registry entries matching Doubao/豆包: none') }
else { foreach ($e in $entries) { $log.Add("Uninstall entry: $($e.display_name) | version=$($e.display_version) | publisher=$($e.publisher)") } }
$log.Add("Standalone doubao CLI on PATH: $($result.standalone_cli.command_on_path)")
$cliErr = ($result.standalone_cli.invocation_probe.stderr -replace '\r?\n', ' ')
$cliOut = ($result.standalone_cli.invocation_probe.stdout -replace '\r?\n', ' ')
$log.Add("Standalone doubao --version probe: exit=$($result.standalone_cli.invocation_probe.exit_code) stdout=$cliOut stderr=$cliErr")
if ($result.standalone_cli.npm_global_prefix) { $log.Add("npm global prefix: $($result.standalone_cli.npm_global_prefix.stdout)") }
$log.Add("Installed doubao.cmd at npm prefix: exists=$($result.standalone_cli.installed_doubao_cmd_exists) path=$($result.standalone_cli.installed_doubao_cmd_path)")
$log.Add("npm view @bytedance/doubao-cli: exit=$($result.standalone_cli.npm_view_official.exit_code) : $($result.standalone_cli.npm_view_official.stdout -replace '\r?\n',' ')")
foreach ($k in $result.skill_roots.Keys) {
    $sr = $result.skill_roots[$k]
    $log.Add("Skill root ${k}: exists=$($sr.exists) dirs=$($sr.directory_count) path=$($sr.path)")
}
$log.Add("Running standalone MCP/sculta processes: $($result.standalone_mcp_processes.Count)")
$log.Add("privacy_redaction: $privacyNotice")
$logPath = Join-Path $outDir 'client_probe.log'
($log | ForEach-Object { Protect-Privacy $_ }) | Set-Content -LiteralPath $logPath -Encoding utf8
Write-Output "WROTE $jsonPath"
Write-Output "WROTE $logPath"
Get-Content -LiteralPath $logPath