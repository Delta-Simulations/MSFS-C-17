param([string]$SDK='C:\MSFS SDK')
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$wasm=Join-Path $SDK 'WASM'
$lib=Join-Path $wasm 'wasi-sysroot\lib\wasm32-wasi'
if(!(Test-Path "$wasm\include\MSFS\Legacy\gauges.h") -or (Test-Path "$wasm\include\MSFS\MSFS_Vars.h")){
    throw 'Specify the MSFS 2020 SDK with -SDK.'
}
$target=Join-Path $root '..\..\PackageSources\modules\2020'
New-Item -Path $target,(Join-Path $root 'output') -ItemType Directory -Force | Out-Null
$obj=Join-Path $root 'output\Tunner2020.obj'
$compile=@('/c','/D_MSFS_WASM','/D_WINDLL','/D_MBCS','/DTUNNER_FS2020',
    '--target=wasm32-unknown-wasi','/clang:-std=c++17','/clang:-O2','/clang:-fms-extensions',
    '/clang:-Wno-ignored-attributes','/clang:-fno-stack-protector','/clang:-fvisibility=hidden',
    '/clang:-mbulk-memory','/clang:-ffunction-sections','/clang:-fdata-sections',
    '/I',"$wasm\include",'/I',"$SDK\SimConnect SDK\include",'/I',"$wasm\wasi-sysroot\include\c++\v1",
    '/I',"$wasm\wasi-sysroot\include",('/Fo'+$obj),"$root\src\Tunner.cpp")
& "$wasm\llvm\bin\clang-cl.exe" @compile
if($LASTEXITCODE){throw 'MSFS 2020 compile failed'}
$link=@('--no-entry','--export=module_init','--export=module_deinit','--export=__wasm_call_ctors',
    '--export-table','--export=malloc','--export=free','--allow-undefined',
    '--export=mallinfo','--export=mchunkit_begin','--export=mchunkit_next',
    '--export=get_pages_state','--export=mark_decommit_pages','--gc-sections','--strip-all','-O3',
    '-o',"$target\rr88_tunner.wasm",$obj,"$lib\libc++.a","$lib\libc++abi.a","$lib\libc.a","$lib\libm.a",
    "$lib\libclang_rt.builtins-wasm32.a")
& "$wasm\llvm\bin\wasm-ld.exe" @link
if($LASTEXITCODE){throw 'MSFS 2020 link failed'}
Get-FileHash "$target\rr88_tunner.wasm"
