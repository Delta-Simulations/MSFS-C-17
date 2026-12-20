# C-17 gear bay material guide

This original 2048 × 2048 atlas uses 16 cells of 512 × 512 pixels. Cell numbers run left to right and top to bottom with the glTF UV origin at the upper left. For geometry coordinates (s,t) between 0 and 1, convert to atlas space with the formula below. The 32-pixel gutters keep neighboring materials outside the sampling area at close range.

    u = (cell % 4 + 0.0625 + 0.875 * s) / 4
    v = (cell // 4 + 0.0625 + 0.875 * t) / 4

| Cell | Material | Best use |
| --- | --- | --- |
| 0 | Warm off-white enamel with fine paint chips | Bay walls and doors |
| 1 | Slightly darker, stained paint | Recesses and ribs |
| 2 | Brushed alloy | Bare fittings and pipe |
| 3 | Dark gunmetal | Pivot hardware |
| 4 | Matte rubber | Flexible hoses |
| 5 | Aged brass | Unions |
| 6 | Polished silver | Actuator rods |
| 7 | Blackened metal | Hose clamps |
| 8 | Dirty buff finish | Insulated surfaces |
| 9 | Near-black matte | Gaskets and cavities |
| 10 | Muted yellow paint | Identification bands |
| 11 | Black hydraulic equipment plaque | A 1.8 to 1 horizontal rectangle. Artwork sits inside the central 81.25% of the cell. The identifier and decorative barcode are fictional. |
| 12 | Orange-red paint | Witness marks |
| 13 | Muted blue | Tube ferrules and identifying bands |
| 14 | Clean ivory enamel | New or lightly worn fittings |
| 15 | Woven metal sleeving | Braided hose |

For brushed metals and hoses, orient U along the part. The surfaces carry fine wear only. Panel joints and fasteners belong to the mesh.

The top-level review.py runs both scripts in an isolated work directory. Python needs NumPy, Pillow and OpenCV. Use Windows Arial and Consolas fonts with Microsoft DirectXTex texconv on PATH. Options `--png-only` and `--dds-only` run the two build steps independently.

The PNG maps contain sRGB base color, linear occlusion/roughness/metallic in RGB order, and an OpenGL tangent normal respectively. The export directory contains the three game-ready DDS files and their metadata. The DDS files use BC7 for base color, DXT1 for packed material channels, and signed BC5 with inverted green for DirectX normals. Each file has 12 mip levels.
