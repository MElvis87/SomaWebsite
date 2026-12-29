import test from 'node:test';
import assert from 'node:assert/strict';
import {reportFailure,responseSignal,diagnosticResponse} from '../lib/soma-monitoring.mjs';
test('monitoring emits only fixed fields and never raw sensitive strings',async()=>{
 const logs=[],old=console.warn;console.warn=x=>logs.push(JSON.parse(x));try{
 assert.equal(reportFailure('person@example.com'),false);reportFailure('email_failure','token-secret');responseSignal('/api/admin/content/upload',503,'12345678-1234-1234-1234-123456789012');
 assert.equal(logs[0].reference,undefined);assert.equal(logs[1].event,'upload_failure');assert.equal(JSON.stringify(logs).includes('secret'),false);
 const request=(body,origin='https://soma.test')=>new Request('https://soma.test/api/site/diagnostics',{method:'POST',headers:{origin,'content-type':'application/json'},body});
 assert.equal((await diagnosticResponse(request(JSON.stringify({event:'viewer_failure',email:'private@example.com',url:'secret'})))).status,204);
 assert.equal(JSON.stringify(logs).includes('private'),false);
 assert.equal((await diagnosticResponse(request('{"event":"viewer_failure"}','https://evil.test'))).status,403);
 assert.equal((await diagnosticResponse(request('x'.repeat(513)))).status,413);
 assert.equal((await diagnosticResponse(request('{"event":"arbitrary"}'))).status,400);
 }finally{console.warn=old;}
});

test('monitoring dashboard is bounded and alerts exclude browser-submitted failures',async()=>{
 const {configureMonitoring,monitoringSnapshot}=await import('../lib/soma-monitoring.mjs');const oldFetch=globalThis.fetch,oldWarn=console.warn;let sent=[];console.warn=()=>{};globalThis.fetch=async(url,options)=>{sent.push(JSON.parse(options.body));return new Response(null,{status:204});};
 try{configureMonitoring({MONITOR_ALERT_URL:'https://alerts.example.test/incoming'});reportFailure('backend_failure','',503,false);assert.equal(sent.length,0);reportFailure('email_failure');assert.equal(sent.length,1);assert.deepEqual(Object.keys(sent[0]).sort(),['event','service','time']);assert.ok(monitoringSnapshot().recent.length<=100);assert.equal(monitoringSnapshot().alertsConfigured,true);reportFailure('email_failure');assert.equal(sent.length,1);}finally{configureMonitoring();globalThis.fetch=oldFetch;console.warn=oldWarn;}
});
