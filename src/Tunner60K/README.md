# Tunner 60K for the C-17

The C-17 project builds the loader, cockpit controls and cabin cargo into the **same aircraft package**. Use one `deltasimulations-c17` folder. When upgrading from the standalone prototype, close the simulator and move the old `rr88-c17-tunner` folder outside Community before installing the integrated aircraft. Keep the old aircraft and loader together as a backup.

## Load from the cockpit

Park on level pavement with the brake set and both stations empty. Leave 40 m clear behind the ramp for one truck. For two trucks leave 60 m behind the ramp and 10 m either side of the centerline. The route is scripted and has no obstacle detection.

Set the mode on the C-17 **Cargo** tab. Choose **Empty** only if you intend to clear the current load. On **Tunner 60K**, select the load, press **Level ramp** and press **Load** once ready. Keep the brake set and the ramp level.

| Selection | Cargo mode | Trucks | FWD | AFT |
|---|---|---:|---:|---:|
| 6 pallets | Static Cargo | 1 | 14,000 lb | 0 |
| 12 pallets | Static Cargo | 2 | 14,000 lb | 14,000 lb |
| 6 ISUs | Static Cargo | 1 | 22,000 lb | 0 |
| 12 ISUs | Static Cargo | 2 | 22,000 lb | 22,000 lb |
| 22 A-22s | Airdrop Cargo | 2 | 12,000 lb | 12,000 lb |

Both trucks start side by side. The lead turns onto the centerline and stops at the ramp. The second waits for confirmed alignment, then pulls in behind it. Each truck has its own steering, lift, bridge and position feedback. The back truck feeds across the front deck. Once the payload is confirmed, the bridges retract and the decks lower. The rear truck backs into its parking spot first. The lead follows and both wait there for 15 seconds. **Cancel** dismisses the equipment and leaves accepted cargo aboard. Deck trim adjusts the next lift by up to 20 cm in either direction.

A-22s use six visual variants. Twelve travel on the lead truck and ten on the rear. Delta shows the entire group when either station reaches its display threshold, so the controller waits to write both weights until the last bundle is in place. The two writes are separate. If either fails, check both stations on the Cargo tab. The loader never arms or initiates a drop.

## Build one aircraft

The [C-17 project](../../C-17.xml) and [package definition](../../PackageDefinitions/DeltaSimulations-c17.xml) include the [raw model exports](../../PackageSources/SimObjects/GroundVehicles), [cockpit tab](../instruments/src/C17EFB/Tunner.tsx), tablet bundle, updated [cabin](../../PackageSources/SimObjects/Airplanes/C17/MODEL) and [controller builds](../../PackageSources/modules). The existing aircraft panel WASM stays in place. The Tunner controller runs from the aircraft's own modules folder.

The checked-in project selects **MSFS 2020**. Run one command from this directory before opening the project in the matching simulator SDK. The selector updates only the controller source directory in the aircraft package definition. It also checks the vehicle groups and controller version.

```powershell
python tools/target.py 2020
```

For the native MSFS 2024 build use

```powershell
python tools/target.py 2024
```

Build `C-17.xml` from a full checkout with a clean SDK output folder for each edition. Keep only one controller at `modules/rr88_tunner.wasm` in each completed aircraft. Use the following check on each fresh build before distribution. Change the edition and folder to match the build.

```powershell
python tools/stage.py 2024 "path/to/Packages/deltasimulations-c17" --extend-bounds
```

The check compares the model hierarchy, geometry counts, animations, tablet and controller against the source. It extends the culling bounds to cover moving cargo where needed and updates the aircraft layout. Omit `--extend-bounds` for a read-only check. Use `python tools/target.py 2020` to return the project to its default target.

## Rebuild the WASM

The [C++ source](src/Tunner.cpp) drives both builds. The 2020 build uses legacy gauge variables, SimConnect Frame events and payload readback. The 2024 build uses the Vars API and the pre-physics callback. Both use actual vehicle feedback to confirm docking. Use PowerShell with the corresponding SDK installed. Pass `-SDK` to override either SDK folder.

```powershell
.\tools\module2020.ps1
node tests/wasm.cjs ../../PackageSources/modules/2020/rr88_tunner.wasm
.\tools\module.ps1
node tests/wasm.cjs ../../PackageSources/modules/2024/rr88_tunner.wasm
```

The tests use Node 20 or newer and a simulated host. Run `npm run build` from the repo root after changing the tablet. With Playwright and Chromium available, run `node tests/efb.cjs` here. Set `CHROME_PATH` for an existing Chrome executable.

## Edit the models

The 15 uncompiled glTF and BIN pairs are in the aircraft's [GroundVehicles](../../PackageSources/SimObjects/GroundVehicles) directory. Each vehicle has three detail levels. The five variants are the single loader, a lead and rear for pallet or ISU runs, and a lead and rear for A-22s. The [Blender scripts](art) generate the working scenes locally. To regenerate the exports use Blender 4.5 and Python 3.12.

```powershell
foreach ($script in 'tunner_lift','cargo','lod') {
    blender --background --factory-startup --python-exit-code 1 -P "art/$script.py"
    if ($LASTEXITCODE) { throw "Failed to build $script" }
}
foreach ($mode in 'single','lead','rear','airdrop','airdrop_rear') {
    foreach ($level in 0,1,2) {
        blender --background --factory-startup --python-exit-code 1 -P tools/export.py -- $level $mode
        if ($LASTEXITCODE) { throw "Failed to export $mode at LOD $level" }
    }
}
python tools/check_routes.py
python tests/parking.py
```

The updated cabin is already included. To regenerate it after changing cargo, run `python tools/cabin.py path/to/original-4.7.0-MODEL output/new-cabin` with an **unmodified** Delta 4.7.0 source as input. Compare the new files before replacing the model exports in the aircraft source. The static presets use six items per station, including manual loads. The A-22s retain Delta's release animation, visibility controls and parachutes.

Before release, test on level pavement in each simulator. Check visible contact at both bridges, cargo handoff, the distance transitions, the two parking maneuvers and cancellation during a partial load.
