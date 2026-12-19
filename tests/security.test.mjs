import vm from 'node:vm';
import crypto from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {securityStore,authLimit} from '../lib/soma-security.mjs';
import {identityRequest,sendSecurityMail} from '../lib/soma-identity.mjs';
import {mfaRequest,verifyAdminFactor,totp,base32} from '../lib/soma-mfa.mjs';
function database(){const sqlite=new DatabaseSync(':memory:');return {sqlite,db:{prepare(sql){let args=[];return {bind(...values){args=values;return this;},async run(){return sqlite.prepare(sql).run(...args);},async first(){return sqlite.prepare(sql).get(...args)||null;}};}}};}
const mailEnv={SESSION_SECRET:'test-only-server-secret',MAIL_FROM:'owner@example.test',PUBLIC_SITE_URL:'https://soma.test',GMAIL_CLIENT_ID:'fake-client',GMAIL_CLIENT_SECRET:'fake-secret',GMAIL_REFRESH_TOKEN:'fake-refresh'};
test('authentication limits persist, hide email identifiers and session revocation increments atomically',async()=>{
 const {sqlite,db}=database();try{const store=await securityStore(db);for(let i=0;i<12;i++)await authLimit(store,'secret','login','person@example.test','test-ip');await assert.rejects(authLimit(store,'secret','login','person@example.test','test-ip'),{status:429});assert.equal(sqlite.prepare('SELECT key FROM auth_limits').all().every(row=>/^[a-f0-9]{64}$/.test(row.key)),true);assert.equal(await store.version('user'),0);await store.revoke('user');assert.equal(await store.version('user'),1);}finally{sqlite.close();}
});
test('password reset links are hashed, single-use and revoke learner/admin sessions',async()=>{
 const {sqlite,db}=database();try{const store=await securityStore(db);let mail,reset,revoked=false;const fetcher=async(url,options)=>{if(url.includes('oauth2'))return new Response(JSON.stringify({access_token:'fake-token'}));mail=Buffer.from(JSON.parse(options.body).raw,'base64url').toString();return new Response('{}');};const config={store,env:mailEnv,ip:'test',findUser:async()=>({id:'one',email:'person@example.test',status:'active'}),setPassword:async(id,password)=>reset={id,password},revokeAdmin:async()=>revoked=true,fetcher};
 const response=await identityRequest({...config,path:'request-reset',input:{email:'person@example.test'}});assert.equal(response.ok,true);const url=new URL(mail.match(/https:\/\/soma.test\/security.html#[^\s]+/)[0]),token=new URLSearchParams(url.hash.slice(1)).get('token');assert.ok(token);assert.equal(sqlite.prepare('SELECT key FROM security_records').all().some(row=>row.key.includes(token)),false);
 await identityRequest({...config,path:'reset',input:{token,password:'A-new-test-password!'}});assert.equal(reset.id,'one');assert.equal(revoked,true);assert.equal(await store.version('one'),1);await assert.rejects(identityRequest({...config,path:'reset',input:{token,password:'A-new-test-password!'}}));
 }finally{sqlite.close();}
});
test('email verification is single-use and a disabled sender cannot pretend to deliver mail',async()=>{
 const {sqlite,db}=database();try{const store=await securityStore(db);await assert.rejects(sendSecurityMail({},'user@example.test','Test','Text'),{status:503});let mail;const fetcher=async(url,options)=>{if(url.includes('oauth2'))return new Response(JSON.stringify({access_token:'fake'}));mail=Buffer.from(JSON.parse(options.body).raw,'base64url').toString();return new Response('{}');};const config={store,env:mailEnv,ip:'test',findUser:async()=>({id:'one',email:'person@example.test',status:'active'}),fetcher};await identityRequest({...config,path:'request-verification',input:{email:'person@example.test'}});const token=new URLSearchParams(new URL(mail.match(/https:\/\/soma.test\/security.html#[^\s]+/)[0]).hash.slice(1)).get('token');await identityRequest({...config,path:'verify',input:{token}});assert.ok(await store.get('verified:one'));await assert.rejects(identityRequest({...config,path:'verify',input:{token}}));}finally{sqlite.close();}
});
test('administrator MFA encrypts secrets, rejects OTP replay and consumes recovery codes once',async()=>{
 assert.equal(await totp(base32(new TextEncoder().encode('12345678901234567890')),1),'287082');
 const {sqlite,db}=database(),originalNow=Date.now;Date.now=()=>1800000010000;try{const store=await securityStore(db),user={id:'owner',role:'admin',email:'owner@example.test'},config={user,store,secret:'test-encryption-secret',checkPassword:async(_id,password)=>password==='correct',revokeAdmin:async()=>{}};
 const setup=await mfaRequest({...config,path:'start',input:{password:'correct'}});assert.ok(!JSON.stringify(await store.get('mfa-pending:owner')).includes(setup.secret));const enabled=await mfaRequest({...config,path:'finish',input:{password:'correct',code:await totp(setup.secret)}});assert.equal(enabled.recovery.length,8);assert.equal(await verifyAdminFactor(store,'owner',await totp(setup.secret),config.secret),false);assert.equal(await verifyAdminFactor(store,'owner',enabled.recovery[0],config.secret),true);assert.equal(await verifyAdminFactor(store,'owner',enabled.recovery[0],config.secret),false);await assert.rejects(mfaRequest({...config,user:{id:'learner',role:'premium'},path:'start',input:{password:'correct'}}),{status:403});
 }finally{Date.now=originalNow;sqlite.close();}
});
test('local public server blocks source files, handles malformed cookies and rejects foreign origins',async()=>{
 const require=createRequire(import.meta.url),app=require('../server.js');const server=await new Promise(resolve=>{const handle=app.listen(0,'127.0.0.1',()=>resolve(handle));});try{const base='http://127.0.0.1:'+server.address().port;for(const file of ['/server.js','/package.json','/schema.sql','/lib/soma-security.mjs','/.env'])assert.equal((await fetch(base+file)).status,404);for(const path of ['/api%2f..%2fserver.js','/assets/%2e%2e%5cserver.js'])assert.notEqual((await fetch(base+path)).status,200);assert.equal((await fetch(base+'/security.html')).status,200);assert.equal((await fetch(base+'/api/auth/me',{headers:{Cookie:'SomaSession=%ZZ'}})).status,200);assert.equal((await fetch(base+'/api/auth/login',{method:'POST',headers:{Origin:'https://attacker.test','Content-Type':'application/json'},body:'{}'})).status,403);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('new local password hashes preserve Unicode and distinguish passwords beyond the bcrypt byte limit',async()=>{
 const require=createRequire(import.meta.url),bcrypt=require('bcryptjs'),source=await readFile('server.js','utf8');const start=source.indexOf('function passwordInput('),end=source.indexOf('function normalizeEmail',start);const context={crypto,bcrypt};vm.runInNewContext(source.slice(start,end),context);const password='a'.repeat(72)+'first',hash=await context.newPasswordHash(password),user={passwordScheme:'bcrypt-sha256-v1',passwordHash:hash};assert.equal(await context.checkPassword(password,user),true);assert.equal(await context.checkPassword('a'.repeat(72)+'second',user),false);const legacy={passwordHash:await bcrypt.hash('old-password',4)};assert.equal(await context.checkPassword('old-password',legacy),true);
});

test('Resend sends with the branded address and a failed request never invokes Gmail',async()=>{
 const calls=[];
 const env={...mailEnv,MAIL_PROVIDER:'resend',MAIL_FROM:'accounts@somaorbit.com',RESEND_API_KEY:'test-only'};
 const fetcher=async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return new Response('{}',{status:503});};
 await assert.rejects(sendSecurityMail(env,'learner@example.test','Verify','Test message',fetcher),{status:503});
 assert.deepEqual(calls,[{url:'https://api.resend.com/emails',body:{from:'Soma Accounts <accounts@somaorbit.com>',to:['learner@example.test'],subject:'Verify',text:'Test message'}}]);
});
