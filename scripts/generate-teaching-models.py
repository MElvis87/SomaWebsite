"""Original Soma teaching models. Blender --background --python this_file.

Deterministic, texture-free glTF geometry; no external assets or paid generators.
Coordinates in annotations are converted from Blender Z-up to glTF Y-up.
"""
import bpy, math, json, random, sys
from pathlib import Path
from mathutils import Vector
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'assets/3dmodels'
PRE = ROOT/'assets/images/model-previews'
OUT.mkdir(parents=True, exist_ok=True); PRE.mkdir(parents=True, exist_ok=True)
random.seed(42)
catalog_path=ROOT/'content/generated-models.json'
catalog=json.loads(catalog_path.read_text(encoding='utf-8')) if catalog_path.exists() else {}
SUBJECTS={}
for subject,keys in {
 'Biology':'membranes respiration photosynthesis neurons kidneys meiosis circulation food-webs',
 'Chemistry':'atomic-structure ionic-lattices molecular-shape electrochemistry moles acids-buffers equilibrium organic-isomers',
 'Physics':'forces moments induction waves optics thermal energy circuits',
 'Computing':'binary cpu-memory networks databases graphics-ai logic-gates algorithms cybersecurity',
 'Geography':'plate-boundaries rock-cycle coasts seasons maps-gis settlements rivers weather-climate',
 'Culture':'kente bedouin-sadu mongol-ger mbira madi basoga gnawa baganda papua-noken taquile'}.items():
    for key in keys.split():SUBJECTS[key]=subject
COLORS = {'blue':(.06,.38,.85), 'red':(.9,.12,.18), 'gold':(1,.61,.08), 'green':(.12,.65,.35), 'cyan':(.08,.8,.85), 'purple':(.58,.25,.85), 'white':(.85,.91,.96), 'dark':(.055,.09,.15), 'gray':(.35,.43,.52), 'wood':(.48,.23,.09), 'pink':(.95,.4,.55)}
def material(name):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name); m.diffuse_color=(*COLORS[name],1);m.use_nodes=True
    n=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    n.inputs['Base Color'].default_value=(*COLORS[name],1);n.inputs['Roughness'].default_value=.48
    n.inputs['Metallic'].default_value=.25 if name=='gray' else 0
    return m
def finish(o,name,color):
    o.name=name;o.data.materials.append(material(color))
    if o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
    return o
def ball(name,p,r,color,scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=r,location=p)
    o=finish(bpy.context.object,name,color)
    if scale:o.scale=scale
    return o
def box(name,p,s,color):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=finish(bpy.context.object,name,color);o.scale=s
    for f in o.data.polygons:f.use_smooth=False
    return o
def rod(name,a,b,r,color,r2=None):
    a,b=Vector(a),Vector(b);d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=r,radius2=r if r2 is None else r2,depth=d.length,location=(a+b)/2)
    o=finish(bpy.context.object,name,color);o.rotation_euler=d.to_track_quat('Z','Y').to_euler();return o
def path(name,pts,r,color):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=1;c.bevel_depth=r;c.bevel_resolution=2
    sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,v in zip(sp.points,pts):p.co=(*v,1)
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(material(color));return o
def ring(name,p,r,color,axis='Z',tube=.045):
    pts=[]
    for i in range(49):
        t=i*math.tau/48;x,y=r*math.cos(t),r*math.sin(t)
        q=(x,y,0) if axis=='Z' else ((x,0,y) if axis=='Y' else (0,x,y))
        pts.append(tuple(p[k]+q[k] for k in range(3)))
    return path(name,pts,tube,color)
def arrow(name,a,b,color='gold',r=.04):
    a,b=Vector(a),Vector(b);d=(b-a).normalized();rod(name,a,b-d*.22,r,color);rod(name+' head',b-d*.28,b,r*3,color,0)
def note(title,p,text):return {'title':title,'position':' '.join(f'{v:.4f}' for v in (p[0],p[2],-p[1])),'normal':'0 0 1','text':text}
def begin():bpy.ops.wm.read_factory_settings(use_empty=True)
def save(key,title,notes,description):
    scene=bpy.context.scene
    dest=OUT/SUBJECTS[key];dest.mkdir(parents=True,exist_ok=True)
    if 'soma-'+key in catalog and (dest/(key+'.glb')).exists() and (PRE/(key+'.webp')).exists():
        print('MODEL_EXISTS',key,flush=True);return
    # Convert curves, apply transforms and join by material: bounded draw calls.
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    groups={}
    for o in list(scene.objects):groups.setdefault(o.data.materials[0].name,[]).append(o)
    for color,objects in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();bpy.context.object.name=title+' / '+color
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(dest/(key+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_texcoords=False,export_normals=True,export_cameras=False,export_lights=False)
    meshes=[o for o in scene.objects if o.type=='MESH']
    corners=[o.matrix_world@Vector(c) for o in meshes for c in o.bound_box]
    lo=Vector([min(c[i] for c in corners) for i in range(3)]);hi=Vector([max(c[i] for c in corners) for i in range(3)])
    center=(hi+lo)/2;extent=max(hi-lo)
    bpy.ops.object.camera_add(location=center+Vector((.65,-1.7,1.05)).normalized()*extent*3)
    cam=bpy.context.object;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO'
    rot=cam.rotation_euler.to_matrix().transposed();pr=[rot@(c-center) for c in corners]
    cam.data.ortho_scale=max(max(p.x for p in pr)-min(p.x for p in pr),(max(p.y for p in pr)-min(p.y for p in pr))*1.6)*1.18
    scene.camera=cam
    for off,power in [((2,-3,4),1000),((-3,-1,2),650),((0,3,3),900)]:
        bpy.ops.object.light_add(type='AREA',location=center+Vector(off)*extent)
        l=bpy.context.object;l.data.energy=power*extent**2;l.data.shape='DISK';l.data.size=extent*3;l.rotation_euler=(center-l.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Studio');scene.world.use_nodes=True
    bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.025,.045,.085,1);bg.inputs[1].default_value=.5
    scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True
    scene.render.resolution_x=640;scene.render.resolution_y=400;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=78;scene.render.filepath=str(PRE/(key+'.webp'))
    bpy.ops.render.render(write_still=True)
    catalog['soma-'+key]={'src':'assets/3dmodels/'+SUBJECTS[key]+'/'+key+'.glb','poster':'assets/images/model-previews/'+key+'.webp','title':title,'description':description,'notes':notes,'bytes':(dest/(key+'.glb')).stat().st_size}
    (ROOT/'content/generated-models.json').write_text(json.dumps(catalog,indent=2),encoding='utf-8')
    print('MODEL_READY',key,catalog['soma-'+key]['bytes'],flush=True)

begin()
for x in range(-5,6):
    for y in range(-2,3):
        for z,sign in [(0,1),(-.95,-1)]:
            p=(x*.34,y*.35,z);ball('Hydrophilic phosphate head',p,.13,'cyan')
            for dx in [-.055,.055]:path('Hydrophobic fatty-acid tail',[(p[0]+dx,p[1],z-sign*.1),(p[0]+dx+.025,p[1],z-sign*.35),(p[0]+dx-.025,p[1],z-sign*.43)],.025,'gold')
for x in [-.3,.3]:rod('Channel protein',(x,0,-1.12),(x,0,.25),.18,'purple')
for z in [.5,.85,1.2]:ball('Solute ion',(0,0,z),.09,'red')
arrow('Passive transport',(0,0,1.5),(0,0,-1.5))
save('membranes','Phospholipid bilayer and channel',[note('Hydrophilic heads',(-1.7,-.7,0),'Polar heads face the aqueous fluid on each side.'),note('Hydrophobic core',(-1.7,-.7,-.45),'Nonpolar tails face inward, creating a selective barrier.'),note('Channel protein',(.3,-.15,-.4),'A channel provides a route for specific ions down their electrochemical gradient.')],'Schematic bilayer with two leaflets, paired tails and a transmembrane channel; molecular dimensions simplified.')

begin()
# Open longitudinal mitochondrial envelope: back half remains visible.
for j in range(17):
    t=math.pi*j/16
    path('Outer mitochondrial membrane',[(2.2*math.cos(a),.85*math.sin(a)*math.cos(t),.85*math.sin(a)*math.sin(t)) for a in [i*math.pi/48 for i in range(49)]],.045,'pink')
for x in [-1.5,-1,-.5,0,.5,1,1.5]:
    path('Crista fold',[(x,-.55,0),(x,-.25,.5),(x,.15,.1),(x,.45,.48),(x,.62,0)],.075,'red')
    ball('ATP synthase head',(x,-.25,.7),.1,'gold');rod('ATP synthase stalk',(x,-.25,.52),(x,-.25,.65),.035,'gold')
ring('Mitochondrial DNA',(0,.1,.1),.35,'cyan',tube=.025)
save('respiration','Mitochondrion cutaway',[note('Cristae',(-1,-.25,.5),'Folds increase the area of inner membrane available for electron transport and ATP synthesis.'),note('ATP synthase',(.5,-.25,.7),'Proton flow through ATP synthase drives ATP production.'),note('Matrix',(0,0,0),'Pyruvate processing and most citric-acid-cycle reactions occur in the matrix.')],'Open-envelope schematic. Membranes and enzymes enlarged; this is a structural model, not a simulation of respiration.')

begin()
ring('Chloroplast envelope',(0,0,0),2,'green','Y',.12)
for x in [-1.1,0,1.1]:
    for z in [-.5,-.28,-.06,.16,.38]:rod('Thylakoid disc',(x,0,z),(x,0,z+.12),.42,'green')
for x in [-.7,.4]:box('Stroma lamella',(x,0,-.05),(.7,.18,.09),'cyan')
for x in [-1,0,1]:arrow('Incident light',(x,-.2,2.2),(x,-.2,1),'gold')
save('photosynthesis','Chloroplast: grana and stroma',[note('Granum',(-1.1,-.4,.38),'A granum is a stack of thylakoids. Light-dependent reactions occur in thylakoid membranes.'),note('Stroma',(0,-.7,-.8),'The Calvin cycle fixes carbon dioxide in the fluid stroma.'),note('Lamella',(.4,-.1,-.05),'Membrane connections link the thylakoid stacks.')],'Enlarged chloroplast interior schematic; the envelope is outlined to expose the stacks.')

begin()
ball('Cell body',(-1.8,0,0),.55,'purple');ball('Nucleus',(-1.8,-.43,.12),.22,'gold')
for i in range(9):
    t=i*math.tau/9;end=(-1.8+1.15*math.cos(t),.15*math.sin(t),1.15*math.sin(t))
    path('Dendrite',[(-1.8,0,0),end],.045,'purple')
    for dz in [-.2,.2]:rod('Dendrite branch',end,(end[0]-.25,end[1],end[2]+dz),.025,'purple')
rod('Axon',(-1.3,0,0),(3,0,0),.055,'gold')
for x in [-.8,-.1,.6,1.3,2]:rod('Myelin sheath',(x,0,0),(x+.48,0,0),.17,'cyan')
for dz in [-.6,0,.6]:
    path('Axon terminal',[(2.6,0,0),(3.1,0,dz),(3.4,0,dz)],.045,'purple');ball('Synaptic bouton',(3.4,0,dz),.12,'pink')
save('neurons','Neuron with myelin and branching terminals',[note('Dendrites',(-2.7,0,.7),'Branched processes receive signals from other cells.'),note('Myelin',(.8,-.17,0),'Myelin insulates axon segments and enables rapid saltatory conduction.'),note('Node of Ranvier',(.52,0,0),'Gaps in the myelin contain channels that regenerate the action potential.'),note('Axon terminals',(3.4,0,.6),'Many synapses release neurotransmitter from terminal boutons.')],'A single stylized neuron, with shortened axon and enlarged myelin gaps. Not a complete reflex arc.')

begin()
ball('Renal corpuscle',(-1.3,0,1.1),.4,'pink')
for i in range(5):ring('Glomerular capillary',(-1.3,0,1.1+i*.03),.23,'red','Y',.035)
path('Proximal tubule',[(-1,0,1),(-.65,0,1.25),(-.3,0,.8),(-.65,0,.5),(-.4,0,.2),(-.4,0,-1.2),(0,0,-1.5),(.4,0,-1.2),(.4,0,.6),(.8,0,1),(.9,0,.5),(1.4,0,.6)],.09,'gold')
rod('Collecting duct',(1.4,0,1.5),(1.4,0,-1.6),.13,'cyan')
path('Peritubular vessel',[(-1.6,.2,1.8),(-1.7,.2,.7),(-.65,.2,.3),(-.65,.2,-1.3),(0,.2,-1.75),(.7,.2,-1.3),(.7,.2,.1),(1.8,.2,.2)],.045,'red')
save('kidneys','Nephron and surrounding blood supply',[note('Renal corpuscle',(-1.3,-.35,1.1),'Filtration moves water and small solutes out of glomerular capillaries. Cells and most large proteins remain in blood.'),note('Loop of Henle',(0,-.1,-1.5),'The descending and ascending limbs help establish the medullary concentration gradient.'),note('Collecting duct',(1.4,-.13,-.5),'ADH regulates water permeability here, adjusting water recovery.')],'Uncoiled single-nephron schematic. Vessel and tubule positions are separated for clarity, not anatomically to scale.')

begin()
for i in range(12):
    t=i*2.399;ball('Proton' if i%2 else 'Neutron',(.3*math.cos(t),.3*math.sin(t),((i%3)-1)*.25),.19,'red' if i%2 else 'gray')
for r,count in [(1,2),(1.8,4)]:
    ring('Electron shell guide',(0,0,0),r,'cyan','Z',.018)
    for i in range(count):
        t=i*math.tau/count+.3;ball('Electron',(r*math.cos(t),r*math.sin(t),0),.085,'blue')
save('atomic-structure','Carbon-12 shell diagram',[note('Nucleus',(0,-.3,.2),'Carbon-12 has six protons and six neutrons. The nucleus is greatly enlarged here.'),note('Electrons',(1.72,.53,0),'Neutral carbon has six electrons: two in the first shell and four in the second.'),note('Shell guide',(0,-1.8,0),'These rings organize energy levels; electrons do not follow literal circular tracks.')],'Shell diagram for neutral carbon-12; particle sizes and nuclear scale are exaggerated. No orbital-probability representation.')

begin()
for x in range(4):
 for y in range(4):
  for z in range(4):
   p=tuple((v-1.5)*.65 for v in (x,y,z));ball('Sodium ion' if (x+y+z)%2 else 'Chloride ion',p,.18 if (x+y+z)%2 else .25,'purple' if (x+y+z)%2 else 'green')
   for axis in range(3):
    if [x,y,z][axis]<3:
     q=list(p);q[axis]+=.65;rod('Lattice spacing guide',p,q,.018,'gray')
save('ionic-lattices','Sodium chloride lattice',[note('Chloride ion',(-.975,-.975,-.975),'Green spheres represent Cl− ions.'),note('Sodium ion',(-.325,-.975,-.975),'Purple spheres represent Na+ ions; oppositely charged neighbors attract.'),note('Repeating lattice',(.975,-.975,.975),'The pattern extends throughout the crystal. Rods are visual guides, not discrete covalent bonds.')],'Finite alternating cubic NaCl lattice. Ion sizes and spacing are schematic; no fracture animation.')

def molecule(atoms,bonds,offset=(0,0,0)):
    pts=[]
    for element,p in atoms:
        q=tuple(p[i]+offset[i] for i in range(3));pts.append(q);ball(element,q,{'C':.23,'O':.25,'H':.14,'N':.23}[element],{'C':'gray','O':'red','H':'white','N':'blue'}[element])
    for a,b in bonds:rod('Covalent bond',pts[a],pts[b],.055,'white')
begin()
molecule([('O',(0,0,0)),('H',(-.6,0,.46)),('H',(.6,0,.46))],[(0,1),(0,2)],(-2,0,0))
tet=[(.55,.55,.55),(-.55,-.55,.55),(-.55,.55,-.55),(.55,-.55,-.55)]
molecule([('C',(0,0,0))]+[('H',p) for p in tet],[(0,i) for i in range(1,5)])
molecule([('O',(-.85,0,0)),('C',(0,0,0)),('O',(.85,0,0))],[(0,1),(1,2)],(2,0,0))
save('molecular-shape','Water, methane and carbon dioxide',[note('Water',(-2,0,.5),'H₂O is bent: the H–O–H angle is approximately 104.5°. Lone pairs are omitted.'),note('Methane',(0,0,.6),'CH₄ has tetrahedral geometry, with bond angles approximately 109.5°.'),note('Carbon dioxide',(2,0,0),'CO₂ is linear with a 180° bond angle. Each C–O bond is a double bond; cylinders show connectivity only.')],'Ball-and-stick geometry comparison: water (left), methane (middle), carbon dioxide (right). Colors: carbon gray, oxygen red, hydrogen white.')

begin()
for x in [-1.3,1.3]:
    rod('Half-cell liquid',(x,0,-.8),(x,0,-.2),.65,'blue' if x<0 else 'cyan');ring('Beaker rim',(x,0,.5),.7,'white',tube=.035)
    for i in range(4):
        t=i*math.tau/4;rod('Beaker outline',(x+.7*math.cos(t),.7*math.sin(t),-.85),(x+.7*math.cos(t),.7*math.sin(t),.5),.018,'white')
    box('Zinc electrode' if x<0 else 'Copper electrode',(x,0,.2),(.18,.45,1.4),'gray' if x<0 else 'wood')
path('External wire',[(-1.3,0,.9),(-1.3,0,1.4),(1.3,0,1.4),(1.3,0,.9)],.035,'dark')
path('Salt bridge',[(-.9,.2,0),(-.9,.2,.8),(.9,.2,.8),(.9,.2,0)],.09,'gold')
arrow('Electron flow',(-.7,0,1.6),(.7,0,1.6),'gold')
save('electrochemistry','Zinc–copper galvanic cell',[note('Zinc anode',(-1.3,-.23,.6),'Zinc is oxidized: Zn → Zn²+ + 2e−. Electrons enter the external circuit.'),note('Copper cathode',(1.3,-.23,.6),'Copper ions are reduced: Cu²+ + 2e− → Cu.'),note('Salt bridge',(0,.2,.8),'Ion movement through the salt bridge maintains charge balance between half-cells.')],'Schematic galvanic cell. Liquids are opaque colored volumes to keep rendering inexpensive; spectator ions omitted.')

begin()
box('Trolley chassis',(0,0,.2),(1.8,.9,.3),'blue')
for x in [-.6,.6]:
 for y in [-.55,.55]:rod('Wheel',(x,y-.08,0),(x,y+.08,0),.24,'dark')
arrow('Applied force',(.9,0,.4),(2.3,0,.4),'green');arrow('Friction',(-.9,0,.4),(-1.8,0,.4),'red')
arrow('Weight',(0,0,.1),(0,0,-1.2),'gold');arrow('Normal reaction',(0,.2,.4),(0,.2,1.7),'cyan')
save('forces','Trolley force diagram',[note('Applied force',(2,0,.4),'Green: an external push to the right.'),note('Friction',(-1.6,0,.4),'Red: friction opposes relative sliding or its tendency.'),note('Vertical forces',(0,.2,1.4),'Normal reaction acts upward and weight downward. Equal vertical forces give no vertical acceleration.')],'Static free-body teaching model with separated arrows. Arrow lengths are illustrative, not measured forces.')

begin()
box('Lever beam',(0,0,.25),(4,.35,.18),'wood')
rod('Fulcrum',(-.4,-.3,-.55),(-.4,.3,-.55),.55,'gray',0)
arrow('Load',(-1.6,0,1.4),(-1.6,0,.4),'red');arrow('Effort',(1.6,0,1.1),(1.6,0,.4),'green')
for x in [-1.6,-.4,1.6]:rod('Distance marker',(x,-.4,.1),(x,-.4,-.15),.015,'white')
path('Moment arm guide',[(-1.6,-.4,-.05),(1.6,-.4,-.05)],.015,'gold')
save('moments','Lever, fulcrum and moment arms',[note('Pivot',(-.4,-.3,-.4),'The beam rotates about this support.'),note('Load',(-1.6,0,.7),'Moment equals force × perpendicular distance from the pivot to the force line.'),note('Effort',(1.6,0,.7),'A force farther from the pivot can balance a larger force nearer the pivot. Forces shown are illustrative.')],'Fixed lever schematic; lengths are visible but no interactive force calculation is implied.')

begin()
for x in [-1.5,1.5]:
    path('Copper coil',[(x+.48*math.cos(i*math.tau/24),-.55+i*.018,.48*math.sin(i*math.tau/24)) for i in range(65 if x<0 else 113)],.035,'wood')
for z in [-.7,.7]:box('Iron core',(0,0,z),(4,.3,.22),'gray')
for x in [-1.9,1.9]:box('Iron core leg',(x,0,0),(.22,.3,1.4),'gray')
for x in [-1,0,1]:arrow('Magnetic flux',(x-.3,0,.7),(x+.3,0,.7),'cyan',.025)
save('induction','Transformer core and windings',[note('Primary winding',(-1.5,-.55,.4),'An alternating current produces changing magnetic flux in the core.'),note('Secondary winding',(1.5,-.55,.4),'Changing flux induces an emf. More turns can produce a larger voltage in an ideal transformer.'),note('Iron core',(0,0,.7),'The core links magnetic flux between the insulated windings; there is no direct electrical connection.')],'Static transformer schematic. Turn counts illustrate a ratio; there is no animated current or simulated field.')

begin()
for z in [0,-1.5]:rod('Equilibrium axis',(-2,0,z),(2,0,z),.015,'gray')
pts=[(-2+i*.05,0,.5*math.sin(i*.05*math.pi*1.5)) for i in range(81)];path('Transverse wave',pts,.045,'cyan')
for i in range(45):
    u=i/44; x=-2+4*u+.17*math.sin(u*math.tau*3)
    ring('Longitudinal coil',(x,0,-1.5),.2,'gold','X',.018)
arrow('Propagation',(-1,0,1),(1,0,1),'white');arrow('Transverse displacement',(-2.3,0,-.5),(-2.3,0,.5),'cyan')
save('waves','Transverse and longitudinal wave snapshots',[note('Transverse crest',(-1.65,0,.5),'Displacement is perpendicular to the wave propagation direction.'),note('Compression',(-.65,0,-1.5),'In a longitudinal wave, dense regions are compressions and displacement is parallel to propagation.'),note('Propagation',(0,0,1),'Energy propagates along the wave; medium particles oscillate around equilibrium positions.')],'Static wave snapshots, not time animations. Wave spacing and displacement are exaggerated for clarity.')

begin()
rod('Principal axis',(-2.8,0,0),(2.8,0,0),.015,'gray')
ball('Convex lens',(0,0,0),1,'cyan',(.12,.5,1))
arrow('Object',(-2,0,0),(-2,0,.8),'green');arrow('Real image',(2,0,0),(2,0,-.8),'red')
path('Parallel ray',[(-2,-.05,.8),(0,-.05,.8),(2,-.05,-.8)],.018,'gold')
path('Central ray',[(-2,-.06,.8),(2,-.06,-.8)],.018,'pink')
path('Focal ray',[(-2,-.07,.8),(0,-.07,-.8),(2,-.07,-.8)],.018,'white')
for x in [-1,1]:ball('Focal point',(x,0,0),.06,'gold')
save('optics','Convex lens principal rays',[note('Object at 2F',(-2,0,.8),'An object at twice the focal length forms a real image at 2F on the other side.'),note('Lens',(0,0,.8),'A ray parallel to the axis refracts through the far focus in the thin-lens approximation.'),note('Inverted image',(2,0,-.8),'The real image is inverted and the same size for this arrangement.')],'Thin-lens ray diagram extruded into 3D; colored lens volume is a symbol, not a refractive optical simulation.')

begin()
for state,x in [('solid',-2),('liquid',0),('gas',2)]:
    box(state+' base',(x,0,-.8),(1.5,1.5,.08),'gray')
    for i in range(27 if state!='gas' else 10):
        if state=='solid':p=(x+(i%3-1)*.36,(i//3%3-1)*.36,(i//9)*.36-.5)
        else:p=(x+random.uniform(-.55,.55),random.uniform(-.55,.55),random.uniform(-.5,.7))
        ball(state+' particle',p,.11 if state!='gas' else .075,{'solid':'cyan','liquid':'blue','gas':'gold'}[state])
save('thermal','Particles in solid, liquid and gas',[note('Solid',(-2,-.6,.3),'Particles vibrate about positions in an ordered solid lattice.'),note('Liquid',(0,-.6,.3),'Particles remain close but rearrange and flow.'),note('Gas',(2,-.6,.3),'Gas particles are widely separated and move randomly between collisions.')],'Static particle snapshots. Particle sizes and numbers are illustrative; no molecular dynamics are simulated.')

begin()
for i in range(8):
    x=(i-3.5)*.5;on=i in [1,7]
    box('Bit housing',(x,0,0),(.42,.5,.22),'gray');ball('Bit 1' if on else 'Bit 0',(x,-.04,.2),.12,'green' if on else 'dark')
    for j in range(8-i):box('Place-value tick',(x,.4+j*.06,-.05),(.2,.025,.025),'gold')
save('binary','Eight-bit register: 01000001',[note('Most significant bit',(-1.75,-.2,.2),'The leftmost position has weight 128.'),note('Set bit: 64',(-1.25,-.2,.2),'This illuminated bit contributes 64.'),note('Set bit: 1',(1.75,-.2,.2),'The rightmost bit contributes 1. 01000001₂ = 65, the ASCII code for A.')],'Eight fixed bit indicators. Green means 1; dark means 0. Tick stacks distinguish the positions, not their numeric weights.')

begin()
box('Motherboard',(0,0,-.25),(3,2.5,.12),'green')
box('CPU package',(-.6,0,.05),(.85,.85,.35),'gray');box('CPU die',(-.6,0,.27),(.5,.5,.1),'blue')
for i in range(9):box('Heatsink fin',(-.95+i*.09,0,.8),(.035,.9,.4),'gray')
for x in [.5,.9]:
    box('RAM module',(x,0,.3),(.12,1.8,.7),'green')
    for y in [-.6,-.2,.2,.6]:box('RAM chip',(x-.08,y,.35),(.06,.25,.3),'dark')
box('SSD',(0,-1.8,0),(1.6,.8,.16),'dark')
for i in range(8):path('Board trace',[(-.6,-.4+i*.1,-.17),(.2,-.4+i*.1,-.17),(.5,-.4+i*.1,-.17)],.012,'gold')
save('cpu-memory','Computer: CPU, RAM and solid-state storage',[note('CPU',(-.6,-.3,.3),'The processor executes instructions. Cache is small, fast memory near or within the CPU.'),note('RAM',(.9,-.5,.6),'Working memory holds active programs and data; typical RAM is volatile.'),note('SSD',(0,-1.8,.1),'Solid-state storage retains data when power is removed.'),note('Heat sink',(-.6,0,.9),'Fins increase surface area to transfer heat to surrounding air.')],'Exploded component schematic. Socket, bus, chip count and dimensions are simplified; no specific commercial computer is depicted.')

begin()
for p,label,color in [((-2,0,0),'Client','blue'),((0,0,0),'Router','gray'),((2,1,0),'DNS server','purple'),((2,-1,0),'Web server','green')]:
    box(label,p,(.7,.6,.6),color)
    for z in [-.15,0,.15]:box('Status light',(p[0]-.2,p[1]-.31,p[2]+z),(.06,.03,.035),'gold')
for end in [(2,1,0),(2,-1,0),(-2,0,0)]:rod('Network link',(0,0,0),end,.035,'cyan')
arrow('Packet',(-1.6,0,.45),(-.6,0,.45),'gold')
save('networks','Client, router, DNS and web server',[note('Client',(-2,-.3,.3),'A browser initiates requests. A home network typically reaches remote services through routers.'),note('DNS',(2,.7,.3),'DNS resolves domain names to records, including server addresses.'),note('Web server',(2,-1.3,.3),'The server responds to application requests; packets may pass through many routers.')],'Conceptual network topology; links stand for paths that may contain many physical devices.')

begin()
for x,color in [(-1.5,'blue'),(0,'purple'),(1.5,'green')]:
    for row in range(5):
        box('Table row',(x,0,.9-row*.38),(1.1,.16,.28),color if row==0 else 'gray')
        for col in range(3):box('Field',(x-.35+col*.35,-.1,.9-row*.38),(.23,.03,.1),'gold' if col==0 else 'white')
path('Foreign-key relationship',[(-1.05,0,.52),(-.75,0,1.4),(-.3,0,1.4),(-.3,0,.14)],.025,'gold')
path('Foreign-key relationship',[(1.05,0,.52),(.75,0,1.7),(.3,0,1.7),(.3,0,-.24)],.025,'cyan')
save('databases','Relational tables and enrollment links',[note('Learner table',(-1.5,-.15,.9),'A primary key uniquely identifies each learner row.'),note('Enrollment table',(0,-.15,.9),'Foreign keys refer to a learner and a course, linking the entities.'),note('Course table',(1.5,-.15,.9),'A course may have many enrollment rows. Tables represent logical records, not physical storage layout.')],'Abstract learner–enrollment–course schema. Colored header rows and first-column key markers illustrate relationships.')

begin()
for x,n in [(-1.8,20),(0,8),(1.8,4)]:
    # Three triangulated latitude meshes of a shared mound form.
    verts=[];faces=[]
    for j in range(n+1):
        for i in range(n+1):
            u=-.65+1.3*i/n;v=-.65+1.3*j/n;verts.append((x+u,v,.8*math.exp(-3*(u*u+v*v))))
    for j in range(n):
        for i in range(n):a=j*(n+1)+i;faces.extend([(a,a+1,a+n+2),(a,a+n+2,a+n+1)])
    me=bpy.data.meshes.new('Triangle surface');me.from_pydata(verts,[],faces);o=bpy.data.objects.new('Resolution '+str(n),me);bpy.context.collection.objects.link(o);finish(o,o.name,'blue')
    for f in faces:
        path('Triangle edge',[verts[f[0]],verts[f[1]],verts[f[2]],verts[f[0]]],.005,'cyan')
save('graphics-ai','Mesh detail and simplification',[note('Fine mesh',(-1.8,-.5,.5),'800 triangles approximate the curved surface closely.'),note('Medium mesh',(0,-.5,.5),'128 triangles reduce data and processing cost while keeping the broad form.'),note('Coarse mesh',(1.8,-.5,.5),'32 triangles expose the loss of detail. Triangle count is only one part of rendering cost.')],'Three samples of the same mathematical surface with explicit triangle edges; no texture or AI inference is represented.')

begin()
box('Continental crust',(.9,0,.3),(2.2,1.5,.45),'wood');box('Oceanic crust',(-1.2,0,.2),(1.8,1.5,.18),'gray')
slab=box('Subducting slab',(.1,0,-.3),(2.1,1.4,.14),'gray');slab.rotation_euler[1]=.55
rod('Volcanic cone',(1,0,.5),(1,0,1.4),.5,'wood',.08);ball('Magma chamber',(1,0,-.6),.3,'red');rod('Magma conduit',(1,0,-.6),(1,0,1.3),.055,'red')
arrow('Oceanic plate motion',(-2,-.9,.3),(-.6,-.9,.3),'cyan');arrow('Continental plate motion',(2,-.9,.5),(1,-.9,.5),'gold')
save('plate-boundaries','Oceanic–continental subduction',[note('Oceanic plate',(-1.2,-.75,.3),'Denser oceanic lithosphere descends beneath another plate at a subduction zone.'),note('Descending slab',(.6,-.7,-.6),'Earthquakes can occur along the descending plate. The slab is not simply a conveyor of liquid magma.'),note('Volcanic arc',(1,-.2,1.1),'Water released from the slab promotes melting in the overlying mantle; magma can feed volcanoes.')],'Subduction cross-section only, with exaggerated thickness and relief; not a complete comparison of all boundary types.')

begin()
for i,color in enumerate(['gray','wood','gold','green']):box('Geological stratum',(0,0,-.6+i*.22),(3.5,1.6,.22),color)
rod('Volcanic edifice',(-1,0,.28),(-1,0,1.4),.8,'gray',.1);rod('Magma conduit',(-1,-.05,-.7),(-1,-.05,1.3),.07,'red')
ball('Magma body',(-1,0,-.7),.35,'red')
for x in [.3,.7,1.1,1.5]:ball('Sediment grain',(x,0,.35),.1,'gold')
arrow('Erosion transport',(-.5,-.9,1),(.8,-.9,.4),'cyan');arrow('Burial',(1.6,-.9,.2),(1.6,-.9,-.5),'gold')
save('rock-cycle','Rock-cycle cross-section',[note('Magma',(-1,-.3,-.7),'Cooling and crystallization form igneous rock.'),note('Sediment',(1,-.2,.4),'Weathering, transport and deposition produce sediment; compaction and cementation can form sedimentary rock.'),note('Burial',(1.6,-.8,-.4),'Heat and pressure can transform existing rock without complete melting. Many pathways connect rock types.')],'Conceptual landscape and strata. Colors distinguish processes and layers rather than identifying mineral composition.')

begin()
box('Coastal land',(0,.6,-.1),(4,1.3,.3),'gold');box('Sea',(0,-.9,-.25),(4,1.7,.12),'blue')
for x in [-1.3,1.3]:ball('Headland',(x,0,0),.7,'wood',(.6,1,.28))
path('Curved spit',[(.7,-.1,.08),(1,-.35,.08),(1.4,-.45,.08),(1.8,-.25,.08)],.11,'gold')
for x in [-1.5,-.5,.5]:arrow('Oblique wave approach',(x,-1.5,0),(x+.45,-.45,0),'cyan')
arrow('Longshore transport',(-1,-.2,.15),(.5,-.2,.15),'white')
save('coasts','Headlands, bay and longshore transport',[note('Headland',(-1.3,-.45,.1),'Wave refraction can concentrate energy around projecting headlands.'),note('Bay',(0,0,.1),'Sheltered bays often accumulate sediment; outcomes depend on waves, geology and sediment supply.'),note('Spit',(1.4,-.45,.15),'Longshore transport can extend a depositional spit where the coastline changes direction.')],'Idealized coastline. Wave arrows and spit shape describe a process, not a prediction for a particular coast.')

begin()
ball('Sun',(0,0,0),.45,'gold');ring('Orbital guide',(0,0,0),2,'gray',tube=.018)
for x,y in [(2,0),(-2,0),(0,2),(0,-2)]:
    ball('Earth',(x,y,0),.35,'blue')
    d=Vector((.398,0,.917))*.6;rod('Parallel tilted axis',Vector((x,y,0))-d,Vector((x,y,0))+d,.018,'white')
    for z in [-.15,0,.15]:
        pts=[]
        for i in range(49):
            t=i*math.tau/48;r=math.sqrt(.35**2-z*z);u,v=r*math.cos(t),r*math.sin(t)
            pts.append((x+u*.917+z*.398,y+v,-u*.398+z*.917))
        path('Tilted latitude guide',pts,.012,'green')
save('seasons','Earth’s axial tilt through the year',[note('Sun',(0,0,.45),'Sunlight provides the energy. Orbital distance is not the cause of Earth’s seasons.'),note('Parallel axes',(2,0,.5),'Earth’s rotation axis remains nearly parallel to itself as Earth orbits. Tilt is about 23.4°.'),note('Opposite seasons',(-2,0,.4),'When one hemisphere tilts toward the Sun it receives more direct sunlight and longer days.')],'Four orbital positions shown together. Sun/Earth sizes and distances are not to scale; green rings indicate latitude relative to the tilted axis.')

begin()
for i in range(6):
    z=i*.2;r=1.6-i*.22
    rod('Elevation terrace',(0,0,z),(0,0,z+.18),r,'green' if i%2 else 'wood')
    ring('Contour line',(0,0,z+.19),r,'gold',tube=.018)
for i in range(5):box('Scale division',(-1.4+i*.3,-1.9,-.05),(.3,.1,.07),'white' if i%2 else 'dark')
save('maps-gis','Terrain terraces and contour lines',[note('Contour',(0,-1.15,.6),'A contour joins points of equal elevation; neighboring lines here have a constant vertical interval.'),note('Summit',(0,0,1.2),'Nested contours can indicate rising terrain when elevations increase inward.'),note('Scale bar',(-.8,-1.9,0),'A scale bar relates a mapped distance to real ground distance; this schematic has no geographic units.')],'Stepped idealized hill with elevation contours and an illustrative scale bar. No real geographic location or GIS data.')

begin()
box('Town base',(0,0,-.15),(3.8,3,.15),'green')
for x in [-1,0,1]:box('Street',(x,0,-.04),(.15,3,.05),'gray')
for y in [-.7,.7]:box('Street',(0,y,-.03),(3.8,.15,.05),'gray')
for x in [-1.5,-.5,.5,1.5]:
 for y in [-1.1,0,1.1]:
    h=random.uniform(.3,.9);box('Building',(x,y,h/2),(.5,.5,h),'blue' if abs(x)<1 else 'white')
path('Drainage channel',[(-1.9,-1.4,0),(-.5,-1.4,0),(.5,-1.3,0),(1.9,-1.4,0)],.065,'cyan')
save('settlements','Urban land use and connected streets',[note('Dense center',(.5,0,.7),'Building concentration and land use affect travel demand and service access.'),note('Street network',(0,-.7,.05),'Connected routes can improve access, but design must consider safety, capacity and walking distances.'),note('Drainage',(0,-1.4,.05),'Drainage capacity and permeable surfaces matter for flood risk.')],'Fictional town block; land use and drainage are conceptual, with no population or accessibility calculation.')

for key,title in [('kente','Strip weaving: warp and weft'),('bedouin-sadu','Ground loom and warp-faced weave')]:
 begin()
 for x in [-1.5,1.5]:rod('Loom end beam',(x,-1,0),(x,1,0),.09,'wood')
 for i in range(20):
    y=-.9+i*.095;path('Warp thread',[(-1.5,y,.03),(1.5,y,.03)],.018,'gold' if i%4<2 else 'red')
 for j in range(18):
    x=-1.3+j*.15;pts=[(x,-.95+i*.095,.03+(.045 if (i+j)%2 else -.045)) for i in range(21)]
    path('Interlacing weft',pts,.016,'blue' if j%4<2 else 'white')
 rod('Weaving shuttle',(-.2,-1.35,.1),(.5,-1.35,.1),.06,'wood')
 save(key,title,[note('Warp',(1,-.5,.1),'Warp threads are tensioned lengthwise on the loom.'),note('Weft',(-.7,-.5,.1),'Weft crosses the warp. This enlarged plain-weave sample exposes over–under interlacing.'),note('Shuttle',(.2,-1.35,.1),'A shuttle carries weft through an opening in the warp.')],'Generic construction study for this lesson, not an authenticated cultural artifact. Pattern and loom are simplified; no traditional motif or maker attribution is claimed.')

begin()
for i in range(24):
    t=i*math.tau/24;u=t+.32
    for sign in [-1,1]:
        a=(1.4*math.cos(t),1.4*math.sin(t),0);b=(1.4*math.cos(u*sign),1.4*math.sin(u*sign),1.1)
        rod('Lattice wall batten',a,b,.022,'wood')
    rod('Roof pole',(1.4*math.cos(t),1.4*math.sin(t),1.1),(.4*math.cos(t),.4*math.sin(t),1.8),.025,'gold')
for z,r in [(0,1.4),(.9,1.4),(1.8,.4)]:ring('Tension band' if z<1 else 'Roof crown',(0,0,z),r,'wood',tube=.045)
box('Door lintel',(0,-1.4,1.05),(.55,.08,.12),'wood')
for x in [-.25,.25]:box('Door post',(x,-1.4,.5),(.08,.08,1),'wood')
save('mongol-ger','Ger structural framework',[note('Lattice wall',(1.4,0,.55),'The expandable lattice wall supports the roof poles.'),note('Roof crown',(0,0,1.8),'Roof poles connect the wall to a central crown. Real construction varies by maker and region.'),note('Tension band',(0,-1.4,.9),'Tension bands help resist outward thrust. Felt coverings are omitted to reveal the frame.')],'Simplified structural study, not a documented artifact. Door joinery, central supports and felt layers are omitted; no decorative motifs reproduced.')
begin()
for x,z,r,col in [(-2,0,.8,'white'),(0,.7,.58,'cyan'),(0,-.7,.58,'cyan'),(2,1,.4,'green'),(2,.3,.4,'green'),(2,-.3,.4,'green'),(2,-1,.4,'green')]:
 ring('Cell boundary',(x,0,z),r,col,'Y',.025)
 if x==2:
    rod('Separated chromatid',(x,0,z-.2),(x,0,z+.2),.045,'red' if z>0 else 'blue')
 else:
    for dx in ([-.25,.25] if x<0 else [0]):
        color=('red' if dx<0 else 'blue') if x<0 else ('red' if z>0 else 'blue')
        rod('Chromatid',(x+dx-.12,0,z-.25),(x+dx+.12,0,z+.25),.045,color)
        rod('Sister chromatid',(x+dx+.12,0,z-.25),(x+dx-.12,0,z+.25),.045,color)
arrow('First division',(-1,0,0),(-.65,0,0),'gold');arrow('Second division',(.7,0,0),(1.3,0,0),'gold')
save('meiosis','Meiosis: two divisions and four products',[note('Starting cell',(-2,0,.7),'DNA replicates before meiosis I. Each chromosome then has two sister chromatids.'),note('Meiosis I',(0,0,1.2),'Homologous chromosomes separate in the first division.'),note('Meiosis II',(2,0,1.4),'Sister chromatids separate in the second division, producing four haploid cells in the basic sequence.')],'One homologous pair illustrates reduction from diploid to haploid and separation of sister chromatids. Crossing over and other chromosomes are omitted.')

begin()
for x,color in [(-.4,'blue'),(.4,'red')]:
 for z in [.35,-.4]:ball('Atrium' if z>0 else 'Ventricle',(x,0,z),.32,color, (1,.65,1.15))
path('Pulmonary route',[(-.4,0,-.4),(-1.3,0,.2),(-1.3,0,1.5),(0,0,1.8),(1.3,0,1.5),(1.3,0,.7),(.4,0,.35)],.06,'cyan')
path('Systemic route',[(.4,0,-.4),(1.7,0,-.7),(1.7,0,-1.7),(0,0,-2),(-1.7,0,-1.7),(-1.7,0,-.2),(-.4,0,.35)],.06,'pink')
ball('Lung capillary bed',(0,0,1.7),.4,'pink',(2,.5,.6));box('Tissue capillary bed',(0,0,-1.9),(1.3,.25,.2),'purple')
save('circulation','Double circulation: heart, lungs and body',[note('Right heart',(-.4,-.2,0),'Receives systemic venous blood and pumps it to the lungs through the pulmonary artery.'),note('Lungs',(0,-.2,1.7),'Gas exchange adds oxygen and removes carbon dioxide. Pulmonary veins return blood to the left atrium.'),note('Left heart',(.4,-.2,-.4),'Pumps into the systemic circulation; oxygenated blood supplies body tissues.'),note('Body tissues',(0,-.2,-1.9),'Oxygen diffuses to tissues and carbon dioxide enters the blood.')],'Flow-route schematic, not anatomical heart geometry. Blue/right and red/left heart chambers distinguish circuits; tubes simplify vessels and omit valves.')

begin()
for p,color in [((-1.4,0,-1),'green'),((1.4,0,-1),'green'),((-1.4,0,.2),'gold'),((1.4,0,.2),'gold'),((0,0,1.4),'red'),((2.7,0,.2),'purple')]:ball('Trophic group',p,.28,color)
for a,b in [((-1.4,0,-.7),(-1.4,0,-.1)),((1.4,0,-.7),(1.4,0,-.1)),((-1.2,0,.4),(-.2,0,1.2)),((1.2,0,.4),(.2,0,1.2)),((-1.2,0,-.8),(1.1,0,0)),((1.7,0,.2),(2.4,0,.2))]:arrow('Matter and energy transfer',a,b,'white',.025)
save('food-webs','Food-web connections',[note('Producers',(-1.4,0,-1),'Green nodes represent producers, which convert energy into organic chemical forms.'),note('Consumers',(1.4,0,.2),'Gold nodes represent primary consumers. Arrows point from food to the organism that consumes it.'),note('Predator',(0,0,1.4),'Multiple feeding paths can connect a predator to producers.'),note('Decomposers',(2.7,0,.2),'Decomposers return nutrients from organic matter to environmental pools; energy is dissipated as heat.')],'Abstract food-web graph, not an actual species survey. Decomposer links are illustrative and not exhaustive.')

begin()
for off in [(-2,-.6,0),(-2,.6,0)]:molecule([('H',(-.2,0,0)),('H',(.2,0,0))],[(0,1)],off)
molecule([('O',(0,-.25,0)),('O',(0,.25,0))],[(0,1)],(-.7,0,0))
arrow('Reaction',(-.1,0,0),(.7,0,0),'gold')
for off in [(1.5,-.6,0),(1.5,.6,0)]:molecule([('O',(0,0,0)),('H',(-.35,0,.27)),('H',(.35,0,.27))],[(0,1),(0,2)],off)
save('moles','Balanced reaction: 2H₂ + O₂ → 2H₂O',[note('Two hydrogen molecules',(-2,-.6,0),'Four hydrogen atoms are present in two H₂ molecules.'),note('One oxygen molecule',(-.7,0,0),'One O₂ molecule supplies two oxygen atoms.'),note('Two water molecules',(1.5,-.6,0),'The same four H atoms and two O atoms appear in the products. Coefficients give mole ratios, not individual particle masses.')],'Particle counting model for a balanced equation, not a reaction mechanism. Red = oxygen; white = hydrogen; bond order simplified.')

begin()
rod('Retort stand',(-.6,0,-1),(-.6,0,1.8),.04,'gray');box('Stand base',(-.6,0,-1),(1.5,.9,.12),'gray')
rod('Burette barrel',(0,0,.3),(0,0,1.8),.09,'cyan')
for z in [i*.12+.4 for i in range(11)]:rod('Graduation',(-.1,-.05,z),(.02,-.05,z),.009,'white')
rod('Burette tip',(0,0,.3),(0,0,.05),.025,'cyan');rod('Stopcock',(-.15,0,.25),(.15,0,.25),.025,'gold')
rod('Conical flask',(0,0,-.8),(0,0,-.25),.42,'purple',.09);rod('Flask neck',(0,0,-.25),(0,0,-.05),.09,'cyan')
ball('Titrant drop',(0,0,-.01),.04,'blue')
save('acids-buffers','Titration apparatus',[note('Burette',(0,-.1,1.2),'A burette delivers a measured variable volume of titrant. Read the meniscus at eye level in real apparatus.'),note('Stopcock',(.15,0,.25),'The valve controls delivery, particularly near the endpoint.'),note('Conical flask',(0,-.2,-.5),'The analyte is mixed during titration. A suitable indicator or pH measurement detects the endpoint.')],'Schematic apparatus only; opaque colored surfaces keep rendering inexpensive. No simulated pH, endpoint, buffer equilibrium or calibrated volume scale.')

begin()
arrow('Reaction progress',(-2,0,-.8),(2.3,0,-.8),'white');arrow('Potential energy',(-2,0,-.8),(-2,0,1.6),'white')
for height,color in [(1.6,'red'),(.85,'cyan')]:
 pts=[]
 for i in range(81):
    x=-1.7+i*3.6/80;u=i/80;z=.1-.45*u+height*math.sin(math.pi*u)**2;pts.append((x,0,z))
 path('Uncatalysed pathway' if color=='red' else 'Catalysed pathway',pts,.035,color)
save('equilibrium','Activation energy with and without a catalyst',[note('Higher barrier',(0,0,1.45),'Red: the uncatalysed pathway has a higher activation-energy barrier.'),note('Catalysed pathway',(0,0,.7),'Cyan: a catalyst provides another pathway with a lower activation energy.'),note('Same endpoints',(1.9,0,-.35),'A catalyst changes rates, not the overall energy difference or equilibrium constant at a given temperature.')],'Qualitative energy profile. Axes have no numerical units; not a rate simulation or particle-equilibrium chamber.')

begin()
for off,pts,bonds in [((-1.5,0,0),[(-.7,0,0),(-.23,0,.3),(.23,0,0),(.7,0,.3)],[(0,1),(1,2),(2,3)]),((1.5,0,0),[(0,0,0),(-.6,0,.35),(.6,0,.35),(0,0,-.65)],[(0,1),(0,2),(0,3)])]:
 molecule([('C',p) for p in pts],bonds,off)
save('organic-isomers','Butane and 2-methylpropane carbon skeletons',[note('Butane',(-1.5,0,.3),'An unbranched chain of four carbon atoms forms the butane skeleton.'),note('2-methylpropane',(1.5,0,0),'A branched carbon skeleton has the same molecular formula C₄H₁₀, but different connectivity.'),note('Carbon bonds',(-.8,0,.3),'Each gray sphere is carbon. Hydrogen atoms are omitted; carbon valence is completed by hydrogen in these alkanes.')],'Carbon skeletons of structural isomers. Not a full hydrogen model, chiral model or polymer; spatial conformations are simplified.')

begin()
box('Lifting frame',(-.8,0,.8),(.14,.3,2.4),'gray');box('Crossbeam',(0,0,1.9),(1.8,.3,.14),'gray')
ring('Pulley',(.6,0,1.65),.22,'gold','Y',.05)
path('Rope',[(-.2,0,-.6),(-.2,0,1.6),(.4,0,1.9),(.8,0,1.6),(.8,0,.4)],.025,'white')
box('Raised load',(.8,0,.15),(.55,.5,.5),'blue');arrow('Height', (1.5,0,-.65),(1.5,0,.4),'green')
arrow('Input force',(-.2,0,.2),(-.2,0,-.6),'red')
save('energy','Pulley lifting and gravitational energy',[note('Load',(.8,-.25,.3),'Raising a mass increases its gravitational potential energy by mgh near Earth’s surface.'),note('Fixed pulley',(.6,0,1.65),'An ideal fixed pulley redirects force; it does not by itself multiply force.'),note('Height',(1.5,0,.4),'Height is measured vertically. Real mechanisms dissipate some input energy as thermal energy and sound.')],'Static lifting schematic. Rope routing is illustrative; no dynamics, numerical forces or efficiency values are simulated.')

begin()
path('Main circuit',[(-1.8,0,-.8),(-1.8,0,.8),(1.8,0,.8),(1.8,0,-.8),(-1.8,0,-.8)],.035,'cyan')
for x in [-1.2,-.9]:rod('Cell terminal',(x,0,-1.1 if x< -1 else -.98),(x,0,-.5 if x< -1 else -.62),.035,'gold')
for x in [-.7,.7]:
 ring('Lamp symbol',(x,0,.8),.23,'gold','Y',.035);rod('Filament',(x-.13,0,.67),(x+.13,0,.93),.018,'gold')
path('Parallel branch',[(-1.3,0,.8),(-1.3,0,1.7),(1.3,0,1.7),(1.3,0,.8)],.035,'cyan')
ring('Branch lamp',(0,0,1.7),.23,'gold','Y',.035)
save('circuits','Series lamps with a parallel branch',[note('Cell',(-1.1,0,-.8),'A cell maintains a potential difference that drives charge around a closed circuit.'),note('Series pair',(-.7,0,.8),'These two lamps share one branch and carry the same branch current.'),note('Parallel branch',(0,0,1.7),'This lamp lies across the same two junctions. Total current splits between the branches.')],'Circuit topology rendered as 3D symbols, not a wired apparatus or simulated meter. Cell wire is continuous beneath the symbol; schematic only.')

begin()
for x,label,color in [(-1.3,'AND','blue'),(1.3,'XOR','purple')]:
 box(label+' gate',(x,0,0),(.9,.5,.8),color)
 for z in [-.2,.2]:rod('Input pin',(x-.9,0,z),(x-.45,0,z),.03,'white');ball('Input state',(x-.95,0,z),.07,'green' if z>0 else 'dark')
 rod('Output pin',(x+.45,0,0),(x+.9,0,0),.03,'gold');ball('Output state',(x+.95,0,0),.08,'dark' if label=='AND' else 'green')
save('logic-gates','Half-adder logic: AND carry and XOR sum',[note('AND gate',(-1.3,-.3,.3),'For inputs A=1 and B=0, AND outputs 0: the carry bit is 0.'),note('XOR gate',(1.3,-.3,.3),'For inputs A=1 and B=0, XOR outputs 1: the sum bit is 1.'),note('Half-adder',(0,0,.8),'A half-adder computes Sum = A XOR B and Carry = A AND B. Both gates receive the same two input values.')],'Fixed logic-state schematic. Gates are labeled block abstractions rather than standard circuit symbols, with duplicated input indicators; no interactive switch or connected wire network.')

begin()
for i in range(9):
 x=(i-4)*.45;box('Sorted array item',(x,0,0),(.35,.5,.35),'gold' if i==4 else 'blue')
 for j in range(i+1):box('Value tick',(x,.45+j*.055,0),(.18,.025,.035),'white')
arrow('Midpoint selection',(0,0,1),(0,0,.3),'gold');path('Lower search interval',[(-1.8,0,-.6),(-1.8,0,-.8),(-.45,0,-.8),(-.45,0,-.6)],.025,'green')
save('algorithms','Binary search in an ordered array',[note('Sorted sequence',(-1.8,-.25,.15),'Binary search requires sorted data. The increasing tick counts stand for ordered values.'),note('Midpoint',(0,0,.4),'Compare the target with the middle item, then keep only the interval that can contain the target.'),note('Remaining interval',(-1,-.05,-.8),'If the target is smaller than the middle value, continue in the lower half. Repeated halving gives logarithmic search time.')],'Static array and interval example; no query input, branch animation or measured execution times.')

begin()
box('Browser',(-1.7,0,0),(1,.3,1),'blue');box('Server',(1.7,0,0),(.7,.7,1.3),'gray')
for x in [-.15,.15]:rod('Permission boundary',(x,0,-.9),(x,0,1),.025,'red')
arrow('Public request',(-1,0,.4),(.9,0,.4),'cyan');arrow('Response',(.9,0,-.4),(-1,0,-.4),'green')
box('Protected credential',(1.7,-.43,.2),(.35,.12,.25),'gold');ring('Lock shackle',(1.7,-.43,.4),.13,'gold','Y',.025)
save('cybersecurity','Browser–server trust boundary',[note('Browser',(-1.7,-.2,.3),'Browser assets and inputs are under client control. Do not treat client-side checks as authorization.'),note('Server boundary',(0,0,.9),'The server validates identity, permissions and inputs for protected operations.'),note('Protected secret',(1.7,-.5,.4),'Private credentials and signing secrets belong on the server, not in public JavaScript.')],'Abstract trust-boundary diagram. Arrows indicate application messages; this does not imply encryption without HTTPS or replace a security protocol model.')

begin()
box('Basin substrate',(0,0,-.3),(3.8,2.8,.4),'wood')
for x,y in [(-1.4,.8),(-.6,1),(1.4,.8),(1.5,-.5)]:rod('Watershed high ground',(x,y,-.05),(x,y,.8),.6,'green',.12)
path('Main river',[(-1.5,.9,.35),(-.7,.5,.2),(0,0,.07),(.6,-.7,.02),(1.6,-1.2,.02)],.065,'cyan')
for pts in [[(1.2,.9,.35),(.7,.4,.2),(0,0,.07)],[(-1.4,-.6,.15),(-.6,-.4,.08),(0,0,.07)]]:path('Tributary',pts,.035,'blue')
arrow('Groundwater',(-1,-.9,-.2),(.2,-.9,-.2),'blue')
save('rivers','Drainage basin and tributaries',[note('Watershed high ground',(-1.4,.8,.8),'The drainage divide separates neighboring catchments.'),note('Confluence',(0,0,.1),'Tributaries combine into a larger river at a confluence.'),note('Outlet',(1.6,-1.2,.08),'Water leaves the basin through its outlet. Runoff timing depends on rain, storage, infiltration and land cover.'),note('Groundwater',(-.3,-.9,-.2),'Some infiltrated water moves through subsurface stores and can contribute to river flow.')],'Idealized catchment relief; river height is schematic. No real basin data, erosion calculation or hydrograph simulation.')

begin()
box('Surface',(0,0,-.4),(3.8,1.6,.2),'green')
for z in [.3,1]:path('Atmospheric layer',[(-1.9,0,z),(1.9,0,z)],.025,'cyan')
arrow('Incoming solar',(-1.5,0,1.8),(-.7,0,-.25),'gold')
arrow('Outgoing infrared',(.1,0,-.25),(.7,0,1.8),'red')
arrow('Downward infrared',(.55,.1,.9),(1.3,.1,-.25),'pink')
for x,z in [(-.4,.7),(.8,1.1),(1.4,.5)]:
 molecule([('O',(-.13,0,0)),('C',(0,0,0)),('O',(.13,0,0))],[(0,1),(1,2)],(x,.3,z))
save('weather-climate','Solar energy and terrestrial infrared',[note('Incoming solar',(-1.1,0,1),'Shortwave sunlight supplies energy to the Earth system; some is reflected and some absorbed.'),note('Outgoing infrared',(.7,0,1.6),'Earth emits infrared radiation. Greenhouse gases absorb and emit at particular infrared wavelengths.'),note('Downward emission',(1,.1,.3),'Atmospheric emission includes downward infrared, affecting surface energy balance. Energy is still conserved.')],'Qualitative energy-path diagram. Molecular icons are greatly enlarged; arrow widths do not represent measured fluxes or a complete energy budget.')
begin()
box('Wooden soundboard',(0,0,0),(1.6,1.8,.14),'wood')
rod('Metal bridge',(-.75,.2,.15),(.75,.2,.15),.035,'gray')
rod('Pressure bar',(-.75,.5,.2),(.75,.5,.2),.045,'gray')
for i in range(15):
 x=-.65+i*.092;length=.45+.55*(1-abs(i-7)/8)
 path('Flexible metal tongue',[(x,.65,.16),(x,.3,.18),(x,.2,.2),(x,.2-length,.2),(x,.12-length,.23)],.026,'gray')
save('mbira','Finger-plucked instrument: tongue and bridge construction',[note('Metal tongues',(0,-.6,.2),'Plucking bends a flexible metal tongue; its vibration excites the supporting structure.'),note('Bridge',(0,.2,.18),'The bridge supports the tongues and transmits vibration to the board.'),note('Wooden board',(.7,-.4,.05),'A wooden board supports the keys. Mbira/Sansi constructions, key layouts and tunings vary.')],'Original construction schematic based on the instrument class described by UNESCO, not a scan or reproduction of a named maker’s instrument. Key count and tuning are illustrative; no ceremonial interpretation or audio is supplied.')

begin()
ball('Bowl resonator',(0,0,-.1),.8,'wood',(1,1,.45));rod('Soundboard',(0,0,.1),(0,0,.15),.77,'gold')
for x in [-.6,.6]:rod('Lyre arm',(x,.25,.12),(x,.8,1.4),.055,'wood')
rod('Crossbar',(-.7,.8,1.4),(.7,.8,1.4),.065,'wood');rod('Bridge',(-.35,-.2,.2),(.35,-.2,.2),.035,'wood')
for i in range(7):
 x=-.3+i*.1;path('Lyre string',[(0,-.6,.18),(x,-.2,.23),(x,.8,1.4)],.009,'white')
ball('Sound opening',(.45,-.2,.16),.12,'dark', (1,1,.05))
save('madi','Bowl-lyre construction study',[note('Strings',(0,.2,.65),'Tensioned strings vibrate when plucked; length, tension and mass per length affect pitch.'),note('Resonating body',(0,-.6,.05),'The bowl and covering support resonance and project sound.'),note('Frame',(.6,.8,1.3),'Two arms and a crossbar support the upper string attachments.')],'Generic bowl-lyre structural study placed beside Ma’di contextual notes. Not an authenticated Ma’di specimen; string count, tuning and materials are illustrative. No ritual features reproduced.')

begin()
# Open surfaces of revolution make the hollow air column inspectable.
verts=[];faces=[]
profile=[(-1.5,.07),(-1,.1),(-.5,.13),(0,.2),(.45,.35),(.85,.55),(1.2,.65)]
for x,r in profile:
 for j in range(25):
    t=-math.pi*.2+j*math.pi*1.4/24;verts.append((x,r*math.cos(t),r*math.sin(t)))
for i in range(len(profile)-1):
 for j in range(24):a=i*25+j;faces.append((a,a+1,a+26,a+25))
me=bpy.data.meshes.new('Gourd cutaway');me.from_pydata(verts,[],faces);o=bpy.data.objects.new('Hollow gourd profile',me);bpy.context.collection.objects.link(o);finish(o,o.name,'wood')
for x,r in [profile[0],profile[-1]]:ring('Open rim',(x,0,0),r,'gold','X',.025)
arrow('Air-column direction',(-1.4,0,0),(.8,0,0),'cyan')
save('basoga','Gourd-trumpet air-column study',[note('Blowing end',(-1.5,0,.07),'The narrow end couples the player’s excitation to the enclosed air column.'),note('Gourd body',(.45,0,.35),'The hollow body supports acoustic resonances; geometry contributes to pitch and tone.'),note('Ensemble context',(1.2,0,.65),'Bigwala uses five or more monotone gourd trumpets whose parts combine to form a melody.')],'Original, idealized cutaway of a gourd-trumpet form, not an authenticated Bigwala instrument or a measured acoustic reconstruction. No tuning or performance recording is implied.')

begin()
box('Body',(0,0,0),(1,1.4,.35),'wood');box('Sounding face',(0,0,.2),(1,1.4,.04),'gold')
rod('Neck',(0,.4,.2),(0,2,.2),.09,'wood')
box('Bridge',(0,-.2,.28),(.6,.08,.13),'wood')
for i in range(3):
 x=(i-1)*.12;path('String',[(x,-.6,.24),(x,-.2,.35),(x,1.8,.29)],.01,'white');rod('Tuning peg',(-.2,1.5+i*.15,.2),(.2,1.5+i*.15,.2),.025,'gray')
save('gnawa','Plucked lute construction study',[note('Strings',(0,.6,.3),'Plucked strings transfer vibration through a bridge to the resonating body.'),note('Sounding face',(.3,-.4,.25),'The vibrating face and enclosed air influence the resulting sound.'),note('Neck and tuning',(0,1.8,.3),'The neck supports the strings; tuning changes string tension.')],'Generic three-stringed lute construction study supporting the Gnawa lesson’s discussion of guembri. Not a documented guembri specimen: proportions and materials are illustrative, with no sacred features, tuning or repertoire claimed.')

begin()
rod('Tree trunk',(-1.4,0,-.5),(-1.4,0,1.1),.35,'wood')
for z in [-.4,0,.4,.8]:ring('Trunk growth-ring guide',(-1.4,0,z),.3,'gold',tube=.014)
box('Expanded barkcloth',(.6,0,-.2),(1.8,1.3,.025),'wood')
for i in range(30):
 x=-.2+i*.055;path('Fibrous surface',[(x,-.6,-.18),(x+.025,0,-.17),(x,.6,-.18)],.006,'gold')
rod('Wooden mallet handle',(.2,-.1,.1),(.7,-.1,1),.04,'wood');rod('Mallet head',(.45,-.1,.95),(.95,-.1,1.2),.12,'wood')
for i in range(8):rod('Mallet groove',(.47+i*.055,-.215,.95+i*.028),(.47+i*.055,-.215,1.06+i*.028),.006,'gold')
save('baganda','Barkcloth materials and beating tool',[note('Mutuba source',(-1.4,-.35,.4),'Barkcloth makers use inner bark from the mutuba tree, Ficus natalensis.'),note('Wooden mallet',(.7,-.2,1.1),'Repeated beating with wooden mallets expands and softens prepared bark.'),note('Barkcloth sheet',(.6,-.5,-.17),'Barkcloth is worked plant fiber, rather than woven warp and weft threads.')],'Generic material-process schematic informed by UNESCO and Cambridge museum descriptions. Not a documented artifact; trunk layers, mallet shape and fiber paths are simplified. No harvest instructions, ceremonial design or maker attribution is claimed.')

begin()
for i in range(24):
 t=i*math.tau/24;pts=[]
 for j in range(25):
    z=-.7+j*.065;r=.55+.2*z;angle=t+.07*math.sin(j*math.pi/3+i%2*math.pi)
    pts.append((r*math.cos(angle),r*math.sin(angle),z))
 path('Looped bag strand',pts,.014,'wood')
for j in range(10):ring('Joined mesh row',(0,0,-.65+j*.15),.55+.2*(-.65+j*.15),'gold',tube=.012)
ring('Bag opening',(0,0,.86),.722,'wood',tube=.04)
path('Carrying strap',[(-.7,0,.85),(-.9,0,1.7),(0,0,2.1),(.9,0,1.7),(.7,0,.85)],.04,'wood')
save('papua-noken','Flexible fiber bag: mesh and carrying structure',[note('Mesh wall',(.55,-.2,0),'An open network of fiber strands makes a flexible carrying structure.'),note('Opening',(0,-.7,.86),'The rim organizes the open edge; bag construction varies across makers and communities.'),note('Carrying strap',(0,0,2.1),'A strap transfers the load to the wearer. Geometry alone does not explain local uses or meanings.')],'Generic open-mesh bag supporting the noken lesson, not an authenticated Papuan artifact or an exact knotting tutorial. Fiber junctions are schematic; no specific community pattern or maker is represented.')

begin()
for row in range(7):
 for col in range(10):
    x=(col-4.5)*.18;z=(row-3)*.2
    path('Knitted loop',[(x-.07,0,z-.1),(x-.09,.025,z+.02),(x-.04,.04,z+.13),(x+.04,.04,z+.13),(x+.09,.025,z+.02),(x+.07,0,z-.1)],.016,'wood' if row%2 else 'gold')
save('taquile','Knitted textile: enlarged loop structure',[note('Intermeshing loops',(-.5,0,.2),'Knitting forms fabric from intermeshing yarn loops, rather than crossing two sets of straight threads.'),note('Courses',(.5,0,.2),'A row of loops is called a course; columns of loops are wales.'),note('Construction limits',(0,0,-.5),'This enlarged sample illustrates loop structure only; it does not reproduce a Taquile garment, pattern or its social meaning.')],'Generic knit topology study beside Taquile contextual notes. Not an exact knitting instruction, authenticated Taquile textile or traditional motif; loop connections are separated slightly for visibility.')
print('COMPLETE',len(catalog),flush=True)
