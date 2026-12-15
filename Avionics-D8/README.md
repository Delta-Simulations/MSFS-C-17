# C-17 Avionics D8 for MSFS 2024

Experimental overlay for the installed Delta Simulations C-17 **4.7.0**. Use only with Microsoft Flight Simulator. This branch keeps the upstream aircraft source unchanged. The overlay includes the preceding avionics work, so D7 is unnecessary.

## Install
Download the Avionics-D8 folder, including its overlay subfolder. Use Node.js 24 on Windows. Close MSFS and run these commands from this directory, substituting the path to your installed aircraft folder containing manifest.json.

    node build.cjs --check
    node install.cjs "D:\Community\deltasimulations-c17" --check
    node install.cjs "D:\Community\deltasimulations-c17"

Keep the backup printed by the installer. To restore with the sim closed, remove only files listed in the backup's added.json, then copy the backed-up SimObjects, html_ui and layout.json entries back to the aircraft folder. Alternatively reinstall the original aircraft.

## Test
1. Open FIX or DATABASE → SEARCH. Enter an airport, intersection, VOR or NDB at L1. Check the region and coordinates before selecting a duplicate. ADD DRAFT at R5 appends the result to the local draft.
2. Enter KMIA to KMCO with PBI as the intermediate point. REVIEW and EXEC. Check AVIONICS MATCH, the shared active plan and the ND. Draft changes remain local until execution.
3. For an airway use the right key beside the entry fix in draft LEGS. Use DEP/ARR for procedures. Availability depends on simulator data.
4. In a simulator flight with the autopilot master on and a valid leg, FOLLOW requests GPS and NAV. Verify actual capture and sequencing. A blank GPS waypoint identifier can prevent confirmation.

## Review
The source directory feeds build.cjs. Run node build.cjs to regenerate the CDU, map, routes, MFD and FMS scripts. Remaining templates, model files and runtime dependencies are in overlay. The package includes the tablet, HUD and cockpit changes. Lighting knob positions are session settings.

Offline tests include mixed facility lookup and preserving the active plan during draft edits. D8 has not been flight-tested. Weather radar, terrain, HUD and autopilot sequencing remain subject to in-simulator verification. No navigation database or account information is bundled. Map data derives from Natural Earth (public domain). See LICENSES.txt and the upstream license.
