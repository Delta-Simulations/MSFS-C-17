# Tunner 60K for the C-17

Standalone MSFS 2024 prototype 0.2.4 for the Delta C-17 4.7.0. The [controller source](src/Tunner.cpp), [WASM build script](tools/module.ps1), [host tests](tests/wasm.cjs) and [loader package](output/Community/rr88-c17-tunner) are included here.

## Loading from the cockpit

Park on level pavement with the brake set and both stations empty. Leave 40 m clear behind the ramp for one truck or 60 m for two. The route is scripted and has no obstacle detection.

On the C-17 Cargo tab, select the mode below. Choose **Empty** only if you want to clear the current load. On **Tunner 60K**, select the load, press **Level ramp**, and press **Load** once ready. Leave the brake set and the ramp level.

| Selection | Cargo mode | Tunners | FWD | AFT |
|---|---|---:|---:|---:|
| 6 pallets | Static Cargo | 1 | 14,000 lb | 0 |
| 12 pallets | Static Cargo | 2 | 14,000 lb | 14,000 lb |
| 6 ISUs | Static Cargo | 1 | 22,000 lb | 0 |
| 12 ISUs | Static Cargo | 2 | 22,000 lb | 22,000 lb |
| 22 A-22s | Airdrop Cargo | 2 | 12,000 lb | 12,000 lb |

The tandem uses one SimObject so the two roller decks stay in line as they move. The trucks approach together. The rear bridge overlaps the front conveyor while cargo crosses both decks. The bridges retract after weight confirmation. The trucks reverse together and wait 15 seconds before disappearing. **Cancel** dismisses the equipment and never removes accepted cargo. Deck trim adjusts the next lift by up to 20 cm either way.

A-22s use six visual variants. Twelve travel on the lead truck and ten on the rear. Delta shows the entire group when either station reaches its display threshold, so the controller waits to write both weights until the last bundle is in place. The two writes are separate. If either fails, check both stations on the Cargo tab. The loader never arms or initiates a drop.

## Aircraft integration

Use the EFB source and tracked tablet bundle on this branch. For a fresh bundle, run `npm run build` from the repository root. The tablet test runs with Playwright and Chromium using `node tests/efb.cjs` from this directory. Set `CHROME_PATH` to use an existing Chrome executable.

For the matching interior, run the commands below from this directory after exporting the loader models. Use an unmodified aircraft source as input. Copy the generated files to the MODEL directory in a separate C-17 build copy before compiling the aircraft with the SDK.

```powershell
python tools/cabin.py ../../PackageSources/SimObjects/Airplanes/C17/MODEL output/cabin
```

This updates cargo in both interior detail levels. Manual static loads also use six items per station. The extra ramp pair is omitted. The A-22s retain Delta's release animation, visibility controls and parachutes. At distance the A-22s replace the legacy placeholder group. The optional `--stock-airdrop` flag preserves the original airdrop visuals. Do not install raw aircraft exports into Community.

With the sim closed, place the compiled aircraft and the single complete `output/Community/rr88-c17-tunner` folder beside each other in Community.

## Build and check the loader

Test the included WASM with `node tests/wasm.cjs` using Node 20 or newer. For a rebuild, use Blender 4.5, the MSFS 2024 SDK and Python 3.12. Run these in PowerShell from this directory with Blender on PATH.

```powershell
.\tools\module.ps1
node tests/wasm.cjs PackageSources/modules/rr88_tunner.wasm
foreach ($script in 'tunner_lift','cargo','lod') {
    blender --background --factory-startup --python-exit-code 1 -P "art/$script.py"
    if ($LASTEXITCODE) { throw "Failed to build $script" }
}
foreach ($mode in 'single','tandem','airdrop') {
    foreach ($level in 0,1,2) {
        blender --background --factory-startup --python-exit-code 1 -P tools/export.py -- $level $mode
        if ($LASTEXITCODE) { throw "Failed to export $mode at LOD $level" }
    }
}
python tools/check_routes.py
```

Pass `-SDK` to the module script for a nondefault SDK folder. Compile `Tunner.xml` with the 2024 SDK. Check its error report. Preserve the existing staged package elsewhere, then use `python tools/stage.py <path-to-the-SDK-built-rr88-c17-tunner>` with a fresh output directory. Staging checks the nine optimized models and animation clips against the exports, extends the culling bounds for the cargo paths and builds the package index. Re-run the controller tests against the staged module.

The tests use a simulated host and offline tablet. Check the bridge fit, distance transitions, cargo visibility, handoff and removal in MSFS.
