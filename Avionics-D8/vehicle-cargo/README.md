# C-17 vehicle cargo for MSFS 2024

**Cargo > Vehicles** puts the vehicle presets, bay preview and transfer controls together. Choose **Quick Add** to place a load with the ramp closed. Choose the animated option to watch the ground vehicles board, the crew secure the chains and the workers walk off the ramp. **Static Cargo** retains the original UH-60, pallet, ISU and fuel options. **Airdrop Cargo** retains the airdrop controls.

This is an optional source proposal on top of [the D8 changes](https://github.com/Delta-Simulations/MSFS-C-17/pull/14). The code in this directory builds offline review files. The stock package, flight model and default installer stay unchanged. The full aircraft build needs private intermediate files and locally supplied models.

| Mixed vehicle preview | DAP pair on board |
| --- | --- |
| ![Tablet preview of the tank and trucks with Stage and Quick Add](docs/ui-convoy.png) | ![Tablet showing two secured Black Hawks and the Remove button](docs/ui-dap-loaded.png) |

Both views show the EFB running against simulated aircraft variables in a desktop browser.

## Try the controller logic

From the repository root, run the following with Python 3.12 and Node.js 22 or newer. This check uses the Python and Node standard libraries. It requires no MSFS installation, models, SDK or npm install.

```sh
python -B Avionics-D8/vehicle-cargo/tests/run.py
```

The test assembles the actual vehicle and helicopter controllers. An in-memory simulator supplies the station weights and the same travel checkpoints as the model XML. The checks cover the gross-weight limit, interlocks, a brake pause, duplicate requests, missed writes, changed station values and the return to an empty bay. They also exercise both helicopter choices at 30 and 60 Hz.

## Review in the simulator

Park on a level, clear apron with the parking brake set. Finish any Tunner, FARP or airdrop operation and check both cargo stations. **Empty** clears both stations. Only use it when you intend to remove the current load. Browsing the four choices does not load cargo.

| Selection | Forward / aft in lb | Loading | Clearing the bay |
| --- | ---: | --- | --- |
| M1A1 Abrams | 63,000 / 63,000 | Lower ramp and load, or Quick Add | Lower ramp and unload |
| Abrams + 2 Oshkosh | 77,000 / 63,000 | Stage, lower ramp and load, or Quick Add | Unload, then clear the stage |
| 2 × MH-60M DAP | 12,511 / 12,511 | Quick Add | Remove |
| 2 × 160th SOAR | 12,511 / 12,511 | Quick Add | Remove |

- **Ground transfers.** The solo sequence takes 142 seconds and the mixed sequence takes 316 seconds, before pauses and ramp travel. The mixed route brings the trucks in first. Two drivers stay seated in their cabs. Four workers attach the truck restraints while the Abrams approaches, secure the tank and leave via the ramp. Unloading brings the crew back. A separate MSFS marshaller guides staging. The route is scripted and cannot detect nearby obstacles.
- **Helicopters.** Both pairs are static loads with folded main blades, tail folds, chocks, chain restraints and protective covers. The pair appears once the preset and both payload stations agree. The two variants have the same simulated weight but distinct model selections.
- **Interlocks.** Confirm the tablet pauses with the brake released or another service active. For a missed payload write, check the values before retrying. If another system has changed the stations, **Keep external weights** releases the reservation and leaves those values untouched.
- **Power and navigation.** The top-right **PWR** button blanks the tablet. Press it again to restore the display. Check a loaded pair through a power cycle and a visit to Aircraft, then remove it. Confirm both stations clear and the normal cargo presets are available again.

Weights, vehicle scale, restraint positions and timing are estimates for this simulation. Use the simulator's own limits. This project provides no real-world loading guidance.

## Build and verify the two layers

1. Follow the [ground build and credits](C17-Abrams/Rigged/GROUND.md). Build the final ApronFix stage using the matching Abrams baseline, motion data, crew library, vehicle and audio inputs. Only the stock guide uses SimConnect. The crew and drivers are part of both interior model detail levels.
2. Follow the [helicopter and EFB build](C17-Black-Hawks/HAWKS.md) with that ground stage and the local Delta H-60. The builder checks the ground EFB, model XML and both interior models before adding the helicopter presets and shared tablet controls.
3. From the repository root, run `python -B Avionics-D8/vehicle-cargo/tests/check_stages.py`. This checks file hashes, layout sizes, the handoff between layers and preservation of unrelated layout entries. It rejects obsolete crew wrappers.

The two stages are incremental outputs. Neither is a stand-alone aircraft. Keep local fixture sets, generated aircraft files, third-party meshes and textures, source recordings and SDK binaries outside Git. The review includes no 8K livery files. A clean build from stock sources still needs a reproducible Abrams baseline and a plan for licensed assets.

## Remaining checks

Verify aircraft selection, ground contact on sloped aprons, the guide and both drivers, crew and chain timing in both directions, audio levels and close-to-distant camera transitions. On each helicopter pair, check clearances with the ramp moving and closed. Confirm power cycling and loading in the simulator, then compare frame times with an empty aircraft.
