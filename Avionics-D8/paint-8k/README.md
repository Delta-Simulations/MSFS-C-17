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
