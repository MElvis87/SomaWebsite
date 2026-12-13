// Shared ad rules for Cloudflare and the local server. Counts are aggregate events.
export const AD_PAGES=['index.html','signinup.html','payment.html','3dbio.html','3dchem.html','3dphysics.html','3dgeo.html','3dcomp.html','3dculture.html'];
export function adPage(value){const page=typeof value==='string'?value.replace(/^\//,'').replace(/\.html$/,''):'';return AD_PAGES.includes(page+'.html')?page+'.html':'';}
export const DEFAULT_AD_SETTINGS={enabled:true,interval:20,duration:5};
export const LEGACY_ADS=[1,2,3].map(n=>({id:'legacy-'+n,title:'Original ad '+n,src:'assets/ads/ad-'+n+(n===3?'.mp4':'.jpg'),type:n===3?'video/mp4':'image/jpeg',href:'',alt:'Advertisement',active:true,archived:false,pages:['3dbio.html'],startsAt:null,endsAt:null,createdAt:'2026-01-01T00:00:00.000Z'}));
export const MAX_AD_BYTES=10*1024*1024;
export class AdError extends Error{constructor(message,status=400){super(message);this.status=status;}}
export function adFree(user){return !!user;}
export function liveAd(ad,page,now=Date.now()){return ad.active&&!ad.archived&&ad.pages.includes(page)&&(!ad.startsAt||Date.parse(ad.startsAt)<=now)&&(!ad.endsAt||Date.parse(ad.endsAt)>now);}
export function cleanAdSettings(input){
  if(typeof input.enabled!=='boolean'||!Number.isInteger(input.interval)||input.interval<20||input.interval>600||!Number.isInteger(input.duration)||input.duration<5||input.duration>30)throw new AdError('Use an interval of 20–600 seconds and an image duration of 5–30 seconds.');
  return {enabled:input.enabled,interval:input.interval,duration:input.duration};
}
export function cleanAd(input,previous){
  const title=String(input.title||'').trim(),alt=String(input.alt||'Advertisement').trim(),href=String(input.href||'').trim();
  if(!title||title.length>120||!alt||alt.length>240)throw new AdError('Add a title (up to 120 characters) and a description (up to 240 characters).');
  if(href){let url;try{url=new URL(href);}catch{throw new AdError('Use a full HTTPS destination URL.');}if(url.protocol!=='https:'||url.username||url.password||href.length>2000)throw new AdError('Use a full HTTPS destination URL without credentials.');}
  if(!Array.isArray(input.pages)||!input.pages.length||input.pages.length>AD_PAGES.length||input.pages.some(page=>!AD_PAGES.includes(page)))throw new AdError('Choose at least one page.');
  const date=value=>{if(!value)return null;const time=new Date(value);if(!Number.isFinite(time.getTime()))throw new AdError('Choose valid schedule dates.');return time.toISOString();};
  const startsAt=date(input.startsAt),endsAt=date(input.endsAt);if(startsAt&&endsAt&&endsAt<=startsAt)throw new AdError('End time must follow start time.');
  if(typeof input.active!=='boolean')throw new AdError('Choose whether the ad is active.');
  if(!previous)throw new AdError('Upload a creative first.');
  return {...previous,title,alt,href,pages:[...new Set(input.pages)],startsAt,endsAt,active:input.active};
}
export function inspectCreative(bytes,type){
  if(!bytes.length||bytes.length>MAX_AD_BYTES)throw new AdError('Choose a file no larger than 10 MiB.',413);
  const prefix=String.fromCharCode(...bytes.slice(0,16));
  const formats={
    'image/jpeg':()=>bytes[0]===255&&bytes[1]===216&&bytes[2]===255,
    'image/png':()=>[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v),
    'image/gif':()=>/^GIF8[79]a/.test(prefix),
    'image/webp':()=>prefix.startsWith('RIFF')&&prefix.slice(8,12)==='WEBP',
    'video/mp4':()=>prefix.slice(4,8)==='ftyp',
    'video/webm':()=>[26,69,223,163].every((v,i)=>bytes[i]===v)
  };
  if(!formats[type]?.())throw new AdError('Use a valid JPEG, PNG, GIF, WebP, MP4 or WebM file.');
  return {'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}[type];
}
export async function boundedBytes(request){
  if(Number(request.headers.get('content-length'))>MAX_AD_BYTES)throw new AdError('Maximum upload size is 10 MiB.',413);
  const reader=request.body?.getReader();if(!reader)throw new AdError('Choose a file.');
  const parts=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_AD_BYTES){await reader.cancel();throw new AdError('Maximum upload size is 10 MiB.',413);}parts.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}return bytes;
}
export async function uploadAd({bytes,type,storage,store,actor}){
  type=String(type||'').split(';')[0].trim().toLowerCase();
  if(!type||type==='application/octet-stream')for(const candidate of ['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm']){try{inspectCreative(bytes,candidate);type=candidate;break;}catch(error){if(error.status===413)throw error;}}
  const ext=inspectCreative(bytes,type);if(!storage)throw new AdError('Ad storage is unavailable. Configure the AVATARS R2 binding.',503);
  const id=crypto.randomUUID(),key=id+'.'+ext,src='/api/site/ad-media/'+key;
  const ad={id,src,type,title:'New creative',alt:'Advertisement',href:'',active:false,archived:false,pages:['3dbio.html'],startsAt:null,endsAt:null,createdAt:new Date().toISOString()};
  await storage.put(key,bytes,type);try{await store.saveAd(ad,actor);}catch(error){await storage.delete(key);throw error;}return {ad};
}
export async function mediaResponse(key,request,storage){
  if(!/^[a-f\d-]{36}\.(?:jpg|png|gif|webp|mp4|webm)$/.test(key)||!storage)return new Response('Not found',{status:404});
  const meta=await storage.head(key);if(!meta)return new Response('Not found',{status:404});
  const headers={'Content-Type':meta.type,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=86400','Accept-Ranges':'bytes'};
  const range=request.headers.get('range');let start=0,end=meta.size-1,status=200;
  if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.size}});
    if(!match[1])start=Math.max(0,meta.size-Number(match[2]));else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
    if(start>end||start>=meta.size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.size}});status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+meta.size;}
  headers['Content-Length']=String(end-start+1);return new Response(request.method==='HEAD'?null:await storage.get(key,start,end-start+1),{status,headers});
}
export function r2AdStorage(bucket){return bucket?{
  put:(key,bytes,type)=>bucket.put('ads/'+key,bytes,{httpMetadata:{contentType:type}}),delete:key=>bucket.delete('ads/'+key),
  async head(key){const value=await bucket.head('ads/'+key);return value?{size:value.size,type:value.httpMetadata.contentType}:null;},
  async get(key,offset,length){return (await bucket.get('ads/'+key,{range:{offset,length}}))?.body;}
}:null;}
const limits=new Map();
export function limitAdEvents(key){const now=Date.now();let item=limits.get(key);if(!item||now-item.time>=60000){item={time:now,count:0};if(limits.size>=10000)limits.delete(limits.keys().next().value);limits.set(key,item);}if(++item.count>30)throw new AdError('Ad event rate exceeded.',429);}
