# C-17 D8 flight deck, airdrops and landing gear

**Draft for simulator testing.** This proposal builds on `avionics-d8-typescript` at [dfdfe09](https://github.com/Im561/MSFS-C-17/commit/dfdfe090cff17f06c2f5e2f0e68a6b5e601bd2b6). The cockpit overlay, independent cargo package and exterior generator can be reviewed separately. The renders below show the models under studio lighting. In-sim appearance and performance still need a flight test.

| Review area | Start here | What to check |
| --- | --- | --- |
| Cockpit | [TypeScript](../src/instruments/src/RR17/) · [cockpit builders](source/) · [test guide](README.md) | Controls on both sides, displays and tablet synchronization |
| Airdrops | [Cargo 1.0.17](world-cargo/README.md) · [release gauge](overlay/SimObjects/Airplanes/C17/Panel/SYS/C17-SYS-AIRDROP.xml) | One crate per position, visible black canopies and continuous motion through touchdown |
| Exterior | [Landing gear and door generator](landing-gear/README.md) | Ground contact, moving doors, tire rotation and frame time |

## Full CDU and MFD implementation

The [instrument source map](../src/instruments/src/RR17/README.md) links the editable TypeScript. The [build](build.cjs) emits the JavaScript loaded by MSFS. The [panel configuration](overlay/SimObjects/Airplanes/C17/Panel/panel.cfg) assigns the gauges and the [cockpit model](overlay/SimObjects/Airplanes/C17/model/C17INT.xml) connects the hardware controls.

| Instrument | Included in this branch | Review in the simulator |
| --- | --- | --- |
| [Four CDUs](../src/instruments/src/RR17/cdu/) | [Upper and lower gauges](overlay/html_ui/Pages/VCockpit/Instruments/C17/RR_CENTER_01/) for both seats, keypad and line-select handling, facility lookup, route drafts, procedures, active and secondary legs, EXEC, progress, performance and airdrop pages | Edit a route on one CDU. Check that the other scratchpads remain independent and all CDUs show the accepted active route after EXEC. |
| [Four MFDs](../src/instruments/src/RR17/mfd/) | [MFD1 through MFD4](overlay/html_ui/Pages/VCockpit/Instruments/C17/RR17_D1/) with 12 formats across PFD, compass, forward MAP, CHART, centered MAP, traffic, SKE, radar, normal ENG, expanded ENG, oil and CFG | Check seat-specific range, map layers, weather and terrain. Cycle ENG and check the CFG flap index, gear, trim and brake temperatures. |
| [Shared flight plan](../src/instruments/src/RR17/fms/) | [Shared navigation and traffic](../src/instruments/src/RR17/shared/), [tablet](../src/instruments/src/RR17/efb/) and hidden FMS gauge | Compare the active leg, waypoint and route line on both sides. Edit AD01 or AD02 in the tablet, then change it on a CDU and check both directions. |

**Centered MAP check.** On each CDU select INDEX, R5 MFD MODE, then L5 SELECT. Use L2 or R2 to cycle the selected display through MAP, compass, CHART and centered MAP. The ND bezel button should follow the same order. The command and display fields should settle on CTR/CTR. With centered MAP on MFD 2 or 3, try SKE, L3 SHOW SKE and R3 RESTORE on that side. The same centered view should return. The [regression test](tests/ske-check.cjs) covers all four heads.

**Coverage limits.** The [GRP obstacle layer](README.md#optional-ground-references) uses a separately generated local database. SKE has a display and controls but no formation link. TAC and ETAC have no live guidance feed. The native simulator determines available traffic, weather and terrain data.

## Cockpit controls and displays

| Area | What changes in this proposal |
| --- | --- |
| CDU and tablet | Open **INDEX → NEXT PAGE → L5 AIRDROP** on any of the four CDUs. AD01 and AD02 share edits with the in-cockpit tablet. Selection, edits, deletion and reload work in both directions. Each CDU keeps its own scratchpad and page. Recall is read-only. The pages include waypoints, data, ballistics, flight data, progress, chute options, COMBO and HALO. These are simulator planning fields. They do not compute a real release solution. |
| Left and right controls | Reconnects 24 physical line-select keys on the two lower CDUs, separates the two HUD folding controls and adds seat-specific map selections and secondary-route controls. The HUDs still share display content. The AFCS PNL and DISP tooltips now distinguish the legend and readout dimmers. |
| Fire and auxiliary panels | The fire loop tests latch for six seconds so one mouse can click A and B in succession. Both must overlap for the common annunciator test. The auxiliary display has power, brightness, keys, a cursor and test indications. Its test page does not simulate a defensive sensor. |
| Navigation and radar | The radar controls drive mode, test and gain on the MFDs. The normal detent shows WX AUTO. Low and high gain show WX MAN. The full-screen test pattern has a magenta center. WX uses native precipitation and rebinds after a map surface changes. Tilt is an indication only. A clear sweep is valid in dry weather. The sim feed supplies no predictive windshear or turbulence classification. |
| Maps and TAWS | Updates the forward, centered and chart views, range rings, course and guidance cues, declutter and optional ground references. Low flat terrain stays dark on the ground with **TAWS RWY** selected by weight on wheels. In flight the normal palette returns. The [terrain table](README.md#d8-navigation-and-terrain-revision) gives the bands. The optional obstacle generator requires a separate FAA data file. |
| Flight and system pages | Each RA/BA button below F/D changes its own primary altitude scale. MIN SET stays separate. ENG and EXP revise EPR tapes, limits, throttle cues and timers. CFG shows trim, spoilers, slats, gear, brake data and selected flap index. The 0–100 index selector sets a reference and leaves the actual flap lever alone. Missing individual brake measurements show dashes. |
| Traffic and formation | SKE shows available navigation and traffic information. Without a formation link, it reports missing SKE data. TCAS traffic remains distinct. UNABLE RNP requires an active GPS mission and fresh accuracy inputs. |
| Starter handles | The four starter lenses gain a translucent amber cover, bevel, reflector and bulb maps. The individual lamp channels control the illumination. |

## From ramp to touchdown

| Lines extending | Canopy open | After landing |
| --- | --- | --- |
| ![Black parachute streaming behind a crate](review/trailing.webp) | ![Inflated canopy with a long suspension line](review/open.webp) | ![Settled fabric next to a grounded crate](review/landed.webp) |

1. **Rollout.** The aircraft gauge sequences 22 pallets in 11 pairs. The first pair exits at 1.00 second, followed by a pair every 0.375 seconds. The last clears at 4.75 seconds. The gauge accounts for the payload once at animation key 48, about 5.17 seconds after release.
2. **Separation.** Both cockpit detail models hide the corresponding onboard pallet and chute at each managed exit. The optional MSFS 2024 module preloads a separate object at the moving pallet center. The first 0.65 seconds smooth the transition. The aircraft-relative animation remains available if the module is absent.
3. **Opening.** The black canopy streams aft, extends its lines and inflates. Opening starts 1.85–2.01 seconds after exit and takes 2.10 seconds. All three airborne detail models default to an open canopy. If animation feedback stays missing or stale above 25 m, the module can try one replacement and keep the original visible until the replacement is ready.
4. **Descent.** Version 1.0.17 continues writing world position through the last 96 m. The old approach could leave a crate stationary between updates of the slower model animation. The open-canopy descent rate remains 8 m/s. Timing varies slightly between loads, and the dispersed landing positions are retained.
5. **Landing.** A terrain probe tracks the surface. At touchdown the canopy folds to one side over 1.90 seconds and a grounded model takes over. The module tracks up to four releases in the flight and can restore culled loads. Simulator draw distance and object limits still apply.

## Roof, air deflectors and SATCOM fairing

The [optional exterior staging tool](roof-deflector/README.md) builds the revised roof, recessed air deflectors and visual SATCOM fairing, plus the corresponding EFB controls, from a verified compiled baseline. Stage these visuals before landing gear on a disposable copy. This does not change the stock installer.

## Landing gear and doors

| Previous parked position | Revised parked position |
| --- | --- |
| ![Previous main doors above the tires](review/door-previous.png) | ![Lowered doors covering the upper tires](review/door-lowered.png) |

The main doors now settle lower after the trucks turn clear. The outboard doors rotate another 28.5° between gear keys 55 and 100. The links follow their attachment points. In this studio pose the lower edges sit about 61 cm above the floor. Actual ramp height depends on strut compression.

| Aft corner and fairing | Main door reinforcement |
| --- | --- |
| ![Aft corner with the gear down](review/door-aft.png) | ![Main door ribs, fasteners and link pivot](review/bay-main.png) |

The upper aft tip curves down another 55 mm. The adjoining fairing follows the same contour with the gear up. The inboard doors have shallow recesses for the tire shoulders. All eight door interiors carry ribs and fasteners.

| Main truck | Nose gear |
| --- | --- |
| ![Hydraulic lines on the isolated main truck](review/bay-lines.png) | ![Nose doors, links and steering cylinders](review/bay-nose.png) |

![Twin springs and clipped hydraulic lines on the main brace](review/bay-springs.png)

The new parts follow the original gear pivots. The hose sections are rigid. The details, paint and door angles are visual estimates from photographs. These are studio renders with some surrounding parts hidden to show the hardware.

| Main wheel | Nose wheel |
| --- | --- |
| ![Rebuilt main tire and slotted rim](review/main-wheel.png) | ![Nose tire and recessed hub](review/nose-wheel.png) |

The 12 main wheels and two nose wheels have rounded shoulders, four modeled tread grooves, worn rubber, raised sidewall markings, separate hub hardware and valve stems. The existing pivots, spin tracks, steering, contact points and suspension stay in place. A loaded tire can still show a sharp cut at the pavement because the mesh has no dynamic sidewall bulge.

The active wheel meshes increase from 19,072 to 150,692 triangles. The first bay pass adds 36,136 triangles and the new hardware adds 80,746 per exterior. The tested exterior has one active detail level. See the [build guide and checks](landing-gear/README.md) for supported models and measurements.

## Integration and evidence

Use **separate aircraft copies** for the two exterior workflows. The cockpit installer expects the original Delta 4.7.0 exterior binary and can select its own `RR17Exterior.gltf`. The gear generator targets supported pre-wheel layouts using `C17.gltf`. Combining those workflows in a single installer remains open. The cargo package requires a matching D8 release gauge and visibility bindings. It builds separately for MSFS 2024.

| Offline check | Result |
| --- | --- |
| D8 cockpit | 16 generated gauge outputs and the pedestal assets checked. The regression suite passed with the installed cockpit fixtures, including both native cargo detail models. The installer passed dry runs for the 2020 and 2024 profiles on a local fixture. |
| Cargo rebuild | The SDK build produced 33 files. All 31 model and configuration files matched the tested package byte for byte. SDK metadata and layout timestamps can vary. |
| Ramp alignment | Across 22 exits at both cockpit detail levels, the largest center mismatch was 0.49 mm in the offline comparison. |
| Descent replay against 1.0.15 | At 60 fps with a 15 Hz animation clock, the share of held frames between 80 and 10 m fell from 75% to 0%. The largest step fell from 0.538 m to 0.135 m. All 22 touchdown frames matched. These figures measure a controlled replay. |
| Canopy fault tests | The mock host exercised missing, delayed and frozen animation feedback as well as failed replacement. The tests checked for duplicate visible crates. The sim can still cull objects independently. |
| Gear geometry | Both supported exterior layouts passed offline checks. Regeneration of the later three variants matched six model files and eight DDS textures byte for byte. Each model passed 201 gear keys and 162 steering poses. Minimum sampled tread clearance under the closed exterior was 9.77 mm. Existing tire overlap with internal ribs at keys 0–14 did not worsen. |

### Flight test checklist

- [ ] Edit AD01 from the tablet and a CDU, switch to AD02, then confirm recall and independent scratchpads. Check both lower CDU key banks, HUD fold controls, fire test and flap index.
- [ ] Compare dry and rainy WX sweeps, radar test and failure states. Check ground terrain at a flat runway and confirm the airborne palette at liftoff.
- [ ] Watch the ramp from behind and from the side. Check for overlapping crates, a missing canopy, stutter in the last 100 m and a jump at touchdown. Turn away, return and check the settled loads at different zoom levels.
- [ ] Cycle the gear on both sides. Watch the main doors settle after the trucks turn, check rod alignment and look for a gap at each aft corner with the gear up. Check nose door timing and steering.
- [ ] Compare taxi and takeoff wheel rotation and tire contact at different weights. Measure exterior frame time before and after, including a multi-aircraft scene.

### Existing work and separate proposals

The base branch already includes the Charleston 8K paint tools, fan rotation and blur driven by each engine's N1, removal of the inlet vapor effect, spool and takeoff tuning, and earlier cockpit lighting and navigation work. This draft leaves those changes in place. The later cabin sound experiment covers tire roll, pavement joints, panel rattle, mechanical gear travel and takeoff ambience. It remains a separate proposal. No new recordings or sound-pack edits are included. The local roof and air-deflector modifications are also outside this diff.

This project is for Microsoft Flight Simulator only.
