# C-17 cargo visuals for MSFS 2024 · 1.0.18

The D8 aircraft owns the ramp, cockpit release controls, mission data and payload accounting. An optional WASM module handles the crates and parachutes after they leave the ramp. The module reads `RR17_AD_RUNNING`, `RR17_AD_FRAME` and `RR17_AD_DEBITED`. Its visibility flags let the aircraft hide each native pallet when the corresponding independent object takes over. The aircraft and cargo packages must use matching release timing and visibility logic.

## Changes to review

- **Ramp handoff.** Eleven pairs exit 0.375 seconds apart. The first pair leaves at one second and the last at 4.75 seconds. Packed loads begin at their corresponding animated pallet centers. They blend out the remaining position and speed corrections over 0.65 seconds. Hidden preloads reduce the risk of duplicate visible crates.
- **Deployment.** The packed model carries a strapped bag. Lines extend before a black, roughly 9.7 m canopy inflates. Opening starts 1.85 to 2.01 seconds after each exit and takes 2.10 seconds. All three airborne detail levels have a fully open default pose, so a skipped animation evaluation can still show the parachute. If the opening state stays stale or unconfirmed, the module can try one hidden replacement above 25 m. It keeps the old load visible while checking the replacement.
- **Descent.** The module now writes the formation once in the pre-physics callback, before position sampling. Active Pause keeps its separate frame event. The original integration, 8 m/s nominal sink, pair timing, wind drift and separation remain unchanged.
- **Touchdown.** The pallet stops at the original contact point. Over 2.4 seconds the canopy leans, the lines slacken and the fabric folds to the side. The animation reports the last evaluated pose and has a second control path if the first write is ignored. The static replacement waits up to 0.45 seconds extra for a late evaluation. The folded rig remains in place while the replacement loads.
- **Distance.** All airborne and grounded detail levels use the same swept visibility bounds. Removing the unused 128 m animation offset keeps the sphere near the cargo. The distant fabric now matches the resting hem and crest. Visibility and cloth components use the RR17_Cargo update preset. The first removal can recover on the next update, with increasing delays after repeated removals.

These timings describe the simulator effect.

## Rebuild from source

Use Windows, PowerShell 7, the Microsoft Flight Simulator 2024 SDK with its WASM and SimConnect components, Python 3.10 or newer with NumPy, and Node.js 22 or newer. From `Avionics-D8/world-cargo` run

```powershell
.\Build.ps1 -Sdk 'C:\MSFS 2024 SDK' -Python python
node tests/run.cjs
```

The build compiles `cargo.cpp` and generates nine meshes from the Python source in `assets/`. It combines the results with the configuration templates in `package/` and writes a 34-file package under `build/rr17-world-cargo/`. The build and tests leave the simulator installation untouched. The SDK's edit-and-continue metadata and the layout file timestamps can vary on each build.

The offline tests use `../tests/gauge-rpn.cjs`, the matching `../overlay/SimObjects/Airplanes/C17/model/C17INT.xml` and `../overlay/SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-AIRDROP.xml`. Set `D8_ROOT` to the matching Avionics-D8 folder if testing from a separate checkout. The aircraft build uses `bind.cjs` and `stage-native103.cjs` for the native visibility handoff.

Optional read-only test inputs

| Environment variable | Expected directory | Additional checks |
| --- | --- | --- |
| `RR17_REFERENCE` | Parent of a previous `rr17-world-cargo` 1.0.17 folder | Compare timing, positions and skipped frames with the earlier compiled module. |
| `RR17_TEST_PACKAGES` | Parent of a D8-equipped `deltasimulations-c17` with both cockpit detail levels and their buffers | Compare the final visible native motion against all 22 new loads. |

## Evidence and remaining checks

The offline tests ran against the installed 1.0.17 module. At 30 and 60 Hz, all 22 touchdown frames and landing positions matched. A separate synthetic timing test alternated scene sampling before and after the late callback. At 60 Hz, the largest step in the last 80 to 10 m decreased from 0.2692 m to 0.1346 m. In the new build, none of the 11,524 sampled intervals repeated a position. This test isolates callback ordering. It cannot measure actual simulator frame pacing.

The geometry checks read the generated vertex streams and compare bounds, skirt and crest on both sides of the handoff. The landing tests include a 5 Hz animation update, rejected and ignored writes, missing feedback, pause and delayed static assignments. The native model handoff measured a maximum centre difference below 0.5 mm on both aircraft detail levels.

In a live test, compare the local counters `RR17_WORLD_FOLD_STARTS`, `RR17_WORLD_FOLD_CONFIRMED`, `RR17_WORLD_FOLD_UNCONFIRMED` and `RR17_WORLD_CULLS`. A confirmation means that the behavior evaluated the last key. A visible rendered frame still depends on MSFS. The [MSFS 2024 SDK](https://docs.flightsimulator.com/msfs2024/retail/models-and-textures/modeling/lods/lod-selection-system/) describes a hard cutoff below 0.1% projected screen size.

For simulator review, check the ramp from behind and from the side. After release, turn away and look back from a distant camera. Watch the canopies open, the loads descend through the last 100 m and the fabric settle. Verify that the grounded loads stay at the drop site. Repeat with Active Pause, full pause and a second release. Watch for a duplicate crate, a missing canopy or a jump across a detail transition.
