import {readFile,writeFile} from 'node:fs/promises';
const subjects={'3dbio.html':'Biology','3dchem.html':'Chemistry','3dphysics.html':'Physics','3dgeo.html':'Geography','3dcomp.html':'Computer Studies','3dculture.html':'Culture'};
const clean=s=>s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&#\d+;|&\w+;/g,' ').replace(/\s+/g,' ').trim();
const attr=(s,n)=>s.match(new RegExp('(?:^|\\s)'+n+'="([^"]*)"'))?.[1]||'';
const records=[];
for(const [page,subject] of Object.entries(subjects)){
 let html=await readFile(page,'utf8');let serial=Math.max(0,...[...html.matchAll(/id="soma-search-target-(\d+)"/g)].map(x=>Number(x[1])));
 html=html.replace(/<(div|form)\b[^>]*class="[^"]*\b(model-container|model-grid-item|quiz|soma-lesson-quiz)\b[^"]*"[^>]*>/g,tag=>attr(tag,'id')?tag:tag.replace(/>$/,' id="soma-search-target-'+(++serial)+'">'));
 await writeFile(page,html);
 const panels=[];const stack=[];const tags=/<\/?([a-z][\w-]*)\b[^>]*>/gi;let m;
 while((m=tags.exec(html))){const tag=m[0],name=m[1].toLowerCase();if(/^<\//.test(tag)){let i=stack.length-1;while(i>=0&&stack[i].name!==name)i--;if(i<0)continue;for(const entry of stack.splice(i)){entry.end=tags.lastIndex;if(entry.kind)panels.push(entry);}continue;}if(['input','img','br','hr','meta','link','source','wbr','area','embed','param','track','col','base'].includes(name)||/\/>$/.test(tag))continue;
 const classes=attr(tag,'class').split(/\s+/);let kind=classes.includes('accordion-collapse')?'topic':(classes.includes('model-container')||classes.includes('model-grid-item'))?'model':classes.includes('quiz')||classes.includes('soma-lesson-quiz')?'quiz':'';
 stack.push({name,start:m.index,body:tags.lastIndex,id:attr(tag,'id'),tag,kind,ancestors:stack.filter(x=>x.kind==='topic').map(x=>x.id)});
 }
 const topics=panels.filter(x=>x.kind==='topic');
 for(const p of panels){if(!p.id)continue;const body=html.slice(p.body,p.end);let title='';if(p.kind==='topic'){const button=[...html.matchAll(/<button\b[^>]*data-bs-target="#([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)].find(x=>x[1]===p.id);title=button?clean(button[2].replace(/<span\b[^>]*subject-badge[^>]*>[\s\S]*?<\/span>/g,'')):p.id;}else{const topic=topics.find(x=>x.id===p.ancestors.at(-1));const button=topic&&[...html.matchAll(/<button\b[^>]*data-bs-target="#([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)].find(x=>x[1]===topic.id);title=attr(p.tag,'data-model-title')||attr(body.match(/<(?:iframe|soma-viewer)\b[^>]*>/)?.[0]||'','title')||(button?clean(button[2].replace(/<span\b[^>]*subject-badge[^>]*>[\s\S]*?<\/span>/g,'')):subject);}
 const available=p.kind!=='model'||/^[a-f\d]{32}$/i.test(attr(p.tag,'data-model-id'))||/https:\/\/sketchfab.com\/models\/[a-f\d]{32}\/embed|<soma-viewer\b[^>]*src="[^"]+\.(?:glb|gltf)/i.test(p.tag+body);
 records.push({page,subject,id:p.id,ancestors:p.ancestors,type:p.kind,title,text:clean(p.kind==='topic'?topics.filter(x=>x.ancestors.at(-1)===p.id).sort((a,b)=>b.start-a.start).reduce((value,x)=>value.slice(0,x.start-p.body)+value.slice(x.end-p.body),body):body).slice(0,3500),available});}
}
await writeFile('lib/soma-search-index.mjs','// Generated from public subject pages by build-search-index.mjs.\nexport default '+JSON.stringify(records)+';\n');
console.log('Indexed '+records.length+' search destinations.');
