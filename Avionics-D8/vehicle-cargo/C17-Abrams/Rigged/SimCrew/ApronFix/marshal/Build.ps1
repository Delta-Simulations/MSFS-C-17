#requires -Version 7
param([string]$Sdk='C:\MSFS 2024 SDK')
$ErrorActionPreference='Stop'
$w = "$Sdk\WASM"
$lib = "$w/wasi-sysroot/lib/wasm32-wasi"
# Keep compiler temporaries local. No simulator, Community path or packaging required.
$wasTemp=$env:TEMP
$wasTmp=$env:TMP
try {
    $env:TEMP=$PSScriptRoot
    $env:TMP=$PSScriptRoot
    & "$w/llvm/bin/clang-cl.exe" --driver-mode=g++ --target=wasm32-wasi "--sysroot=$w/wasi-sysroot" -fms-extensions -D_MSFS_WASM -D_WIN32 -D_MBCS -D_WINDLL -I "$w/include" -I "$Sdk/SimConnect SDK/include" -fno-exceptions -fno-stack-protector -std=c++17 -O2 -c "$PSScriptRoot/marshal.cpp" -o "$PSScriptRoot/marshal.o"
    if ($LASTEXITCODE) {throw 'C++ compilation failed'}
    & "$w/llvm/bin/wasm-ld.exe" --no-entry --allow-undefined --export=module_init --export=module_pre_sim_physics_update --export=module_deinit --export-table --export=malloc --export=free --export=GetSimConnectVersion --export=GetExtensionVersionBuffer --export=GetExtensionVersion --export=__wasm_call_ctors -L "$lib" "$PSScriptRoot/marshal.o" "$w/WasmVersions/MSFS_WasmVersions.a" -lc -lm "$lib/libclang_rt.builtins-wasm32.a" -o "$PSScriptRoot/rr17_marshaller.wasm"
    if ($LASTEXITCODE) {throw 'WASM link failed'}
    Get-FileHash "$PSScriptRoot/rr17_marshaller.wasm" | Format-List
} finally {
    $env:TMP=$wasTmp
    $env:TEMP=$wasTemp
}
