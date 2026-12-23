# MH-60M pairs, Quick Add and Quick Unload

Park with the brake set and the bay empty. Finish any Tunner, FARP or
airdrop service. Under **Cargo > Vehicles**, select **2 × MH-60M DAP**
or **2 × 160th SOAR** and press **Quick Add**. The ramp may stay closed.
Choose **Quick Unload** before selecting a different pair. The stock UH-60 remains
under Static Cargo. Both quick actions also support the Abrams and mixed ground
load. Animated ground transfers remain available.

Each static helicopter has four folded main rotor blades, an extended tail pylon,
upright stabilator panels, scissored tail rotor blades,
blade supports, chocks, 12 visual chain runs and seven protective covers.
The two boom hooks pass through the existing tie-down eyes on each helicopter.
The two variants use different pylons. Both use the local H-60 empty
weight estimate of 12,511 lb per station, or 25,022 lb per pair. No
helicopter towing or crew animation is included. The geometry, weights
and tie-downs are simulator approximations.

The EFB reserves L:RR17_H60_LOAD with 1 for DAP and 2 for SOAR. The C-17
model displays a pair only after both station weights agree with that
selection. If another service changes the weights, **Keep external weights**
releases the reservation without overwriting those values.

## Detail levels

| Loaded pair | Full triangles | Distance triangles |
| --- | ---: | ---: |
| DAP | 787,710 | 100,022 |
| 160th SOAR | 742,822 | 96,274 |

These counts apply before the optional [chain and rack upgrade](../tie_downs/README.md#geometry-in-the-reference-build).
Counts include each helicopter and its own restraints once. Both interior
models keep the same 36 visibility nodes and placements. The distant
model uses a bent tube for each chain, preserves the boom hooks, tire
contacts and tail blade positions, and omits smaller cabin fittings.
The close model retains individual links. MSFS can force the highest
detail for the player aircraft, so actual frame times need in-sim testing.

## Offline build

Work from this directory on Windows with Python 3.12, NumPy, SciPy, Pillow
and Node.js 22 or later. Keep Python assertions enabled. The packer imports
the adjacent [ground vehicle source](../C17-Abrams/Rigged/GROUND.md).
Build the ground project first. Set `C17_CARGO_INPUT` to a fresh offline
directory outside MSFS and populate it with these inputs.

- Copy `../C17-Abrams/Rigged/SimCrew/ApronFix/stage/deltasimulations-c17`
  into the input directory. Use the **new 19-file ApronFix stage** including
  its `layout.json`. `ship.py` preserves the layout entries for unrelated
  files and validates the EFB, aircraft XML, both interior glTFs and both
  buffers against reference hashes, paths and sizes. Stock C-17 files or
  earlier intermediate stages cannot substitute for this stage.
- `deltasimulations-uh60` must be an authorized local copy of Delta's H-60
  with UH60M_LOD00 and UH60Mint_LOD00, their buffers, textures and DDS
  sidecars including the 160th and 160thDap variants.
- For the optional shell check, add `C17.gltf` and its buffer under
  `deltasimulations-c17/SimObjects/Airplanes/C17/model` in the input copy.
  For the optional headless UI test, add the matching C-17 `html_ui/images/EFB`
  folder under `deltasimulations-c17` in that same copy and install
  Chrome or Edge. Set `CARGO_TEST_BROWSER` for another browser
  executable that supports Playwright Chromium.

```powershell
$env:C17_CARGO_INPUT = 'D:\Offline\ApronFix'
npm ci --ignore-scripts
python -B build_ui.py
python -B native.py
python -B logic/test_quick.py
node test_hawk.cjs
node test_ui.cjs --no-images
python -B ship.py
python -B ../tests/check_stages.py
```

The final check compares both local stage manifests and the layout handoff.
Stop at the first failure. The output in `stage/` is a partial delta for
offline inspection. `changes.json` records the before and after hashes.
The build leaves MSFS untouched. Keep generated files and aircraft assets
local. A newer airframe or tablet revision requires another review of
the model indices, controller anchors and visibility expressions.

## Optional geometry checks

```powershell
python -B build_shell.py
python -B clearance.py dap soar --staged 0 --near .005
python -B clearance.py dap soar --staged 1 --near .005
python -B check_anchors.py
python -B check_tail.py
python -B check_distance.py
```

The shell builder uses the repository's landing gear decoder and writes a
local collision mesh under `shell/`. These checks cover the parked wheel
contacts, bay surfaces, closed ramp, pair separation and chain endpoints.
The distance check also verifies all four sets of attachment points
against the simplified airframes and compares the staged triangle counts.

The [Sikorsky S-70i brochure, page 10](https://pzlmielec.pl/storage/file/core_files/2024/4/3/4e73b246c25fa56306af59123417ae1a/S-70i%20Black%20Hawk.pdf#page=10)
illustrates the separate stabilator and pylon folds on a related aircraft.
The visual references also include the U.S. Army's
[blade folding exercise](https://www.dvidshub.net/video/710221/2nd-battalion-82nd-combat-aviation-brigade-blade-folding-load-out-exercise)
and [transport chain photo](https://www.dvidshub.net/image/5741003/2nd-battalion-82nd-combat-aviation-brigade-blade-folding-readiness-training).
Delta Simulations aircraft meshes, liveries and textures are external inputs.
