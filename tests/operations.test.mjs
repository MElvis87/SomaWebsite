import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,readFile as read,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import vm from 'node:vm';
import {checkSite} from '../scripts/check-site.mjs';
test('monitor detects service failures, invalid content and insecure remote URLs',async()=>{
 assert.equal(await checkSite('https://soma.test',async url=>new Response(JSON.stringify(url.pathname==='/api/health'?{ok:true}:{settings:{assistantEnabled:true}}))),true);
 await assert.rejects(checkSite('https://soma.test',async()=>new Response('{}',{status:503,headers:{'X-Request-ID':'test-reference'}})),/503.*test-reference/);
 await assert.rejects(checkSite('https://soma.test',async()=>new Response('<html>')),/JSON/);
 await assert.rejects(checkSite('http://remote.test'),/HTTPS/);
});
test('encrypted backups restore exactly, reject a wrong key and never overwrite output',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'soma-backup-test-'));try{
 const input=path.join(directory,'input.sql'),encrypted=path.join(directory,'backup.enc'),output=path.join(directory,'restored.sql'),sql="CREATE TABLE demo(id INTEGER); INSERT INTO demo VALUES (1);\n";
 await writeFile(input,sql);const env={...process.env,BACKUP_ENCRYPTION_KEY:Buffer.alloc(32,7).toString('base64')};
 const run=(...args)=>spawnSync(process.execPath,['scripts/backup-crypto.cjs',...args],{env,encoding:'utf8'});
 assert.equal(run('encrypt',input,encrypted).status,0);assert.notEqual((await read(encrypted)).toString(),sql);assert.equal(run('decrypt',encrypted,output).status,0);assert.equal(await read(output,'utf8'),sql);assert.notEqual(run('decrypt',encrypted,output).status,0);
 const wrong=spawnSync(process.execPath,['scripts/backup-crypto.cjs','decrypt',encrypted,path.join(directory,'wrong.sql')],{env:{...env,BACKUP_ENCRYPTION_KEY:Buffer.alloc(32,8).toString('base64')}});assert.notEqual(wrong.status,0);
 }finally{if(path.dirname(await realpath(directory))!==await realpath(tmpdir())||!path.basename(directory).startsWith('soma-backup-test-'))throw Error('Unexpected temporary directory');await rm(directory,{recursive:true,force:true});}
});
test('post-login destinations stay on approved Soma pages',async()=>{
 const code=await readFile('assets/js/soma-auth-client.js','utf8'),start=code.indexOf('  function redirectAfterAuth()'),fragment=code.slice(start,code.indexOf('  function showSuspensionNotice',start));
 for(const [next,expected] of [['https://attacker.test','index.html'],['//attacker.test','index.html'],['javascript:alert(1)','index.html'],['/admin/','index.html'],['3dbio.html?topic=cells','/3dbio.html?topic=cells'],['/3dgeo.html#mountains','/3dgeo.html#mountains']]){
 const window={location:{href:'https://soma.test/signinup.html?next='+encodeURIComponent(next),origin:'https://soma.test',search:'?next='+encodeURIComponent(next)}};const context={window,URL,URLSearchParams};vm.runInNewContext(fragment,context);context.redirectAfterAuth();assert.equal(window.location.href,expected);
 }
});
