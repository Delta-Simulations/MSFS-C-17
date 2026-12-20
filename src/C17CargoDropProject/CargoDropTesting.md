# Cargo drop helper: test plan

The C-17 package contains the cargo model, but AIObjects.exe is a separate
developer helper. Do not assume a normal aircraft installation starts it. This
proposal does not add autostart or redistribute the checked-in debug binary.

## Offline Windows check

From an x64 Visual Studio Developer Command Prompt, set SDK to the SimConnect
SDK directory you are qualifying. In a disposable output folder, compile
CargoDropDispatchTest.cpp with MSVC flags /EHsc /std:c++14 /DCHECK_CARGO_POLL,
include the SDK's include directory, and link its lib/SimConnect.lib. Use the
matching runtime DLL if required. The test mocks the position request, object
spawn and route submission. It does not connect to a running simulator.
Build the standalone AIObjects.cpp with the same flags minus /DCHECK_CARGO_POLL.
The old source fails the initial-green regression (without the new poll check);
the proposed source passes with it enabled.

## Still to qualify in both simulators

- Build against the corresponding SDK and run against each exact aircraft package.
  Verify the helper connects and identifies asynchronous SimConnect rejection.
- In offline MSFS, exercise a simulated cargo release. Verify that the initial
  light state does not spawn anything, one green transition assigns one cargo
  object, and that object visibly descends. Verify manual Z, X and C separately.
- Confirm whether the animal SimObject follows the submitted vertical route.
  A successful API return is not proof of visible descent. Asset/animation
  repair is separate: Cargo.xml references Deployed.gltf and the onboard gauge
  should consume one-shot timing thresholds rather than require a 20 ms window.
