# Charleston personal audio

These tools produce local MSFS 2024 test packages. The recordings, completed livery, original Delta package and assembled ZIPs are excluded from Git. Use authorized copies of the media. See [the source list](sources.json) and the checksums in [alerts.py](alerts.py). The public source alone cannot recreate the licensed personal mix.

## Inputs

Use Python 3.12 or newer with NumPy, SciPy and Windows PowerShell with an English SAPI voice. Start in Avionics-D8. Set `$a` to the installed Delta 4.7.0 directory and `$qa` to an external D8-screen-qa directory containing the [V3.2 and V3.3 paint stages](../paint-8k/README.md). Build the current D8 gauges first.

Place the catalog videos under `charleston-audio/sources` as numeric MP4 filenames. The personal mix also expects `cloudnine-audio.m4a`, `free-sounds.m4a`, and the separate cockpit MP3 supplied as `$mp3`. The decoder goes under `charleston-audio/lib/imageio_ffmpeg/binaries/ffmpeg*.exe`. Each stage verifies its required inputs. Preserve a previous release's verification records when testing a new build.

```powershell
$audio = Join-Path $qa 'charleston-audio'
python -B sound-pack/build.py "$a" "$audio"
python -B sound-pack/alerts.py "$a" "$audio" "$mp3"
python -B tests/charleston-mix.py "$a" "$audio"
python -B tests/charleston-triggers.py "$a"
python -B sound-pack/stage-local.py "$a" "$qa"
python -B sound-pack/stage-v33.py "$a" "$qa"
python -B tests/charleston-v33.py "$a" "$qa"
```

The intermediate 3.2 build still uses the Delta bank. The 3.3 variant explicitly selects its own unsuffixed sound directory with 96 WAVs, 108 WaveData events and no bank reference. Ten additional height calls use local speech synthesis. The shared SYS gauge supplies the new pulses. A release check verifies file integrity, levels, loop joins and references. Playback and application of the HTML gauge overrides require separate in-sim checks.

## Scope of the upgrade scripts

`install-v33.ps1` is a historical, receipt-specific upgrade for an exact installed 3.2 pair. The default mode verifies the pair without installing. It does not support a clean installation or upgrading an arbitrary version. Do not rebuild the old manifest to bypass a failed identity check.

## Charleston 3.3 repairs

These steps apply only to a matching 3.3 installation with its original local receipts. They require a recent Node.js with `JSON.rawJSON`, PowerShell 7 and the local speech tools above. The stage commands write outside Community. Close MSFS before applying a patch. Each dry run checks both the original and replacement files. The installer saves the previous files and an installation receipt in the patch directory.

1. Skip this step if `cockpit-fix-3` is already installed. The repair puts the four verified FlightDeck gauges at the base aircraft paths, updates the cockpit controls and overhead readout, removes the repeating compass tick and adds a locally generated “Traffic, traffic” cue. The shared D5 gauge triggers it once per airborne encounter when aural alerts are active.

```powershell
$community = Split-Path -Parent $a
$patch = Join-Path $qa 'charleston-v33/cockpit-fix-3'
node sound-pack/stage-cockpit-fix.cjs "$a" "$qa"
./sound-pack/apply-cockpit-fix.ps1 -Patch $patch -Community $community
```

   After the dry run passes, repeat the last command with `-Install`. Check all four active MFDs, the overhead, CAT detents and sound in a new session.

2. The normal terrain update applies to both copies of each MFD after the cockpit repair. If staging reports all gauges already match, stop here. Otherwise check the new patch with the terrain switch.

```powershell
$community = Split-Path -Parent $a
$patch = Join-Path $qa 'charleston-v33/terrain-1'
node sound-pack/stage-terrain.cjs "$a" "$qa"
./sound-pack/apply-cockpit-fix.ps1 -Patch $patch -Community $community -Terrain
```

   After the dry run passes, repeat the last command with `-Install` and keep `-Terrain`. Check forward MAP, centered MAP and PPI with terrain selected. The [color table](../README.md#d8-navigation-and-terrain-revision) covers normal mode only.
