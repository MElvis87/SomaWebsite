"""Run with Blender --background --python scripts/render-model-previews.py."""
import bpy, math, tempfile
from pathlib import Path
from mathutils import Vector

root = Path.cwd()
destination = root / 'assets/images/model-previews'
destination.mkdir(parents=True, exist_ok=True)
for name in ['Amoeba', 'LiebigCondenser', 'LongDrum', 'KalanguDrum', 'ElectricBell']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(Path(tempfile.gettempdir())/'soma-model-previews'/(name+'.glb')))
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes: raise RuntimeError('No mesh imported: '+name)
    corners = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector([min(c[i] for c in corners) for i in range(3)])
    hi = Vector([max(c[i] for c in corners) for i in range(3)])
    center=(lo+hi)/2; extent=max(hi-lo)
    # Orthographic framing preserves all parts without perspective distortion.
    direction=Vector((1.5,-3,1.5)).normalized()
    bpy.ops.object.camera_add(location=center+direction*extent*3)
    camera=bpy.context.object; camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    rotation=camera.rotation_euler.to_matrix().transposed()
    projected=[rotation @ (corner-center) for corner in corners]
    width=max(p.x for p in projected)-min(p.x for p in projected)
    height=max(p.y for p in projected)-min(p.y for p in projected)
    camera.data.ortho_scale=max(width,height*1.6)*1.18
    scene=bpy.context.scene; scene.camera=camera
    for offset,power,size in [((2,-3,4),1300,4),((-3,-1,2),800,4),((0,3,3),1000,3)]:
        bpy.ops.object.light_add(type='AREA', location=center+Vector(offset)*extent)
        light=bpy.context.object; light.data.energy=power*extent*extent; light.data.shape='DISK'; light.data.size=size*extent
        light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Preview world'); scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.035,.06,.11,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.5
    scene.render.engine='CYCLES'; scene.cycles.samples=24
    scene.render.resolution_x=960; scene.render.resolution_y=600; scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='WEBP'; scene.render.image_settings.quality=82
    scene.render.filepath=str(destination/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
    print('PREVIEW_READY',name,flush=True)
