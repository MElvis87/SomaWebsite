import index from './soma-search-index.mjs';
const normalize=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').trim();
const groups=[['cpu','processor','processing'],['heart','cardiac','circulatory'],['earthquake','tectonics','tectonic'],['plant','photosynthesis'],['electricity','electrical','circuits'],['computer','computing'],['dna','genetics','genetic']];
function near(a,b){if(Math.abs(a.length-b.length)>1)return false;let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){const next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(a[i]!==b[j])));row=next;}return row[b.length]<=1;}
export function searchLessons(input={},changes=[]){
 const query=String(input.q||'').slice(0,120),tokens=normalize(query).split(/\s+/).filter(Boolean).slice(0,8);
 const vocabulary=[...new Set(index.flatMap(x=>normalize(x.title).split(/\s+/)).filter(x=>x.length>3))];
 const corrected=[];const terms=tokens.map(token=>{const group=groups.find(g=>g.includes(token));if(group)return group;if(token.length>3&&!vocabulary.includes(token)){const word=vocabulary.find(w=>near(token,w));if(word){corrected.push(word);return [token,word];}}return [token];});
 const results=[];
 const custom=changes.filter(c=>c.published&&/^custom-[\w-]+$/.test(c.id)&&Object.hasOwn({"3dbio.html":1,"3dchem.html":1,"3dphysics.html":1,"3dgeo.html":1,"3dcomp.html":1,"3dculture.html":1},c.page)).flatMap(c=>{const subject=index.find(x=>x.page===c.page)?.subject;const topic={page:c.page,subject,id:c.id,ancestors:[],type:"topic",title:c.title,text:(c.notes||[]).join(" "),available:true};return c.modelSrc?[topic,{...topic,id:c.id+"-model",ancestors:[c.id],type:"model"}]:[topic];});
 for(const base of [...index,...custom]){const overrides=changes.filter(c=>c.page===base.page&&(c.id===base.id||base.ancestors.includes(c.id)));if(overrides.some(c=>c.published===false))continue;
 const own=overrides.find(c=>c.id===base.id);const item={...base};if(own){item.title=own.title||item.title;item.text=(own.notes||[]).join(' ')||item.text;}
 const modelOverride=overrides.find(c=>c.modelSrc);if(modelOverride&&item.type==='model'){if(index.find(x=>x.page===base.page&&x.type==='model'&&x.ancestors.includes(modelOverride.id))?.id!==base.id&&!base.id.endsWith('-model'))continue;item.id=modelOverride.id+'-model';item.title=modelOverride.title;item.available=true;}
 if(input.subject&&input.subject!==item.subject)continue;if(input.type&&input.type!==item.type)continue;if(input.available==='true'&&item.type==='model'&&!item.available)continue;
 const title=normalize(item.title),body=normalize(item.text);let score=0;if(terms.length&&!terms.every(group=>group.some(t=>title.includes(t)||body.includes(t))))continue;
 for(const group of terms)score+=Math.max(...group.map(t=>title===t?30:title.includes(t)?12:body.includes(t)?1:0));if(item.type==='topic')score+=2;
 results.push({title:item.title,subject:item.subject,type:item.type,available:item.available,url:item.page+'#'+item.id,excerpt:item.text.slice(0,180),score});}
 results.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
 return {query,total:results.length,results:results.slice(0,30).map(({score,...item})=>item),suggestion:corrected.length?corrected.join(' '):null};
}
