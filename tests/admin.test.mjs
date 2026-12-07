import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {onRequest} from '../functions/api/[[path]].js';
import {retrieve} from '../lib/soma-assistant.mjs';
import {validateLesson} from '../lib/soma-admin.mjs';

async function fixture(){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');sqlite.exec(await readFile('schema.sql','utf8'));
  const db={prepare(sql){let values=[];return {bind(...args){values=args;return this;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},async run(){return sqlite.prepare(sql).run(...values);}};},async batch(statements){sqlite.exec('BEGIN');try{const result=[];for(const statement of statements)result.push(await statement.run());sqlite.exec('COMMIT');return result;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
  const env={DB:db,SESSION_SECRET:'test-only-secret-for-administrator-regression-checks'};
  async function api(path,method='GET',input,token,extraHeaders={}){
    const headers={'Content-Type':'application/json',...extraHeaders};if(token)headers.Authorization='Bearer '+token;
    const url=new URL('https://soma.test/api/'+path),response=await onRequest({env,params:{path:url.pathname.replace('/api/','').split('/')},request:new Request(url,{method,headers,...(input?{body:JSON.stringify(input)}:{})})});
    return {status:response.status,headers:response.headers,data:await response.json()};
  }
  const password='A-test-only-password-123!';
  const register=email=>api('auth/register','POST',{firstName:'Test',lastName:'Learner',email,password,role:'admin'});
  const owner=await register('owner@example.test'),learner=await register('learner@example.test');
  return {sqlite,api,password,owner:owner.data,learner:learner.data,register,
    promote(){sqlite.prepare("UPDATE users SET role='admin' WHERE id=?").run(owner.data.user.id);},
    async login(){return api('admin/login','POST',{email:'owner@example.test',password});}};
}

test('administrator sessions are separate, role checked, hashed, revocable and protected from cross-origin use',async()=>{
  const f=await fixture();try{
    assert.equal(f.owner.user.role,'premium');assert.equal((await f.login()).status,401);
    assert.equal((await f.api('admin/overview','GET',null,f.owner.token)).status,401);
    f.promote();const login=await f.login();assert.equal(login.status,200);assert.match(login.data.token,/^[a-f0-9]{64}$/);
    assert.equal(login.headers.get('cache-control'),'no-store');assert.ok(login.data.expiresAt>Date.now());
    const stored=f.sqlite.prepare('SELECT token_hash FROM admin_sessions').all();assert.equal(stored.length,1);assert.notEqual(stored[0].token_hash,login.data.token);
    assert.equal((await f.api('admin/me','GET',null,login.data.token,{Origin:'https://other.test'})).status,403);
    assert.equal((await f.api('admin/me','GET',null,login.data.token)).data.user.email,'owner@example.test');
    assert.equal((await f.api('account/deactivate','POST',{},f.owner.token)).status,409);
    assert.equal((await f.api('account','DELETE',{password:f.password,confirmation:'DELETE'},f.owner.token)).status,409);
    await f.api('admin/logout','POST',{},login.data.token);assert.equal((await f.api('admin/me','GET',null,login.data.token)).status,401);
    const second=await f.login();f.sqlite.prepare("UPDATE users SET role='premium' WHERE id=?").run(f.owner.user.id);
    assert.equal((await f.api('admin/overview','GET',null,second.data.token)).status,401);
  }finally{f.sqlite.close();}
});

test('account access controls revoke existing learner sessions and protect administrator accounts',async()=>{
  const f=await fixture();try{f.promote();const {data}=await f.login();const token=data.token;
    const list=await f.api('admin/users?search=learner%40example.test','GET',null,token);assert.equal(list.status,200);assert.equal(list.data.total,1);assert.ok(!JSON.stringify(list.data).includes('password'));
    assert.equal((await f.api('admin/users','PATCH',{id:f.owner.user.id,status:'suspended'},token)).status,409);
    assert.equal((await f.api('admin/users','PATCH',{id:f.learner.user.id,status:'suspended'},token)).status,200);
    assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user,null);
    assert.equal((await f.api('auth/login','POST',{email:'learner@example.test',password:f.password})).status,401);
    await f.api('admin/users','PATCH',{id:f.learner.user.id,status:'active'},token);
    assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user.id,f.learner.user.id);
    assert.equal((await f.api('admin/users','PATCH',{id:f.learner.user.id,status:'admin'},token)).status,400);
  }finally{f.sqlite.close();}
});

test('site switches are enforced at the API, public configuration is safe, and aggregate reports match real events',async()=>{
  const f=await fixture();try{f.promote();const {data}=await f.login();const token=data.token;
    await f.api('admin/settings','PATCH',{signupEnabled:false,assistantEnabled:false,miniGameEnabled:false,analyticsEnabled:true,announcement:'A short message'},token);
    assert.equal((await f.register('closed@example.test')).status,403);
    assert.equal((await f.api('assistant/status','GET',null,f.learner.token)).status,503);
    assert.equal((await f.api('assistant/chat','POST',{message:'Mountains'},f.learner.token)).status,503);
    const config=await f.api('site/config?page=3dgeo.html');assert.equal(config.data.settings.miniGameEnabled,false);assert.ok(!JSON.stringify(config.data).includes('owner@example.test'));
    for(let i=0;i<3;i++)await f.api('site/events','POST',{page:'3dgeo.html',event:'page_view',question:'not to be stored'});
    await f.api('site/events','POST',{page:'3dgeo.html',event:'model_open'});
    assert.equal((await f.api('site/events','POST',{page:'admin/index.html',event:'page_view'})).status,400);
    const report=await f.api('admin/overview','GET',null,token);assert.equal(report.data.totals.accounts,2);assert.equal(report.data.traffic.find(row=>row.event==='page_view').count,3);
    assert.ok(!JSON.stringify(report.data).includes('not to be stored'));
    await f.api('admin/settings','PATCH',{analyticsEnabled:false},token);await f.api('site/events','POST',{page:'3dgeo.html',event:'page_view'});
    assert.equal((await f.api('admin/overview','GET',null,token)).data.traffic.find(row=>row.event==='page_view').count,3);
    const audit=await f.api('admin/audit','GET',null,token);assert.ok(audit.data.entries.some(entry=>entry.action==='site_settings'));assert.ok(!JSON.stringify(audit.data).includes(f.password));
  }finally{f.sqlite.close();}
});

test('lesson and model edits can be published, hidden and restored without accepting executable URLs',async()=>{
  const f=await fixture();try{f.promote();const token=(await f.login()).data.token;
    const catalog=await f.api('admin/content','GET',null,token);assert.ok(catalog.data.lessons.length>100);
    const lesson={key:'3dgeo.html#custom-mountains',title:'Mountain inquiry',notes:['Folded mountains form through deformation and uplift.'],modelSrc:'assets/3dmodels/Mountain.glb',poster:'assets/images/mountain.webp',published:true};
    assert.equal((await f.api('admin/content','PUT',lesson,token)).status,200);
    const config=await f.api('site/config?page=3dgeo.html');assert.equal(config.data.lessons[0].title,lesson.title);
    assert.ok(retrieve('Mountain inquiry','3dcomp.html',[],config.data.lessons).some(entry=>entry.url===lesson.key));
    assert.equal((await f.api('admin/content','PUT',{...lesson,modelSrc:'javascript:alert(1)'},token)).status,400);
    await f.api('admin/content','PUT',{...lesson,published:false},token);const hidden=(await f.api('site/config?page=3dgeo.html')).data.lessons;
    assert.equal(hidden[0].notes,undefined);assert.equal(hidden[0].modelSrc,undefined);
    assert.ok(!retrieve('Mountain inquiry','3dcomp.html',[],hidden).some(entry=>entry.url===lesson.key));
    await f.api('admin/content','DELETE',{key:lesson.key},token);assert.equal((await f.api('site/config?page=3dgeo.html')).data.lessons.length,0);
  }finally{f.sqlite.close();}
});

test('administrator sign-in limits persist in the database and expired sessions cannot be reused',async()=>{
  const f=await fixture();try{f.promote();for(let i=0;i<8;i++)assert.equal((await f.api('admin/login','POST',{email:'owner@example.test',password:'Incorrect-password'})).status,401);
    assert.equal((await f.login()).status,429);
    f.sqlite.exec('UPDATE admin_login_limits SET window_start=0');const login=await f.login();assert.equal(login.status,200);
    f.sqlite.exec('UPDATE admin_sessions SET expires_at=0');assert.equal((await f.api('admin/me','GET',null,login.data.token)).status,401);
  }finally{f.sqlite.close();}
});

test('content validation rejects unbounded data, unknown IDs, and unsafe preview paths',()=>{
  const base={key:'3dbio.html#custom-safe',title:'Safe notes',notes:['Plain text'],modelSrc:'',poster:'',published:true};
  for(const change of [{key:'admin/index.html#custom-safe'},{key:'3dbio.html#invented'},{notes:[{}]},{notes:['x'.repeat(4001)]},{poster:'data:image/svg+xml,bad'},{modelSrc:'assets/../secret.glb'}])assert.throws(()=>validateLesson({...base,...change}));
});

test('changing the owner password revokes existing dashboard sessions',async()=>{
  const f=await fixture();try{f.promote();const login=await f.login();
    const changed=await f.api('account/password','PATCH',{currentPassword:f.password,newPassword:'A-new-test-only-password-456!'},f.owner.token);
    assert.equal(changed.status,200);assert.equal((await f.api('admin/me','GET',null,login.data.token)).status,401);
    assert.equal((await f.api('admin/login','POST',{email:'owner@example.test',password:f.password})).status,401);
    assert.equal((await f.api('admin/login','POST',{email:'owner@example.test',password:'A-new-test-only-password-456!'})).status,200);
  }finally{f.sqlite.close();}
});
