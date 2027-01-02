"""Original lightweight mesh schematics. No Blender, textures, simulation or third-party geometry."""
from pathlib import Path
import math,json,struct
ROOT=Path(__file__).resolve().parent.parent
COLORS=[(.12,.55,.85,1),(.92,.2,.23,1),(.1,.72,.52,1),(.94,.63,.16,1),(.55,.35,.78,1),(.8,.85,.9,1),(.19,.24,.32,1)]
class Model:
 def __init__(self):self.nodes=[];self.meshes=[];self.views=[];self.acc=[];self.binary=bytearray();self.cache={}
 def put(self,v,fmt,kind,component):
  while len(self.binary)%4:self.binary.append(0)
  offset=len(self.binary);self.binary.extend(struct.pack('<'+fmt*len(v),*v));self.views.append({'buffer':0,'byteOffset':offset,'byteLength':len(self.binary)-offset});a={'bufferView':len(self.views)-1,'componentType':component,'count':len(v)//(3 if kind=='VEC3' else 1),'type':kind}
  if kind=='VEC3':a.update(min=[min(v[i::3]) for i in range(3)],max=[max(v[i::3]) for i in range(3)])
  self.acc.append(a);return len(self.acc)-1
 def mesh(self,shape,color):
  key=(shape,color)
  if key in self.cache:return self.cache[key]
  p=[];n=[];ix=[]
  if shape=='sphere':
   for j in range(17):
    a=math.pi*j/16
    for k in range(25):
     b=math.tau*k/24;v=[math.sin(a)*math.cos(b),math.cos(a),math.sin(a)*math.sin(b)];p+=v;n+=v
   for j in range(16):
    for k in range(24):
     a=j*25+k;b=a+25;ix += [a,a+1,b,a+1,b+1,b]
  elif shape=='rod':
   for y in [-.5,.5]:
    for k in range(13):a=k/12*math.tau;p += [math.cos(a),y,math.sin(a)];n += [math.cos(a),0,math.sin(a)]
   for k in range(12):ix += [k,k+13,k+1,k+1,k+13,k+14]
   for y in [-.5,.5]:
    offset=len(p)//3;p.extend([0,y,0]);n.extend([0,1 if y>0 else -1,0])
    for k in range(13):a=k/12*math.tau;p.extend([math.cos(a),y,math.sin(a)]);n.extend([0,1 if y>0 else -1,0])
    for k in range(12):ix += [offset,offset+k+2,offset+k+1] if y>0 else [offset,offset+k+1,offset+k+2]
  else:
   # Rounded cuboid: a grid projected onto a bevelled box, with smooth edge normals.
   grid=[-.5,-.46,-.42,0,.42,.46,.5]
   for axis,sign in [(0,-1),(0,1),(1,-1),(1,1),(2,-1),(2,1)]:
    offset=len(p)//3;other=[i for i in range(3) if i!=axis]
    for u in grid:
     for v in grid:
      point=[0,0,0];point[axis]=sign*.5;point[other[0]]=u;point[other[1]]=v
      inner=[max(-.42,min(.42,x)) for x in point];delta=[point[i]-inner[i] for i in range(3)];length=math.sqrt(sum(x*x for x in delta));normal=[x/length for x in delta];p.extend([inner[i]+normal[i]*.08 for i in range(3)]);n.extend(normal)
    for u in range(6):
     for v in range(6):
      i=offset+u*7+v;tri=[i,i+7,i+1,i+1,i+7,i+8];ix += tri if (1 if axis%2==0 else -1)==sign else [tri[j] for j in [0,2,1,3,5,4]]
  attrs={'POSITION':self.put(p,'f','VEC3',5126),'NORMAL':self.put(n,'f','VEC3',5126)};ind=self.put(ix,'H','SCALAR',5123);self.meshes.append({'primitives':[{'attributes':attrs,'indices':ind,'material':color}]});self.cache[key]=len(self.meshes)-1;return self.cache[key]
 def node(self,shape,pos,scale,color,q=None):
  row={'mesh':self.mesh(shape,color),'translation':pos,'scale':scale}
  if q:row['rotation']=q
  self.nodes.append(row)
 def ball(self,p,r,c,scale=None):self.node('sphere',list(p),scale or [r]*3,c)
 def box(self,p,s,c):self.node('box',list(p),list(s),c)
 def rod(self,a,b,r,c):
  d=[b[i]-a[i] for i in range(3)];length=math.sqrt(sum(v*v for v in d))
  if length<1e-8:return
  unit=[v/length for v in d];w=1+unit[1]
  if w<1e-8:q=[1,0,0,0]
  else:
   q=[unit[2],0,-unit[0],w];norm=math.sqrt(sum(v*v for v in q));q=[v/norm for v in q]
  self.node('rod',[(a[i]+b[i])/2 for i in range(3)],[r,length,r],c,q)
 def path(self,points,r,c):
  for a,b in zip(points,points[1:]):self.rod(a,b,r,c)
 def ring(self,p,r,c):self.path([(p[0]+r*math.cos(i/48*math.tau),p[1],p[2]+r*math.sin(i/48*math.tau)) for i in range(49)],.018,c)
 def save(self,subject,key,title):
  target=ROOT/'assets/3dmodels'/subject/('lesson-'+key+'.glb');target.parent.mkdir(parents=True,exist_ok=True)
  doc={'asset':{'version':'2.0','generator':'Soma original teaching schematic'},'scene':0,'scenes':[{'nodes':list(range(len(self.nodes)))}],'nodes':self.nodes,'meshes':self.meshes,'materials':[{'pbrMetallicRoughness':{'baseColorFactor':v,'metallicFactor':.05,'roughnessFactor':.5},'doubleSided':True} for v in COLORS],'buffers':[{'byteLength':len(self.binary)}],'bufferViews':self.views,'accessors':self.acc}
  j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4);self.binary+=b'\0'*((-len(self.binary))%4);target.write_bytes(struct.pack('<III',0x46546c67,2,28+len(j)+len(self.binary))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(self.binary),0x004e4942)+self.binary)
  return target.relative_to(ROOT).as_posix(),target.with_suffix('.jpg').relative_to(ROOT).as_posix()

lessons=[]
def note(title,pos,text):return {'title':title,'position':' '.join(str(v)+'m' for v in pos),'normal':'0 0 1','text':text}
def add(subject,page,key,title,models,overview,concepts,detail,question,choices,answer,explanation,reference):
 entries=[]
 for model,name,annotations in models:
  src,poster=model.save(subject,key+'-'+str(len(entries)+1),name);entries.append({'title':name,'src':src,'poster':poster,'annotations':annotations,'credit':'Original Soma procedural teaching geometry.','notes':'Schematic: colours and proportions explain relationships, not measured appearance.'})
 blocks=[{'type':'overview','title':'Overview','text':overview},{'type':'concepts','title':'Key concepts','items':concepts},{'type':'comparison' if len(entries)==2 else 'model','title':'Explore in 3D','models':entries},{'type':'notes','title':'Detailed notes','text':detail},{'type':'quiz','title':question,'choices':choices,'answer':answer,'explanation':explanation},{'type':'research','title':'Research links','links':[{'label':reference[0],'url':reference[1]}]}]
 id='custom-explore-'+key;lessons.append({'key':page+'#'+id,'page':page,'id':id,'subject':'Computer Studies' if subject=='Computing' else subject,'title':title,'kind':'topic','published':True,'projectModule':True,'notes':[],'blocks':blocks})
# Biology: open-front villus schematic.
m=Model();m.box((0,-1,0),(1.4,.22,1),5)
for i in range(17):
 a=i/16*math.pi;m.path([(.58*math.cos(a),y,-.3*math.sin(a)) for y in [-.85,0,.7]],.04,3)
m.path([(-.58,.7,0),(-.42,1.02,0),(0,1.25,0),(.42,1.02,0),(.58,.7,0)],.07,3);m.rod((0,-.85,0),(0,.86,0),.1,2)
for i in range(15):
 a=i/14*math.pi;m.rod((.58*math.cos(a),.72,-.3*math.sin(a)),(.65*math.cos(a),.87,-.37*math.sin(a)),.018,3)
for y in [-.55,-.25,.05,.35,.65]:m.path([(-.27,y,.1),(0,y+.12,.18),(.27,y,.1)],.022,1)
for x,c in [(-.27,1),(.27,0)]:m.path([(x,-.9,.1),(x,.7,.1),(0,.94,.1)],.045,c)
add('Biology','3dbio.html','villus','Absorption: intestinal villus',[(m,'Open-front villus schematic',[note('Absorptive surface',(.4,.85,0),'The epithelial covering provides the absorptive boundary. The short rods hint at the brush border. Individual epithelial cells and microvilli are not shown at anatomical scale.'),note('Capillaries',(.27,.3,.1),'Blood capillaries receive many water-soluble nutrients. Red and blue distinguish vessel paths, not measured blood colour.'),note('Lacteal',(0,.5,0),'This central lymphatic vessel receives many absorbed lipid products.')])],'Explore how a finger-like villus places transport vessels close to an absorptive surface.',['Surface area supports absorption.','Blood capillaries and lymphatic lacteals have distinct roles.'],'This is a cutaway relationship diagram, not histology. The covering is drawn as an open cage so internal vessels remain visible. Microvilli belong to epithelial cells and are much smaller than a whole villus; the enlarged short surface rods are schematic cues, not a correctly scaled brush border.','Which structure is a lymphatic vessel?',['Lacteal','Blood capillary','Intestinal lumen'],0,'A lacteal drains lymph and carries many absorbed lipid products.',('OpenStax: small intestine','https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines'))
# Biology: hinge mechanism, not anatomical replica.
m=Model();m.rod((0,0,0),(0,1.8,0),.16,5);m.rod((0,0,0),(1.65,-.4,0),.14,5);m.rod((0,0,-.3),(0,0,.3),.25,0);m.path([(0,1,0),(.55,.5,.12),(1,-.24,0)],.055,3)
m.ball((0,0,0),.28,0,scale=[.3,.3,.24]);m.ball((.22,-.05,0),.26,2,scale=[.22,.28,.25]);m.path([(-.18,.48,-.2),(.15,.2,-.28),(.48,-.12,-.2)],.035,4)
add('Biology','3dbio.html','hinge-joint','Movement: hinge-joint mechanics',[(m,'Simplified hinge-joint relationship',[note('Hinge axis',(0,0,.3),'Flexion and extension occur mainly around this axis in the idealised mechanism.'),note('Bone lever',(0,1.3,0),'Bones act as levers; this rod is not a faithful humerus model.'),note('Force pathway',(.55,.5,.12),'The gold line is an abstract pull pathway, not a particular muscle or ligament.')])],'Compare a hinge axis with the levers it connects.',['A hinge permits mainly flexion and extension.','Joint surfaces and soft tissues constrain movement.'],'This abstract model illustrates mechanical relationships only. Real elbows include several articulations and complex ligaments, cartilage and muscle attachments. It is not suitable for diagnosis or exercise guidance.','What movement does an ideal hinge primarily permit?',['Rotation about one axis','Unrestricted rotation in every direction','No relative movement'],0,'A hinge predominantly permits motion around a single axis.',('OpenStax: selected synovial joints','https://openstax.org/books/anatomy-and-physiology/pages/9-6-anatomy-of-selected-synovial-joints'))
# Chemistry: cubic lattice points.
models=[]
for body in [False,True]:
 m=Model();points=[(x,y,z) for x in [-.8,.8] for y in [-.8,.8] for z in [-.8,.8]]
 for p in points:m.ball(p,.18,0)
 for i,a in enumerate(points):
  for b in points[i+1:]:
   if sum(a[k]!=b[k] for k in range(3))==1:m.rod(a,b,.018,5)
 if body:m.ball((0,0,0),.22,3)
 models.append((m,'Body-centred cubic' if body else 'Simple cubic',[note('Corner lattice point',(.8,.8,.8),'A corner is shared by eight neighbouring cells and contributes one eighth to this cell.'),note('Cell interior',(0,0,0),'The BCC centre contributes one whole atom.' if body else 'No lattice point lies at the cell centre in simple cubic.')]))
add('Chemistry','3dchem.html','unit-cells','Counting atoms in cubic unit cells',models,'Compare simple-cubic and body-centred-cubic lattice-point arrangements.',['Corner atoms are shared by neighbouring cells.','A BCC centre is entirely inside one cell.'],'Spheres are reduced for clarity and are not hard-sphere packing models. Simple cubic contributes 8 × 1/8 = 1 atom per cell; BCC adds one centre atom for a total of 2. Lines are cell boundaries, not chemical bonds.','How many atoms belong to a BCC unit cell?',['1','2','9'],1,'Eight shared corners contribute one atom; the centre adds another.',('OpenStax: lattice structures','https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids'))
# Chemistry: tetrahedral vs layered carbon fragments.
m=Model();m.ball((0,0,0),.18,6)
for p in [(1,1,1),(-1,-1,1),(-1,1,-1),(1,-1,-1)]:m.ball(p,.18,6);m.rod((0,0,0),p,.045,5)
a=Model()
for y in [-.55,.55]:
 pts=[(.9*math.cos(i/6*math.tau),y,.9*math.sin(i/6*math.tau)) for i in range(6)]
 for p in pts:a.ball(p,.15,6)
 a.path(pts+[pts[0]],.04,5)
add('Chemistry','3dchem.html','carbon-networks','Carbon: tetrahedral and layered bonding',[(m,'Diamond: local tetrahedral neighbourhood',[note('Four directions',(0,0,0),'A carbon atom in diamond is covalently bonded to four neighbours. This is only a local fragment.')]),(a,'Graphite: fragments of two layers',[note('Hexagonal fragment',(.9,.55,0),'Within a graphite layer each carbon bonds to three neighbours; boundary bonds are omitted in this small fragment.'),note('Layer separation',(0,0,0),'Forces between layers are weaker than the covalent bonds within them. Electron delocalisation is not drawn.')])],'Use local fragments to compare two arrangements of carbon atoms.',['Diamond has a three-dimensional covalent network.','Graphite has covalently bonded layers.'],'Neither model is a complete crystal. The graphite hexagons omit continuation into neighbouring rings, so edge atoms look under-connected. These fragments show geometry, not electrical charge density.','How many covalent neighbours does a carbon atom have in diamond?',['Two','Three','Four'],2,'The local diamond arrangement has four tetrahedral neighbours.',('OpenStax: crystalline solids','https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids'))
# Physics: static displacement snapshots.
m=Model()
for mode in [1,2,3]:
 base=2-mode*1.3;m.rod((-2,base,0),(2,base,0),.012,6);m.path([(-2+4*i/48,base+.38*math.sin(mode*math.pi*i/48),0) for i in range(49)],.035,mode-1)
 for j in range(mode+1):m.ball((-2+4*j/mode,base,0),.06,3)
add('Physics','3dphysics.html','standing-modes','Standing waves: the first three modes',[(m,'Fixed-end string displacement snapshots',[note('Fundamental',(0,1.08,0),'The first mode has one antinode and nodes at both fixed ends.'),note('Second mode',(0,-.6,0),'The second mode has a node at the middle as well as at both ends.'),note('Third mode',(-.66,-1.9,0),'The third mode has three loops. Gold markers indicate nodes.')])],'Compare instantaneous shapes of a fixed-end string in three modes.',['Nodes have zero displacement.','Antinodes have maximum displacement amplitude.'],'These are static snapshots, not animations. For the same ideal string length and wave speed, the mode frequencies are integer multiples of the fundamental. The drawn amplitudes do not encode energy.','How many antinodes occur in the third mode?',['One','Two','Three'],2,'The third mode contains three loops, each with one antinode.',('OpenStax: superposition','https://openstax.org/books/college-physics/pages/16-10-superposition-and-interference'))
# Physics: wavefront circles emitted from previous source positions.
m=Model()
for age in range(1,6):m.ring((.9-age*.22,0,0),age*.37,0)
m.ball((.9,0,0),.13,1);m.rod((.9,0,0),(1.7,0,0),.035,3)
add('Physics','3dphysics.html','doppler-wavefronts','Doppler effect: a moving source',[(m,'Subsonic source wavefront snapshot',[note('Current source',(.9,0,0),'The source is moving toward the right in a stationary medium.'),note('Compressed fronts',(1.55,0,0),'Successive wavefronts are closer ahead of the moving source.'),note('Expanded fronts',(-1.8,0,0),'Wavefronts are farther apart behind the source.')])],'Inspect the spacing of wavefronts from earlier emission positions.',['A moving source changes observed wavefront spacing.','Closer fronts correspond to shorter wavelength in the medium.'],'Circular lines represent a two-dimensional slice through three-dimensional wavefronts. This is a subsonic snapshot in a uniform medium; it does not model shock waves, sound intensity or relativistic light.','Where are wavefronts closer together?',['Ahead of the moving source','Behind the moving source','They are equally spaced everywhere'],0,'Motion toward the wavefronts ahead reduces their separation.',('OpenStax: Doppler effect','https://openstax.org/books/physics/pages/14-3-doppler-effect-and-sonic-booms'))
# Geography: exposed aquifer layers.
m=Model();m.box((0,-.65,0),(3,.35,1.4),6);m.box((0,-.18,0),(3,.6,1.4),0);m.box((0,.3,0),(3,.3,1.4),3);m.rod((.72,-.35,.15),(.72,1.15,.15),.018,5);m.rod((.88,-.35,.15),(.88,1.15,.15),.018,5);m.rod((.8,-.2,.15),(.8,.8,.15),.035,2)
add('Geography','3dgeo.html','confined-aquifer','Groundwater: a confined aquifer',[(m,'Layered aquifer cutaway',[note('Water-bearing layer',(0,-.18,.71),'The blue layer represents saturated permeable material, not an underground lake.'),note('Confining layer',(0,.3,.71),'Low-permeability material restricts groundwater flow.'),note('Well water level',(.8,.8,.15),'The green column is an illustrative pressure-head level, not a calculated measurement.')])],'Explore how a water-bearing layer can be confined beneath less permeable material.',['Aquifers store water in pores and fractures.','Artesian pressure can raise well water above the aquifer top.'],'This schematic omits regional recharge and hydraulic gradients. Artesian does not always mean flowing at the ground surface. The indicated level is illustrative, not a prediction for drilling or water supply.','Does every artesian well flow at the land surface?',['Yes','No'],1,'Water rises under pressure, but only flows at the surface when pressure head is high enough.',('USGS: artesian water','https://www.usgs.gov/water-science-school/science/artesian-water-and-artesian-wells'))
# Geography: horizontally offset marker, vertical fault.
m=Model()
for x,z in [(-.75,-.3),(.75,.3)]:
 m.box((x,0,z),(1.4,.6,2),3);m.box((x,.32,z),(.18,.04,2),2)
m.rod((-.6,.45,-.9),(-.6,.45,.1),.035,1);m.rod((.6,.45,.9),(.6,.45,-.1),.035,0)
add('Geography','3dgeo.html','strike-slip','Faults: strike-slip displacement',[(m,'Offset surface marker across a vertical fault',[note('Fault trace',(0,.3,0),'The gap marks an idealised vertical fracture; a real fault need not remain open.'),note('Offset marker',(-.75,.34,-.3),'The green strips represent matching surface markers displaced parallel to the fault.'),note('Relative motion',(.6,.45,.3),'The rods indicate opposite directions along the fault, not movement speed.')])],'Use offset markers to recognise horizontal displacement.',['Strike-slip movement is chiefly parallel to the fault strike.','Offsets reveal relative motion, not absolute motion.'],'The separated blocks expose the relationship; the gap is not an earthquake prediction. No displacement scale, event timing or hazard estimate is implied.','What is the main relative movement in a strike-slip fault?',['Horizontal, along the fault','Vertical only','No movement'],0,'Strike-slip faults primarily accommodate horizontal relative displacement.',('USGS: fault types','https://www.usgs.gov/faqs/what-a-fault-and-what-are-different-types'))
# Computing: abstract data structures.
m=Model()
for i in range(4):m.box((-1,.28*i,0),(.8,.23,.65),i%4)
for i in range(4):m.box((.1+i*.48,0,0),(.4,.65,.65),i%4)
m.rod((-1,1.4,0),(-1,1,0),.04,5);m.rod((0,.6,0),(1.7,.6,0),.03,5)
add('Computing','3dcomp.html','stack-queue','Data structures: stack versus queue',[(m,'Stack and queue schematic',[note('Stack top',(-1,.85,.35),'Push and pop operate at the top; the most recently added item leaves first.'),note('Queue front',(.1,0,.35),'Items leave from the front, in insertion order.'),note('Queue rear',(1.55,0,.35),'New items join at the rear. Colour labels stand for distinct data values.')])],'Compare last-in-first-out and first-in-first-out access.',['Stack: LIFO.','Queue: FIFO.'],'Blocks represent abstract values rather than physical RAM locations. A queue can use linked nodes or a circular array; this picture does not specify an implementation.','Which structure removes the oldest enqueued item first?',['Stack','Queue'],1,'A queue follows FIFO order.',('OpenDSA: stacks and queues','https://opendsa-server.cs.vt.edu/ODSA/Books/DSAF23notes/html/StackQueue.html'))
# Computing: binary tree.
m=Model();pts=[(0,1.3,0),(-1,.3,0),(1,.3,0),(-1.5,-.8,0),(-.5,-.8,0),(.5,-.8,0),(1.5,-.8,0)]
for i,p in enumerate(pts):
 m.ball(p,.2,0 if i else 3);m.ring(p,.24,5)
for parent,child in [(0,1),(0,2),(1,3),(1,4),(2,5),(2,6)]:m.rod(pts[parent],pts[child],.035,5)
add('Computing','3dcomp.html','binary-tree','Data structures: roots, branches and leaves',[(m,'Binary tree relationships',[note('Root',(0,1.3,0),'The root has no parent in this rooted tree.'),note('Internal node',(-1,.3,0),'An internal node has at least one child. Binary trees allow at most two children per node.'),note('Leaf',(-1.5,-.8,0),'A leaf has no children.')])],'Explore a rooted binary tree using nodes and connecting edges.',['A root has no parent.','A leaf has no children.','Binary means at most two children per node.'],'This example is balanced and full, but binary trees need not be either. No values are assigned, so the picture does not establish binary-search-tree ordering.','What makes a node a leaf?',['It has no children','It has two children','It is always the root'],0,'A leaf is a node with no children.',('OpenDSA learning resources','https://opendsa.org/'))
# Culture: enlarged crossing structures; no community-specific patterns.
models=[]
for twill in [False,True]:
 m=Model()
 for i in range(7):
  x=(i-3)*.26;m.rod((x,0,-1),(x,0,1),.055,3)
 for row in range(7):
  z=(row-3)*.26;points=[]
  for j in range(7):
   above=((j+row)%2==0) if not twill else ((j-row)%4<2);points.append(((j-3)*.26,.13 if above else -.13,z))
  m.path(points,.055,0)
 models.append((m,'2/2 twill crossing sample' if twill else 'Plain-weave crossing sample',[note('Warp',(0,0,.95),'Gold strands form one set of yarns.'),note('Weft',(.78,.13,.78),'Blue strands cross the warp. Small separations keep the crossings visible.'),note('Interlacement',(0,.15,0),'A 2-over/2-under repeat shifts each row, producing diagonal order.' if twill else 'The weft alternates over and under single warp yarns.')]))
add('Culture','3dculture.html','weave-comparison','Textile structures: plain weave and twill',models,'Compare crossing patterns without copying a community-specific textile design.',['Warp and weft interlace.','Plain weave alternates over one and under one.','A twill repeat shifts between rows.'],'These enlarged samples show crossing order, not a weaving tutorial or an authenticated cultural object. Yarn paths and spaces are simplified. Structure alone does not identify origin, maker, ceremonial use or cultural meaning.','Which sample has a shifted repeat that produces diagonal order?',['Plain weave','Twill'],1,'Twill interlacements shift between rows, creating diagonal structure.',('Textile Museum: structure','https://museum.gwu.edu/structure'))
# Culture: original abstract symmetry examples, no sacred or historical motifs.
models=[]
for radial in [False,True]:
 m=Model()
 if radial:
  for i in range(6):
   a=i/6*math.tau;p=(math.cos(a),0,math.sin(a));m.ball(p,.2,3);m.rod((0,0,0),p,.035,0)
  m.ball((0,0,0),.2,4)
 else:
  m.rod((0,0,-1.1),(0,0,1.1),.02,5)
  for x,z,c in [(.4,.6,0),(.8,0,3),(.4,-.6,4)]:
   for sign in [-1,1]:m.ball((sign*x,0,z),.18,c)
 models.append((m,'Six-fold rotational arrangement' if radial else 'Reflection arrangement',[note('Symmetry relationship',(0,.22,0),'A 60-degree turn maps this six-fold arrangement onto itself.' if radial else 'Reflection across the central line matches the paired shapes.')]))
add('Culture','3dculture.html','design-symmetry','Looking at form: reflection and rotation',models,'Explore two kinds of symmetry using original abstract arrangements.',['Reflection pairs shapes across a line.','Rotational symmetry repeats after a turn.'],'These are original geometric study pieces, not replicas of traditional motifs. Similar mathematical relationships can appear in many places, but geometry alone cannot establish cultural ownership, meaning or provenance.','What turn preserves a six-fold rotational arrangement?',['60 degrees','45 degrees','90 degrees'],0,'Six equal sectors divide a full turn into 60-degree steps.',('Museum learning: textile structure and pattern','https://museum.gwu.edu/structure'))
(ROOT/'lib/soma-supplementary-lessons.mjs').write_text('export default '+json.dumps(lessons,indent=2)+';\n',encoding='utf-8')
print('Generated',len(lessons),'lessons and',sum(len(b.get('models',[])) for l in lessons for b in l['blocks']),'models')
