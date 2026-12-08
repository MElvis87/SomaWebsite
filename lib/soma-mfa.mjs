import {hashKey,SecurityError} from './soma-security.mjs';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes){let bits=0,value=0,result='';for(const byte of bytes){value=(value<<8)|byte;bits+=8;while(bits>=5){result+=alphabet[(value>>>(bits-5))&31];bits-=5;}}if(bits)result+=alphabet[(value<<(5-bits))&31];return result;}
function decode(text){let bits=0,value=0,result=[];for(const char of text){const index=alphabet.indexOf(char);if(index<0)throw Error('Invalid secret');value=(value<<5)|index;bits+=5;if(bits>=8){result.push((value>>>(bits-8))&255);bits-=8;}}return new Uint8Array(result);}
const pack=bytes=>btoa(String.fromCharCode(...bytes));
const unpack=text=>Uint8Array.from(atob(text),char=>char.charCodeAt(0));
async function seal(text,secret,opening=false){const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)),{name:'AES-GCM'},false,[opening?'decrypt':'encrypt']);if(opening){const bytes=unpack(text);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12)));}const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(text)));return pack(new Uint8Array([...iv,...cipher]));}
export async function totp(secret,step=Math.floor(Date.now()/30000)){
 const counter=new Uint8Array(8);new DataView(counter.buffer).setBigUint64(0,BigInt(step));const key=await crypto.subtle.importKey('raw',decode(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);const digest=new Uint8Array(await crypto.subtle.sign('HMAC',key,counter)),offset=digest[19]&15;return String((new DataView(digest.buffer).getUint32(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
function equalCode(a,b){if(a.length!==b.length)return false;let difference=0;for(let i=0;i<a.length;i++)difference|=a.charCodeAt(i)^b.charCodeAt(i);return difference===0;}
async function stepFor(secret,code){if(!/^\d{6}$/.test(String(code)))return -1;const now=Math.floor(Date.now()/30000);for(const step of [now,now-1,now+1])if(equalCode(await totp(secret,step),code))return step;return -1;}
export async function verifyAdminFactor(store,id,code,key){
 const name='mfa:'+id,record=await store.get(name);if(!record)return true;
 const recoveryHash=await hashKey(String(code||'').trim());if(record.recovery.includes(recoveryHash))return store.swap(name,record,{...record,recovery:record.recovery.filter(item=>item!==recoveryHash)});
 const step=await stepFor(await seal(record.secret,key,true),String(code||'').trim());if(step<0||step<=record.counter)return false;return store.swap(name,record,{...record,counter:step});
}
export async function mfaRequest({path,input,user,store,secret,checkPassword,revokeAdmin}){
 if(!user||user.role!=='admin')throw new SecurityError('Administrator access is required.',403);
 if(path==='status')return {enabled:!!await store.get('mfa:'+user.id)};
 await store.limit(await hashKey(secret+'|mfa-settings|'+user.id),12);
 if(!await checkPassword(user.id,String(input.password||'')))throw new SecurityError('Your password is incorrect.',401);
 const key='mfa:'+user.id;
 if(path==='start'){
  if(await store.get(key))throw new SecurityError('Two-factor authentication is already enabled.',409);
  const plain=base32(crypto.getRandomValues(new Uint8Array(20)));await store.set('mfa-pending:'+user.id,{secret:await seal(plain,secret),expires:Date.now()+600000});
  return {secret:plain,uri:'otpauth://totp/'+encodeURIComponent('Soma:'+user.email)+'?secret='+plain+'&issuer=Soma&algorithm=SHA1&digits=6&period=30'};
 }
 if(path==='finish'){
  const pending=await store.get('mfa-pending:'+user.id);if(!pending||pending.expires<Date.now()||await store.get(key))throw new SecurityError('Start setup again.',400);
  const step=await stepFor(await seal(pending.secret,secret,true),String(input.code||''));if(step<0)throw new SecurityError('The authenticator code is incorrect.',400);
  if(!await store.take('mfa-pending:'+user.id,pending))throw new SecurityError('Start setup again.',409);
  const recovery=Array.from({length:8},()=>[...crypto.getRandomValues(new Uint8Array(8))].map(n=>n.toString(16).padStart(2,'0')).join(''));
  await store.set(key,{secret:pending.secret,counter:step,recovery:await Promise.all(recovery.map(hashKey))});await revokeAdmin(user.id);return {enabled:true,recovery};
 }
 if(path==='disable'){
  if(!await verifyAdminFactor(store,user.id,input.code,secret))throw new SecurityError('Enter a valid authenticator or recovery code.',401);const record=await store.get(key);if(record)await store.take(key,record);await revokeAdmin(user.id);return {enabled:false};
 }
 throw new SecurityError('Route not found.',404);
}
