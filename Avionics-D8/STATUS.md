# D8 test status for Charleston 3.3

A file hash confirms the installation on disk. A runtime check is still needed for overlapping gauges because a loaded Community package can lose a file conflict.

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
- **OFFLINE ONLY** for the staged cockpit repair. Three assets update the common readout, three overhead selectors and both CAT lever poses. The readout adds eight environmental temperatures, four hydraulic temperatures and four hydraulic quantities. They are simulator estimates. APU EGT remains unavailable. Four MFD scripts are staged for the base HTML paths. The Charleston sound definition excludes the repeated compass tick. The patch also updates both affected layouts.
- **OFFLINE ONLY** for the new display appearance and terrain thresholds. Inspect MAP and centered MAP, WXR and terrain independently. The MAP overlay uses a 120-degree weather sector. Relative terrain is amber below 1,000 ft of clearance, bright yellow below 500 and red below 100. These are simulator display settings. Check all four displays in a fresh session.
- **OFFLINE ONLY** for radio call timing, clip levels and individual audio routes. Check for missing or overlapping sounds in the cockpit and exterior. The powered compass previously requested a five-second loop containing ten ticks.
- **OFFLINE ONLY** for MSFS 2020 compatibility checks, the revised fan controllers, wing flex, panel dimmers, the common alignment state and CAT lever positions. Four separate IRU-to-display assignments are still missing.

## Open flight checks

Reproduce the reported autopilot roll in a controlled offline simulator session. Investigate departure drift separately. Verify actual course tracking before testing coupled CAT I or II approaches. Automatic flare, touchdown and rollout are unimplemented. Investigate GPU device removals separately from the access violation seen on the KMIA flight. The reports do not identify a specific package as the cause.

The reflective part with two crosshairs is the fixed head-alignment mirror. The standby compass is on a separate hinge. **OFFLINE ONLY** for the four clear starter lenses. With cockpit power, verify each handle lights amber only for its own active starter or during the common lamp test. The Charleston variation does not add inlet water or dust effects. Cargo animation work remains paused.
