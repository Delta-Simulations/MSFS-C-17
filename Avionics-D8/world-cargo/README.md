# C-17 cargo visuals for MSFS 2024 · 1.0.17

The D8 aircraft owns the ramp, cockpit release controls, mission data and payload accounting. An optional WASM module handles the crates and parachutes after they leave the ramp. The module reads `RR17_AD_RUNNING`, `RR17_AD_FRAME` and `RR17_AD_DEBITED`. Its visibility flags let the aircraft hide each native pallet when the corresponding independent object takes over. The aircraft and cargo packages must use matching release timing and visibility logic.

## Changes to review

- **Ramp handoff.** Eleven pairs exit 0.375 seconds apart. The first pair leaves at one second and the last at 4.75 seconds. Packed loads begin at their corresponding animated pallet centers. They blend out the remaining position and speed corrections over 0.65 seconds. Hidden preloads reduce the risk of duplicate visible crates.
- **Deployment.** The packed model carries a strapped bag. Lines extend before a black, roughly 9.7 m canopy inflates. Opening starts 1.85 to 2.01 seconds after each exit and takes 2.10 seconds. All three airborne detail levels have a fully open default pose, so a skipped animation evaluation can still show the parachute. If the opening state stays stale or unconfirmed, the module can try one hidden replacement above 25 m. It keeps the old load visible while checking the replacement.
- **Descent.** Direct world position updates continue through the last 96 m. The previous build could hold the load in place between slower animation updates. The sink rate stays at 8 m/s. The module can switch to SimConnect position packets after a rejected write or sustained stalled readback.
- **Landing.** A separate terrain probe tracks the surface. The crate stops at contact, the canopy folds to one side over 1.90 seconds and the ground model takes over. Removal recovery and pause handling cover repeated drops, turns away from the site and camera changes within the simulator's visibility limits.

These timings describe the simulator effect.

## Rebuild from source

Use Windows, PowerShell 7, the Microsoft Flight Simulator 2024 SDK with its WASM and SimConnect components, Python 3.10 or newer with NumPy, and Node.js 22 or newer. From `Avionics-D8/world-cargo` run

```powershell
.\Build.ps1 -Sdk 'C:\MSFS 2024 SDK' -Python python
node tests/run.cjs
```

The build compiles `cargo.cpp` and generates nine meshes from the Python source in `assets/`. It combines the results with the configuration templates in `package/` and writes a 33-file package under `build/rr17-world-cargo/`. The build and tests leave the simulator installation untouched. The SDK's edit-and-continue metadata and the layout file timestamps can vary on each build.

The offline tests use `../tests/gauge-rpn.cjs`, the matching `../overlay/SimObjects/Airplanes/C17/model/C17INT.xml` and `../overlay/SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-AIRDROP.xml`. Set `D8_ROOT` to the matching Avionics-D8 folder if testing from a separate checkout. The aircraft build uses `bind.cjs` and `stage-native103.cjs` for the native visibility handoff.

Optional read-only test inputs

| Environment variable | Expected directory | Additional checks |
| --- | --- | --- |
| `RR17_REFERENCE` | Parent of a previous `rr17-world-cargo` 1.0.15 folder | Compare timing, positions and skipped frames with the earlier compiled module. |
| `RR17_TEST_PACKAGES` | Parent of a D8-equipped `deltasimulations-c17` with both cockpit detail levels and their buffers | Compare the final visible native motion against all 22 new loads. |

## Evidence and remaining checks

The mock host runs the compiled module. In the 60 fps replay with a 15 Hz animation clock, the earlier build held 75% of sampled frames between 80 and 10 m above ground. This build held zero in the same interval. The largest step decreased from 0.538 to 0.135 m. All 22 loads reached the same touchdown frames. The handoff test measured a maximum center difference under 0.5 mm on both native detail levels. These measurements describe a controlled replay. MSFS can still throttle or cull distant objects independently.

For simulator review, check the ramp from behind and from the side. After release, turn away and look back from a distant camera. Watch the canopies open, the loads descend through the last 100 m and the fabric settle. Verify that the grounded loads stay at the drop site. Repeat with Active Pause, full pause and a second release. Watch for a duplicate crate, a missing canopy or a jump across a detail transition.
