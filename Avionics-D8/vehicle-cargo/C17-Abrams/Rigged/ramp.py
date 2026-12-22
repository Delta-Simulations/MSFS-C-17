"""C-17 interior contact line in model space, all dimensions in metres.

Measured from the installed Delta C17int.gltf + RR17Cockpit.bin. The interior
has +Y up and +Z forward. Travel onto the aircraft increases Z. Transforms
use the final samples of Ramp_main, Ramp_top and Ramp_toes at 100/100, not
the bind pose or the 50/100 airdrop position. Top faces were sampled in both
track lanes around abs(X)=1.45, bridging narrow slots and hinge cutouts.

The ramp is fully down when L:C17_CargoDoor_POS is 100, LIGHT BEACON:5 is
true and LIGHT BEACON:4 is false, after the animations settle. C17INT.xml
gives the main and top channels Lag=10 and the extensions Lag=7. Allow 15
seconds of simulator time from activation before starting a drive. Reset
the wait when the command changes. C17-SYS-ENG.xml forces 50 when airborne
or above 5 m/s. For a ground load, check SIM ON GROUND, BRAKE PARKING
POSITION and abs(GROUND VELOCITY) <= 0.10 m/s throughout.

Apron height assumes static_pitch=0 and static_cg_height=12.08 ft, a level
surface and the model origin at the datum. Actual terrain, pitch and gear
compression will vary. The apron-to-toe gap (~8 cm) is a visual bridge in
this path. The glTF has no apron geometry. The measured lip rises at two
short steps; use the whole track footprint to fit a rigid vehicle rather
than differentiating a single contact point for its attitude.
"""

FLOOR_Y = -1.701824
APRON_Y = -12.08 * 0.3048
TOE_Z = -16.19183
HINGE_Z = -7.15050


def profile():
    """Return increasing (glTF z, glTF y) support points for linear interpolation.

    No track clearance, shoring thickness or model-origin offset is included.
    The two apron points are nominal. All other stretches follow the visible
    glTF surface apart from narrow gaps, which are linearly connected.
    """
    return [
        (-50.0, APRON_Y),
        (-16.30, APRON_Y),
        (TOE_Z, -3.60337),          # lower leading edge, toes 4886/4887
        (-16.18119, -3.55616),
        (-15.9200, -3.49325),
        (-15.9100, -3.49158),
        (-15.8500, -3.47712),
        (-15.8200, -3.47362),
        (-13.6094, -2.94130),       # top of extension panel
        (-13.60773, -2.89892),      # lower ramp 5063
        (-11.0039, -2.40230),
        (-9.48770, -2.10670),
        (-7.15092, -1.66718),       # hinge cover 4870
        (HINGE_Z, -1.66464),
        (-6.94243, -1.67484),
        (-6.91235, -1.67693),       # fixed cover 4871
        (-6.73881, -1.69195),
        (-6.73859, -1.69582),
        (-6.73, FLOOR_Y),
        (12.4772, FLOOR_Y),         # main floor 4173
        (16.7353, FLOOR_Y),         # forward extension 4174
    ]
