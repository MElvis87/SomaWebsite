import {reportFailure} from './soma-monitoring.mjs';
import {hashKey,SecurityError,authLimit} from './soma-security.mjs';
const random=()=>[...crypto.getRandomValues(new Uint8Array(32))].map(n=>n.toString(16).padStart(2,'0')).join('');
const fail=(text,status=400)=>{throw new SecurityError(text,status);};
const emailAddress = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;
export function mailReady(env) {
  try {
    const url = new URL(env.PUBLIC_SITE_URL);
    if (!emailAddress.test(env.MAIL_FROM || '') || url.username || url.password) return false;
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) return false;
    const provider = env.MAIL_PROVIDER ?? 'gmail';
    if (provider === 'resend') return !!env.RESEND_API_KEY;
    return provider === 'gmail' && !!(env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN);
  } catch {
    return false;
  }
}
export async function sendSecurityMail(env,to,subject,text,fetcher=fetch){
  if(!mailReady(env))fail('Account email delivery has not been configured yet.',503);
  if(/[\r\n]/.test(subject)||text.length>32768)fail('Invalid email content.');
  if(!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(to)||! /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(env.MAIL_FROM))fail('Email address is invalid.');
  if (env.MAIL_PROVIDER === 'resend') {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Soma Accounts <' + env.MAIL_FROM + '>', to: [to], subject, text }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) fail('Email delivery is temporarily unavailable.', 503);
    return;
  }

  const auth=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GMAIL_CLIENT_ID,client_secret:env.GMAIL_CLIENT_SECRET,refresh_token:env.GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'}),signal:AbortSignal.timeout(10000)});
  if(!auth.ok)fail('Email delivery is temporarily unavailable.',503);const credentials=await auth.json();
  const message=`From: Soma Accounts <${env.MAIL_FROM}>\r\nTo: ${to}\r\nSubject: ${subject}\r\nDate: ${new Date().toUTCString()}\r\nMessage-ID: <${crypto.randomUUID()}@somaorbit.com>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${text}`;
  const raw=btoa(String.fromCharCode(...new TextEncoder().encode(message))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const response=await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+credentials.access_token,'Content-Type':'application/json'},body:JSON.stringify({raw}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)fail('Email delivery is temporarily unavailable.',503);
}
export async function identityRequest({path,input={},user,store,env,ip,findUser,setPassword,revokeAdmin,fetcher,defer}){
  if(path==='status')return {signedIn:!!user,admin:user?.role==='admin',emailReady:mailReady(env),verified:!!(user&&await store.get('verified:'+user.id))};
  if(['request-reset','request-verification'].includes(path)){
    const email=String(input.email||user?.email||'').trim().toLowerCase();if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)||email.length>254)fail('Enter a valid email address.');
    await authLimit(store,env.SESSION_SECRET||env.JWT_SECRET,path,email,ip);
    if(!mailReady(env))fail('Account email delivery has not been configured yet.',503);
    const account=await findUser(email);if(account&&account.status==='active'){
      const token=random(),kind=path==='request-reset'?'reset':'verify',key='link:'+await hashKey(token);
      const record={userId:account.id,email,kind,expires:Date.now()+1800000};await store.set(key,record);
      const base=new URL(env.PUBLIC_SITE_URL);if(base.protocol!=='https:'&&base.hostname!=='localhost')fail('Secure mail links are not configured.',503);
      const link=new URL('/security.html',base);link.hash=new URLSearchParams({action:kind,token}).toString();
      const delivery=sendSecurityMail(env,email,kind==='reset'?'Reset your Soma password':'Verify your Soma email',`Use this link within 30 minutes:\n${link}\n\nIf you did not request this, you can ignore this email.`,fetcher).catch(async()=>{await store.take(key,record);reportFailure('email_failure');});if(defer)defer(delivery);else await delivery;
    }
    return {ok:true,message:'If this address is eligible, check your inbox and spam folder for a link.'};
  }
  if(!['verify','reset'].includes(path))fail('Route not found.',404);
  await authLimit(store,env.SESSION_SECRET||env.JWT_SECRET,'link-validation',ip,ip);
  if(!/^[a-f0-9]{64}$/.test(input.token||''))fail('This link is invalid or expired.');
  const key='link:'+await hashKey(input.token),record=await store.get(key);
  if(!record||record.kind!==path||record.expires<Date.now())fail('This link is invalid or expired.');
  if(path==='reset'&&(typeof input.password!=='string'||input.password.length<12||input.password.length>128))fail('Use a password between 12 and 128 characters.');
  const account=await findUser(record.email);if(!account||account.id!==record.userId||account.status!=='active')fail('This link is invalid or expired.');
  if(!await store.take(key,record))fail('This link has already been used.');
  if(path==='verify')await store.set('verified:'+record.userId,{at:new Date().toISOString()});
  else{await setPassword(record.userId,input.password);await store.revoke(record.userId);await revokeAdmin(record.userId);}
  return {ok:true,message:path==='verify'?'Email verified.':'Password reset. Sign in again on your devices.'};
}
