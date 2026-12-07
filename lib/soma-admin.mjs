import catalog from './soma-admin-catalog.mjs';

export const DEFAULT_SITE_SETTINGS=Object.freeze({signupEnabled:true,assistantEnabled:true,miniGameEnabled:true,analyticsEnabled:true,announcement:''});
export const SITE_PAGES=new Set(['index.html','signinup.html','payment.html','3dbio.html','3dbio1.html','3dchem.html','3dphysics.html','3dgeo.html','3dcomp.html','3dculture.html']);
export const SITE_EVENTS=new Set(['page_view','model_open','game_open','guide_open','guide_question']);
export class AdminError extends Error {constructor(message,status=400){super(message);this.status=status;}}
export async function digest(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
function token(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');}
export function cleanSiteSettings(input){
  const clean={};for(const key of ['signupEnabled','assistantEnabled','miniGameEnabled','analyticsEnabled'])if(typeof input[key]==='boolean')clean[key]=input[key];
  if(typeof input.announcement==='string')clean.announcement=input.announcement.trim().slice(0,300);
  if(!Object.keys(clean).length)throw new AdminError('Choose a valid site setting.');return clean;
}
export function validateLesson(input){
  const [page,id,...extra]=String(input.key||'').split('#');
  if(extra.length||!SITE_PAGES.has(page)||!page.startsWith('3d')||!/^[-\w]{1,90}$/.test(id||''))throw new AdminError('Choose a valid subject and lesson.');
  if(!catalog.some(item=>item.key===input.key)&&!/^custom-[a-z0-9-]+$/i.test(id))throw new AdminError('New lessons must use a custom lesson ID.');
  const title=String(input.title||'').trim();
  if(!title||title.length>150)throw new AdminError('Use a lesson title between 1 and 150 characters.');
  if(!Array.isArray(input.notes)||input.notes.length>30||input.notes.some(note=>typeof note!=='string'||note.length>4000))throw new AdminError('Use up to 30 note paragraphs of 4,000 characters each.');
  const modelSrc=String(input.modelSrc||'').trim(),poster=String(input.poster||'').trim();
  if(modelSrc&&!/^(?:assets\/[^<>"'\\]+\.(?:glb|gltf)|https:\/\/[^\s<>"'\\]+\.(?:glb|gltf)(?:\?[^\s<>"'\\]*)?|https:\/\/sketchfab\.com\/models\/[a-z0-9]+\/embed(?:\?[^\s<>"'\\]*)?)$/i.test(modelSrc))throw new AdminError('Use a GLB/GLTF file URL or a Sketchfab embed URL.');
  if(poster&&!/^(?:assets\/|https:\/\/)[^\s<>"'\\]+\.(?:png|jpe?g|webp)(?:\?[^\s<>"'\\]*)?$/i.test(poster))throw new AdminError('Use a PNG, JPEG or WebP preview image URL.');
  if(modelSrc.includes('..')||poster.includes('..'))throw new AdminError('Relative parent paths are not supported.');
  for(const address of [modelSrc,poster])if(address.startsWith('https://')){const parsed=new URL(address);if(parsed.username||parsed.password)throw new AdminError('Use a public asset URL without embedded credentials.');}
  if(typeof input.published!=='boolean')throw new AdminError('Choose whether the lesson is visible.');
  if(input.published&&!input.notes.some(note=>note.trim()))throw new AdminError('Add at least one study-note paragraph before publishing.');
  return {key:input.key,page,id,title,notes:input.notes.map(note=>note.trim()).filter(Boolean),modelSrc,poster,published:input.published};
}
export async function adminRequest({path,method,input={},authorization='',store,verifyPassword,secret}){
  if(!input||typeof input!=='object'||Array.isArray(input))input={};
  if(path==='login'&&method==='POST'){
    const email=String(input.email||'').trim().toLowerCase(),password=String(input.password||'');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<8||password.length>256)throw new AdminError('Invalid administrator credentials.',401);
    if(!await store.consumeLogin(await digest(secret+'|admin-login|'+email)))throw new AdminError('Too many attempts. Try again in 15 minutes.',429);
    const account=await store.loginUser(email);
    if(!account||account.role!=='admin'||account.status!=='active'||!await verifyPassword(account,password))throw new AdminError('Invalid administrator credentials.',401);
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
  if(path==='me'&&method==='GET')return {user:{id:user.id,name:user.name,email:user.email,themeColor:user.themeColor}};
  if(path==='overview'&&method==='GET')return store.overview();
  if(path==='users'&&method==='GET')return store.listUsers(input.search||'',input.page||1);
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
    const changes=await store.content();const byKey=new Map(catalog.map(item=>[item.key,item]));
    for(const change of changes)byKey.set(change.key,{...byKey.get(change.key),...change});
    return {lessons:[...byKey.values()]};
  }
  if(path==='content'&&method==='PUT'){const lesson=validateLesson(input);await store.saveContent(lesson,user.id);return {lesson};}
  if(path==='content'&&method==='DELETE'){
    if(typeof input.key!=='string')throw new AdminError('Choose a lesson.');
    await store.resetContent(input.key,user.id);return {ok:true};
  }
  if(path==='audit'&&method==='GET')return {entries:await store.auditLog()};
  throw new AdminError('Administrator route not found.',404);
}
const eventLimits=new Map();
export async function publicSiteRequest({path,method,input={},store,clientKey='local'}){
  if(!input||typeof input!=='object'||Array.isArray(input))input={};
  if(path==='config'&&method==='GET'){
    const page=SITE_PAGES.has(input.page)?input.page:'index.html';
    const pages=page==='3dbio1.html'?[page,'3dbio.html']:[page];
    return {settings:await store.settings(),lessons:(await store.content(pages)).filter(item=>pages.includes(item.page))
      .map(item=>item.published?item:{key:item.key,page:item.page,id:item.id,published:false})};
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
