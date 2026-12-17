# Five 8K C-17A liveries

These paints appear under the Delta Simulations C-17. Build the normal C-17.xml project. The C-17 SimObject asset group includes the new folders directly.

| Aircraft | Appearance | Texture suffix | Exterior |
| --- | --- | --- | --- |
| Altus 97-0047 | Red and gold spear, AETC 70047 | RR17_ALT0047_8K | Default |
| Charleston 07-7187 | Spirit of the Candy Bomber | RR17_CH7187_8K | Default |
| Charleston 09-9207 | Weathered skin and worn titles | RR17_CH9207_WORN | RR17_9207 |
| Pittsburgh 92-3292 | D-Day stripes and wartime insignia | RR17_PIT3292_8K | RR17_3292 |
| Stewart 01-0188 | New York Air National Guard, 105th AW | RR17_SW0188_8K | Default |

Each variation uses the Delta cockpit, systems and sounds. The fuselage, wings and decal sheets are 8192 pixels square. Normal and occlusion, roughness and metallic maps are 4096 pixels square. The texture fallback order is USA_BASE followed by the common C-17 textures.

## Exterior variants

The two additional exterior models use the original C-17 source geometry, animations and materials. Only selected TEXCOORD_0 values differ in their binary buffers. Keep the changes scoped to these variants when updating the exterior.

- Charleston 9207 separates the two sides of the U.S. Air Force lettering for independent wear.
- Pittsburgh 3292 separates the aft insignia from the standard wing markings and adjusts the slat tabs and rudder seams for the invasion stripes.

## Simulator checks

Remove any older standalone copies of the same five RR17 liveries from Community before loading this build. They use the same aircraft titles.

1. Check that all five 8K selections load alongside the existing liveries with the correct thumbnail.
2. Read both nose numbers just aft of the lower side windows. Check the Candy Bomber dedication on the left crew door side and the direction of the Altus spear on both faces.
3. Inspect the Pittsburgh stripes with flaps and slats both extended and retracted, then open the ramp. Verify that the aft insignia is visible once per side.
4. Load the weathered Charleston and compare both worn titles. Switch to a stock livery and verify its original markings.
