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

For the local 3.3 installation described in [the status report](../STATUS.md), run `node sound-pack/stage-cockpit-fix.cjs "$a" "$qa"` once to generate an **offline** repair in `charleston-v33/cockpit-fix-2`. The script checks the original aircraft, existing 3.3 receipt, generated cockpit model and both package trees. It writes three cockpit assets including the clear starter covers, the four MFD scripts at the paths the simulator actually used, and the Charleston sound definition without the repeating compass tick. Two updated layouts and a change manifest accompany those files. It leaves the simulator untouched. Apply only to matching versions with MSFS closed. Test all four active MFDs, the overhead, CAT detents and sound in a new session.
