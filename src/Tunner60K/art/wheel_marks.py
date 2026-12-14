"""Add wheel-local sidewall paint for the full-resolution Tunner in memory.

After appending tunner_lift.blend, call add_wheel_marks() before exporting.
The LOD1 and LOD2 wheels already have their own reduced paint geometry.
"""
import math
import bpy
import bmesh

_MARK = "rr_tunner_witness_v1"

def add_wheel_marks():
    """Return the number of wheel instances newly marked, without saving a file."""
    wheels = [o for o in bpy.context.scene.objects
              if o.type == 'MESH' and o.name.startswith(('WHEEL_L', 'WHEEL_R'))]
    # Five wheels on each side share one mesh in the original. Each wheel is
    # animated independently around local X, so the marks belong to that mesh.
    groups = {}
    for o in wheels:
        if o.data.get(_MARK) or len(o.data.polygons) < 900:
            continue
        groups.setdefault(o.data, []).append(o)
    if not groups:
        return 0
    cream = bpy.data.materials['TK_Stencil']
    yellow = bpy.data.materials['TK_Safety yellow']
    changed = 0
    for me, instances in groups.items():
        sides = {-1 if o.name.startswith('WHEEL_L') else 1 for o in instances}
        if len(sides) != 1:
            raise ValueError('The two sides of the full-resolution loader require distinct wheels')
        side = sides.pop()
        for m in (cream, yellow):
            if me.materials.find(m.name) < 0:
                me.materials.append(m)
        bm = bmesh.new()
        try:
            bm.from_mesh(me)
            def paint(material, angle, half_angle, profile, segments):
                """Wrap narrow polygons over the sidewall bulge and bead."""
                last = None
                for radius, width in profile:
                    ring = []
                    for i in range(segments + 1):
                        t = angle + half_angle * (2 * i / segments - 1)
                        ring.append(bm.verts.new((side*width, radius*math.sin(t),
                                                  radius*math.cos(t))))
                    if last is not None:
                        for i in range(segments):
                            vs = (last[i], last[i+1], ring[i+1], ring[i])
                            f = bm.faces.new(vs if side > 0 else vs[::-1])
                            f.material_index = me.materials.find(material.name)
                    last = ring

            # An off-centre white index aligns with the existing hub paint.
            # Its separate outer section follows the shoulder of the tyre.
            paint(cream, 0., .120, [(.266,.225),(.292,.221)], 3)
            paint(cream, 0., .083, [(.317,.221),(.344,.222),(.384,.217),
                                      (.416,.215),(.435,.208),(.458,.202)], 3)
            # A shorter, wider countermark prevents a half-turn ambiguity.
            paint(yellow, math.pi, .156, [(.343,.222),(.384,.217),(.403,.215)], 4)
            bm.normal_update()
            bm.to_mesh(me)
        finally:
            bm.free()
        me.update()
        me[_MARK] = True
        changed += len(instances)
    bpy.context.view_layer.update()
    return changed
