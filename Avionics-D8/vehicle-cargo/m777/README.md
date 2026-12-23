# Six M777A2s in the C-17

This optional MSFS 2024 preset adds a fifth choice under **Cargo → Vehicles**. Park with the brake set, clear the bay and choose **6 × M777A2 → Quick Add**. The ramp can remain closed. **Quick Unload** removes all six and returns the 24 tensioners to their wall racks. The preset is static, with no crew or driving sequence.

![Ramp view of three pairs of M777A2s in the aircraft](../docs/m777-ramp.jpg)

| Bay cutaway | Tablet with the load confirmed |
| --- | --- |
| ![Three rows of two with barrels toward the ramp](../docs/m777-cutaway.jpg) | ![Six numbered silhouettes and Quick Unload](../docs/ui-m777-loaded.png) |

The offline renders show the packaged meshes. The cutaway hides the roof and upper walls. The tablet screenshot uses simulated aircraft data.

## How it works

The controller reserves `L:RR17_H60_LOAD` value 3. Values 1 and 2 still select the two MH-60M pairs. The M777A2 models and the empty rack state appear together once both stations report 30,000 lb each and the ground vehicle transfer is inactive. If another service edits the payload, **Keep external weights** releases the reservation while preserving that service's values.

The conversion lowers the wheels, folds the legs and scales the source mesh by 0.728 to fit the modeled bay. The six instances share one body mesh and one timber assembly per detail level. Each has its own four visual chains. The close model uses individual links. The distant model simplifies the chain runs and keeps their endpoints, wheel contacts and cradle.

![Wooden cradle, wheel pads, tensioner and chain detail](../docs/m777-detail.jpg)

| Visible geometry for all six | Close triangles | Distant triangles |
| --- | ---: | ---: |
| Six bodies and wheels | 155,238 | 53,550 |
| Six cradles and twelve wheel pads | 15,096 | 1,368 |
| 24 chains and fittings | 105,100 | 4,224 |
| **Total** | **275,434** | **59,142** |

These counts exclude the C-17 and existing racks. The reference installation grew by 19.48 MiB. The size, pose, tie-downs and 60,000 lb total are approximations for the simulator. They provide no real aircraft loading guidance.

## Local inputs and credit

The source model is [M777 Howitzer – US Army (WARNO mod)](https://sketchfab.com/3d-models/m777-howitzer-us-army-warno-mod-bbbca9aa70a94a6a847dcb78e324ceee) by [rran81](https://sketchfab.com/rran81), listed under [Sketchfab Free Standard](https://sketchfab.com/licenses). Obtain the original download under your own license. The conversion checks the SHA-256 of `source/US_M777.glb` because the source node and mesh indices matter. Keep the original asset, textures and generated package files outside Git.

Use a separate offline input folder for this step. The builder reads these files relative to `C17_CARGO_INPUT`.

- `US_M777.glb` from the original archive.
- `baseline/deltasimulations-c17/` with the six outputs of the [restraint stage](../tie_downs/README.md#build-and-verify-offline). Copy that stage's `layout.json`, both interior glTFs, their two buffers and `C17INT.xml` with the original folder structure.
- `baseline/deltasimulations-c17/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html` from the [four-preset helicopter stage](../C17-Black-Hawks/HAWKS.md#offline-build). The restraint stage leaves this file unchanged.

## Build and verify

From this directory, use Windows, Python 3.12 with NumPy, SciPy and Pillow, Node.js 22 or later and DirectXTex `texconv` on PATH. The reference build used NumPy 2.5.4, SciPy 1.18.1 and Pillow 13.0.0. Use the adjacent helicopter project's pinned meshoptimizer and Playwright dependencies. Keep Python assertions enabled.

```powershell
$env:C17_CARGO_INPUT = 'D:\C17\m777-input'
$review = 'D:\C17\m777-review'
npm ci --prefix ../C17-Black-Hawks --ignore-scripts
$env:NODE_PATH = (Resolve-Path '../C17-Black-Hawks/node_modules').Path
python -B kit.py --textures
python -B stage.py $review
python -B verify.py $review
python -B timber_test.py
python -B lash_test_topology.py
python -B ../tie_downs/check_motion.py (Join-Path $review 'stage/deltasimulations-c17/SimObjects/Airplanes/C17/model')
```

The texture step writes `tex` and `dds` beneath the input folder. The next step requires a fresh output folder outside the repository and input tree. It writes 19 incremental files under `stage` plus `changes.json` and `geometry.json`. These files depend on the preceding aircraft stages. The scripts leave the live simulator installation alone.

The checks cover the layout, the original binary data and animations, visibility, rack transitions, texture formats, mesh connectivity and contact with the supports. For the cabin and closed-ramp check, use the helicopter stage's [shell cache](../C17-Black-Hawks/HAWKS.md#offline-build) in `../C17-Black-Hawks/shell` or set `C17_CARGO_PREVIEW` to a folder with the matching `aircraft.json` and `aircraft.npz`.

```powershell
python -B lash_test.py $review
```

For a controller-only check without a simulator or model files, run `python -B ../tests/run.py`. For the optional browser test, copy the C-17's `html_ui/images/EFB` directory to `$env:C17_CARGO_INPUT/deltasimulations-c17/html_ui/images/EFB`. Use Chrome or Edge, or set `CARGO_TEST_BROWSER` to a compatible Chromium executable.

```powershell
$page = Join-Path $review 'stage/deltasimulations-c17/html_ui/Pages/VCockpit/Instruments/C17/C17EFB/template.html'
node ../C17-Black-Hawks/test_ui.cjs $page --m777 --no-images
```

In MSFS, check the ramp open and closed, switch back to a helicopter pair after unloading, and inspect the empty racks and the refilled racks. Compare frame times with the bay empty and full. The simulator can force full detail on the player aircraft.
