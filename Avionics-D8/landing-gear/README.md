# C-17 wheels and gear bays

This optional build generates a visual patch against a compiled Delta Simulations C-17. The source aircraft stays unchanged. The avionics installer does not run this tool.

## What changes

- **Wheels.** The 12 main tires and two nose tires use rounded shoulders, four modeled grooves, raised lettering and tread wear. Slotted main hubs and recessed nose rims have separate hardware, valve stems and aged metal finishes. Nine pairs of stationary and spinning meshes share their geometry and retain the aircraft's pivots, visibility switches and rotation tracks.
- **Gear wells.** The nose and main wells have their own interior materials, lines, clamps, brackets, access covers and identification plates. Raised ribs and fasteners follow the existing transforms of eight doors. Their exterior paint stays on its original material.
- **Textures.** The [rubber atlas](wheels/materials/MATERIALS.md) is 4096 × 2048 pixels. Wheel hardware and the [bay atlas](bay/materials/MATERIALS.md) use 2048 × 2048 maps. The scripts generate the textures procedurally. No aircraft files, photos, fonts or tools are bundled.

The tire shape represents an inflated wheel. Under load a round mesh can still intersect the pavement with a hard edge. This patch leaves contact points, suspension and flight dynamics untouched. The bay plumbing and markings are visual interpretations.

## Build for review

Use Windows, Python 3.12, [Microsoft DirectXTex texconv](https://github.com/microsoft/DirectXTex/releases) on PATH and installed Arial Black, Arial Bold, Arial Narrow Bold and Consolas Bold fonts. The build uses CPU compression and can take several minutes. Run the following in PowerShell from this folder. Change the first path to the package folder of a **pre-wheel** aircraft copy. Select a fresh output folder outside the source and the repository.

```powershell
$source = (Resolve-Path '..\..\..\deltasimulations-c17').Path
$out = Join-Path $env:TEMP ('gear-review-' + [guid]::NewGuid().ToString('N'))
python -m pip install -r requirements.txt
python -B review.py $source $out --check-only
python -B review.py $source $out
```

The compatibility check reads the model, animation and XML data without generating output. The full build also checks the aircraft configuration and livery fallback files. Keep Python assertions enabled.

| Required input | Supported layout |
| --- | --- |
| Package root | `layout.json` and `SimObjects/Airplanes/C17/aircraft.cfg` with the corresponding livery texture directories |
| Base exterior | `SimObjects/Airplanes/C17/model/C17.gltf`, its sibling `C17.bin` and `C17.xml` with one active LOD pointing at that glTF |
| Optional additional exteriors | `MODEL.RR17_3292/C17_3292` and `MODEL.RR17_9207/C17_9207` under the same aircraft, each with glTF, BIN and XML files |
| Compiled geometry | Optimized ASOBO v4 VTX2, either 613 nodes and 50 materials or 656 nodes and 67 materials before the wheel step. All selected variants must use the same layout. |

The supported geometry includes an earlier exterior and a later build with roof and deflector changes. The tool checks selected faces and deployed transforms before processing. A different vertex order or changed door geometry requires remapping and a new review. An active exterior named `RR17Exterior.gltf` is outside the supported entry points.

On success, `patch/` contains the combined wheel and bay files and a refreshed layout. `changes.json` records SHA-256 hashes relative to the input. The other output directories hold intermediate builds. The final patch is a delta for the exact source package. Keep generated files local and separate from a live installation.

## Review evidence and remaining tests

Generation and offline checks passed on both exterior layouts with all three models. The later build reproduced the six model files and eight DDS textures byte for byte in the test environment. Timestamps in layout and texture metadata vary. The wheel checks cover 14 wheels, nine animation pairs, five gear poses and 101 spin keys. Maximum measured changes in axial extent and radius were 0.008 mm and 0.032 mm. The bay checks evaluate preserved skin triangles and animation data, winding, texture boundaries and fixed hardware vertices and triangle centers against tire cylinders at 201 gear poses. These samples cannot rule out every intersection.

The active wheels use 150,692 triangles, up from 19,072. The bays add 36,136 triangles per exterior. The tested models have one active LOD. Check exterior frame times with several aircraft in view, tire contact under load, steering and wheel rotation, then gear retraction, extension and door clearance in MSFS 2024.
