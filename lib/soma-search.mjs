import supplementaryLessons from './soma-supplementary-lessons.mjs';
import atomLessons from './soma-atom-lessons.mjs';
import index from './soma-search-index.mjs';
const normalize=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').trim();
const groups=[['cpu','processor','processing'],['heart','cardiac','circulatory'],['earthquake','tectonics','tectonic'],['plant','photosynthesis'],['electricity','electrical','circuits'],['computer','computing'],['dna','genetics','genetic']];
function near(a,b){if(Math.abs(a.length-b.length)>1)return false;let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){const next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(a[i]!==b[j])));row=next;}return row[b.length]<=1;}
export function searchLessons(input={},changes=[]){
 changes=[...new Map([...supplementaryLessons,...atomLessons,...changes].map(l=>[l.page+'#'+l.id,l])).values()];
 const query=String(input.q||'').slice(0,120),tokens=normalize(query).split(/\s+/).filter(Boolean).slice(0,8);
 const vocabulary=[...new Set(index.flatMap(x=>normalize(x.title).split(/\s+/)).filter(x=>x.length>3))];
 const corrected=[];const terms=tokens.map(token=>{const group=groups.find(g=>g.includes(token));if(group)return group;if(token.length>3&&!vocabulary.includes(token)){const word=vocabulary.find(w=>near(token,w));if(word){corrected.push(word);return [token,word];}}return [token];});
 const results=[];
 const modules=changes.filter(lesson=>lesson.published&&index.some(entry=>entry.page===lesson.page));
 function placementAncestors(lesson,seen){
   const placement=lesson.placement;
   if(!placement||seen.has(placement.target))return [];
   seen.add(placement.target);
   const target=changes.find(entry=>entry.page===lesson.page&&entry.id===placement.target);
   const original=index.find(entry=>entry.page===lesson.page&&entry.id===placement.target&&entry.type==='topic');
   const parents=original?.ancestors||(target?placementAncestors(target,seen):[]);
   return placement.mode==='inside'?[...parents,placement.target]:parents;
 }
 const custom=modules.flatMap(lesson=>{
   const subject=index.find(entry=>entry.page===lesson.page)?.subject;
   const ancestors=placementAncestors(lesson,new Set([lesson.id]));
   const topic={page:lesson.page,subject,id:lesson.id,ancestors,type:'topic',title:lesson.title,text:(lesson.notes||[]).join(' '),available:true};
   const entries=[];
   if(lesson.id.startsWith('custom-')){
     entries.push(topic);
     if(lesson.modelSrc)entries.push({...topic,id:lesson.id+'-model',ancestors:[...ancestors,lesson.id],type:'model'});
   }
   const existing=index.find(entry=>entry.page===lesson.page&&entry.id===lesson.id&&entry.type==='topic');
   const parents=[...(existing?.ancestors||ancestors),lesson.id];
   (lesson.blocks||[]).forEach((block,i)=>{
     const base={...topic,ancestors:parents,moduleBlock:true,title:block.title,id:lesson.id+'-section-'+i,text:block.text||(block.items||block.links?.map(link=>link.label)||[]).join(' ')||lesson.title};
     if(block.type==='quiz')entries.push({...base,type:'quiz'});
     else if(block.models)block.models.forEach((model,j)=>{
       entries.push({...base,type:'model',id:lesson.id+'-block-'+i+'-'+j,title:model.title,text:[block.title,lesson.title,model.notes,model.fact,...model.annotations.map(note=>note.title)].join(' ')});
       if(model.quiz)entries.push({...base,type:'quiz',id:lesson.id+'-quiz-'+i+'-'+j,title:model.quiz.title,text:model.title+' '+lesson.title});
     });
     else entries.push(base);
   });
   return entries;
 });
 for(const base of [...index,...custom]){const overrides=changes.filter(c=>c.page===base.page&&(c.id===base.id||base.ancestors.includes(c.id)));if(overrides.some(c=>c.published===false))continue;
 const own=overrides.find(c=>c.id===base.id);const item={...base};if(own){item.title=own.title||item.title;item.text=(own.notes||[]).join(' ')||item.text;}
 const modelOverride=overrides.find(c=>c.modelSrc&&!c.originalEdits);if(modelOverride&&item.type==='model'&&!base.moduleBlock){if(index.find(x=>x.page===base.page&&x.type==='model'&&x.ancestors.includes(modelOverride.id))?.id!==base.id&&!base.id.endsWith('-model'))continue;item.id=modelOverride.id+'-model';item.title=modelOverride.title;item.available=true;}
 if(input.subject&&input.subject!==item.subject)continue;if(input.type&&input.type!==item.type)continue;if(input.available==='true'&&item.type==='model'&&!item.available)continue;
 const title=normalize(item.title),body=normalize(item.text);let score=0;if(terms.length&&!terms.every(group=>group.some(t=>title.includes(t)||body.includes(t))))continue;
 for(const group of terms)score+=Math.max(...group.map(t=>title===t?30:title.includes(t)?12:body.includes(t)?1:0));if(item.type==='topic')score+=2;
 results.push({title:item.title,subject:item.subject,type:item.type,available:item.available,url:item.page+'#'+item.id,excerpt:item.text.slice(0,180),score});}
 results.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
 return {query,total:results.length,results:results.slice(0,30).map(({score,...item})=>item),suggestion:corrected.length?corrected.join(' '):null};
}
