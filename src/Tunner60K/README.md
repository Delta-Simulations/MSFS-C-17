# Tunner 60K for the C-17

This MSFS 2024 prototype loads the C-17's six forward pallets. The cockpit tab lives in `src/instruments/src/C17EFB`. The loader and its WASM controller live together in one separate Community package.

## Try it

1. Build the aircraft from this branch using the usual C-17 project. The tracked tablet bundle includes the Tunner tab. Run `npm run build` at the repository root to rebuild the instruments after editing them.
2. With the sim closed, copy [rr88-c17-tunner](output/Community/rr88-c17-tunner) into Community beside the aircraft. Keep only one copy of the loader.
3. Use a supplied Delta C-17 4.7.0 livery, for example USAF ED3121. Park on level pavement with 40 m free behind the tail and set the parking brake. The path is scripted and has no obstacle detection.
4. On the EFB choose **Cargo → Static Cargo**. Both stations must be empty. The loader never clears existing cargo.
5. Choose **Tunner 60K → Level ramp**. This uses the AIRDROP door position. Once ready, select **Load six pallets**. Keep the ramp level and the brake set. You can switch views or leave the tab.
6. Check for **14,000 lb forward and 0 lb aft**. The truck backs out empty and waits 15 seconds before disappearing. The full cycle takes about a minute. **Cancel** dismisses the truck and leaves any confirmed payload onboard.

Check the bridge from the side. Deck trim adjusts the next run in 2 cm steps up to 20 cm either way. The bridge is animated. Alignment comes from measured SimConnect positions, with no physical latch. The aircraft takes over the six pallet visuals together when the forward station confirms the weight. Its distant interior model can still hide them.

## Tests

From this directory, run `node tests/wasm.cjs` with Node 20 or later. The tests run the included module in a simulated host. Pass a different WASM path to test a local build. Cases include apron drift, delayed position reports, loss of alignment, payload confirmation, cancellation and the parked delay.

The optional EFB test loads the compiled tablet with simulated variables. With Playwright and Chromium installed, run `node tests/efb.cjs`. Set `CHROME_PATH` to use an existing Chrome executable.

## Rebuild the loader

Use Blender 4.5, the MSFS 2024 SDK and Python 3.12. From this directory in PowerShell, with Blender on PATH, run the following.

```powershell
foreach ($script in 'tunner_lift','cargo','lod') {
    blender --background --factory-startup --python-exit-code 1 -P "art/$script.py"
    if ($LASTEXITCODE) { throw "Failed to build $script" }
}
foreach ($level in 0,1,2) {
    blender --background --factory-startup --python-exit-code 1 -P tools/export.py -- $level
    if ($LASTEXITCODE) { throw "Failed to export LOD $level" }
}
.\tools\module.ps1
node tests/wasm.cjs PackageSources/modules/rr88_tunner.wasm
```

Pass `-SDK` to the module script if the SDK is outside `C:\MSFS 2024 SDK`. Build `Tunner.xml` with the 2024 SDK. Check the build report for errors. Run `python tools/stage.py <compiled-package-folder>` with the SDK output folder containing the loader manifest. This compares the models to the source exports, checks the pallet paths across all three detail levels, extends the animation bounds and writes the indexed package to `output/Community`. Rerun the tests on that package before installing it.
