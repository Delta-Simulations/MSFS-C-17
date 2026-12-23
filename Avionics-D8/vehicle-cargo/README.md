# C-17 vehicle cargo for MSFS 2024

**Cargo > Vehicles** puts the vehicle presets, bay preview and transfer controls together. The ground and helicopter builds provide four presets. The optional [M777A2 build](m777/README.md) adds a fifth. All five support **Quick Add** and **Quick Unload**. Both leave the ramp in its current position. Choose the animated option to watch the ground vehicles board, the crew secure the chains and the workers walk off the ramp. **Static Cargo** retains the original UH-60, pallet, ISU and fuel options. **Airdrop Cargo** retains the airdrop controls.

This is an optional source proposal on top of [the D8 changes](https://github.com/Delta-Simulations/MSFS-C-17/pull/14). The code in this directory builds offline review files. The stock package, flight model and default installer stay unchanged. The full aircraft build needs private intermediate files and locally supplied models.

| Secured mixed load | DAP pair on board |
| --- | --- |
| ![Tablet showing the secured convoy with Unload and Quick Unload](docs/ui-convoy-loaded.png) | ![Tablet showing two secured Black Hawks and Quick Unload](docs/ui-dap-loaded.png) |

Both views show the EFB running against simulated aircraft variables in a desktop browser.

## Try the controller logic

From the repository root, run the following with Python 3.12 and Node.js 22 or newer. This check uses the Python and Node standard libraries. It requires no MSFS installation, models, SDK or npm install.

```sh
python -B Avionics-D8/vehicle-cargo/tests/run.py
```

The test exercises the original vehicle and helicopter controllers and the optional M777A2 extension. An in-memory simulator supplies the station weights and the same travel checkpoints as the model XML. The checks cover the gross-weight limit, interlocks, a brake pause, duplicate requests, missed writes, changed station values and the return to an empty bay. They also exercise both helicopter choices and the six-model load at 30 and 60 Hz.

## Review in the simulator

Park on a level, clear apron with the parking brake set. Finish any Tunner, FARP or airdrop operation and check both cargo stations. **Empty** clears both stations. Only use it when you intend to remove the current load. Browsing the choices does not load cargo.

| Selection | Forward / aft in lb | Loading | Clearing the bay |
| --- | ---: | --- | --- |
| M1A1 Abrams | 63,000 / 63,000 | Lower ramp and load, or Quick Add | Lower ramp and unload, or Quick Unload |
| Abrams + 2 Oshkosh | 77,000 / 63,000 | Stage, lower ramp and load, or Quick Add | Unload and clear the stage, or Quick Unload |
| 2 × MH-60M DAP | 12,511 / 12,511 | Quick Add | Quick Unload |
| 2 × 160th SOAR | 12,511 / 12,511 | Quick Add | Quick Unload |
| 6 × M777A2 (optional) | 30,000 / 30,000 | Quick Add | Quick Unload |

- **Quick Unload.** With the aircraft parked and the brake set, wait for the load to be secured and the crew to finish. Select **Quick Unload** to skip the departure sequence. Verify that both station weights clear, the bay diagram empties and the ramp stays in place. Repeat with the ramp open and closed. For a ground load, **Unload** still runs the animated sequence.
- **Ground transfers.** The solo sequence takes 142 seconds and the mixed sequence takes 316 seconds, before pauses and ramp travel. The mixed route brings the trucks in first. Two drivers stay seated in their cabs. Four workers attach the truck restraints while the Abrams approaches, secure the tank and leave via the ramp. Unloading brings the crew back. A separate MSFS marshaller guides staging. The route is scripted and cannot detect nearby obstacles.
- **Helicopters.** Both pairs are static loads with folded main blades, extended tails, upright stabilators, scissored tail blades, chocks, chain restraints and protective covers. The pair appears once the preset and both payload stations agree. The two variants have the same simulated weight but distinct model selections.
- **M777A2s.** Look for three pairs in the bay and six numbered positions on the tablet. The stands and chains should appear with the load. Quick Unload should clear the diagram and restore all 24 wall tensioners.
- **Interlocks.** Confirm the tablet pauses with the brake released or another service active. For a missed payload write, check the values before retrying. If another system has changed the stations, **Keep external weights** releases the reservation and leaves those values untouched.
- **Power and navigation.** The top-right **PWR** button blanks the tablet. Press it again to restore the display. Check a loaded pair through a power cycle and a visit to Aircraft, then remove it. Confirm both stations clear and the normal cargo presets are available again.

Weights, vehicle scale, restraint positions and timing are estimates for this simulation. Use the simulator's own limits. This project provides no real-world loading guidance.

## Build and verify the two layers

1. Follow the [ground build and credits](C17-Abrams/Rigged/GROUND.md). Build the final ApronFix stage using the matching Abrams baseline, motion data, crew library, vehicle and audio inputs. Only the stock guide uses SimConnect. The crew and drivers are part of both interior model detail levels.
2. Follow the [helicopter and EFB build](C17-Black-Hawks/HAWKS.md) with that ground stage and the local Delta H-60. The builder checks the ground EFB, model XML and both interior models before adding the helicopter presets and shared tablet controls.
3. From the repository root, run `python -B Avionics-D8/vehicle-cargo/tests/check_stages.py`. This checks file hashes, layout sizes, the handoff between layers and preservation of unrelated layout entries. It rejects obsolete crew wrappers.

The two stages are incremental outputs. Neither is a stand-alone aircraft. Keep local fixture sets, generated aircraft files, third-party meshes and textures, source recordings and SDK binaries outside Git. The review includes no 8K livery files. A clean build from stock sources still needs a reproducible Abrams baseline and a plan for licensed assets.

For the optional third stage, follow the [distance model build](../landing-gear/distance/README.md). This step uses the completed helicopter stage and a matching copy of the detailed exteriors.

### Optional restraint upgrade

After the distance stage, follow the [chain and rack build guide](tie_downs/README.md). Both Abrams presets use 16 chains. The trucks and both MH-60M pairs also get new fittings. The guide includes renders, triangle counts and the required offline inputs.

In the simulator, check that all six racks show four tensioners each in an empty bay. A secured solo Abrams leaves eight tensioners on the walls. A mixed load or either helicopter pair leaves the racks empty. Verify that unloading restores all 24, including with **Quick Unload**.

### Optional six-M777A2 load

The [M777A2 build and checks](m777/README.md) use the restraint upgrade and the matching four-preset tablet. Supply the licensed model locally. This step adds a single static load with timber supports, wheel pads and 24 chains.

| Ramp view | Six positions on the EFB |
| --- | --- |
| ![Six green howitzers on timber supports](docs/m777-ramp.jpg) | ![Six positions and Quick Unload on the Cargo page](docs/ui-m777-loaded.png) |

## Remaining checks

Verify aircraft selection, ground contact on sloped aprons, the guide and both drivers, crew and chain timing in both directions, audio levels and close-to-distant camera transitions. On each helicopter pair, check clearances with the ramp moving and closed. Confirm power cycling and loading in the simulator, then compare frame times with an empty aircraft.
