# Ground vehicles and loading crew

The Cargo page can load and unload a single Abrams or an Abrams with two Oshkosh trucks. The mixed preset also supports staging on the apron. The controller pauses when the aircraft, ramp or cargo stations are unavailable. The mixed route takes 316 seconds before pauses. The trucks arrive first. Four workers handle eight truck chains from seconds 136–168 while the tank approaches. The last 62 seconds cover the tank restraints and the walk off. A complete unload brings the workers back up the ramp. Reversing partway through a walk retraces that clip.

The two drivers ride on their own truck pivots. Each interior LOD carries the four workers and their chain animations. Only the stock marshaller uses SimConnect. Its ground sample helps align the vehicles with the apron. Uneven terrain, abrupt reversals and rigid arm joints need visual review in MSFS. The nominal loads of 126,000 and 140,000 lb, vehicle scale and chain placements are artistic approximations for the simulator.

## Quick offline checks

Run from `SimCrew` in a fresh working copy. The first command needs Python, NumPy, SciPy and Pillow only. The next two exercise the marshaller with the MSFS 2024 SDK, PowerShell 7 and Node.js. Specify `-Sdk` for a custom SDK location.

```powershell
python -B tankturn_test.py --path-only
.\ApronFix\marshal\Build.ps1
node ApronFix/marshal/test.cjs
```

## Rebuilding with local inputs

**This is an incremental source proposal.** A stock checkout lacks the private Abrams baseline, motion cache, character library, armored vehicle and sound inputs. No simulator installation is performed. Keep generated files local. Use Python 3.12 with assertions enabled. The offline review used NumPy 2.5.4, SciPy 1.18.1 and Pillow 13.

- Set `C17_CARGO_INPUT` to a local package root containing Superspud's `human-library-animated` with the USA 1 and USA 2 walk models and shared textures.
- Set `C17_CARGO_FIXTURES` to the parent of `CrewRigid`, `FullRecovery`, `ConvoyReal` and the private `SimCrew` inputs. Both variables default to `Rigged/inputs`. Use absolute paths.
- The first two fixtures each need `changes.json` and `stage/deltasimulations-c17`. `release.py` pins their manifests. CrewRigid supplies both interiors, XML and layout. FullRecovery supplies the EFB, sound XML and original latch. ConvoyReal supplies the prior staged interior and worker animation buffers for retargeting. The shared scripts in `Rigged` include the original Abrams model, treads, audio, restraints and rig helpers. Rebuilding the baseline from stock is outside this build.
- Supply `SimCrew/armored/lod0.npz` and `lod1.npz` under the fixture root. To regenerate them, place the matching local `armoured+car.max` streams `ClassDirectory3` and `Scene` in `SimCrew/maxstudy` and run `python -B extract_max.py` there. Back in `SimCrew`, run `python -B armored/armored_model.py`, then `blender --background --factory-startup --python armored/decimate.py` with Blender 5.3. Cached fixture files take precedence.
- Provide the [foley inputs](SimCrew/soundcheck/CREDITS.md) in `SimCrew/soundcheck` under the fixture root. The latch uses armor-light, chainmail1, chainmail2, cloth, metal-small1 and metal-small2 as 48 kHz mono PCM16 WAVs.

After compiling the marshaller, run the following from `SimCrew`. Stop on any failure.

```powershell
python -B pack.py
python -B wire.py
python -B release.py
python -B ApronFix/build.py
python -B ApronFix/ship.py
node controls_test.cjs
node tablet_test.cjs
python -B tankturn_test.py --stage
python -B verify_steps.py
python -B ApronFix/test_cab.py
python -B ApronFix/test_workergeo.py
node ApronFix/test_aircraft.cjs
python -B ApronFix/inspect_stage.py
```

`SimCrew/stage` contains temporary motion rigs. `SimCrew/ApronFix/stage` holds a 19-file delta against CrewRigid, including both interiors, EFB, XML, audio, textures, layout and the marshaller. The final delta omits all six temporary human objects. Neither stage is a complete aircraft. Use the final delta only over a verified disposable copy of the matching baseline for offline testing.

## Credits and scope

The original tank source was a supplied M1A1 OBJ and maps. The supplied armored vehicle's markings suggest Oshkosh. Its exact model is unverified. No source models, converted meshes, character data, recordings or SDK binaries ship here. Check rights before sharing any generated assets.

- [Earlier character rig](CREDITS.md) and [foley sources](SimCrew/soundcheck/CREDITS.md).
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- Original tank audio tooling references CC0 recordings by [adr1911](https://freesound.org/people/adr1911/sounds/542582/), [qubodup](https://freesound.org/people/qubodup/sounds/187676/) and [77Pacer](https://freesound.org/people/77Pacer/sounds/425271/).
- Visual references include [Abrams cargo checks](https://www.dvidshub.net/image/7395454/816th-eas-hauls-m-1-a2-abrams-tank) and [M-ATV aboard a C-17](https://www.dvidshub.net/image/256106/us-air-force-delivers-first-m-atv-afghanistan).
