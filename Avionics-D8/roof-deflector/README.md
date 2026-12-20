# Optional C-17 roof, air deflectors and SATCOM fairing

Stages the revised external roof, the aft SATCOM fairing, and the left/right recessed air deflectors on the three tested C-17 model variants. The EFB gets a visual fairing toggle and manual deflector controls. Automatic deflector movement follows the simulated door indications. The SATCOM toggle only changes the fairing's visibility; this does not implement communications.

This is a source-only tool for a matching pre-roof **compiled review copy**. It does not install anything or change the stock package, and does not run as part of the avionics installer. Do not apply it over an existing wheel/bay or roof mod. It intentionally refuses mismatched inputs instead of replacing whole aircraft files with a different build.

From this folder in PowerShell, with Python and Node installed:

```powershell
python -m pip install -r requirements.txt
python -B stage.py PATH_TO_PRE_ROOF_PACKAGE UNUSED_OUTPUT_FOLDER
```

Use a disposable source copy with all three supported exterior variants, the D8 EFB template and a valid layout. The script verifies ten input fingerprints before writing. It produces a partial overlay under `patch/` and a `verified-payloads.json` receipt. Apply that overlay only to a disposable copy of the same package for review. A new layout is written in output, with all unrelated rows preserved. The exact test toolchain is recorded in `requirements.txt`; model outputs are fingerprinted so changes in numerical-library behavior cannot pass silently.

**Order for a combined exterior review:** stage these visuals first, apply them to a disposable compiled copy, then stage the optional [landing gear](../landing-gear/README.md) on that copy. Apply the [hangar stance](../hangar-stance/README.md) last when its input hashes match. Keep that workflow separate from an installer that selects `RR17Exterior.gltf`.

**Evidence:** ten payloads reproduced byte-for-byte from the revised local release (three model/BIN/XML variants and the EFB). Offline checks exercised model structure, valid buffer ranges, animation channels and left/right deflector and door transitions at three update rates. In-sim visual, EFB and performance acceptance are still open.
