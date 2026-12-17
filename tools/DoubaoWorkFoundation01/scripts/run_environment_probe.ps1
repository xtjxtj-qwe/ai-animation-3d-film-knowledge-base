# TASK-DOUBAO-WORK-01 local environment probe.
# Read-only collection of OS, tool versions, paths, and Three.js importability.
# Does NOT install, upgrade, or modify any existing tool.

$ErrorActionPreference = 'Stop'
$taskDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$repoRoot = (Resolve-Path (Join-Path $taskDir '..\..')).Path
$outDir = Join-Path $taskDir 'evidence\environment'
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
    param(
        [Parameter(Mandatory)][string]$FilePath,
        [string[]]$Arguments = @(),
        [string]$WorkingDirectory = $repoRoot
    )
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
        return [ordered]@{
            command = (@($FilePath) + $Arguments) -join ' '
            exit_code = $p.ExitCode
            stdout = $stdout.Trim()
            stderr = $stderr.Trim()
            ok = ($p.ExitCode -eq 0)
        }
    } catch {
        return [ordered]@{
            command = (@($FilePath) + $Arguments) -join ' '
            exit_code = -1
            stdout = ''
            stderr = $_.Exception.Message
            ok = $false
        }
    }
}

function Resolve-CommandPath([string]$Name) {
    $c = Get-Command $Name -ErrorAction SilentlyContinue
    if ($null -eq $c) { return $null }
    return $c.Source
}

$startedUtc = [DateTimeOffset]::UtcNow
$os = Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture
$result = [ordered]@{
    probe_id = 'doubao_work_01_environment_probe'
    privacy_redaction = $privacyNotice
    generated_at_utc = $startedUtc.ToString('o')
    generated_at_local = $startedUtc.ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss zzz')
    repository_root = $repoRoot
    windows = [ordered]@{
        caption = $os.Caption
        version = $os.Version
        build_number = $os.BuildNumber
        architecture = $os.OSArchitecture
        dotnet_version_string = [System.Environment]::OSVersion.VersionString
        powershell_version = $PSVersionTable.PSVersion.ToString()
        powershell_edition = $PSVersionTable.PSEdition
    }
    commands_on_path = [ordered]@{}
    tool_versions = [ordered]@{}
    paths = [ordered]@{}
    three = [ordered]@{}
    npm_global = $null
    npm_official_cli_view = $null
}

foreach ($name in @('node', 'npm', 'npx', 'git', 'blender', 'sculta', 'sculta-mcp', 'doubao', 'codebuddy', 'cbc')) {
    $script:resolved = Resolve-CommandPath $name
    $result.commands_on_path[$name] = if ($script:resolved) { $script:resolved } else { 'NOT_FOUND' }
}

$nodeExe = Resolve-CommandPath 'node'
$npmExe = Resolve-CommandPath 'npm.cmd'
if (-not $npmExe) { $npmExe = Resolve-CommandPath 'npm' }
$npxExe = Resolve-CommandPath 'npx.cmd'
if (-not $npxExe) { $npxExe = Resolve-CommandPath 'npx' }
$gitExe = Resolve-CommandPath 'git'

if ($nodeExe) {
    $result.tool_versions.node = Invoke-Capture $nodeExe @('--version')
    $result.tool_versions.node_platform_arch = Invoke-Capture $nodeExe @('-p', 'process.platform + "-" + process.arch')
}
if ($npmExe) { $result.tool_versions.npm = Invoke-Capture $npmExe @('--version') }
if ($npxExe) { $result.tool_versions.npx = Invoke-Capture $npxExe @('--version') }
if ($gitExe) { $result.tool_versions.git = Invoke-Capture $gitExe @('--version') }

$scultaCli = Join-Path $repoRoot 'tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs'
$scultaMcp = Join-Path $repoRoot 'tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta-mcp.mjs'
$scultaPkg = Join-Path $repoRoot 'tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\package.json'
$blenderExe = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
$threeDir = Join-Path $repoRoot 'tools\ScultaFoundation01\.sculta-env\node_modules\three'
$threePkg = Join-Path $threeDir 'package.json'
$threeModule = Join-Path $threeDir 'build\three.module.js'
$gltfLoader = Join-Path $threeDir 'examples\jsm\loaders\GLTFLoader.js'

foreach ($p in @($scultaCli, $scultaMcp, $scultaPkg, $blenderExe, $threeDir, $threePkg, $threeModule, $gltfLoader)) {
    $key = $p.Replace($repoRoot + '\', '').Replace(':\\', ':\\')
    $result.paths[$key] = [ordered]@{ exists = (Test-Path -LiteralPath $p); path = $p }
}

if (Test-Path -LiteralPath $scultaPkg) {
    $pkg = Get-Content -Raw -LiteralPath $scultaPkg | ConvertFrom-Json
    $result.tool_versions.sculta_package = [ordered]@{
        name = $pkg.name; version = $pkg.version; package_json = $scultaPkg
    }
}
if ($nodeExe -and (Test-Path -LiteralPath $scultaCli)) {
    $result.tool_versions.sculta_cli = Invoke-Capture $nodeExe @($scultaCli, '--version')
    $result.tool_versions.sculta_cli_help = Invoke-Capture $nodeExe @($scultaCli, '--help')
}
if (Test-Path -LiteralPath $blenderExe) {
    $result.tool_versions.blender = Invoke-Capture $blenderExe @('--version')
}
if ($nodeExe) {
    $result.npm_global = Invoke-Capture $npmExe @('ls', '-g', '--depth=0')
    $view = Invoke-Capture $npmExe @('view', '@bytedance/doubao-cli', 'version', 'bin', 'dist.unpackedSize', '--json')
    $result.npm_official_cli_view = $view
}

if (Test-Path -LiteralPath $threePkg) {
    $tp = Get-Content -Raw -LiteralPath $threePkg | ConvertFrom-Json
    $result.three.package_name = $tp.name
    $result.three.package_version = $tp.version
}
$result.three.import_check = Invoke-Capture $nodeExe @('-e', "import('file:///' + process.argv[1].replace(/\\/g,'/')).then(m=>console.log('THREE_REVISION='+m.REVISION)).catch(e=>{console.error(e.message);process.exit(1)})", $threeModule)
$result.three.gltfloader_path_exists = Test-Path -LiteralPath $gltfLoader

$result.finished_at_utc = [DateTimeOffset]::UtcNow.ToString('o')
$result = Protect-Privacy $result
$jsonPath = Join-Path $outDir 'environment_probe.json'
$result | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $jsonPath -Encoding utf8

# Human-readable log without tool help text (kept in JSON).
$lines = [System.Collections.Generic.List[string]]::new()
$lines.Add("TASK-DOUBAO-WORK-01 environment probe")
$lines.Add("Generated UTC: $($result.generated_at_utc)")
$lines.Add("OS: $($os.Caption) | version=$($os.Version) | build=$($os.BuildNumber) | arch=$($os.OSArchitecture)")
$lines.Add("PowerShell: $($PSVersionTable.PSVersion) ($($PSVersionTable.PSEdition))")
$lines.Add("Path resolution:")
foreach ($k in $result.commands_on_path.Keys) { $lines.Add("  $k = $($result.commands_on_path[$k])") }
$lines.Add("Version checks:")
foreach ($k in $result.tool_versions.Keys) {
    $v = $result.tool_versions[$k]
    $summary = if ($v.Contains('stdout') -and $v.stdout) { $v.stdout -replace '\r?\n', ' | ' } elseif ($v.Contains('version')) { "$($v.name) $($v.version)" } else { ($v | ConvertTo-Json -Compress) }
    if ($summary.Length -gt 200) { $summary = $summary.Substring(0, 200) + '...' }
    $lines.Add("  $k : exit=$($v.exit_code) : $summary")
}
$lines.Add("Path checks:")
foreach ($k in $result.paths.Keys) { $lines.Add("  exists=$($result.paths[$k].exists) : $k") }
$lines.Add("Three.js: package=$($result.three.package_name) $($result.three.package_version) | import_exit=$($result.three.import_check.exit_code) | $($result.three.import_check.stdout) | GLTFLoader_exists=$($result.three.gltfloader_path_exists)")
$lines.Add("npm global top-level: exit=$($result.npm_global.exit_code)")
$lines.Add("npm view @bytedance/doubao-cli: exit=$($result.npm_official_cli_view.exit_code) : $($result.npm_official_cli_view.stdout -replace '\r?\n', ' ')")
$lines.Add("privacy_redaction: $privacyNotice")
$logPath = Join-Path $outDir 'environment_probe.log'
($lines | ForEach-Object { Protect-Privacy $_ }) | Set-Content -LiteralPath $logPath -Encoding utf8

Write-Output "WROTE $jsonPath"
Write-Output "WROTE $logPath"
Get-Content -LiteralPath $logPath