# Charleston 07-7187 | 8K

An optional, offline-tested livery for the Delta Simulations C-17 version 4.7.0. The model, flight behavior and avionics come from the base aircraft. Three 8K textures cover the markings, fuselage and wings. The selection thumbnail is reused from the installed version. Any separate engine or skin textures in this variant are preserved when rebuilding.

## Local build

Run these commands from Avionics-D8 in PowerShell. Set $a to the Delta package folder. The build needs Node.js 24 and Microsoft's DirectXTex texconv.exe on PATH. No npm dependencies are required. Keep both output directories outside Community. Use an installed, authorized Delta copy as input. The build checks the original 4K atlas hash and version before writing.

```powershell
$a = "D:\Community\deltasimulations-c17"
node paint-8k/build.cjs "$a"
node paint-8k/skin.cjs "$a"
node paint-8k/skin-proof.cjs "$a"
node paint-8k/proof.cjs
node paint-8k/build.cjs "$a" --verify
```

The builder writes the sibling folder `rr17-charleston-8k`. If supplementary DDS textures and their JSON sidecars are added to `texture.CH7187_8K`, use the following command to refresh the file list and verify the package without recompressing the atlas.

```powershell
node paint-8k/build.cjs "$a" --layout
```

## Artwork and checks

The builder rasterizes the fin bands and titles on both sides, palmettos and crescents, stencils, serials, flag and national marking from geometric paths. The two unit emblems are reconstructed as contours from the installed atlas alpha channel. The texture uses straight alpha, BC3/DXT5 and all 14 mip levels from 8192 to 1. The top level is compared with the original UV locations across nine areas. Validation also checks the package listing, sizes, base container, fallbacks, unchanged source hash and texture transparency.

The separate skin builder reconstructs the installed 4K body and wing albedo, masks the exterior finish by UV position and paint color and adds relief-based seam weathering, directional fade and full-resolution flush fastener rows. These illustrative paint details are based on the mesh seams. They do not specify the actual airframe hardware. The two 8192 × 8192 BC7 textures use the model's opaque materials. The script checks the source hashes, output dimensions, byte counts and mip chains before refreshing layout.

The six Charleston PNG files are native-resolution crops decoded directly from the final DDS files. The four transparent decal crops are shown over neutral gray. Aircraft rendering, texture streaming and livery selection still need an in-simulator check. Retain this build locally with the original aircraft and check applicable asset permissions before sharing.

## Charleston V2 (package 1.1.0)

Use an unmodified 1.0.0 output from the steps above as the input. This pass requires Python 3 with NumPy for the model coordinates, Node.js 24 and DirectXTex. The destination must be a new directory named `charleston-v2` outside the simulator. Run the following from Avionics-D8.

```powershell
$v1 = (Resolve-Path ./rr17-charleston-8k).Path
$qa = (New-Item -ItemType Directory -Force '../../D8-screen-qa').FullName
$stage = Join-Path $qa 'charleston-v2'
node paint-8k/charleston-v2.cjs "$a" "$v1" "$stage"
node paint-8k/charleston-v2.cjs "$a" "$v1" "$stage" --verify
```

The single simulator package is `charleston-v2/rr17-charleston-8k`. It replaces V1 under the same selection title. Keep the old package and working files outside Community. Only change the installed livery with MSFS closed.

The paint pass reads 64 UV islands from the installed model. The 8K wing atlas includes nacelles, inspection doors, brushed intake lips and pylon heat shields. The new 4K signed normal and material maps follow the original BC5S and BC7 formats. Each mip preserves the original compressed blocks away from the affected regions. The 8K body sheet adds fasteners, weathering and seam detail. The aircraft geometry, controls, animations, sound and stock livery are unchanged. Panel and fastener details are illustrative. Check in-simulator appearance separately from the offline comparison.

## Charleston V3 (package 1.2.0)

OFFLINE ONLY. From Avionics-D8, set `$a` to the Delta 4.7.0 package. Prepare a fresh directory named `D8-screen-qa` outside the simulator with the V2 build above in `charleston-v2`. Include V2's `paint-8k/nacelle-islands.json` alongside its livery. Use Node.js 24 and the same DirectXTex texconv version used to build V2. The generators check the compressed inputs by SHA-256.

```powershell
$qa = (Resolve-Path '../../D8-screen-qa').Path
node paint-8k/charleston-v3.cjs "$a" "$qa"
node paint-8k/charleston-v3.cjs "$a" "$qa" --verify
```

The body pass follows the exterior UVs and relief of existing joints. It combines nose fittings, upper covers, lap joints and both side doors in one body export. The wing pass covers wing and tail surfaces. The last paint pass polishes only the four inlet lips. The 8K albedo, 4K normal and 4K packed material maps keep the original channel formats. The positions of fine fasteners are illustrative.

Only this selection uses `model.RR17CH`. It references Delta's existing exterior glTF and interior XML. Its local exterior XML uses `source/wing-flex.cjs` to remap the two independent native flex inputs. Each upward animation travels one third farther from neutral through an 80% input, then tapers to the clip limit. The lag and normal downward response remain intact. The model geometry and flight dynamics are unchanged. Rebuild against the installed base after a model update. Verify motion and reflections in the sim separately.

The `--finish` option assembles an existing body output and completed `v3-wings` and `v3-lips` stages, updates the layout and runs verification. The only simulator package is `charleston-v3/rr17-charleston-8k`. V2 uses the same package ID. Back up V2 outside Community before replacing it with MSFS closed.

## Charleston 8K V3.1 · 1.2.1

The standalone variation uses the existing V3 wing flex, paint markings, intake lips, wings and doors. Rebuild from the verified V2 and V3 output folders with `node paint-8k/charleston-v31.cjs "<Delta package>" "<D8-screen-qa>"`. Use `--verify` for the staged package only. No install step runs. The only Community payload is `charleston-v31/rr17-charleston-8k` and it has the same ID as V3.

The forward lap profiles follow the visible light and shadow on [Charleston 7187](https://www.dvidshub.net/image/9122764/c-17-globemaster-arrives-panama). The stepped strips on the tail remain on both sides as seen on [7185](https://www.dvidshub.net/image/7306274/jbc-flightline-operations) and [5146](https://www.dvidshub.net/image/7011926/loading-cargo-onto-c-17). Weathering uses fuselage coordinates and 70 paired UV edges. The roof QA test uses the local renderer's decoded V3 and V3.1 TGA caches, checks source sizes and timestamps and compares green and roughness at the joins. Run `node tests/charleston-finish.cjs "<Delta model folder>" "<D8-screen-qa>"` after rendering both sets.

From V3.1 onward, Charleston builds a local exterior from Delta's installed model and buffer. Each fan responds to its own N1, headwind, covers and frame time. The visible blades gain three levels of blur at 8%, 13% and 17% N1. At 22% the stock blur disc takes over. These are visual rates. The flight dynamics are unchanged. Check startup, idle, takeoff and shutdown in the simulator.

### Existing Charleston 8K installations with the second inlet patch

For that exact local build, run the following from Avionics-D8 with Node 24, Python 3, NumPy, SciPy and PowerShell 7. Set $comm to the Community folder and $stage to a new folder outside Community. The builder checks the installed files, removes the custom inlet effects and adjusts the pitch and level of the existing engine recordings. It writes only to the staging folder. Close MSFS before adding -Install to the last command. Keep the rollback folder and receipt.

    python -B paint-8k/stage-clean-fans.py "$comm" "$stage"
    python -B tests/spool.py "$comm" "$stage"
    node tests/fans-v31.cjs "$stage/rr17-charleston-8k/SimObjects/Airplanes/RR17_Charleston_8K/model.RR17CH/RR17CH.xml"
    ./sound-pack/apply-cockpit-fix.ps1 -Community "$comm" -Patch "$stage" -FanSpool


## Charleston 8K V3.2 and V3.3

After V3.1 succeeds, use the same Delta package and QA directory in PowerShell.

```powershell
node paint-8k/charleston-v31.cjs "$a" "$qa" --smooth
node paint-8k/charleston-v31.cjs "$a" "$qa" --smooth --verify
node paint-8k/exhaust-v33.cjs "$qa"
node paint-8k/exhaust-v33.cjs "$qa" --verify
```

V3.2 reduces the contrast of the fuselage seams. V3.3 uses the UV islands from V2 for polished exhaust bands and lighter underwing metal. Its standalone output is `charleston-v33/rr17-charleston-8k` with version 1.2.3. The inlet lips and doors carry over from V3.2. All seven DDS mip chains are checked. The optional `tests/charleston-finish.cjs` comparison also needs the local airframe renderer's decoded TGA cache and source stamps. The private sound build uses a separate copy of the paint package and requires local media. See [audio](../sound-pack/README.md).
