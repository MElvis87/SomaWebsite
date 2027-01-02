import {monitoringSnapshot} from './soma-monitoring.mjs';
import {DEFAULT_AD_SETTINGS,cleanAdSettings,cleanAd,adFree,liveAd,AD_PAGES,adPage,limitAdEvents} from './soma-ads.mjs';
import catalog from './soma-admin-catalog.mjs';

export const DEFAULT_SITE_SETTINGS=Object.freeze({signupEnabled:true,assistantEnabled:true,miniGameEnabled:true,analyticsEnabled:true,announcement:''});
export const SITE_PAGES=new Set(['index.html','signinup.html','payment.html','3dbio.html','3dchem.html','3dphysics.html','3dgeo.html','3dcomp.html','3dculture.html']);
export const SITE_EVENTS=new Set(['page_view','model_open','game_open','guide_open','guide_question']);
export class AdminError extends Error {constructor(message,status=400){super(message);this.status=status;}}
export async function digest(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
function token(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');}
export function cleanSiteSettings(input){
  const clean={};for(const key of ['signupEnabled','assistantEnabled','miniGameEnabled','analyticsEnabled'])if(typeof input[key]==='boolean')clean[key]=input[key];
  if(typeof input.announcement==='string')clean.announcement=input.announcement.trim().slice(0,300);
  if(!Object.keys(clean).length)throw new AdminError('Choose a valid site setting.');return clean;
}
export function validateAnnouncement(input){
  const title=String(input.title||'').trim(),body=String(input.body||'').trim();
  if(!title||title.length>120||!body||body.length>2000)throw new AdminError('Use a title of 1–120 characters and a message of 1–2,000 characters.');
  if(!['all','selected'].includes(input.audience))throw new AdminError('Choose everyone or selected accounts.');
  const recipientIds=input.audience==='all'?[]:input.recipientIds;
  if(!Array.isArray(recipientIds)||recipientIds.length>100||recipientIds.some(id=>typeof id!=='string'||!/^[-\w]{1,80}$/.test(id)))throw new AdminError('Select up to 100 valid accounts.');
  const recipients=[...new Set(recipientIds)];if(input.audience==='selected'&&!recipients.length)throw new AdminError('Select at least one account.');
  let expiresAt=null;
  if(input.expiresAt){const expiry=new Date(input.expiresAt);if(!Number.isFinite(expiry.getTime())||expiry.getTime()<=Date.now()||expiry.getTime()>Date.now()+366*86400000)throw new AdminError('Choose an expiry within the next year.');expiresAt=expiry.toISOString();}
  return {id:crypto.randomUUID(),title,body,audience:input.audience,recipientIds:recipients,expiresAt,createdAt:new Date().toISOString(),archived:false};
}
function originalContentEdits(edits) {
  if (!Array.isArray(edits) || edits.length > 500) throw new AdminError('Save at most 500 original content changes at a time.');
  const keys = new Set();
  return edits.map(edit => {
    const {key, field, value} = edit || {};
    if (typeof key !== 'string' || !/^original-[a-f0-9]{16}(?:-(?:poster|title|alt|position|surface|normal|at))?$/.test(key) || keys.has(key) || typeof value !== 'string' || value.length > 6000) {
      throw new AdminError('Invalid original content field.');
    }
    keys.add(key);
    if (['title','alt'].includes(field) && value.length<=150) return {key,field,value};
    if (['position','surface','normal','at'].includes(field) && value.length<=240 && /^[+0-9.e m-]*$/i.test(value)) return {key,field,value};
    if (['text','annotation','explanation'].includes(field)) return {key,field,value};
    if (field === 'answer' && /^[0-4]$/.test(value) || field === 'legacy-answer' && /^[01]$/.test(value)) return {key,field,value};
    if (field === 'sketchfab' && /^https:\/\/sketchfab\.com\/models\/[a-f0-9]{32}\/embed(?:[?#][^\s<>"']*)?$/i.test(value)) return {key,field,value};
    if (field === 'link' && /^(?:https:\/\/[^\s<>"'\\]+|#[\w-]+|[\w-]+\.html(?:#[\w-]+)?)$/i.test(value)) return {key,field,value};
    if (['model','image','poster'].includes(field)) {
      if (field === 'poster' && !value) return {key,field,value};
      validateLesson({key:'3dbio.html#custom-original-asset',title:'Original asset',notes:[],published:false,
        ...(field==='model'?{modelSrc:value}:{poster:value})});
      if (!value || field==='model' && /sketchfab\.com\//i.test(value)) throw new AdminError('Use a GLB or GLTF model URL for this viewer.');
      return {key,field,value};
    }
    throw new AdminError('Check the original field value or URL.');
  });
}
function moduleBlocks(input) {
  if (!Array.isArray(input) || input.length > 26) throw new AdminError('Use up to 24 module blocks.');
  const replacements = input.filter(block=>block?.replaceOriginal === true && ['notes','model'].includes(block.type));
  if (input.length - replacements.length > 24 || new Set(replacements.map(block=>block.type)).size !== replacements.length) {
    throw new AdminError('Use up to 24 module blocks plus one replacement per content type.');
  }
  function field(value, max, required = true) {
    if (value == null && !required) return '';
    if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new AdminError('Check the required fields and lengths in each module block.');
    return value.trim();
  }
  return input.map(block => {
    if (!block || !['overview','quick-facts','concepts','notes','fact','research','quiz','atom','model','comparison','grid'].includes(block.type)) throw new AdminError('Choose a supported block type.');
    const {type} = block;
    const title = field(block.title, 150);
    const replaceOriginal = block.replaceOriginal === true && ['notes','model'].includes(type);
    const replacement = replaceOriginal ? {replaceOriginal:true} : {};
    if (['overview','notes','fact'].includes(type)) {
      if (replaceOriginal && (typeof block.text !== 'string' || block.text.split(/\n\s*\n/).some(note=>note.length>4000))) {
        throw new AdminError('Use up to 4,000 characters per paragraph.');
      }
      return {type,title,text:field(block.text,replaceOriginal?120058:4000),...replacement};
    }
    if (type === 'quick-facts' || type === 'concepts') {
      if (!Array.isArray(block.items) || !block.items.length || block.items.length > 16) throw new AdminError('Add between 1 and 16 items.');
      return {type,title,items:block.items.map(item=>field(item,500))};
    }
    if (type === 'research') {
      if (!Array.isArray(block.links) || !block.links.length || block.links.length > 12) throw new AdminError('Add between 1 and 12 research links.');
      return {type,title,links:block.links.map(link=>{
        let url;
        try {url=new URL(field(link?.url,1000));} catch {throw new AdminError('Enter a valid HTTPS research link.');}
        if(url.protocol!=='https:'||url.username||url.password)throw new AdminError('Use a public HTTPS research link without credentials.');
        return {label:field(link.label,150),url:url.href};
      })};
    }
    if (type === 'quiz') {
      if (!Array.isArray(block.choices) || block.choices.length < 2 || block.choices.length > 5 || !Number.isInteger(block.answer) || block.answer < 0 || block.answer >= block.choices.length) throw new AdminError('A quiz needs 2 to 5 options and a valid correct answer.');
      return {type,title,choices:block.choices.map(value=>field(value,250)),answer:block.answer,explanation:field(block.explanation,1000,false)};
    }
    if(type==='atom'){if(!Number.isInteger(block.element)||block.element<1||block.element>118)throw new AdminError('Choose an atomic number from 1 to 118.');return {type,title,element:block.element,allowSelection:block.allowSelection!==false,notes:field(block.notes||'',4000,false)};}
    const count = {model:[1,1],comparison:[2,2],grid:[2,6]}[type];
    if (!Array.isArray(block.models) || block.models.length < count[0] || block.models.length > count[1]) throw new AdminError('Check the number of viewers for this layout.');
    const models = block.models.map(model => {
      if (!model || !Array.isArray(model.annotations) || model.annotations.length > 30) throw new AdminError('Use up to 30 annotations per model.');
      const source = validateLesson({key:'3dbio.html#custom-module-asset',title:field(model.title,150),notes:[],modelSrc:field(model.src,1000),poster:field(model.poster,1000,false),published:false});
      const sketchfab = /^https:\/\/sketchfab\.com\//i.test(source.modelSrc);
      if (sketchfab && !/^https:\/\/sketchfab\.com\/models\/[a-f0-9]{32}\/embed(?:[?#][^\s<>"']*)?$/i.test(source.modelSrc)) throw new AdminError('Paste a valid Sketchfab embed URL.');
      if (model.sourceType !== undefined && model.sourceType !== (sketchfab?'sketchfab':'file')) throw new AdminError('Choose the viewer source that matches the model URL.');
      const annotations = model.annotations.map(note => {
        if (!note || typeof note !== 'object') throw new AdminError('Each annotation needs a title and coordinates.');
        const result = {title:field(note.title,150),text:field(note.text,1000,false)};
        for (const key of ['position','normal','surface','at']) {
          const value = field(note[key],240,false);
          if (value && !/^[-+0-9.e m]+$/i.test(value)) throw new AdminError('Annotation coordinates must come from the model viewer editor.');
          if (value) result[key] = value;
        }
        if (!result.position && !result.surface && !result.at) throw new AdminError('Each annotation needs position, surface or relative coordinates.');
        return result;
      });
      if (annotations.length && /^https:\/\/sketchfab\.com\//i.test(source.modelSrc)) throw new AdminError('Imported annotations require a GLB or GLTF viewer.');
      const quiz = model.quiz ? moduleBlocks([{...model.quiz,type:'quiz'}])[0] : null;
      return {title:source.title,src:source.modelSrc,poster:source.poster,annotations,credit:field(model.credit,300,false),
        notes:field(model.notes,4000,false),fact:field(model.fact,1000,false),quiz};
    });
    if (block.viewerPlacement !== undefined && (type !== 'model' || !['below','centered','beside','beside-left'].includes(block.viewerPlacement))) {
      throw new AdminError('Choose an available placement for a single viewer.');
    }
    return {type,title,models,...replacement,...(type==='model'&&block.viewerPlacement?{viewerPlacement:block.viewerPlacement}:{})};
  }).map((block,index)=>{
    const source=input[index];
    if(source.id!==undefined&&(typeof source.id!=='string'||!/^[-\w]{1,120}$/.test(source.id)))throw new AdminError('Invalid block identifier.');
    return {...block,...(source.id?{id:source.id}:{}),bookmarkable:source.bookmarkable!==false};
  });
}
export function validateLesson(input, savedTopics=[]){
  const [page,id,...extra]=String(input.key||'').split('#');
  if(extra.length||!SITE_PAGES.has(page)||!page.startsWith('3d')||!/^[-\w]{1,90}$/.test(id||''))throw new AdminError('Choose a valid subject and lesson.');
  if(!catalog.some(item=>item.key===input.key)&&!/^custom-[a-z0-9-]+$/i.test(id))throw new AdminError('New lessons must use a custom lesson ID.');
  const title=String(input.title||'').trim();
  if(!title||title.length>150)throw new AdminError('Use a lesson title between 1 and 150 characters.');
  if(!Array.isArray(input.notes)||input.notes.length>30||input.notes.some(note=>typeof note!=='string'||note.length>4000))throw new AdminError('Use up to 30 note paragraphs of 4,000 characters each.');
  const modelSrc=String(input.modelSrc||'').trim(),poster=String(input.poster||'').trim();
  if(modelSrc&&!/^\/api\/site\/module-assets\/[a-f0-9-]{36}\.glb$/.test(modelSrc)&&!/^(?:assets\/[^<>"'\\]+\.(?:glb|gltf)|https:\/\/[^\s<>"'\\]+\.(?:glb|gltf)(?:\?[^\s<>"'\\]*)?|https:\/\/sketchfab\.com\/models\/[a-z0-9]+\/embed(?:\?[^\s<>"'\\]*)?)$/i.test(modelSrc))throw new AdminError('Use a GLB/GLTF file URL or a Sketchfab embed URL.');
  if(poster&&!/^\/api\/site\/module-assets\/[a-f0-9-]{36}\.(?:png|jpg|webp)$/.test(poster)&&!/^(?:assets\/|https:\/\/)[^\s<>"'\\]+\.(?:png|jpe?g|webp)(?:\?[^\s<>"'\\]*)?$/i.test(poster))throw new AdminError('Use a PNG, JPEG or WebP preview image URL.');
  if(modelSrc.includes('..')||poster.includes('..'))throw new AdminError('Relative parent paths are not supported.');
  for(const address of [modelSrc,poster])if(address.startsWith('https://')){const parsed=new URL(address);if(parsed.username||parsed.password)throw new AdminError('Use a public asset URL without embedded credentials.');}
  if(typeof input.published!=='boolean')throw new AdminError('Choose whether the lesson is visible.');
  const extras = {};
  if (input.badge !== undefined) {
    const {label, icon} = input.badge || {};
    if (!id.startsWith('custom-') || typeof label !== 'string' || !label.trim() || label.length > 24 ||
        !['flask','atom','microscope','globe','bolt','laptop','book','tag'].includes(icon)) {
      throw new AdminError('Use a topic badge label of up to 24 characters and choose an available icon.');
    }
    extras.badge = {label:label.trim(),icon};
  }
  if (input.blocks !== undefined) extras.blocks = moduleBlocks(input.blocks);
  if (input.originalEdits !== undefined) {
    if (!catalog.some(item=>item.key===input.key)) throw new AdminError('Original fields belong to an existing subject topic.');
    extras.originalEdits = originalContentEdits(input.originalEdits);
  }
  if(input.kind==='topic'&&id.startsWith('custom-'))extras.kind='topic';
  if(input.published&&extras.kind!=='topic'&&!extras.originalEdits&&!extras.blocks?.length&&!input.notes.some(note=>note.trim()))throw new AdminError('Add a study-note paragraph or module block before publishing.');
  if (input.originalOrder !== undefined) {
    if (!extras.originalEdits || !Array.isArray(input.originalOrder) || input.originalOrder.length > 250 || new Set(input.originalOrder).size !== input.originalOrder.length || input.originalOrder.some(key=>typeof key!=='string'||!/^section-[a-f0-9]{16}$/.test(key))) throw new AdminError('Invalid original section order.');
    extras.originalOrder=input.originalOrder;
  }
  if (input.placement?.target) {
    const {target, mode} = input.placement;
    const available = new Map([...catalog,...savedTopics].filter(item=>item.page===page).map(item=>[item.id,item]));
    if (!id.startsWith('custom-') || !['before','after','inside'].includes(mode) || !available.has(target)) throw new AdminError('Choose an existing topic in this subject as the placement target.');
    const visited = new Set([id]);
    for (let cursor=target; cursor; cursor=available.get(cursor)?.placement?.target) {
      if (visited.has(cursor)) throw new AdminError('A topic cannot be placed within its own placement chain.');
      visited.add(cursor);
    }
    extras.placement = {target,mode};
  }
  return {...extras,key:input.key,page,id,title,notes:input.notes.map(note=>note.trim()).filter(Boolean),modelSrc,poster,published:input.published};
}
async function adData(load,label){
  try{return await load();}catch(error){
    console.error('Soma ad data unavailable',label,error);
    const chain=[error,error.cause,error.cause?.cause].filter(Boolean).map(item=>String(item.message||'')).join(' ');
    const schema=chain.match(/no such (table|column):\s*([\w.]+)/i);
    const reason=schema?'Database '+schema[1]+' "'+schema[2]+'" is missing.':error instanceof SyntaxError?'A saved ad record contains invalid JSON.':/pages.*filter|filter.*pages/.test(chain)?'A saved creative has invalid page targeting.':'Check the Functions log for this request reference.';
    throw new AdminError(label+' could not load. '+reason,503);
  }
}
export async function adminRequest({path,method,input={},authorization='',store,verifyPassword,verifySecondFactor,secret,adStorageReady}){
  if(!input||typeof input!=='object'||Array.isArray(input))input={};
  if(path==='login'&&method==='POST'){
    const email=String(input.email||'').trim().toLowerCase(),password=String(input.password||'');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<8||password.length>256)throw new AdminError('Invalid administrator credentials.',401);
    if(!await store.consumeLogin(await digest(secret+'|admin-login|'+email)))throw new AdminError('Too many attempts. Try again in 15 minutes.',429);
    const account=await store.loginUser(email);
    if(!account||account.role!=='admin'||account.status!=='active'||!await verifyPassword(account,password))throw new AdminError('Invalid administrator credentials.',401);
    if(verifySecondFactor&&!await verifySecondFactor(account.id,input.code))throw new AdminError('Enter a valid authenticator code or recovery code.',401);
    const session=token(),expiresAt=Date.now()+60*60*1000;
    await store.createSession(await digest(session),account.id,expiresAt);
    await store.audit(account.id,'admin_login',account.id,{});
    return {token:session,expiresAt,user:{id:account.id,name:account.name,email:account.email,themeColor:account.themeColor}};
  }
  const bearer=authorization.replace(/^Bearer\s+/i,'');
  if(!/^[a-f0-9]{64}$/.test(bearer))throw new AdminError('Sign in to the administrator dashboard.',401);
  const hash=await digest(bearer),user=await store.sessionUser(hash);
  if(!user||user.role!=='admin'||user.status!=='active')throw new AdminError('Administrator access is required.',401);
  if(path==='logout'&&method==='POST'){await store.deleteSession(hash);return {ok:true};}
  if(path==='monitoring'&&method==='GET')return monitoringSnapshot();
  if(path==='me'&&method==='GET')return {user:{id:user.id,name:user.name,email:user.email,themeColor:user.themeColor}};
  if(path==='feedback'&&method==='GET')return {feedback:await store.feedback()};
  if(path==='feedback'&&method==='PATCH'){if(!/^[a-f0-9-]{36}$/.test(input.id||'')||!['new','reviewed','resolved'].includes(input.status))throw new AdminError('Choose a valid feedback status.');await store.updateFeedback(input.id,input.status);await store.audit(user.id,'feedback_status',input.id,{status:input.status});return {ok:true};}
  if(path==='ads'&&method==='GET'){
    const ads=await adData(()=>store.ads(),'Creative library'),settings=await adData(()=>store.adSettings(),'Delivery settings');let stats=[],statsWarning='';
    try{stats=await store.adStats();}catch(error){console.error('Soma ad reporting unavailable',error);statsWarning='Performance reporting is unavailable. Creative editing still works; inspect Functions logs for the reporting error.';}
    return {ads,settings,stats,statsWarning,...(typeof adStorageReady==='boolean'?{storageReady:adStorageReady}:{})};
  }
  if(path==='ads/settings'&&method==='PATCH'){const settings=cleanAdSettings(input);await store.saveAdSettings(settings,user.id);return {settings};}
  if(path==='ads'&&['PUT','DELETE'].includes(method)){
    const previous=(await store.ads()).find(ad=>ad.id===input.id);if(!previous||previous.archived)throw new AdminError('Ad not found.',404);
    const ad=method==='DELETE'?{...previous,active:false,archived:true}:cleanAd(input,previous);await store.saveAd(ad,user.id);return {ad};
  }
  if(path==='users/plan'&&method==='PATCH'){
    if(typeof input.id!=='string')throw new AdminError('Choose an account.');
    const target=await store.getUser(input.id);if(!target)throw new AdminError('Account not found.',404);
    if(target.role==='admin')throw new AdminError('Administrator accounts are protected.',409);
    if(input.role!=='premium')throw new AdminError('All registered accounts are Premium while paid signup is being configured. Free is reserved for visitors.');
    await store.updateUserPlan(target.id,input.role,user.id);return {ok:true};
  }
  if(path==='overview'&&method==='GET')return store.overview();
  if(path==='users'&&method==='GET')return store.listUsers(input.search||'',input.page||1);
  if(path==='users'&&method==='DELETE'){
    if(typeof input.id!=='string'||typeof input.confirmation!=='string')throw new AdminError('Confirm the account email to delete it.');
    const target=await store.getUser(input.id);if(!target)throw new AdminError('Account not found.',404);
    if(target.role==='admin'||target.id===user.id)throw new AdminError('Administrator accounts are protected from deletion.',409);
    if(input.confirmation.trim().toLowerCase()!==target.email.toLowerCase())throw new AdminError('Type the exact account email to confirm deletion.');
    await store.deleteUser(target.id,user.id);return {ok:true};
  }
  if(path==='users'&&method==='PATCH'){
    if(!['active','suspended'].includes(input.status)||typeof input.id!=='string')throw new AdminError('Choose an account and access status.');
    const target=await store.getUser(input.id);
    if(!target)throw new AdminError('Account not found.',404);
    if(target.role==='admin'||target.id===user.id)throw new AdminError('Administrator accounts cannot be changed here. Use the owner setup process.',409);
    await store.updateUserStatus(input.id,input.status,user.id);return {ok:true};
  }
  if(path==='settings'&&method==='GET')return {settings:await store.settings()};
  if(path==='settings'&&method==='PATCH'){await store.saveSettings(cleanSiteSettings(input),user.id);return {settings:await store.settings()};}
  if(path==='content'&&method==='GET'){
    const changes=await store.content();const byKey=new Map(catalog.map(({notes,modelSrc,poster,...item})=>[item.key,item]));
    for(const change of changes.filter(item=>SITE_PAGES.has(item.page)))byKey.set(change.key,{...byKey.get(change.key),...change});
    return {lessons:[...byKey.values()]};
  }
  if(path==='content/revisions'&&method==='POST'){
    const [page,id]=String(input.key||'').split('#');
    if(!SITE_PAGES.has(page)||!/^[-\w]{1,90}$/.test(id||''))throw new AdminError('Choose a valid lesson.');
    return {revisions:await store.revisions(input.key)};
  }
  if(path==='content/restore'&&method==='POST'){
    if(typeof input.key!=='string'||typeof input.revision!=='string')throw new AdminError('Choose a saved lesson revision.');
    const revisions=await store.revisions(input.key);
    const revision=revisions.find(item=>item.id===input.revision);
    if(!revision)throw new AdminError('Revision not found.',404);
    const lesson=validateLesson(revision.lesson,await store.content());
    await store.saveContent(lesson,user.id);return {lesson};
  }
  if(path==='content'&&method==='PUT'){const savedTopics=input.placement?.target?.startsWith?.('custom-')?await store.content():[];const lesson=validateLesson(input,savedTopics);await store.saveContent(lesson,user.id);return {lesson};}
  if(path==='content'&&method==='DELETE'){
    if(typeof input.key!=='string')throw new AdminError('Choose a lesson.');
    const [page,id]=input.key.split('#');
    if(id?.startsWith('custom-')&&(await store.content([page])).some(item=>item.placement?.target===id))throw new AdminError('Move the lessons linked to this topic before removing it.');
    await store.resetContent(input.key,user.id);return {ok:true};
  }
  if(path==='audit'&&method==='GET')return {entries:await store.auditLog()};
  if(path==='announcements'&&method==='GET')return {announcements:await store.announcements()};
  if(path==='announcements'&&method==='POST'){
    const announcement=validateAnnouncement(input);
    if(announcement.audience==='selected'&&await store.validRecipients(announcement.recipientIds)!==announcement.recipientIds.length)throw new AdminError('One or more selected accounts is unavailable. Refresh your selection.');
    await store.publishAnnouncement(announcement,user.id);return {announcement};
  }
  if(path==='announcements'&&method==='PATCH'){
    if(typeof input.id!=='string'||!await store.getAnnouncement(input.id))throw new AdminError('Announcement not found.',404);
    await store.archiveAnnouncement(input.id,user.id);return {ok:true};
  }
  throw new AdminError('Administrator route not found.',404);
}
const eventLimits=new Map();
export async function publicSiteRequest({path,method,input={},store,clientKey='local',userId=null,user=null}){
  if(!input||typeof input!=='object'||Array.isArray(input))input={};
  if(path==='ads'||path==='ads/events')input={...input,page:adPage(input.page)};
  if(path==='ads'&&method==='GET'){
    const settings=await store.adSettings();const eligible=!adFree(user)&&settings.enabled;
    return {eligible,adFree:adFree(user),settings,ads:eligible?(await store.ads()).filter(ad=>liveAd(ad,input.page)).map(({id,title,src,type,href,alt})=>({id,title,src,type,href,alt})):[]};
  }
  if(path==='ads/events'&&method==='POST'){
    if(adFree(user))return {ok:true};limitAdEvents(clientKey);
    if(!['view','click','complete'].includes(input.event)||!AD_PAGES.includes(input.page)||typeof input.impression!=='string'||! /^[a-f\d-]{36}$/.test(input.impression))throw new AdminError('Invalid ad event.');
    const ad=(await store.ads()).find(ad=>ad.id===input.id);if(!ad||(await store.adSettings()).enabled!==true||!liveAd(ad,input.page))return {ok:true};
    if(input.event==='click'&&!ad.href)return {ok:true};
    await store.trackAd(ad.id,input.page,input.event,await digest(clientKey+'|'+ad.id+'|'+input.page+'|'+input.impression));return {ok:true};
  }
  if(path==='announcements'&&method==='GET')return {announcements:await store.inbox(userId),signedIn:!!userId};
  if(path==='announcements/read'&&method==='POST'){
    if(!userId)throw new AdminError('Sign in to save read status.',401);
    const visible=await store.inbox(userId);
    if(!visible.some(item=>item.id===input.id))throw new AdminError('Announcement not found.',404);
    await store.markAnnouncementRead(input.id,userId);return {ok:true};
  }
  if(path==='search'&&method==='GET'){
    const {searchLessons}=await import('./soma-search.mjs');
    return searchLessons(input,await store.content());
  }
  if(path==='config'&&method==='GET'){
    const page=SITE_PAGES.has(input.page)?input.page:'index.html';
    const pages=[page];
    return {settings:await store.settings(),lessons:[...new Map([...catalog.filter(item=>(item.projectModule||item.blocks?.some(b=>b.type==='atom'))&&pages.includes(item.page)),...(await store.content(pages))].map(item=>[item.key,item])).values()].filter(item=>pages.includes(item.page))
      .map(item=>item.published?item:{key:item.key,page:item.page,id:item.id,placement:item.placement,published:false})};
  }
  if(path==='events'&&method==='POST'){
    if(!SITE_PAGES.has(input.page)||!SITE_EVENTS.has(input.event))throw new AdminError('Invalid usage event.');
    const now=Date.now();let limit=eventLimits.get(clientKey);
    if(!limit||now-limit.start>=60000){limit={start:now,count:0};if(eventLimits.size>=10000)eventLimits.delete(eventLimits.keys().next().value);eventLimits.set(clientKey,limit);}
    if(++limit.count>60)throw new AdminError('Usage reporting rate exceeded.',429);
    if(eventLimits.size>10000)for(const [key,value]of eventLimits)if(now-value.start>60000)eventLimits.delete(key);
    if((await store.settings()).analyticsEnabled)await store.track(input.page,input.event);
    return {ok:true};
  }
  throw new AdminError('Site route not found.',404);
}
