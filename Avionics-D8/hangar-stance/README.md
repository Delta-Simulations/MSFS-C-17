# Optional hangar stance fix

Stage only, never install: `python stage.py PATH_TO_DISPOSABLE_GEAR_BAY_02_COPY NEW_OUTPUT_FOLDER`. This reproduces the installed Hangar Fix 01 configuration and three variant behaviors against the exact supported XML/config fingerprints. It does not include full model assets. Gear Bay 02 and the matching roof/air-deflector behavior baseline must already be present in the copy. A different baseline is refused.

The aircraft selector gets the static gear pose and static height change; ordinary flight reads the original gear animation percentages. Springs, contact points, wheel mesh and steering are not changed. MSFS also uses static height in some on-ground checks; verify selector, normal ramp spawn, services and a gear cycle before shipping. The included hashes cover the four reproducible changed payloads; layout sizes and dates are regenerated in the output only.
