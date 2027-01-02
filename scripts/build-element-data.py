"""Build locally hosted atom data from PubChem and NIST numeric reference snapshots."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parent.parent
source=json.loads((root/'scripts/data/pubchem-periodic-table.json').read_text(encoding='utf-8-sig'))['Table'];raw=[dict(zip(source['Columns']['Column'],r['Cell'])) for r in source['Row']];raw=[e for e in raw if int(e['AtomicNumber'])<=118]
isotopes=json.loads((root/'scripts/data/nist-isotopes.json').read_text(encoding='utf-8'));bySymbol={r['Symbol']:r for r in raw}
def shells(row):
 config=row['ElectronConfiguration'];values=[0]*7;core=re.search(r'\[(\w+)\]',config)
 if core:
  for i,n in enumerate(shells(bySymbol[core[1]])):values[i]+=n
 for n,orb,count in re.findall(r'([1-7])([spdf])(\d+)',config):values[int(n)-1]+=int(count)
 while values and not values[-1]:values.pop()
 return values
# Modern ground-state assignment, checked against the RSC Lawrencium fact box.
bySymbol['Lr']['ElectronConfiguration']='[Rn]5f14 7s2 7p1'
notes=json.loads((root/'scripts/data/element-teaching-notes.json').read_text(encoding='utf-8'))
result=[]
for row in raw:
 z=int(row['AtomicNumber']);period=next(i+1 for i,end in enumerate([2,10,18,36,54,86,118]) if z<=end)
 if 57<=z<=71:group='Lanthanide'
 elif 89<=z<=103:group='Actinide'
 else:
  start=[1,3,11,19,37,55,87][period-1];pos=z-start+1
  if period==1:group=1 if z==1 else 18
  elif period in [2,3]:group=pos if pos<=2 else pos+10
  elif period in [6,7]:group=pos if pos<=2 else pos-14
  else:group=pos
 candidates=[i for i in isotopes if i['z']==z];isotope=max(candidates,key=lambda i:(i['abundance'], -i['mass']))['mass']
 pop=shells(row);assert sum(pop)==z,(row['Name'],pop)
 name='Aluminium' if z==13 else row['Name'];category=row['GroupBlock'].lower();predicted=z>=104
 note=f'{name} is classified as a {category}. Its atomic number is {z}; a neutral atom has {z} electrons. '
 if str(z) in notes:note=notes[str(z)]+' '
 if z>=84:note+='This element is radioactive. '
 if predicted:note+='For this very heavy element, the shell arrangement is a reference/predicted teaching configuration; many physical properties remain uncertain. '
 result.append({'z':z,'name':name,'symbol':row['Symbol'],'isotope':isotope,'group':group,'period':period,'shells':pop,'configuration':row['ElectronConfiguration'],'note':note.strip(),'predicted':predicted,'source':'https://pubchem.ncbi.nlm.nih.gov/element/'+row['Name'].lower(),'isotopeSource':'https://physics.nist.gov/PhysRefData/Compositions/index.html'})
assert len(result)==118
(root/'assets/js/soma-elements.js').write_text('window.SomaElements='+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print('Built',len(result),'element records')
