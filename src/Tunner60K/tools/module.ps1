param([string]$SDK='C:\MSFS 2024 SDK')
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$wasm=Join-Path $SDK 'WASM'
if(!(Test-Path "$wasm\include\MSFS\MSFS_Vars.h") -or !(Test-Path "$wasm\WasmVersions\MSFS_WasmVersions.a")){
    throw 'Specify the MSFS 2024 SDK with -SDK.'
}
$target=Join-Path $root '..\..\PackageSources\modules\2024'
New-Item -Path $target,(Join-Path $root 'output') -ItemType Directory -Force | Out-Null
$obj=Join-Path $root 'output\Tunner.obj'
& "$wasm\llvm\bin\clang-cl.exe" '--target=wasm32-wasi' '/clang:-std=c++17' '/clang:-fms-extensions' '/clang:-fno-stack-protector' '/clang:-O2' '/c' '/I' "$wasm\include" '/I' "$SDK\SimConnect SDK\include" '/I' "$wasm\wasi-sysroot\include\c++\v1" '/I' "$wasm\wasi-sysroot\include" ('/Fo'+$obj) "$root\src\Tunner.cpp"
if($LASTEXITCODE){throw 'Tunner compilation failed'}
$lib="$wasm\wasi-sysroot\lib\wasm32-wasi"
& "$wasm\llvm\bin\wasm-ld.exe" '--no-entry' '--strip-all' '--export=module_init' '--export=module_pre_sim_physics_update' '--export=module_deinit' '--export=GetSimConnectVersion' '--export=GetExtensionVersionBuffer' '--export=GetExtensionVersion' '--export-table' '--export=malloc' '--export=free' '--allow-undefined' -o "$target\rr88_tunner.wasm" $obj "$wasm\WasmVersions\MSFS_WasmVersions.a" "$lib\libc++.a" "$lib\libc++abi.a" "$lib\libc.a" "$lib\libm.a" "$lib\libclang_rt.builtins-wasm32.a"
if($LASTEXITCODE){throw 'Tunner link failed'}
Get-FileHash "$target\rr88_tunner.wasm"
