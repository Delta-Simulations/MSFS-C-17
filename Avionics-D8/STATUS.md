# D8 test status for Charleston 3.3

A file hash confirms the installation on disk. A runtime check is still needed for overlapping gauges because a loaded Community package can lose a file conflict.

## Cargo playback and panel labels

**Offline checks passed. In-sim verification is pending for this draft.** The gauge drives the native 530-frame sequence using simulation time. With the PALLET preset, both stations start at 12,000 lb. A valid release starts the ramp at eight keys per second. The first pair clears at 1.00 second and the last at 4.75 seconds, with 0.375 seconds between pairs. The clip then advances at 24 keys per second. The gauge debits 10,000 lb per station once at key 48, about 5.17 seconds after release. The tablet treats the remaining 2,000 lb on each station as empty. The aircraft animation ends at about 25.25 seconds.

The optional [MSFS 2024 cargo module](world-cargo/README.md) handles independent loads. Both aircraft detail levels hide the corresponding native crate and canopy at each exit when the module is active. With the module absent, the aircraft's original animation still plays. Independent objects can continue descending after that animation ends.

For an in-sim check use a ground-loaded PALLET, then wait until the AIRDROP ramp has finished opening in flight. In manual mode use the red control to arm, then READY/DROGUE and JUMP/REL. Watch from behind in the external view. Confirm that the pallets leave in sequence, the canopies open and remain visible past four seconds, the bay stays empty and a single drop appears in CDU RECALL. Also check the two AFCS tooltips. The lower-left PNL knob controls the lettering and the upper DISP knob controls the readouts.

## Original six review items

| Item | Evidence | Remaining work |
| --- | --- | --- |
| 1. EXEC | PROVEN IN SIM on the unchanged KHST–PBI–KMCO repeat. Both heartbeats advanced. D5 reported ACTIVE and both lower CDUs agreed. | The first failure did not reproduce. A boot timeout remains a hypothesis. |
| 2. CDU errors | OFFLINE ONLY | Implement FMS NOT READY and specific rejection feedback. |
| 3. SimBrief and NAV | PROVEN IN SIM for KMIA–KADW import, agreement across four CDUs, 92 points with a vector break, GPS OUT and NAV1 lock across INTC, KROCS, RUSSS and RMIRO. | The custom LNAV flag stayed zero. Cross-track error later reached about 3 NM. Approach and landing were not flown. |
| 4. ACT LEGS | OFFLINE ONLY for direct-to | Implement insert and delete for waypoints and airways, with MOD, EXEC and CANCEL while GPS OUT is active. |
| 5. TCAS | OFFLINE ONLY for the current display tests | Port mode selection, altitude filters, CDU page and PFD positioning. Both MAP modes still need the requested TA/RA exclusions. |
| 6. Path-limited commit | Completed in `4462b73` with 19 changes, zero deletions. | Keep using explicit paths in partial worktrees. |

## Current integration

- **PROVEN IN SIM** for loading the Charleston 1.2.3 and flightdeck 0.3.0 packages and the new audio trigger gauge. The live cockpit still exposed 17 missing overhead windows and all four loaded MFD functions contained the older fixed 90-degree MAP label. The dedicated WXR page intentionally uses 90 degrees.
- **Verified on disk** for the 12-file cockpit repair. The common readout adds eight environmental temperatures, four hydraulic temperatures and four hydraulic quantities. They are simulator estimates. APU EGT remains unavailable. The repair updates three overhead selectors, both CAT lever poses and the four MFD scripts at the base HTML paths. Charleston drops the repeating compass tick and adds a locally synthesized traffic advisory.
- **OFFLINE ONLY** for the spoken traffic advisory. Four displays sharing one traffic encounter produced one trigger. Check playback in the cockpit with an airborne advisory, including escalation and a second encounter after the first clears.
- **OFFLINE ONLY** for normal TAWS colors on forward MAP, centered MAP and PPI terrain. Check the transitions against known elevations in MSFS. The MAP weather sector remains 120 degrees. The PFD, WXR palette and north-up CHART stay unchanged.
- **OFFLINE ONLY** for radio call timing, clip levels and individual audio routes. Check for missing or overlapping sounds in the cockpit and exterior. The powered compass previously requested a five-second loop containing ten ticks.
- **OFFLINE ONLY** for MSFS 2020 compatibility checks, the revised fan controllers, wing flex, panel dimmers, the common alignment state and CAT lever positions. Four separate IRU-to-display assignments are still missing.

## Open flight checks

Reproduce the reported autopilot roll in a controlled offline simulator session. Investigate departure drift separately. Verify actual course tracking before testing coupled CAT I or II approaches. Automatic flare, touchdown and rollout are unimplemented. Investigate GPU device removals separately from the access violation seen on the KMIA flight. The reports do not identify a specific package as the cause.

The reflective part with two crosshairs is the fixed head-alignment mirror. The standby compass is on a separate hinge. **OFFLINE ONLY** for the four translucent amber starter lenses. Check the darker outer glass, thin gold bevel and brighter center in daylight and at night. With cockpit power, verify each handle lights amber only for its own active starter or during the common lamp test. The Charleston variation does not add inlet water or dust effects.
