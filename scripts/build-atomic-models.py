"""Generate original low-poly atomic teaching assets; no simulation or external packages."""
import json,math,struct
from pathlib import Path
root=Path(__file__).resolve().parent.parent
rows=json.loads((root/'assets/js/soma-elements.js').read_text(encoding='utf-8').split('=',1)[1].strip().removesuffix(';'))
out=root/'assets/3dmodels/Elements';out.mkdir(parents=True,exist_ok=True)
def sphere():
 p=[];n=[];ix=[]
 for j in range(9):
  a=math.pi*j/8
  for k in range(13):
   b=2*math.pi*k/12;v=[math.sin(a)*math.cos(b),math.cos(a),math.sin(a)*math.sin(b)];p.extend(v);n.extend(v)
 for j in range(8):
  for k in range(12):
   a=j*13+k;b=a+13;ix.extend([a,b,a+1,a+1,b,b+1])
 return p,n,ix
def ring():
 p=[];n=[];ix=[]
 for j in range(65):
  a=2*math.pi*j/64
  for k in range(5):
   b=2*math.pi*k/4;p.extend([(1+.009*math.cos(b))*math.cos(a),.009*math.sin(b),(1+.009*math.cos(b))*math.sin(a)]);n.extend([math.cos(b)*math.cos(a),math.sin(b),math.cos(b)*math.sin(a)])
 for j in range(64):
  for k in range(4):
   a=j*5+k;b=a+5;ix.extend([a,a+1,b,a+1,b+1,b])
 return p,n,ix
for e in rows:
 binary=bytearray();views=[];acc=[];meshes=[];nodes=[]
 def put(values,fmt,kind,component):
  while len(binary)%4:binary.append(0)
  start=len(binary);binary.extend(struct.pack('<'+fmt*len(values),*values));views.append({'buffer':0,'byteOffset':start,'byteLength':len(binary)-start});a={'bufferView':len(views)-1,'componentType':component,'count':len(values)//(3 if kind=='VEC3' else 1),'type':kind}
  if kind=='VEC3':a.update(min=[min(values[i::3]) for i in range(3)],max=[max(values[i::3]) for i in range(3)])
  acc.append(a);return len(acc)-1
 for shape in [sphere(),ring()]:
  p,n,ix=shape;attrs={'POSITION':put(p,'f','VEC3',5126),'NORMAL':put(n,'f','VEC3',5126)};index=put(ix,'H','SCALAR',5123)
  for material in (range(3) if len(meshes)==0 else [3]):meshes.append({'primitives':[{'attributes':attrs,'indices':index,'material':material}]})
 def node(mesh,position,scale):nodes.append({'mesh':mesh,'translation':position,'scale':[scale]*3})
 total=e['isotope']
 for i in range(total):
  # Antipodal pairs keep the nucleus bounds and the full model centred at zero.
  offset=total%2
  if offset and i==0:position=[0,0,0]
  else:
   pair=(i-offset)//2;sign=1 if (i-offset)%2==0 else -1;count=total//2;a=pair*2.399963;z=1-2*(pair+.5)/count;r=.37*(total/40)**(1/3);v=math.sqrt(1-z*z);position=[sign*r*v*math.cos(a),sign*r*z,sign*r*v*math.sin(a)]
  node(0 if i<e['z'] else 1,position,.13)
 for i,count in enumerate(e['shells']):
  radius=1.05+i*.7;node(3,[0,0,0],radius+.11)
  for j in range(count):
   a=j/count*math.tau+i*.4;node(2,[radius*math.cos(a),0,radius*math.sin(a)],.105)
 doc={'asset':{'version':'2.0','generator':'Soma original atomic teaching model'},'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':meshes,'materials':[{'name':name,'pbrMetallicRoughness':{'baseColorFactor':color,'metallicFactor':.1,'roughnessFactor':.35},'doubleSided':True} for name,color in [('Protons',[.85,.12,.22,1]),('Neutrons',[.2,.45,.85,1]),('Electrons',[.2,.8,.95,1]),('Schematic shells',[.55,.65,.8,1])]],'buffers':[{'byteLength':len(binary)}],'bufferViews':views,'accessors':acc}
 jb=json.dumps(doc,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4);binary+=b'\0'*((-len(binary))%4);blob=struct.pack('<III',0x46546c67,2,12+8+len(jb)+8+len(binary))+struct.pack('<II',len(jb),0x4e4f534a)+jb+struct.pack('<II',len(binary),0x004e4942)+binary
 (out/f'element-{e["z"]}.glb').write_bytes(blob)
 # Matching preview uses a slightly tilted ellipse and the real shell populations.
 svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><rect width="480" height="360" fill="#10233a"/>'
 for i,count in enumerate(e['shells']):
  r=48+i*30;svg+=f'<ellipse cx="240" cy="180" rx="{r}" ry="{r*.62}" fill="none" stroke="#8ba4c3"/>'
  for j in range(count):
   a=j/count*math.tau+i*.4;svg+=f'<circle cx="{240+r*math.cos(a):.1f}" cy="{180+r*.62*math.sin(a):.1f}" r="5" fill="#7dd3fc"/>'
 svg+=f'<circle cx="240" cy="180" r="23" fill="#aa3e54"/><text x="240" y="187" text-anchor="middle" fill="white" font-family="sans-serif" font-size="19">{e["symbol"]}</text></svg>'
 (out/f'element-{e["z"]}.svg').write_text(svg,encoding='utf-8')
print('Built',len(rows),'models;',sum(p.stat().st_size for p in out.glob('*.glb')),'GLB bytes total')
