# C-17 distance landing gear

The standalone `gear.py` step builds a second model for each of the three detailed exteriors. It writes only three glTF and BIN pairs, with the suffix `_GearLOD`. Model selection XML and the package layout are handled separately.

## Build from the detailed exteriors

Use a private offline copy of the compiled C-17 **before** repacking the high-detail vertices. It must include the detailed wheels, bays, doors and roof, with the base model and both 3292 and 9207 variants. The generator uses the original vertex order to sample the tire shoulders.

From this folder, use Python 3.12 with assertions enabled and Node.js 22 or later. The [Black Hawk project](../../vehicle-cargo/C17-Black-Hawks/HAWKS.md) pins meshoptimizer 0.25.0. The following PowerShell example assumes `$package` points to the detailed aircraft package root.

```powershell
python -m pip install -r ../requirements.txt
$hawks = (Resolve-Path '../../vehicle-cargo/C17-Black-Hawks').Path
npm ci --ignore-scripts --prefix $hawks
$env:NODE_PATH = Join-Path $hawks 'node_modules'
$source = Join-Path $package 'SimObjects/Airplanes/C17'
$review = Join-Path $env:TEMP ('gear-lod-' + [guid]::NewGuid().ToString('N'))
$target = Join-Path $review 'SimObjects/Airplanes/C17'
python -B gear.py $source $target
```

The Python entry point is `gear.generate(input_aircraft_folder, output_aircraft_folder)`. Pass the same two directories as the CLI. Use a fresh output tree outside the source. The worker refuses to overwrite its output files.

## Model checks

The distance tires retain the full rolling crown and use fewer vertices on the shoulders. Simplified wheel centers retain the contrast of the vents. Small fittings inside the bays are filtered by size, then the remaining parts are simplified separately for each material swatch. The original door skins, pivots, animation data and texture references stay in place.

The build reloads each model to check its geometry, paired wheel states, dimensions, motion across 13 gear poses and contact height at nine compression keys.

| Geometry per aircraft with one wheel state | Full triangles | Distance triangles |
| --- | ---: | ---: |
| Fourteen tires and hubs | 150,692 | 22,696 |
| Bays, struts and door fittings | 146,146 | 48,304 |
| Total | 296,838 | 71,000 |

These counts describe the affected materials on the reference build. In-simulator performance depends on camera settings and LOD selection.

## Complete the optional third stage

After both [vehicle cargo stages](../../vehicle-cargo/README.md), run the following from this folder with the same dependencies and detailed package as above. This command builds its own six distance files. You can skip the standalone generation step.

```powershell
$review = Join-Path $env:TEMP ('c17-review-' + [guid]::NewGuid().ToString('N'))
python -B review.py $package $review
```

Use the original detailed `deltasimulations-c17` directory for `$package`. The XML and all three exterior models must match the helicopter stage's package layout. The default cargo input is the Black Hawk project directory. To use another completed stage, add `--cargo` followed by the directory containing its `changes.json` and `stage` folder. Use a new output path outside the repository and inputs.

The 18-file output contains three distance model pairs, three packed full-detail exterior pairs, three model XML files, the packed full-detail interior pair and a regenerated layout. The report in `cache-report.json` records vertex counts and simulated cache misses. The builder checks the full-detail triangles after repacking, checks visibility during retraction and in the hangar, and verifies the layout against the cargo stage. It writes only to the review directory.

The exterior uses `minSize="60"` for the detailed model. When fully retracted in flight, the model hides enclosed struts, wheels and well fittings while retaining the doors. On the reference build, the distant gear has 76% fewer triangles across the measured materials. Each [Black Hawk pair](../../vehicle-cargo/C17-Black-Hawks/HAWKS.md) has about 87% fewer triangles at distance. These are geometry counts. Check actual model selection, transitions and frame times in MSFS, which can force the highest detail for the player aircraft.
