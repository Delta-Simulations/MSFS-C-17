# C-17 cargo restraints

The Abrams has 16 visible chains in both vehicle presets. Each chain pivots from its own deck fitting. The second set shares the existing crew's reach and release timing. The trucks and both Black Hawk variants also use the new hooks, tensioners and links.

Six racks above the seats show four stowed tensioners each. The banks clear in groups of four as the load is secured. The secured solo tank leaves eight devices in storage. The mixed load and each helicopter pair use all six banks. Unloading restores the devices, including when using Quick Unload.

These are visual effects for MSFS. They do not change payload weights or provide real aircraft loading instructions.

![Eight of the sixteen Abrams chain runs seen from the ramp](../docs/abrams-restraints.jpg)

| Tensioner and deck fitting | Three of the six racks |
| --- | --- |
| ![Chain links, threaded shaft, locking lever and recessed deck ring](../docs/deck-tensioner.jpg) | ![Twelve tensioners on the storage rails above the side seats](../docs/tensioner-racks.jpg) |

These offline renders show the close model. The distant model keeps the tow eyes and chain paths with simpler geometry.

## Geometry in the reference build

| Part | Close triangles | Distance triangles |
| --- | ---: | ---: |
| Abrams restraints, deck fittings and tow eye additions | 89,536 | 3,464 |
| Rack frames and 24 stowed tensioners | 37,128 | 3,480 |
| MH-60M DAP pair including restraints | 831,582 | 101,942 |
| 160th SOAR pair including restraints | 786,694 | 98,194 |

Each row counts the listed parts in isolation. The cargo presets are mutually exclusive, and stowed hardware disappears as cargo is secured. The six changed files grew by 7.30 MiB in total on the reference installation.

## Build and verify offline

Run these commands in this directory using Python 3.12 with NumPy, SciPy, Pillow and the adjacent vehicle cargo source directories. Keep Python assertions enabled.

Use an offline snapshot of the optimized Quick Unload package. Under `$source`, include `deltasimulations-c17/layout.json` and the following files from `deltasimulations-c17/SimObjects/Airplanes/C17/model`.

- `C17int.gltf` and `RR17Cockpit.bin`
- `C17int_LOD01.gltf` and `C17int_LOD01.bin`
- `C17INT.xml`

The builder checks the five model file hashes and layout sizes. Choose a new output directory outside both the snapshot and the repository.

```powershell
$source = 'D:\C17\snapshot'
$review = 'D:\C17\restraint-review'
$env:C17_CARGO_INPUT = $source
python -B check_hardware.py
python -B build.py $source $review
python -B check_stage.py $source $review
python -B check_motion.py (Join-Path $review 'stage/deltasimulations-c17/SimObjects/Airplanes/C17/model')
```

The output contains the six changed files under `stage`, a hash manifest in `changes.json` and mesh statistics in `geometry.json`. Keep the staged files together. They depend on the rest of the original package.

The checks cover attachment geometry, rack visibility, mesh integrity, original animation data and 401 motion samples at each detail level. For simulator review, run through the [vehicle cargo checks](../README.md#review-in-the-simulator) and inspect the floor fittings, crew movements and rack counts during loading and unloading.
