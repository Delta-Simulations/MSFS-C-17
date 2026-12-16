#requires -Version 7.0
# Both inputs must be absolute local paths. Validation is read-only unless -Install is supplied.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$QA,
    [Parameter(Mandatory)][string]$Community,
    [switch]$Install
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$livery = 'rr17-charleston-8k'
$deck = 'rr17-c17-flightdeck'
$names = @($livery, $deck)
$versions32 = @{ $livery = '1.2.2'; $deck = '0.2.1' }
$versions33 = @{ $livery = '1.2.3'; $deck = '0.3.0' }
$deltaFiles = @('SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-SOUNDS.XML',
                'SimObjects/Airplanes/C17/Sound/sound.xml') +
              @(1..4 | ForEach-Object { "html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD$_.js" })

function Assert-PlainPath([string]$Path) {
    # Inspect each existing component, including hidden directories, before descending.
    $full = [IO.Path]::GetFullPath($Path)
    $current = [IO.Path]::GetPathRoot($full)
    foreach ($part in $full.Substring($current.Length).Split('\', [StringSplitOptions]::RemoveEmptyEntries)) {
        $current = [IO.Path]::Combine($current, $part)
        if ([IO.File]::GetAttributes($current) -band [IO.FileAttributes]::ReparsePoint) {
            throw "Refusing reparse point: $current"
        }
    }
}

function Get-InputRoot([string]$Path) {
    if ($Path -notmatch '^[a-z]:[\\/]' -or $Path.Substring(2) -match '[\[\]*?:]|(^|[\\/])\.{1,2}([\\/]|$)') {
        throw "Expected a resolved local drive path: $Path"
    }
    $full = [IO.Path]::GetFullPath($Path).TrimEnd('\')
    if ($full.Length -lt 4 -or ![IO.Directory]::Exists($full)) { throw "Missing directory: $full" }
    Assert-PlainPath $full
    return $full
}

function Read-CheckedJson([string]$Path) {
    Assert-PlainPath $Path
    return (Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable)
}

function Assert-SimClosed {
    $running = @(Get-Process | Where-Object ProcessName -Match '^(FlightSimulator(2024|2020)?|Microsoft\.Limitless)(\.exe)?$')
    if ($running.Count) { throw "MSFS is running (PID $($running.Id -join ', ')). Close it before installation." }
}

function Read-Inventory([string]$Path) {
    $files = (Read-CheckedJson $Path).files
    $index = @{}
    foreach ($key in $files.Keys) {
        $parts = $key.Split('/')
        if ($parts.Count -lt 2 -or $parts[0] -cnotin $names -or $index.ContainsKey($key) -or
            $files[$key] -cnotmatch '^[a-f0-9]{64}$') { throw "Invalid inventory entry: $key" }
        foreach ($part in $parts) {
            if ($part -cnotmatch '^[a-zA-Z0-9_][a-zA-Z0-9_. -]*$' -or $part -match '[. ]$') {
                throw "Unsafe inventory component: $key"
            }
        }
        $index[$key] = $files[$key]
    }
    foreach ($name in $names) {
        foreach ($leaf in 'manifest.json','layout.json') {
            if (!$index.ContainsKey("$name/$leaf")) { throw "Missing inventory entry: $name/$leaf" }
        }
    }
    return $index
}

function Assert-Delta {
    $dir = Join-Path $Community 'deltasimulations-c17'
    if ((Read-CheckedJson "$dir/manifest.json").package_version -ne '4.7.0' -or $baseline.Count -ne 6) {
        throw 'Expected Delta C-17 4.7.0 and its six-file baseline.'
    }
    foreach ($key in $deltaFiles) {
        $path = Join-Path $dir $key
        Assert-PlainPath $path
        if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $baseline[$key]) {
            throw "Delta baseline mismatch: $key"
        }
    }
}

function Get-TreeFiles([string]$Dir) {
    $children = @(Get-ChildItem -LiteralPath $Dir -Force)
    if (!$children.Count) { throw "Unexpected empty directory: $Dir" }
    foreach ($item in $children) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point: $($item.FullName)" }
        if ($item.PSIsContainer) { Get-TreeFiles $item.FullName } else { $item }
    }
}

function Test-InstallTree([string]$Root, $Index, $Versions) {
    $hashes = @{}
    foreach ($name in $names) {
        $dir = Join-Path $Root $name
        Assert-PlainPath $dir
        if (![IO.Directory]::Exists($dir)) { throw "Missing package: $dir" }
        $sizes = @{}
        foreach ($item in Get-TreeFiles $dir) {
            $rel = [IO.Path]::GetRelativePath($dir, $item.FullName).Replace('\','/')
            $key = "$name/$rel"
            if (!$Index.ContainsKey($key) -or $hashes.ContainsKey($key)) { throw "Unexpected file: $key in $Root" }
            $hashes[$key] = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($hashes[$key] -cne $Index[$key]) { throw "SHA256 mismatch: $key in $Root" }
            if ($rel -notin 'layout.json','manifest.json') { $sizes[$rel] = $item.Length }
        }
        $meta = Read-CheckedJson "$dir/manifest.json"
        if ($meta.package_version -ne $Versions[$name]) { throw "Wrong version: $dir" }
        foreach ($entry in (Read-CheckedJson "$dir/layout.json").content) {
            $key = $entry.path.Replace('\','/')
            if (!$sizes.ContainsKey($key) -or $sizes[$key] -ne $entry.size) { throw "Invalid layout entry: $dir/$key" }
            $sizes.Remove($key)
        }
        if ($sizes.Count) { throw "Missing layout entries: $($sizes.Keys -join ', ')" }
    }
    if ($hashes.Count -ne $Index.Count) { throw "Incomplete package pair: $Root" }
    return $hashes
}

function Move-Package([string]$From, [string]$To, [string]$Name) {
    if ($Name -cnotin $names) { throw "Unexpected folder: $Name" }
    $source = Join-Path $From $Name
    $dest = Join-Path $To $Name
    Assert-PlainPath $source
    Assert-PlainPath $To
    # Same-volume rename. Directory.Move fails if the destination exists, even if it is empty.
    [IO.Directory]::Move($source, $dest)
}

$Community = Get-InputRoot $Community
$QA = Get-InputRoot $QA
if ((Split-Path -Leaf $Community) -ne 'Community' -or
    ($QA + '\').StartsWith($Community + '\', [StringComparison]::OrdinalIgnoreCase) -or
    ($Community + '\').StartsWith($QA + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Expected a Community directory and a separate QA directory.'
}
$old = Join-Path $QA 'charleston-v32/private'
$release = Join-Path $QA 'charleston-v33'
$stage = Join-Path $release 'private'
$receipt = Join-Path $release 'installed-v33.json'
$baseline = Read-CheckedJson "$old/baseline.json"
$before = Read-Inventory "$old/verified.json"
$after = Read-Inventory "$stage/verified.json"
$allowedDeck = @("$deck/manifest.json","$deck/layout.json") +
               @($deltaFiles | Where-Object { $_ -notlike '*/Sound/sound.xml' } | ForEach-Object { "$deck/$_" })
$actualDeck = @($after.Keys | Where-Object { $_ -like "$deck/*" })
if (Compare-Object $allowedDeck $actualDeck) { throw 'Unexpected 3.3 flightdeck inventory.' }
$sound = "$livery/SimObjects/Airplanes/RR17_Charleston_8K/sound"
if (!$after.ContainsKey("$sound/sound.xml") -or !($after.Keys -like "$sound/*.wav")) {
    throw 'Missing Charleston-local sound.xml or WAVs.'
}
Assert-Delta
$null = Test-InstallTree $stage $after $versions33
$installedVersion = (Read-CheckedJson "$Community/$deck/manifest.json").package_version
if ($installedVersion -eq $versions33[$deck]) {
    $null = Test-InstallTree $Community $after $versions33
    Write-Output 'Already installed. Both 3.3 package trees match. No changes.'
    return
}
$originalHashes = Test-InstallTree $Community $before $versions32
if (Test-Path -LiteralPath $receipt) { throw "Prior receipt exists, refusing to overwrite: $receipt" }
Assert-SimClosed
if (!$Install) {
    Write-Output "Dry run OK. Delta and all $($before.Count) installed and $($after.Count) staged files verified. No changes."
    return
}

# Stage on the Community volume. Retain the old pair and any partial staging for recovery.
$id = [guid]::NewGuid().ToString('N')
$work = Join-Path (Split-Path -Parent $Community) ".rr17-$id"
$incoming = Join-Path $work 'new'
$backup = Join-Path $work 'previous'
$pending = Join-Path $release "installed-v33-$id.tmp"
$saved = [Collections.Generic.List[string]]::new()
$placed = [Collections.Generic.List[string]]::new()
try {
    $null = New-Item -ItemType Directory -Path $work
    $null = New-Item -ItemType Directory -Path $incoming
    $null = New-Item -ItemType Directory -Path $backup
    foreach ($key in $after.Keys) {
        $src = Join-Path $stage $key
        $dst = Join-Path $incoming $key
        Assert-PlainPath $src
        $parentDir = Split-Path -Parent $dst
        $null = [IO.Directory]::CreateDirectory($parentDir)
        Assert-PlainPath $parentDir
        [IO.File]::Copy($src, $dst, $false)
    }
    $null = Test-InstallTree $incoming $after $versions33
    $null = Test-InstallTree $Community $before $versions32
    Assert-Delta
    foreach ($name in $names) {
        Assert-SimClosed
        Move-Package $Community $backup $name
        $saved.Add($name)
        Move-Package $incoming $Community $name
        $placed.Add($name)
    }
    $null = Test-InstallTree $backup $before $versions32
    $finalHashes = Test-InstallTree $Community $after $versions33
    Assert-Delta
    Assert-SimClosed
    $record = [ordered]@{
        installedUtc = [DateTime]::UtcNow.ToString('o')
        community = $Community
        backup = $backup
        versions = $versions33
        files = $finalHashes
        previousFiles = $originalHashes
        deltaBaseline = $baseline
    }
    Assert-PlainPath $release
    $record | ConvertTo-Json -Depth 5 | Out-File -LiteralPath $pending -Encoding utf8NoBOM -NoClobber
    [IO.File]::Move($pending, $receipt)
} catch {
    $reason = $_.Exception.Message
    $issues = @()
    for ($i = $saved.Count - 1; $i -ge 0; $i--) {
        $name = $saved[$i]
        try {
            if ($placed.Contains($name)) { Move-Package $Community $incoming $name }
            Move-Package $backup $Community $name
        } catch { $issues += $_.Exception.Message }
    }
    try { $null = Test-InstallTree $Community $before $versions32 } catch { $issues += $_.Exception.Message }
    if ($issues.Count) { throw "Install failed: $reason. Recovery needed in $work. $($issues -join ' | ')" }
    throw "Install failed: $reason. Original pair verified. Staging location: $work"
}
Write-Output "Installed 3.3. Receipt: $receipt. Previous pair: $backup"
