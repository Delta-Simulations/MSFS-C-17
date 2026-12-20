#requires -Version 7.0
param([string] $Sdk='C:\MSFS 2024 SDK', [string] $Python='python')
$ErrorActionPreference='Stop'
$w = Join-Path $Sdk WASM
$lib = "$w/wasi-sysroot/lib/wasm32-wasi"
$build = [IO.Path]::GetFullPath("$PSScriptRoot/build")
New-Item -ItemType Directory -Force $build | Out-Null
& "$w/llvm/bin/clang-cl.exe" --driver-mode=g++ --target=wasm32-wasi "--sysroot=$w/wasi-sysroot" -fms-extensions -D_MSFS_WASM -D_WIN32 -D_MBCS -D_WINDLL -I "$w/include" -I "$Sdk/SimConnect SDK/include" -fno-exceptions -fno-stack-protector -std=c++17 -O2 -c "$PSScriptRoot/cargo.cpp" -o "$build/cargo.o"
if ($LASTEXITCODE) {throw 'C++ compilation failed'}
& "$w/llvm/bin/wasm-ld.exe" --no-entry --allow-undefined --export=module_init --export=module_pre_sim_physics_update --export=module_deinit --export-table --export=malloc --export=free --export=GetSimConnectVersion --export=GetExtensionVersionBuffer --export=GetExtensionVersion --export=__wasm_call_ctors -L "$lib" "$build/cargo.o" "$w/WasmVersions/MSFS_WasmVersions.a" -lc -lm "$lib/libclang_rt.builtins-wasm32.a" -o "$build/rr17_cargo.wasm"
if ($LASTEXITCODE) {throw 'WASM link failed'}
Get-FileHash "$build/rr17_cargo.wasm" | Select-Object -ExpandProperty Hash

# Generate a separate package under build/. The repository contains no aircraft
# data, prebuilt cargo meshes, SDK binaries, compiled module or installer here.
$dest=Join-Path $build 'rr17-world-cargo'
New-Item -ItemType Directory -Force -Path "$dest/modules" | Out-Null
Copy-Item -LiteralPath "$build/rr17_cargo.wasm" -Destination "$dest/modules" -Force
foreach ($file in Get-ChildItem -LiteralPath "$PSScriptRoot/package" -File -Recurse) {
    $relative=[IO.Path]::GetRelativePath("$PSScriptRoot/package",$file.FullName)
    $target=Join-Path $dest $relative
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
    Copy-Item -LiteralPath $file.FullName -Destination $target -Force
}
& $Python -B "$PSScriptRoot/assets/generate.py" $dest
if ($LASTEXITCODE) { throw 'Cargo mesh generation failed' }
$content=@(
    foreach ($file in Get-ChildItem -LiteralPath $dest -File -Recurse | Sort-Object FullName) {
        $key=[IO.Path]::GetRelativePath($dest,$file.FullName).Replace('\','/')
        if ($key -in @('manifest.json','layout.json')) { continue }
        if ($key -notmatch '^(SimObjects/[a-zA-Z0-9_/]+\.(cfg|xml|bin|gltf)|UpdateFrequencyPresets/RR17_Cargo\.xml|modules/rr17_cargo\.wasm)$') {
            throw "Unexpected file in build. Use a clean output directory. $key"
        }
        [ordered]@{path=$key;size=$file.Length;date=$file.LastWriteTimeUtc.ToFileTimeUtc()}
    }
)
if ($content.Count -ne 32) { throw "Expected 32 layout entries, found $($content.Count)" }
@{content=$content} | ConvertTo-Json -Depth 4 -Compress | Set-Content -LiteralPath "$dest/layout.json" -Encoding utf8NoBOM
Write-Output "Built $dest"
