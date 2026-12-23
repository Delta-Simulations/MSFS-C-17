# C-17 Avionics D8 for MSFS 2024 and 2020

Experimental overlay for the installed Delta Simulations C-17 **4.7.0**. Use only with Microsoft Flight Simulator. The current build is for simulator testing. The [original D8 branch](https://github.com/Im561/MSFS-C-17/tree/avionics-d8/Avionics-D8) remains available for comparison. The overlay includes the preceding avionics work, so D7 is unnecessary.

**OFFLINE ONLY** - The common readout now uses the same power circuit as the overhead display material. Check the parking brake message in the center window, the standby engine panel, total fuel, radio and AFCS windows in the powered cockpit. The pedestal legend tint also needs a day and night check.

## Current proposal

The optional [vehicle cargo proposal](vehicle-cargo/README.md) adds a Vehicles page to the C-17 tablet for ground transfers, static MH-60M pairs and an optional [six-M777A2 preset](vehicle-cargo/m777/README.md). Its controller tests run without MSFS. The aircraft build needs local model inputs and stays separate from the D8 installer.

Read the [change summary and test plan](PROPOSAL.md) before building. The [independent cargo module](world-cargo/README.md) and [wheel and gear bay tools](landing-gear/README.md) are separate projects. The cockpit installer expects a compatible Delta 4.7.0 exterior. Use an unmodified copy for review. It will reject a replaced exterior binary. Keep the gear work in its own output folder.

## Charleston 3.3

The [paint build](paint-8k/README.md) and the [personal audio build](sound-pack/README.md) are separate from the D8 cockpit installer. The repository includes source and tests. It excludes private recordings and the assembled personal packages. See [verification and open issues](STATUS.md) before testing.

## Checks for this build

- **PROVEN IN SIM** on MSFS 2024 build `1eb0e47`. All four CDUs reported green on the KMIA to KADW flight. **OFFLINE ONLY** for MSFS 2020 and individual color selection. Press IDX, R4 (CONFIGURATION), then R5 (DU COLOR) to change one display. The other three displays should keep their colors.
- **PROVEN IN SIM** on the preceding MSFS 2024 build. EXEC accepted KHST - PBI - KMCO and KHST - FLL - PBI - TRV - MLB - OMN - KJAX. Both lower CDUs shared the same active route on each run, and the pilot CDU showed AVIONICS MATCH.
- **OFFLINE ONLY** for the CAT I/II switch. The old animated handle could accept a click and stay still. Two fixed lever positions now follow `L:RR17_CAT_II`. While parked, test Legacy and Lock. The lever should move right to II and left to I. Each click should increment `L:RR17_CAT_CLICKS` once. `L:RR17_CAT_TARGET` records 1 for the left handle, 3 for the right or 2 for the surround. Test with AP and APR off. Coupled approaches remain unverified. A separate right roll after autopilot engagement remains unexplained.
- **OFFLINE ONLY** for the 16 overhead windows. Pack discharge, supply and compartment temperatures in °F use ambient conditions, bleed availability, the three temperature controls and simulated thermal lag. Reservoir temperatures in °C respond to ambient conditions, pressure and control movement. Reservoir gallons use Delta's fluid percentages with system-specific service quantities and charge estimates. All temperatures and quantities here are model estimates. APU exhaust temperature remains unavailable.
- **OFFLINE ONLY** for the exterior. Positive wing flex now has a stronger low-load response with bounded travel. The flight model is unchanged. Each fan responds to its own N1. Three stages of blur appear over the blades from 8% to 22% N1. The stock blur disc takes over at 22%. The build removes the custom mist and runway funnels. Check spool-up and coast-down in the simulator.
- **OFFLINE ONLY** for the optional exterior sound layer. Listen for four independent synthesized loops during start, idle and run-up, then check for any bleed into the cockpit. The existing Wwise sound bank stays intact.
- **OFFLINE ONLY** for green backlighting on the glareshield, instrument panel and overhead. With circuit 65 powered and the white floods off, test the AFCS, pilot, copilot and overhead panel dimmers independently at 0, 50 and 100 percent. The AFCS dimmer also drives both radio keypads, shared panel lettering and the two inner bezels. The seat dimmers drive the outer bezels and HUD labels. Check the overhead panel and six message keys. Status lamps should still follow their own switches.

## Install

The optional [Charleston 07-7187 livery](paint-8k/README.md) can be built separately. The livery builder uses an existing copy of the Delta aircraft to generate three 8K textures and a standalone variation. Installing this overlay alone leaves all existing paint selections in place.

Download the entire Avionics-D8 folder, including assets, overlay, source and world-cargo. For GRP obstacle data, prepare the [optional database](#optional-ground-references) before installing. Use Node.js 24 on Windows. Close MSFS and run these commands from this directory, substituting the path to your installed aircraft folder containing manifest.json.

    node install.cjs "D:\Community\deltasimulations-c17" --check
    node install.cjs "D:\Community\deltasimulations-c17"

Use `--exterior-audio` on the check and install commands to opt in to extra exterior engine sound. Subsequent updates preserve an enabled sound layer. A backup is created before installation.

To verify an existing installation without changing it, run the command below. This compares all 47 overlay files and locally assembled cockpit, readout and exterior files byte for byte and checks the layout entries and sizes. The `--check` option assembles the files in memory. Installation builds RR17Cockpit.bin and RR17Exterior.gltf with RR17Exterior.bin from the local aircraft, retaining the stock binary buffers. The installer updates C17int_LOD01.gltf to give both interior detail levels the same cargo cutoff. Allow at least 105 MB for the generated files plus backup space. The four engine starter handles share a translucent amber cover, a separate center window and a thin bevel. The private reflector and bulb maps are included under `source/starter-glass/`. To regenerate them with Microsoft DirectXTex on PATH, run `node source/starter-glass/build.cjs`. The cockpit model, RR17Cockpit.bin and both maps must be deployed together. To regenerate the two supplied exterior texture assets from source, use Microsoft DirectXTex texconv on PATH and run `node build-exterior.cjs`.

    node install.cjs "D:\Community\deltasimulations-c17" --verify

Keep the backup printed by the installer. To restore with the sim closed, remove only files listed in the backup's added.json, then copy the backed-up SimObjects, html_ui and layout.json entries back to the aircraft folder. Alternatively reinstall the original aircraft.

## MSFS 2020 profile

**OFFLINE ONLY**. Use a separate Delta Simulations C-17 4.7.0 installation. The installer detects the 2020 Community directory from the Store or Steam configuration. Supply the 2020 aircraft folder as a second argument if detection is ambiguous. Keep MSFS closed during installation.

    node install.cjs --sim=2020 --check
    node install.cjs --sim=2020
    node install.cjs --sim=2020 --verify

If discovery fails, add the quoted path to the 2020 aircraft folder after `--sim=2020` in all three commands. The folder must contain the Delta 4.7.0 `manifest.json`.

The profile adapts the legacy facility and route interfaces for WTLine. Use SIM PLAN for simple World Map routes and the aircraft tablet or CDU for procedures. No 2020 simulator flight has been verified. Terrain and weather require native map support in the selected simulator. The default profile is 2024.

## Radio, NAV DISPLAY, SKE and clock checks

**OFFLINE ONLY** for these controls. Verify physical click targets, brightness and legibility in a powered MSFS cockpit.

- Each glareshield radio has its own OFF/BRT arrows. Step down to blank the display and up to bring it back. The arrows leave the radio tuned.
- Turn either NAV DISPLAY knob to change that seat’s PFD and compass. MSN shows mission/GPS data. Positions 1 and 2 show the respective VOR/ILS receiver. The selector leaves autopilot guidance and radio tuning unchanged. Before the first selection, a coupled receiver can appear automatically.
- Press SKE on any CDU. L3 selects the SKE page on MFD 2 for the pilot or MFD 3 for the copilot. R3 restores the previous MFD page from that CDU. L6 or SKE returns to the previous CDU page.
- Each clock has separate SEL and CTRL targets on the lower bezel. SEL cycles UTC, local time and elapsed time. CTRL starts, stops and resets the elapsed timer. Look for RUN, HOLD or RESET and tenths of a second.
- Scroll the round knob on the lower left of either bearing indicator. The green heading marker moves one degree per step and follows the compass card. Each seat has an independent setting. The autopilot heading stays unchanged.
- DIST1 and DIST2 show NAV1 and NAV2 DME in nautical miles on both sides. Dashes mean the receiver has no valid distance. A valid zero reads 0.0.

**NOT BUILT** — TAC, ETAC and SKE formation feeds. The selectors identify these positions without supplying synthetic guidance.

## SimBrief import

OFFLINE ONLY for the revised importer. The tablet loads H1Routes.js and shares the CDU parser. Direct routes may include intermediate airports. For a procedure flight, choose Check on CDU, then open IDX page 2 and select TABLET. Press EXEC to validate and submit the complete route. CHECK PROC remains available for reviewing the runway and transitions beforehand. The CDU checks the route words against simulator navdata even when the log has no intermediate coordinates. Unknown or ambiguous facilities block execution. Named segments identify the planned inbound procedure or airway. The FMS calculates the active path after execution.

## Test

The offline suite runs from the repository root with Node 24, TypeScript 4.1.6 and Rollup 2.80.0. Set `RR17_COCKPIT_PACKAGE` to the aircraft package folder containing the D8 cockpit if you also want the display and native cargo track tests. Leave it unset to run without MSFS files. Run `npm run test:d8`. The WASM and gear builders have separate checks.

### In the simulator

1. Open FIX or DATABASE → SEARCH. Enter an airport, intersection, VOR or NDB at L1. Check the region and coordinates before selecting a duplicate. ADD DRAFT at R5 appends the result to the local draft.
2. Enter KMIA to KMCO with PBI as the intermediate point. REVIEW and EXEC. Check AVIONICS MATCH, the shared active plan and the ND. Draft changes remain local until execution.
3. For an airway, enter VIA/EXIT in draft LEGS or use the right key beside an entry fix. After a SID the first VIA/EXIT can start at the departure exit. Use DEP/ARR for procedures. Availability depends on simulator data.
4. In flight with AP master on and a verified active leg, press LNAV once to request GPS and NAV through FOLLOW. Pressing it again cancels a pending request or disengages NAV. Approach modes are protected. With no active FMS route the original radio NAV toggle remains available. Check actual capture and sequencing separately.

## Traffic, weather and systems

**OFFLINE ONLY** — The hidden RR17_D5 instrument runs one SDK TrafficInstrument and TCAS II on a separate bus, including with an empty flight plan. All four displays read the same output. In flight, select PPI for TFC or ND for MAP. Hollow and filled diamonds indicate other and proximate aircraft. An amber circle indicates a TA. A red square indicates an RA. The text gives the SDK command, relative height in hundreds of feet, and an arrow for a climb or descent of at least 500 ft/min. Ground mode suppresses traffic. The display sends no commands to the autopilot. TFC WAIT means a fresh traffic sample is missing. A current empty report is valid. TCAS now uses the simulator environment clock (E:ABSOLUTE TIME).

**Offline checks** cover all four MFDs. On the AFCS panel, each RA/BA pushbutton is below F/D and left of DCLT. It changes the primary altitude scale for that seat. The MIN SET reference is separate (flight manual Figures 1-190 and 1-193).

- WX AUTO indicates the normal gain detent. HIGH and LOW select WX MAN. RDR TEST on full-screen weather radar has a magenta center sector. Actual precipitation requires an MSFS radar image. The gain palette can change its appearance. Tilt is an indication only. The native feed does not identify predicted windshear or turbulence. An unavailable radar selected on MAP shows RDR FAIL. Clear skies alone do not trigger a failure.
- ENG and EXP use Delta EPR data and the forward rating schedule, with yellow above the limit and green at or below it on normal ENG. The cyan throttle chevrons use a forward lever approximation. The add-on has no reverse EPR schedule. Engine timers continue when a powered display changes pages. Power loss resets the timer. An asterisk marks the oil estimate.
- SKE shows available heading, drift, wind, range rings, primary plan and TCAS traffic. The CDU reports NO LINK and the page reports NO SKE DATA without formation data. TCAS contacts remain distinct from formation members.
- UNABLE RNP requires an active GPS mission and a fresh pair of positive navigation accuracy readings. The base add-on does not provide this pair. An optional source can supply L:RR17_D1_5_RNP_NM and ANP_NM with ACC_HI and ACC_LO under the same prefix (Unix milliseconds divided into millions and remainder). Stale data and inactive missions suppress the annunciation.

**OFFLINE ONLY** - ENG cycles between four EPR bars, expanded engine data and twelve oil gauges. Expanded ENG puts EPR above N1 and fuel flow below EGT. On CFG, move one control and return it to neutral. Its white travel limits should appear on the deflected side and clear at neutral. Green bars follow measured travel. The two brake readings use the MSFS 2024 left and right temperature channels in degrees Celsius.

**Brake and flap indications** use side-level temperatures when available. Dashes denote unavailable wheel measurements. Individual values require L:RR17_BRAKE_LEFT_1_K through LEFT_6_K and the corresponding RIGHT channels in Kelvin. MSFS 2020 has no native side temperatures. The DLC cue is estimated from flap and spoiler indications and flight state. The selected index uses the cockpit flap index control.

## Cockpit checks

**OFFLINE ONLY** for all of the following simulator checks.

- From a cold start with all four IRUs off, turn on an IRU. While stationary, open NAV SENSOR from the CDU and select ACCEPT when available. Watch the PFD and HUD as the alignment status progresses. A running or airborne start bypasses this sequence.
- The HEADING comparison requires a fresh pair of independent headings. Delta supplies one gyro by default. Test images can show a disagreement by supplying two separate simulated values. Alignment alone does not trigger the comparison.
- Check the two flight director controls and altitude references on both sides. Verify CAT I and CAT II indications on an ILS and check the caution if one receiver loses guidance. Native MSFS capture still needs an in-sim check.
- Check each CDU's own brightness, MSG indicator and DU COLOR setting under CONFIGURATION. Verify radio tuning and XFER with the active frequency in the box.
- Check overhead scrolling, brightness and lamp test. Check the tank, hydraulic pressure, bleed source and APU speed indications against simulator data. Unsupported channels remain marked NOT BUILT.

## Route checks

**OFFLINE ONLY** for all twelve route cases. Both imported and typed entries passed the check for a SID with an airway and STAR, a SID with two airways and a direct segment before a STAR, either procedure alone, an airway alone and ten fixes. The suite uses synthetic facilities and the bundled WTLine flight planner. It checks the complete waypoint sequence and rejects an altered airway interior. A shared boundary fix counts once.

## Display controls and approach checks

**OFFLINE ONLY** for this build. On either side, use ND to select MAP. The RDR key cycles terrain, off and weather. On the PPI radar page the same key alternates weather and terrain. The chart keeps the north-up elevation layer. The outer range knob changes the map range and the inner knob changes the radar range. Each MFD has separate BRT and BKGND rocker settings. Native WX needs precipitation to show returns.

### Centered map and engine display

**OFFLINE ONLY** — Repeated ND presses cycle forward MAP, compass, CHART and centered MAP. The centered view uses a heading-up rose and four dotted rings at fifths of the selected range. It shares the forward view's RDR, range and declutter controls. The active waypoint block shows distance and signed cross-track error. ETA and TTG are estimates to that waypoint at the current ground speed. The PFD has softer sky and ground colors. Expanded ENG uses 12 continuous white arcs and stacked white parameter labels. Reverser indications clear the LIMIT and RATING lines. The high N1 elapsed display remains on normal ENG only.

**OFFLINE ONLY** — On either MAP, a thin cyan curve projects measured motion up to 45 seconds ahead, limited to a 90-degree turn and the displayed range. It hides below 15 knots and when shorter than the aircraft symbol. It can appear with no route. The magenta line is the planned path. The curve sends no flight commands.

### Active route and simulated RNAV

**OFFLINE ONLY** — On ACT LEGS press DIRECT TO on the lower right and choose the left key beside the intended active-plan fix. You can also type a unique fix, then press DIRECT TO. Review MOD LEGS before EXEC or CANCEL. PROG uses fresh FMS leg data first and reports stale or suspended guidance. The last tracked runway can remain visible when sequencing stops at the end of the plan.

**OFFLINE ONLY** — AUTO VS checks intervening altitude windows before targeting an exact altitude. For an RNAV arrival in MSFS, confirm the active approach and transition, engage AP and GPS NAV and select a lower altitude for VNAV > AUTO VS if needed. The pilot remains responsible for reaching the intercept from below. APR requests GP ARM when the active approach leg has a supported runway glidepath. It will not start an automatic descent from far above the path. The green GP annunciation requires acknowledgement of the vertical speed command. Press APR again to cancel. The controller yields to a pilot mode or setpoint change. A CHECK GP message requires pilot attention.

**OFFLINE ONLY** — This uses the selected facility's runway angle and crossing height with SDK leg distances, then commands the simulator's vertical-speed servo. It does not tune a radio or select an approach. Native radio APR is preserved. At about 1,000 ft radio height the controller shows HANDOFF and requests zero vertical speed if it still owns the command. It leaves AP disconnect to the pilot. The synthetic replay acknowledges commands immediately. Live aircraft response, terrain, radar and turn timing need in-sim checks.

**NOT BUILT** — Automatic flare, touchdown and rollout. No guidance is inferred through a discontinuity, hold or missing runway angle.

## Review
Edit the [TypeScript source alongside the aircraft instruments](../src/instruments/src/RR17/README.md). From the repository root, run npm run build:d8 and npm run test:d8 with the existing project dependencies installed. The overlay contains the generated JavaScript and can be installed without a compiler. The cockpit model transforms live under source/.

Offline tests include mixed facility lookup and preserving the active plan during draft edits. Simulated inputs cannot validate a flight. See the limited live checks below. Weather radar, HUD and three consecutive autopilot leg changes remain unverified. No navigation database or account information is bundled. Map data derives from Natural Earth (public domain). See LICENSES.txt and the upstream license.

## D8 navigation and terrain revision

**Normal terrain colors** follow TO 1C-17A-1, Figure 1-220A, page 1-552B (Change 12). Compare each land elevation with the aircraft's altitude. The display uses the nearer band at a shared boundary. This applies to forward MAP, centered MAP and PPI terrain. On the ground, the simulator uses the runway-level colors below. Tactical mode and automatic approach transitions are outside this implementation.

| Terrain relative to aircraft | Display |
| --- | --- |
| More than 2,000 ft above | Red |
| More than 1,000 through 2,000 ft above | Orange |
| 500 ft below through 1,000 ft above | Yellow |
| More than 500 through 1,000 ft below | Light green |
| More than 1,000 through 2,000 ft below | Dark green |
| More than 2,000 ft below | Blank |

**Ground terrain** uses the runway-level palette while MSFS reports weight on wheels. The cyan TAWS RWY label appears on forward MAP, centered MAP and PPI. Flat ground stays dark. Terrain 300–499 ft above the aircraft is dark green, 500–699 ft is light green, 700–1,000 ft is yellow, 1,001–2,000 ft is orange and higher terrain is red. Normal colors return at liftoff. This simulator shortcut does not model the full runway selection logic in flight. CHART keeps its MSL colors.

**WX** uses only native radar returns. After the simulator replaces a map surface, the display reapplies the current sweep, colors and position. The first visible rain threshold is 0.1 mm/h at NORM, 0.055 at HIGH and 0.9 at LOW. The CDU MAP page cycles gain at L6. The precipitation state at the aircraft supplies no information about where to draw distant echoes.

From FLT PLN DRAFT, enter FROM and TO. Select DEP/ARR at L4. L1 lists departures, R1 lists arrivals and R2 lists approaches. Choose the runway and transition when prompted. Use DEL on a selection to clear it. A field with no corresponding published procedures shows a message. Return to FLT PLN, enter enroute fixes on LEGS and press EXEC. REVIEW is optional. Confirm AVIONICS MATCH. The FMS owns the complete plan. EXEC leaves AP engagement unchanged. Unsupported native EFB procedures are rejected to prevent a partial load. If an active plan already exists, open DRAFT first to build a new route. Keep GPS LOAD for legacy direct plans.

The FMS sends the active waypoint and remaining distance to the displays. FOLLOW rejects a conflicting simulator identifier. If the identifier is empty, it requires an active GPS override, matching leg coordinates, desired track, distance and the current plan revision. The airborne, AP master and approach checks still apply. An approach selection loads lateral procedure data. It does not tune ILS or guarantee localizer or glideslope capture. Vertical guidance remains limited.

ND MAP and PPI terrain use the native aircraft reference with simulated elevation bands. The TAWS view is a visual aid in MSFS only. The display masks terrain beyond 160 NM. The MSFS feed does not provide predictive terrain warnings or a per-cell missing-data mask. PPI PLN enables active route legs and matched waypoint information. CHART uses a full-screen north-up map referenced to mean sea level (TERR MSL). The simulator can reuse one native texture while moving the map. Rebinding is reserved for missing, failed or invalid resources. Bitmap images still have a freshness timeout. The tablet samples position on its own 500 ms redraw and alternates canvas surfaces. Neither change requires an external terrain key.

### D8 display and guidance checks

- PROVEN IN SIM for the earlier D8 JavaScript session only. The expanded ENG drawing moved up 60 display units. The same 1024 × 1024 terrain texture stayed visible across CHART and MAP while the map center moved. The live FMS corrected a feedback loop by using east and north world velocity for speed and track. AP and NAV stayed engaged on the KMIA to PBI leg. Cross-track error fell from 19.15 NM to 0.018 NM. SimConnect then reported a 19.6 degree magnetic track and an 18.9 degree desired track, 38 NM from PBI. The live debugger supplied those inputs to the existing FMS. The TypeScript source reads them in fms/Guidance.ts.
- OFFLINE ONLY for the packaged build. The pedestal lighting revision gives 14 lettering meshes a separate emissive material. With cockpit power on, turn the dome and flood lights off. Set PEDESTAL PNL BACKLIGHT to 100 percent. Check that the letters on the keys are readable while the key bodies remain dark, then dim to zero and check that the lettering goes dark. The separate cockpit illumination selector in NVG forces flood lights off. NORM allows individual adjustment.
- PROVEN IN SIM on MSFS 2024 build `1eb0e47` for three automatic leg changes on the SimBrief KMIA to KADW route with FOLZZ3, airways and VUDOO2. The four CDUs shared one active plan and the pilot CDU reported AVIONICS MATCH. GPS OUT, AP and NAV1 lock stayed on across 115 consecutive samples through INTC, KROCS, RUSSS and RMIRO. The FMS reported the next fix while the native GPS waypoint ID was blank. Tracking needs further testing. Absolute bank reached 33 degrees during the sequence and a later sample near KELEY showed about 3 NM of cross-track error. MSFS closed unexpectedly in cruise before arrival or landing could be tested.

With the build dependencies installed, run the isolated motion and map checks from this folder.

    node tests/motion-check.cjs
    node tests/display-check.cjs

Run the SDK-based synthetic route test with Node 24 from this folder.

    node tests/offline.cjs

For the guidance and identifier checks use a fresh PowerShell window.

    $env:D6 = "1"
    node tests/offline.cjs
    $env:BLANK = "blank"
    node tests/offline.cjs
    $env:BLANK = "bad"
    node tests/offline.cjs

The test airports and procedures use synthetic fixtures. The live simulator supplies the actual AIRAC data. Confirm capture, sequencing, route geometry, native elevation imagery and moving-map refresh in MSFS.

### Microsoft references
- [WTLine route loader](https://github.com/microsoft/msfs-avionics-mirror/blob/main/src/wtlinesdk/fms/WTLineFlightPlanRouteLoader.ts)
- [WTLine route serialization](https://github.com/microsoft/msfs-avionics-mirror/blob/main/src/wtlinesdk/fms/WTLineFlightPlanRouteUtils.ts)
- [GPS synchronizer](https://github.com/microsoft/msfs-avionics-mirror/blob/main/src/sdk/autopilot/GpsSynchronizer.ts)
- [Native Bing component](https://github.com/microsoft/msfs-avionics-mirror/blob/v1/src/sdk/components/bing/BingComponent.tsx)
- [Map projection and rotation](https://github.com/microsoft/msfs-avionics-mirror/blob/v1/src/sdk/components/map/layers/MapBingLayer.tsx)

### Optional ground references

GRP on ND MAP or CHART enables the local vertical obstruction layer at 80 NM and below. DATA adds obstacle class and elevation in feet MSL. DCLT suppresses the layer. This uses the FE corridor in the flight manual on page 1-495 and limits the display to 125 nearby obstructions before decluttering. It has no effect on TAWS thresholds, alerts or aircraft controls. A missing file or an area with no nearby database tiles shows NO DATA VO. Coverage within each tile may be incomplete.

The static source is the [FAA Digital Obstacle File](https://aeronav.faa.gov/Obst_Data/DOF_261122.zip) dated November 22, 2026. The U.S. subset contains 643,346 records. This simulator snapshot is unsuitable for real navigation. The archive and generated data stay local. To include this layer, download that edition and run the following in `Avionics-D8`. Change the example paths to match your files. Close MSFS before installing.

    python source/build-obstacles.py "D:\data\DOF_261122.zip" "D:\data\VO.js"
    node install.cjs "D:\Community\deltasimulations-c17" "--obstacles=D:\data\VO.js" --check
    node install.cjs "D:\Community\deltasimulations-c17" "--obstacles=D:\data\VO.js"
    node install.cjs "D:\Community\deltasimulations-c17" "--obstacles=D:\data\VO.js" --verify

The generator checks the archive hash. The installer checks the generated file against the expected SHA-256 before including it in the aircraft layout, backup and verification. Both simulator profiles support this option. Omitting the flag leaves existing obstacle data untouched. A clean installation without the file will show NO DATA VO when GRP requests obstacles.
