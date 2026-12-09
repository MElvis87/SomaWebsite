import {digest,AdminError} from './soma-admin.mjs';
export async function submitFeedback({input,store,limits,ip,secret}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new AdminError('Enter your feedback.');
 const message=typeof input.message==='string'?input.message.trim():'';
 const category=input.category,email=typeof input.email==='string'?input.email.trim():'';
 const pages=new Set(['index','signinup','payment','security','privacy','terms','3dbio','3dchem','3dphysics','3dgeo','3dcomp','3dculture']);
 const page=typeof input.page==='string'?input.page.replace(/\.html$/,''):'';
 if(message.length<10||message.length>3000||!['bug','idea','experience'].includes(category)||!pages.has(page)||email.length>254||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw new AdminError('Choose a category, write 10–3,000 characters and use a valid optional email.');
 await limits.limit(await digest(secret+'|feedback|'+ip),5,3600000);
 const item={id:crypto.randomUUID(),category,message,email,page,status:'new',createdAt:new Date().toISOString()};
 await store.addFeedback(item);return {ok:true};
}
