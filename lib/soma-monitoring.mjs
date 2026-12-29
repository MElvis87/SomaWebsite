// Fixed-schema operational logs: never pass request bodies, URLs or exceptions here.
const allowed=new Set(['backend_failure','upload_failure','email_failure','viewer_failure','client_failure','security_rejection']);
let started=0,count=0;const recent=[],totals={};let alertUrl='',alertToken='',lastAlert=0,deferAlert=null;
export function configureMonitoring(env={},defer){deferAlert=defer;alertUrl='';try{const target=new URL(env.MONITOR_ALERT_URL);if(target.protocol==='https:'&&!target.username&&!target.password)alertUrl=target.href;}catch{}alertToken=env.MONITOR_ALERT_TOKEN||'';}
export function monitoringSnapshot(){return {scope:'Current running server instance only; use hosting logs for complete history.',totals:{...totals},recent:recent.slice().reverse(),alertsConfigured:!!alertUrl};}

export function reportFailure(event,reference='',status=0,trusted=true){
 if(!allowed.has(event))return false;
 const now=Date.now();if(now-started>=60000){started=now;count=0;}if(count++>=60)return false;
 const record={event,status:Number.isInteger(status)?status:0,time:new Date(now).toISOString()};totals[event]=(totals[event]||0)+1;recent.push(record);if(recent.length>100)recent.shift();
 if(trusted&&alertUrl&&['backend_failure','email_failure'].includes(event)&&now-lastAlert>300000){lastAlert=now;try{const url=new URL(alertUrl);if(url.protocol==='https:'){var delivery=fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(alertToken?{Authorization:'Bearer '+alertToken}:{})},body:JSON.stringify({service:'soma',event,time:record.time}),signal:AbortSignal.timeout(5000)}).catch(()=>{});if(deferAlert)deferAlert(delivery);}}catch{}}
 console.warn(JSON.stringify({service:'soma',event,reference:/^[a-f0-9-]{36}$/i.test(reference)?reference:undefined,status:Number.isInteger(status)&&status>=400&&status<=599?status:undefined,time:new Date(now).toISOString()}));return true;
}
export function responseSignal(path,status,reference){
 const upload=/^\/api\/admin\/(?:content|ads)\/upload$/.test(path);
 if(upload&&status>=400)reportFailure('upload_failure',reference,status);
 else if(status>=500)reportFailure('backend_failure',reference,status);
 else if([401,403,413,429].includes(status))reportFailure('security_rejection',reference,status);
}
export async function diagnosticResponse(request){
 const headers={'Cache-Control':'no-store'};
 if(request.method!=='POST')return new Response(null,{status:405,headers});
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403,headers});
 if(!/application\/json/i.test(request.headers.get('content-type')||''))return new Response(null,{status:415,headers});
 if(Number(request.headers.get('content-length')||0)>512)return new Response(null,{status:413,headers});
 let reader=request.body?.getReader(),size=0,parts=[];
 try{if(reader)while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.length;if(size>512){await reader.cancel();return new Response(null,{status:413,headers});}parts.push(chunk.value);}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
 const value=JSON.parse(new TextDecoder().decode(bytes));
 if(!['viewer_failure','upload_failure','backend_failure','client_failure'].includes(value.event))return new Response(null,{status:400,headers});
 reportFailure(value.event,'',0,false);return new Response(null,{status:204,headers});
 }catch{return new Response(null,{status:400,headers});}
}
