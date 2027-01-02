import os
os.environ.pop("SSLKEYLOGFILE",None)
"""Render only the new original assets in an isolated Blender background process."""
import bpy,json,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent.parent
lessons=json.loads((root/'lib/soma-supplementary-lessons.mjs').read_text(encoding='utf-8').split('export default ',1)[1].strip().removesuffix(';'))
models=[m for l in lessons for b in l['blocks'] for m in b.get('models',[])]
for model in models:
 if os.environ.get('SOMA_PREVIEW_FILTER') and os.environ['SOMA_PREVIEW_FILTER'] not in model['src']:continue
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(root/model['src']))
 scene=bpy.context.scene;objects=[o for o in scene.objects if o.type=='MESH'];corners=[o.matrix_world@Vector(c) for o in objects for c in o.bound_box];low=Vector([min(c[i] for c in corners) for i in range(3)]);high=Vector([max(c[i] for c in corners) for i in range(3)]);centre=(low+high)/2;size=max(high-low)
 # glTF importer transforms Y-up into Blender Z-up.
 bpy.ops.object.camera_add(location=centre+Vector((1.3,-1.8,1.1))*max(1,size));camera=bpy.context.object;camera.rotation_euler=(centre-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';camera.data.ortho_scale=size*1.65;scene.camera=camera
 scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16;scene.cycles.use_denoising=True;scene.render.resolution_x=640;scene.render.resolution_y=400;scene.render.resolution_percentage=100
 world=bpy.data.worlds.new('Preview world');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.045,.07,.11,1);world.node_tree.nodes['Background'].inputs[1].default_value=.6;scene.world=world
 for position,power,scale in [((2,-3,5),700,4),((-3,-1,2),350,3)]:
  bpy.ops.object.light_add(type='AREA',location=centre+Vector(position)*max(1,size*.5));lamp=bpy.context.object;lamp.data.energy=power*max(1,size);lamp.data.shape='DISK';lamp.data.size=scale;lamp.rotation_euler=(centre-lamp.location).to_track_quat('-Z','Y').to_euler()
 scene.view_settings.view_transform='AgX';scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=85;scene.render.filepath=str((root/model['src']).with_suffix('.jpg'));bpy.ops.render.render(write_still=True)
 print('PREVIEW',model['src'],flush=True)
