# C-17 landing gear and doors

This optional build generates a visual patch against a compiled Delta Simulations C-17. The source aircraft stays unchanged. The avionics installer does not run this tool.

| Previous main door position | Revised position at the same gear key |
| --- | --- |
| ![Main doors above the tires](../review/door-previous.png) | ![Main doors covering the tops of the wheels](../review/door-lowered.png) |

These studio renders use the same camera and strut compression. The revised lower edges sit about 61 cm above the studio floor at gear key 184. Ramp height varies with aircraft weight.

## What changes

- **Wheels.** The 12 main tires and two nose tires use rounded shoulders, four modeled grooves, raised lettering and tread wear. Slotted main hubs and recessed nose rims have separate hardware, valve stems and aged metal finishes. Nine pairs of stationary and spinning meshes share their geometry and retain the aircraft's pivots, visibility switches and rotation tracks.
- **Main gear.** Each truck carries its own axle fittings, shock strut hardware, hydraulic lines and clamps. The braces have paired springs. Hoses move in rigid sections with their parent parts.
- **Nose gear.** New steering cylinders, drag and torque link details, line fittings and panels follow the original gear and steering motion. The nose doors keep their original timing.
- **Doors.** All eight doors have raised reinforcement and hardware. Once the trucks clear, the outboard main doors rotate an additional 28.5° between keys 55 and 100. The two links rotate and extend to retain their attachment points. At the aft tip, the upper edge curves down another 55 mm over the last 831 mm. The fairing follows the same curve when closed. Shallow recesses in the inboard doors give the forward tire shoulders room.
- **Wells.** The main and nose bays have their own metal finishes, pipe runs, brackets, valves, access covers and identification plates. Exterior skins keep the livery material.
- **Textures.** The [rubber atlas](wheels/materials/MATERIALS.md) is 4096 × 2048 pixels. Wheel hardware and the [bay atlas](bay/materials/MATERIALS.md) use 2048 × 2048 maps. The scripts generate the textures procedurally. No aircraft files, photos, fonts or tools are bundled.

The tire shape represents an inflated wheel. Under load a round mesh can still intersect the pavement with a hard edge. This patch leaves contact points, suspension and flight dynamics untouched. The open angle, aft curve and plumbing are estimates based on photographs. See the [model views](../PROPOSAL.md#landing-gear-and-doors).

## Build for review

Use Windows, Python 3.12, [Microsoft DirectXTex texconv](https://github.com/microsoft/DirectXTex/releases) on PATH and installed Arial Black, Arial Bold, Arial Narrow Bold and Consolas Bold fonts. The build uses CPU compression and can take several minutes. Run the following in PowerShell from this folder. Change the first path to the package folder of a **pre-wheel** aircraft copy. Select a fresh output folder outside the source and the repository.

```powershell
$source = (Resolve-Path '..\..\..\deltasimulations-c17').Path
$out = Join-Path $env:TEMP ('gear-review-' + [guid]::NewGuid().ToString('N'))
python -m pip install -r requirements.txt
python -B review.py $source $out --check-only
python -B review.py $source $out
```

The compatibility check verifies the door faces, gear meshes, pivots, animation tracks and XML without generating output. The full build also checks the aircraft configuration and livery fallback files. The steering test uses the nose contact point in `flight_model.cfg` and the steering scale in each exterior XML. For reduced test copies without the CFG, it assumes the Delta nose limit of 60°. Keep Python assertions enabled.

| Required input | Supported layout |
| --- | --- |
| Package root | `layout.json` and `SimObjects/Airplanes/C17/aircraft.cfg` with the corresponding livery texture directories |
| Base exterior | `SimObjects/Airplanes/C17/model/C17.gltf`, its sibling `C17.bin` and `C17.xml` with one active LOD pointing at that glTF |
| Optional additional exteriors | `MODEL.RR17_3292/C17_3292` and `MODEL.RR17_9207/C17_9207` under the same aircraft, each with glTF, BIN and XML files |
| Compiled geometry | Optimized ASOBO v4 VTX2, either 613 nodes and 50 materials or 656 nodes and 67 materials before the wheel step. All selected variants must use the same layout. |

The supported geometry includes an earlier exterior and a later build with roof and deflector changes. The tool checks selected faces and deployed transforms before processing. A different vertex order or changed door geometry requires remapping and a new review. An active exterior named `RR17Exterior.gltf` is outside the supported entry points.

On success, `patch/` contains the combined wheel, bay and door files and a refreshed layout. `changes.json` records SHA-256 hashes relative to the input. The other output directories hold intermediate builds. The final patch is a delta for the exact source package. Keep generated files local and separate from a live installation.

## Review evidence and remaining tests

The builder generates the wheels, bay skins and moving hardware in sequence. It validates each stage before combining the files. The tests cover the earlier and later exteriors and a base-only aircraft.

| Check | Offline result |
| --- | --- |
| Rebuild | The three later variants reproduced the six model files and eight DDS textures byte for byte. Layout and texture metadata contain build timestamps. |
| Wheels | 14 wheels, nine stationary and spinning pairs, five gear poses and 101 spin keys. The maximum changes in axial extent and radius were 0.008 mm and 0.032 mm. |
| Motion | Each model passed 201 gear keys and 162 additional steering poses. The outer doors cleared the sampled tires over keys 55–200. Maximum rod endpoint drift was under 0.002 mm. |
| Stowage | At key 0, the minimum vertical gap between the sampled main treads and the covering exterior skin was 9.77 mm. A pre-existing tire overlap with internal ribs remains at keys 0–14. The test rejects new affected keys or an increase in peak depth for each tire and key. |
| Hardware | Each exterior gains 46 detail nodes and 80,746 triangles beyond the first bay build. The checks cover buffer bounds, winding, UVs, unchanged wheels, livery surfaces and attachment points. |

The active wheels use 150,692 triangles, up from 19,072. The first bay pass adds 36,136 triangles. With the additional gear and door detail, the two bay passes add 116,882 triangles per exterior. These detailed exteriors use one active detail level. The [optional distance stage](distance/README.md) adds a second level for all three exteriors and verifies that the close models retain their triangles.

Sampling cannot rule out contact between animation keys. In MSFS 2024, check tire contact at different weights, steering and wheel spin. Watch both sides through retraction and extension, especially the aft seam when closed and the linkages as the doors settle. Check lighting and compare exterior frame times with several aircraft in view.
