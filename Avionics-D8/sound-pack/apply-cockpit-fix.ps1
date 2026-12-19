#requires -Version 7.0
# Default is a read-only comparison. Pass -Install with MSFS closed to apply.
# -FanSpool selects the existing Charleston exterior, sound XML and package layout.
# -Terrain selects only the four MFDs and their layouts in Delta and FlightDeck.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $Patch,
    [Parameter(Mandatory)][string] $Community,
    [switch] $Install,
    [switch] $FanSpool,
    [switch] $Terrain
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Assert-RegularPath([string] $Location) {
    $full = [IO.Path]::GetFullPath($Location)
    $part = [IO.Path]::GetPathRoot($full)
    foreach ($leaf in $full.Substring($part.Length).Split('\', [StringSplitOptions]::RemoveEmptyEntries)) {
        $part = [IO.Path]::Combine($part, $leaf)
        if ([IO.File]::GetAttributes($part) -band [IO.FileAttributes]::ReparsePoint) {
            throw "Refusing reparse point $part"
        }
    }
}

function Get-CheckedRoot([string] $Location) {
    if ($Location -notmatch '^[a-z]:[\\/]' -or $Location.Substring(2) -match '[:*?\[\]]|(^|[\\/])\.\.?([\\/]|$)') {
        throw "Expected an absolute local path, got $Location"
    }
    $root = [IO.Path]::GetFullPath($Location).TrimEnd('\')
    if ($root.Length -lt 4 -or ![IO.Directory]::Exists($root)) { throw "Missing directory $root" }
    Assert-RegularPath $root
    return $root
}

function Assert-SimClosed {
    $running = @(Get-Process | Where-Object ProcessName -Match '^(FlightSimulator(2024|2020)?|Microsoft\.Limitless)(\.exe)?$')
    if ($running.Count) { throw "MSFS is running (PID $($running.Id -join ', ')). Close it before installation." }
}

function Get-CheckedHash([string] $Location) {
    Assert-RegularPath $Location
    return (Get-FileHash -LiteralPath $Location -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Get-TargetHash([string] $Key) {
    $path = Join-Path $Community $Key
    Assert-RegularPath ([IO.Path]::GetDirectoryName($path))
    if ($Key -ceq $wave -and !(Test-Path -LiteralPath $path)) { return $null }
    return Get-CheckedHash $path
}

$Patch = Get-CheckedRoot $Patch
$Community = Get-CheckedRoot $Community
if ((Split-Path -Leaf $Community) -ne 'Community' -or $Patch -match '(^|\\)Community(2024)?(\\|$)' -or
    ($Community + '\').StartsWith($Patch + '\',[StringComparison]::OrdinalIgnoreCase)) {
    throw 'Expected Community and an independent patch directory.'
}
$delta = 'deltasimulations-c17'
$paint = 'rr17-charleston-8k'
$html = "$delta/html_ui/Pages/VCockpit/Instruments/C17"
$model = "$delta/SimObjects/Airplanes/C17/model"
$sound = "$paint/SimObjects/Airplanes/RR17_Charleston_8K/sound"
$wave = "$sound/rr17_traffic.wav"
if ($FanSpool -and $Terrain) { throw 'Choose a single patch.' }
if ($FanSpool) {
    $packages = @($paint)
    $ext = "$paint/SimObjects/Airplanes/RR17_Charleston_8K/model.RR17CH/RR17CH"
    $keys = @("$ext.bin","$ext.gltf","$ext.xml","$sound/sound.xml","$paint/layout.json")
    if ((Get-CheckedHash "$Community/$model/C17.gltf") -cne '664272c767f4821b386709065399f1e37302f6d54f57e8a7365fc59dba1e6a93' -or
        (Get-CheckedHash "$Community/$model/C17.bin") -cne 'f7c07239dc33276b9f5af9653071cc57375c53ac346804a0c270842f63df8ae1') {
        throw 'Delta exterior changed. Rebuild against that version.'
    }
} elseif ($Terrain) {
    $packages = @($delta, 'rr17-c17-flightdeck')
    $keys = @(
        foreach ($pkg in $packages) {
            foreach ($index in 1..4) { "$pkg/html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/MFD$index.js" }
        }
        foreach ($pkg in $packages) { "$pkg/layout.json" }
    )
} else {
    $packages = @($delta, $paint)
    $keys = @("$model/C17INT.xml","$model/C17int.gltf","$html/READOUT/RR17.html",
              "$html/RR17_D1/MFD1.js","$html/RR17_D1/MFD2.js","$html/RR17_D1/MFD3.js","$html/RR17_D1/MFD4.js",
              "$html/RR17_D5/core.js",$wave,"$sound/sound.xml","$delta/layout.json","$paint/layout.json")
}
$manifest = Join-Path $Patch 'changes.json'
Assert-RegularPath $manifest
$changes = Get-Content -LiteralPath $manifest -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
if ($changes.Count -ne $keys.Count -or (Compare-Object $keys @($changes.Keys) -CaseSensitive)) {
    throw "Patch must contain the exact $($keys.Count) paths for the selected repair."
}
$allBefore = $true
$allAfter = $true
foreach ($key in $keys) {
    $row = $changes[$key]
    if (!$row.Contains('before') -or $row.after -cnotmatch '^[a-f0-9]{64}$' -or
        ($key -ceq $wave -and $null -ne $row.before) -or
        ($key -cne $wave -and $row.before -cnotmatch '^[a-f0-9]{64}$')) { throw "Bad hash entry $key" }
    if ((Get-CheckedHash (Join-Path $Patch $key)) -cne $row.after) { throw "Damaged staged file $key" }
    $actual = Get-TargetHash $key
    if ($actual -cne $row.before -and $actual -cne $row.after) { throw "Unexpected installed file $key" }
    $allBefore = $allBefore -and ($actual -ceq $row.before)
    $allAfter = $allAfter -and ($actual -ceq $row.after)
}
foreach ($pkg in $packages) {
    $rows = (Get-Content -LiteralPath "$Patch/$pkg/layout.json" -Raw -Encoding utf8 | ConvertFrom-Json).content
    foreach ($key in $keys) {
        if (!$key.StartsWith("$pkg/") -or $key.EndsWith('/layout.json')) { continue }
        $found = @($rows | Where-Object { "$pkg/$($_.path)" -eq $key })
        if ($found.Count -ne 1 -or $found[0].size -ne (Get-Item -LiteralPath "$Patch/$key").Length) {
            throw "Invalid staged layout entry $key"
        }
    }
}
if ($allAfter) { Write-Output "Already installed. All $($keys.Count) hashes match. No changes."; return }
if (!$allBefore) { throw 'Mixed installation. Inspect the rollback directory before continuing.' }
Assert-SimClosed
if (!$Install) { Write-Output "Dry run OK. All $($keys.Count) source and destination checks passed. No changes."; return }

$backup = Join-Path $Patch 'rollback'
$receipt = Join-Path $Patch 'installed.json'
if ((Test-Path -LiteralPath $backup) -or (Test-Path -LiteralPath $receipt)) {
    throw 'Prior rollback or receipt exists. Review it before installing.'
}
# Copy to a temporary file on the target volume before replacing one file atomically.
function Set-CheckedFile([string] $Source, [string] $Key, [string] $Expected, [bool] $Restoring) {
    $dest = Join-Path $Community $Key
    $temp = "$dest.$([guid]::NewGuid().ToString('N')).tmp"
    Assert-RegularPath $Source
    Assert-RegularPath ([IO.Path]::GetDirectoryName($dest))
    $stream = [IO.File]::Open($temp, 'CreateNew', 'Write', 'None')
    try {
        try {
            $inputStream = [IO.File]::OpenRead($Source)
            try { $inputStream.CopyTo($stream) } finally { $inputStream.Dispose() }
        } finally { $stream.Dispose() }
        if ((Get-CheckedHash $temp) -cne $Expected) { throw "Temporary copy failed $Key" }
        $required = if ($Restoring) { $changes[$Key].after } else { $changes[$Key].before }
        if ((Get-TargetHash $Key) -cne $required) { throw "Target changed $Key" }
        if (!$Restoring) { Assert-SimClosed }
        [IO.File]::Move($temp,$dest,($null -ne $required))
    } finally {
        if ([IO.File]::Exists($temp)) { Assert-RegularPath $temp; [IO.File]::Delete($temp) }
    }
}
$null = New-Item -ItemType Directory -Path $backup
foreach ($key in $keys) {
    if ($key -ceq $wave) { continue }
    $save = Join-Path $backup $key
    $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($save))
    Assert-RegularPath ([IO.Path]::GetDirectoryName($save))
    $original = Join-Path $Community $key
    Assert-RegularPath $original
    [IO.File]::Copy($original,$save,$false)
    if ((Get-CheckedHash $save) -cne $changes[$key].before) { throw "Backup check failed $key" }
}
$touched = [Collections.Generic.List[string]]::new()
try {
    foreach ($key in $keys) {
        Set-CheckedFile (Join-Path $Patch $key) $key $changes[$key].after $false
        $touched.Add($key)
    }
    foreach ($key in $keys) {
        if ((Get-TargetHash $key) -cne $changes[$key].after) { throw "Final verification failed $key" }
    }
    Assert-SimClosed
    $record = [ordered]@{installedUtc=[DateTime]::UtcNow.ToString('o'); community=$Community; backup=$backup; files=$changes}
    $record | ConvertTo-Json -Depth 5 | Out-File -LiteralPath $receipt -NoClobber -Encoding utf8NoBOM
} catch {
    $reason = $_.Exception.Message
    $failures = @()
    for ($i=$touched.Count-1; $i -ge 0; $i--) {
        $key = $touched[$i]
        try {
            if ($key -ceq $wave) {
                if ((Get-TargetHash $key) -cne $changes[$key].after) { throw "WAV changed $key" }
                [IO.File]::Delete((Join-Path $Community $key))
            } else {
                Set-CheckedFile (Join-Path $backup $key) $key $changes[$key].before $true
            }
        } catch { $failures += $_.Exception.Message }
    }
    foreach ($key in $keys) {
        try {
            if ((Get-TargetHash $key) -cne $changes[$key].before) { throw "Restore failed $key" }
        } catch { $failures += $_.Exception.Message }
    }
    if ($failures.Count) { throw "Install failed ($reason). Check $backup. $($failures -join ' | ')" }
    throw "Install failed ($reason). Original files restored and verified."
}
Write-Output "Installed and verified all $($keys.Count) files. Receipt $receipt"
