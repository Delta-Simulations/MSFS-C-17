# RR17 avionics for MSFS 2024

**OFFLINE ONLY** for this TypeScript conversion. The simulator loads the generated JavaScript. No extra runtime or TypeScript support is required inside MSFS.

## Where to edit

| Area | Start here |
| --- | --- |
| CDU pages and keypad | [cdu/index.ts](cdu/index.ts), [Keys.ts](cdu/Keys.ts), [Panel.ts](cdu/Panel.ts) |
| Facility lookup and duplicate selection | [cdu/Navigation.ts](cdu/Navigation.ts) |
| SimBrief transfer and procedure parsing | [shared/SimBrief.ts](shared/SimBrief.ts), [Procedures.ts](shared/Procedures.ts) |
| WTLine startup, route acceptance and synchronization | [fms/index.ts](fms/index.ts), [RouteComparison.ts](shared/RouteComparison.ts), [ActivePlan.ts](fms/ActivePlan.ts) |
| Lateral and vertical guidance | [Guidance.ts](fms/Guidance.ts), [Motion.ts](fms/Motion.ts), [Vertical.ts](fms/Vertical.ts) |
| Calculated path and ND | [Path.ts](fms/Path.ts), [RouteReader.ts](shared/RouteReader.ts), [Navigation.ts](mfd/Navigation.ts) |
| MFD, PFD, engine, terrain and radar | [mfd/index.ts](mfd/index.ts), [Primary.ts](mfd/Primary.ts), [Systems.ts](mfd/Systems.ts), [Layers.ts](mfd/Layers.ts) |
| NAV DISPLAY and receiver data | [shared/NavDisplay.ts](shared/NavDisplay.ts) |
| Cockpit clocks and DIST windows | [clock/index.ts](clock/index.ts), [Display.ts](clock/Display.ts), [model and buffer mapping](../../../../Avionics-D8/source/auxiliary.cjs) |
| HUD and tablet | [hud/index.ts](hud/index.ts), [Map.ts](efb/Map.ts), [Routes.ts](efb/Routes.ts) |

Each CDU and MFD position has a short entry file with its own instrument identifier. Edit the shared modules to change behavior. The hidden FMS owns the active plan. Unexecuted edits stay local to the CDU. Simulator APIs are declared in [Simulator.d.ts](Simulator.d.ts). Typing is incremental, with dynamic types remaining at some SDK and page boundaries.

## Build and test

Use Node 24 at the repository root with the repository's TypeScript 4.1.6 and Rollup 2.80.0 dev dependencies installed. To install just the two build tools in a clean checkout, use the following PowerShell commands.

```powershell
npm install --prefix .rr17-tools --no-save --ignore-scripts --no-audit --no-fund typescript@4.1.6 rollup@2.80.0
$env:NODE_PATH = (Resolve-Path .rr17-tools/node_modules).Path
npm run build:d8
npm run test:d8
```

The [builder](../../../../Avionics-D8/build.cjs) uses a separate entry list because these gauges register themselves with Coherent. Each output is a self-contained ES2017 script. `npm run check:d8` type-checks and compares all 14 outputs with the overlay without writing to it. `npm run test:d8` also checks instrument registration, motion, terrain texture validation, route loading, edits and guidance against synthetic inputs. These commands leave the installed aircraft untouched.

Keep the Microsoft runtime SDKs, Natural Earth atlas and licensed QR code library as vendor JavaScript. The pedestal model builder and tests run in Node. See the [overlay instructions](../../../../Avionics-D8/README.md) for installation and live validation.
