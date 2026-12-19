## Generating the tire textures

Run the top-level review.py on Windows. It invokes tire.py and verify.py with an isolated work directory. The scripts need NumPy, OpenCV, Pillow, Windows Arial fonts and Microsoft DirectXTex `texconv` on PATH. The CPU-only BC7 step can take a few minutes. Use `--png-only` or `--dds-only` on tire.py to split the stages.

The 4096 × 2048 atlas wraps clockwise on the outside wheel from U=.5 at twelve o'clock. V advances from the outside bead through the shoulder at .30 to the opposite shoulder at .70 and the inner bead. Four grooves in the rubber mesh have matching wear and cavity shading at .365, .455, .545 and .635. All wheels share this material so no tire size is marked.

ALBD is the sRGB rubber color. COMP is linear occlusion, roughness and zero metallic in RGB order. The PNG normal map uses OpenGL tangent space. For MSFS the exporter reverses its Y channel and packs the signed X and Y components into BC5S. Only the six files under export belong in the aircraft texture directory. The verifier checks all mipmap byte counts, compares the GPU formats against their sources, and decodes the signed BC5 channels independently.
