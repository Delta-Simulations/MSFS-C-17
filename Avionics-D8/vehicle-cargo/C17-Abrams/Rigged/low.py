"""Generate proxy using Blender's seam-aware mesh tools, in an empty background session."""
import bpy,sys, pathlib
D=pathlib.Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=str(D/'B/model/M1A1.obj'),use_split_objects=True)
for o in list(bpy.context.scene.objects):
    if o.type!='MESH':continue
    name=o.name.split('#')[-1]
    if name.startswith(('antenna','ammo','mg_', 'turret_inside','suspension','ex_armor_turret')) or '_top_' in name:
        bpy.data.objects.remove(o,do_unlink=True)
        continue
    bpy.context.view_layer.objects.active=o
    for f in o.data.polygons:f.use_smooth=True
    ratio=.11
    if name.startswith('track'):ratio=.17
    if name.startswith('wheel'):ratio=.09
    if name.startswith('ex_armor'):ratio=.27
    m=o.modifiers.new('Distance','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=m.name)
    o.data.set_sharp_from_angle(angle=.78)
bpy.ops.wm.obj_export(filepath=str(D/'proxy.obj'),export_triangulated_mesh=True,export_uv=True,export_normals=True,export_materials=True,path_mode='STRIP')
