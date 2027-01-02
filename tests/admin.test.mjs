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
  return {sqlite,api,password,env,owner:owner.data,learner:learner.data,register,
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
    assert.equal((await f.api('auth/login','POST',{email:'learner@example.test',password:f.password})).status,403);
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
    const config=await f.api('site/config?page=3dgeo.html');assert.equal(config.data.lessons.find(l=>l.key===lesson.key).title,lesson.title);
    assert.ok(retrieve('Mountain inquiry','3dcomp.html',[],config.data.lessons).some(entry=>entry.url===lesson.key));
    assert.equal((await f.api('admin/content','PUT',{...lesson,modelSrc:'javascript:alert(1)'},token)).status,400);
    await f.api('admin/content','PUT',{...lesson,published:false},token);const hidden=(await f.api('site/config?page=3dgeo.html')).data.lessons;
    assert.equal(hidden.find(l=>l.key===lesson.key).notes,undefined);assert.equal(hidden.find(l=>l.key===lesson.key).modelSrc,undefined);
    assert.ok(!retrieve('Mountain inquiry','3dcomp.html',[],hidden).some(entry=>entry.url===lesson.key));
    await f.api('admin/content','DELETE',{key:lesson.key},token);assert.ok(!(await f.api('site/config?page=3dgeo.html')).data.lessons.some(l=>l.key===lesson.key));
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

 test('announcements isolate recipients, persist reads, expire, archive and audit without leaking identities',async()=>{
 const f=await fixture();try{
 f.promote();const admin=(await f.login()).data.token;
 const publish=input=>f.api('admin/announcements','POST',input,admin);
 const targeted={title:'Private lesson update',body:'<script>plain text only</script>',audience:'selected',recipientIds:[f.learner.user.id]};
 assert.equal((await f.api('admin/announcements','POST',targeted,f.learner.token)).status,401);
 assert.equal((await publish({...targeted,recipientIds:[]})).status,400);
 assert.equal((await publish({...targeted,recipientIds:['missing-user']})).status,400);
 assert.equal((await publish({...targeted,expiresAt:'2000-01-01'})).status,400);
 const privateMessage=await publish(targeted);assert.equal(privateMessage.status,200);const id=privateMessage.data.announcement.id;
 assert.equal((await f.api('site/announcements')).data.announcements.length,0);
 assert.equal((await f.api('site/announcements','GET',null,f.owner.token)).data.announcements.length,0);
 const inbox=(await f.api('site/announcements','GET',null,f.learner.token));assert.equal(inbox.headers.get('cache-control'),'no-store');assert.equal(inbox.data.signedIn,true);assert.equal(inbox.data.announcements[0].read,false);assert.equal(inbox.data.announcements[0].recipientIds,undefined);
 assert.equal((await f.api('site/announcements/read','POST',{id})).status,401);
 assert.equal((await f.api('site/announcements/read','POST',{id},f.owner.token)).status,404);
 assert.equal((await f.api('site/announcements/read','POST',{id},f.learner.token)).status,200);
 assert.equal((await f.api('site/announcements','GET',null,f.learner.token)).data.announcements[0].read,true);
 const broadcast=await publish({title:'Welcome',body:'All visitors welcome',audience:'all'});assert.equal(broadcast.status,200);
 assert.equal((await f.api('site/announcements')).data.announcements.length,1);
 assert.ok(!JSON.stringify((await f.api('site/config')).data).includes('Private lesson update'));
 assert.equal((await f.api('admin/announcements','GET',null,admin)).data.announcements.length,2);
 await f.api('admin/announcements','PATCH',{id},admin);assert.equal((await f.api('site/announcements','GET',null,f.learner.token)).data.announcements.length,1);
 const expired={...broadcast.data.announcement,expiresAt:'2000-01-01T00:00:00.000Z'};f.sqlite.prepare('UPDATE site_announcements SET value=? WHERE id=?').run(JSON.stringify(expired),expired.id);
 assert.equal((await f.api('site/announcements')).data.announcements.length,0);
 const audit=(await f.api('admin/audit','GET',null,admin)).data.entries;assert.ok(audit.some(item=>item.action==='announcement_published'));assert.ok(audit.some(item=>item.action==='announcement_archived'));
 }finally{f.sqlite.close();}
 });

test('managed ads enforce visitor-only delivery, targeting, schedules, deduplicated stats and admin access',async()=>{
 const f=await fixture();try{
 f.promote();const admin=(await f.login()).data.token;
 const adminCall=(path,method,input)=>f.api('admin/'+path,method,input,admin);
 assert.equal(f.learner.user.role,'premium');
 assert.equal((await f.api('site/ads?page=3dbio.html','GET',null,f.learner.token)).data.ads.length,0);
 assert.equal((await f.api('site/ads?page=3dbio.html','GET',null,f.owner.token)).data.ads.length,0);
 assert.equal((await f.api('site/ads?page=3dchem.html')).data.ads.length,0);
 assert.equal((await f.api('admin/ads','GET',null,f.learner.token)).status,401);
 assert.equal((await adminCall('users/plan','PATCH',{id:f.owner.user.id,role:'free'})).status,409);
 assert.equal((await adminCall('users/plan','PATCH',{id:f.learner.user.id,role:'admin'})).status,400);
 assert.equal((await adminCall('users/plan','PATCH',{id:f.learner.user.id,role:'premium'})).status,200);
 let config=await f.api('site/ads?page=3dbio.html','GET',null,f.learner.token);assert.equal(config.data.eligible,false);assert.equal(config.data.adFree,true);assert.equal(config.data.ads.length,0);
 assert.equal((await adminCall('users/plan','PATCH',{id:f.learner.user.id,role:'free'})).status,400);
 const first=(await adminCall('ads','GET')).data.ads[0];
 const update={...first,title:'Science campaign',href:'https://example.test/learn',pages:['3dbio.html','3dchem.html']};
 assert.equal((await adminCall('ads','PUT',{...update,href:'javascript:alert(1)'})).status,400);
 assert.equal((await adminCall('ads','PUT',update)).status,200);
 assert.equal((await f.api('site/ads?page=3dchem.html')).data.ads.length,1);
 const impression=crypto.randomUUID(),send=event=>f.api('site/ads/events','POST',{id:first.id,page:'3dbio.html',event,impression});
 await send('click');await send('view');await send('view');await send('click');await send('click');await f.api('site/ads/events','POST',{id:first.id,page:'3dchem.html',event:'complete',impression});await send('complete');await send('complete');
 const stats=(await adminCall('ads','GET')).data.stats;assert.equal(stats.length,3);for(const row of stats){assert.equal(row.count,1);assert.equal(row.page,'3dbio.html');}
 await adminCall('users/plan','PATCH',{id:f.learner.user.id,role:'premium'});await f.api('site/ads/events','POST',{id:first.id,page:'3dbio.html',event:'view',impression:crypto.randomUUID()},f.learner.token);assert.equal((await adminCall('ads','GET')).data.stats.find(row=>row.event==='view').count,1);
 await adminCall('ads','PUT',{...update,startsAt:new Date(Date.now()+3600000).toISOString()});assert.equal((await f.api('site/ads?page=3dchem.html')).data.ads.length,0);
 await adminCall('ads','PUT',{...update,endsAt:'2000-01-01T00:00:00Z'});assert.equal((await f.api('site/ads?page=3dchem.html')).data.ads.length,0);
 await adminCall('ads','DELETE',{id:first.id});assert.equal((await f.api('site/ads?page=3dbio.html')).data.ads.length,2);assert.equal((await adminCall('ads','GET')).data.stats.length,3);
 assert.equal((await adminCall('ads/settings','PATCH',{enabled:true,interval:1,duration:5})).status,400);
 await adminCall('ads/settings','PATCH',{enabled:false,interval:60,duration:7});assert.equal((await f.api('site/ads?page=3dbio.html')).data.ads.length,0);
 const audit=(await adminCall('audit','GET')).data.entries;for(const action of ['ad_saved','ad_archived','ad_settings','account_plan'])assert.ok(audit.some(row=>row.action===action));
 }finally{f.sqlite.close();}
});

test('creative uploads require admin, validate real bytes and serve seekable media from R2',async()=>{
 const f=await fixture();try{
 f.promote();const admin=(await f.login()).data.token,files=new Map();
 f.env.AVATARS={async put(key,bytes,options){files.set(key,{bytes:bytes.slice(),type:options.httpMetadata.contentType});},async delete(key){files.delete(key);},async head(key){const file=files.get(key);return file?{size:file.bytes.length,httpMetadata:{contentType:file.type}}:null;},async get(key,options){const file=files.get(key);return {body:file.bytes.slice(options.range.offset,options.range.offset+options.range.length)};}};
 const bytes=new Uint8Array(await readFile('assets/ads/ad-1.jpg'));
 const call=(path,method='GET',data,token,headers={})=>onRequest({env:f.env,params:{path:path.split('/')},request:new Request('https://soma.test/api/'+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...headers},...(data?{body:data}:{})})});
 assert.equal((await call('admin/ads/upload','POST',bytes,f.learner.token,{'Content-Type':'image/jpeg'})).status,401);assert.equal(files.size,0);
 assert.equal((await call('admin/ads/upload','POST',new Uint8Array([1,2,3]),admin,{'Content-Type':'image/jpeg'})).status,400);
 assert.equal((await call('admin/ads/upload','POST',bytes,admin,{'Content-Type':'image/jpeg',Origin:'https://other.test'})).status,403);
 const uploaded=await call('admin/ads/upload','POST',bytes,admin,{'Content-Type':'image/jpeg'});assert.equal(uploaded.status,200);const ad=(await uploaded.json()).ad;assert.equal(ad.active,false);assert.equal(files.size,1);
 const path=ad.src.replace('/api/','');let media=await call(path);assert.equal(media.status,200);assert.equal(media.headers.get('Content-Type'),'image/jpeg');assert.equal(media.headers.get('X-Content-Type-Options'),'nosniff');assert.equal((await media.arrayBuffer()).byteLength,bytes.length);
 media=await call(path,'GET',null,null,{Range:'bytes=2-9'});assert.equal(media.status,206);assert.equal((await media.arrayBuffer()).byteLength,8);assert.equal(media.headers.get('Content-Range'),'bytes 2-9/'+bytes.length);
 assert.equal((await call(path,'HEAD')).headers.get('Content-Length'),String(bytes.length));assert.equal((await call(path,'GET',null,null,{Range:'bytes=999999999-'})).status,416);
 assert.equal((await f.api('site/ads?page=3dbio.html')).data.ads.some(item=>item.id===ad.id),false);
 }finally{f.sqlite.close();}
});

test('new accounts and legacy placeholder photos use the profile icon while uploaded avatars remain intact',async()=>{
 const f=await fixture();try{
 const icon='/assets/images/profile-icon.svg';assert.equal(f.learner.user.settings.avatar,icon);
 assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user.settings.avatar,icon);
 f.sqlite.prepare('UPDATE users SET avatar_url=? WHERE id=?').run('http://i.pravatar.cc/150/?cached=1&img=12',f.learner.user.id);
 assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user.settings.avatar,icon);
 const photo='https://images.example.test/avatars/learner.webp';await f.api('account/settings','PATCH',{settings:{avatar:photo}},f.learner.token);
 assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user.settings.avatar,photo);
 await f.api('account/settings','PATCH',{settings:{avatar:''}},f.learner.token);assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user.settings.avatar,icon);
 }finally{f.sqlite.close();}
});
test('retired Biology content and ad targeting cannot reappear in the dashboard',async()=>{
 const f=await fixture();try{
 f.promote();const token=(await f.login()).data.token;
 await f.api('admin/content','GET',null,token);
 const oldPage='3dbio1.html',oldLesson={key:oldPage+'#custom-retired',page:oldPage,id:'custom-retired',title:'Retired',notes:['Old'],published:true};
 f.sqlite.prepare('INSERT INTO admin_content (key,value) VALUES (?,?)').run(oldLesson.key,JSON.stringify(oldLesson));
 assert.equal((await f.api('admin/content','GET',null,token)).data.lessons.some(lesson=>lesson.page===oldPage),false);
 assert.equal((await f.api('admin/content','PUT',oldLesson,token)).status,400);
 const ad=(await f.api('admin/ads','GET',null,token)).data.ads[0];f.sqlite.prepare('INSERT INTO managed_ads (id,value) VALUES (?,?)').run(ad.id,JSON.stringify({...ad,pages:['3dbio.html',oldPage]}));
 assert.deepEqual((await f.api('admin/ads','GET',null,token)).data.ads.find(item=>item.id===ad.id).pages,['3dbio.html']);
 }finally{f.sqlite.close();}
});

test('suspension notice requires correct credentials, creates no session, and disappears after access is restored',async()=>{
 const f=await fixture();try{
 f.promote();const admin=(await f.login()).data.token;await f.api('admin/users','PATCH',{id:f.learner.user.id,status:'suspended'},admin);
 const login=password=>f.api('auth/login','POST',{email:'learner@example.test',password});
 const wrong=await login('incorrect-password');assert.equal(wrong.status,401);assert.equal(wrong.data.code,undefined);
 const blocked=await login(f.password);assert.equal(blocked.status,403);assert.equal(blocked.data.code,'ACCOUNT_SUSPENDED');assert.equal(blocked.data.error,'Account Suspended. Reasons yet to be specified. For more information, kindly contact the admin at elvismukuru23@gmail.com.');assert.equal(blocked.data.token,undefined);assert.match(blocked.headers.get('set-cookie'),/Max-Age=0/i);
 await f.api('admin/users','PATCH',{id:f.learner.user.id,status:'active'},admin);assert.equal((await login(f.password)).status,200);
 f.sqlite.prepare("UPDATE users SET status='inactive' WHERE id=?").run(f.learner.user.id);assert.equal((await login(f.password)).status,401);
 }finally{f.sqlite.close();}
});

test('an incompatible ad-reporting table cannot take down admin login, overview or Soma Guide',async()=>{
 const f=await fixture();const originalLog=console.error,logs=[];try{
 f.sqlite.exec('CREATE TABLE ad_receipts (receipt TEXT,event TEXT)');f.promote();
 const login=await f.login();assert.equal(login.status,200);const token=login.data.token;
 assert.equal((await f.api('admin/overview','GET',null,token)).status,200);
 assert.equal((await f.api('assistant/status','GET',null,f.owner.token)).status,200);
 assert.equal((await f.api('site/config?page=index.html')).status,200);
 console.error=(...args)=>logs.push(args);
 const ads=await f.api('admin/ads','GET',null,token);assert.equal(ads.status,200);assert.ok(ads.data.ads.length);assert.match(ads.data.statsWarning,/reporting is unavailable/);
 assert.ok(logs.some(args=>args[0]==='Soma ad reporting unavailable'&&args[1].code==='D1_SETUP_FAILED'));
 const creative=ads.data.ads[0];assert.equal((await f.api('admin/ads','PUT',{...creative,title:'Editing survives unavailable reporting'},token)).status,200);
 assert.equal((await f.api('admin/me','GET',null,token)).status,200);
 assert.equal((await f.api('assistant/status','GET',null,f.owner.token)).status,200);
 }finally{console.error=originalLog;f.sqlite.close();}
});

test('cookie authentication, logout-all and password changes invalidate old learner sessions',async()=>{
 const f=await fixture();try{
 // Registration JSON remains backward compatible with API clients.
 const headers={Cookie:'SomaSession='+f.learner.token};assert.equal((await f.api('auth/me','GET',null,null,headers)).data.user.id,f.learner.user.id);
 const out=await f.api('account/logout-all','POST',{},null,headers);assert.equal(out.status,200);assert.match(out.headers.get('set-cookie'),/Max-Age=0/);assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user,null);
 const login=await f.api('auth/login','POST',{email:'learner@example.test',password:f.password});assert.equal(login.status,200);assert.match(login.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);
 const password='A-new-password-after-revoke!';assert.equal((await f.api('account/password','PATCH',{currentPassword:f.password,newPassword:password},login.data.token)).status,200);assert.equal((await f.api('auth/me','GET',null,login.data.token)).data.user,null);assert.equal((await f.api('auth/login','POST',{email:'learner@example.test',password})).status,200);
 for(const token of ['bad.signature','%%.%%','a.b.c'])assert.equal((await f.api('auth/me','GET',null,token)).data.user,null);
 }finally{f.sqlite.close();}
});
test('admin MFA is enforced at login and enrolment revokes prior admin sessions',async()=>{
 const {totp}=await import('../lib/soma-mfa.mjs');const f=await fixture();try{f.promote();const previous=(await f.login()).data.token;
 const setup=await f.api('security/mfa/start','POST',{password:f.password},f.owner.token);assert.equal(setup.status,200);
 const finish=await f.api('security/mfa/finish','POST',{password:f.password,code:await totp(setup.data.secret)},f.owner.token);assert.equal(finish.status,200);assert.equal(finish.data.recovery.length,8);
 assert.equal((await f.api('admin/me','GET',null,previous)).status,401);assert.equal((await f.login()).status,401);
 const sign=code=>f.api('admin/login','POST',{email:'owner@example.test',password:f.password,code});const login=await sign(finish.data.recovery[0]);assert.equal(login.status,200);assert.equal((await sign(finish.data.recovery[0])).status,401);
 assert.equal((await f.api('account/logout-all','POST',{},f.owner.token)).status,200);assert.equal((await f.api('admin/me','GET',null,login.data.token)).status,401);
 }finally{f.sqlite.close();}
});
test('verification enforcement is opt-in, prevents unverified API access and preserves administrator access',async()=>{
 const {securityStore}=await import('../lib/soma-security.mjs');const f=await fixture();try{f.promote();f.env.REQUIRE_VERIFIED_EMAIL='true';assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user,null);assert.equal((await f.api('auth/login','POST',{email:'learner@example.test',password:f.password})).status,403);assert.equal((await f.api('auth/me','GET',null,f.owner.token)).data.user.id,f.owner.user.id);
 await (await securityStore(f.env.DB)).set('verified:'+f.learner.user.id,{at:new Date().toISOString()});assert.equal((await f.api('auth/login','POST',{email:'learner@example.test',password:f.password})).status,200);
 const rejected=await f.api('security/request-reset','POST',{email:'learner@example.test'},null,{Origin:'https://attacker.test'});assert.equal(rejected.status,403);assert.ok(rejected.headers.get('X-Request-ID'));assert.equal(rejected.headers.get('Cache-Control'),'no-store');
 }finally{f.sqlite.close();}
});

test('logging out revokes that token without revoking another device and immediate login issues a fresh token',async()=>{
 const f=await fixture();try{const other=await f.api('auth/login','POST',{email:'learner@example.test',password:f.password});assert.notEqual(other.data.token,f.learner.token);assert.equal((await f.api('auth/logout','POST',{},f.learner.token)).status,200);assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user,null);assert.equal((await f.api('auth/me','GET',null,other.data.token)).data.user.id,f.learner.user.id);const fresh=await f.api('auth/login','POST',{email:'learner@example.test',password:f.password});assert.equal((await f.api('auth/me','GET',null,fresh.data.token)).data.user.id,f.learner.user.id);}finally{f.sqlite.close();}
});


test('public feedback is validated, throttled and private to administrators with persistent review status',async()=>{
 const f=await fixture();try{
  const payload={category:'bug',message:'The model does not load on my phone.',page:'3dbio.html',email:'tester@example.test'};
  assert.equal((await f.api('site/feedback','POST',{...payload,message:'short'})).status,400);
  assert.equal((await f.api('site/feedback','POST',{...payload,page:'index?token=private'})).status,400);
  assert.equal((await f.api('site/feedback','POST',payload,null,{Origin:'https://foreign.test'})).status,403);
  assert.equal((await f.api('site/feedback','POST',payload)).status,200);
  assert.equal((await f.api('admin/feedback')).status,401);
  assert.equal((await f.api('admin/feedback','GET',null,f.learner.token)).status,401);
  f.promote();const login=await f.login(),token=login.data.token;
  const list=await f.api('admin/feedback','GET',null,token);assert.equal(list.status,200);assert.equal(list.data.feedback[0].message,payload.message);
  const id=list.data.feedback[0].id;
  assert.equal((await f.api('admin/feedback','PATCH',{id,status:'resolved'},token)).status,200);
  assert.equal((await f.api('admin/feedback','GET',null,token)).data.feedback[0].status,'resolved');
  assert.equal((await f.api('admin/feedback','PATCH',{id,status:'unexpected'},token)).status,400);
  for(let i=0;i<4;i++)assert.equal((await f.api('site/feedback','POST',payload)).status,200);
  assert.equal((await f.api('site/feedback','POST',payload)).status,429);
 }finally{f.sqlite.close();}
});

test('admin account deletion requires exact confirmation, protects admins and revokes deleted account access',async()=>{
 const f=await fixture();try{
  f.promote();const login=await f.login(),token=login.data.token,id=f.learner.user.id;
  assert.equal((await f.api('admin/users','DELETE',{id,confirmation:'learner@example.test'})).status,401);
  assert.equal((await f.api('admin/users','DELETE',{id,confirmation:'wrong@example.test'},token)).status,400);
  assert.equal((await f.api('admin/users','DELETE',{id:f.owner.user.id,confirmation:'owner@example.test'},token)).status,409);
  assert.equal((await f.api('site/feedback')).status,404);
  assert.equal((await f.api('site/feedback','PATCH',{id:'x',status:'resolved'})).status,404);
  const {securityStore}=await import('../lib/soma-security.mjs');const records=await securityStore(f.env.DB);await records.set('verified:'+id,{at:'test'});await records.set('link:test-deletion',{userId:id,email:'learner@example.test',expires:Date.now()+60000});
  assert.equal((await f.api('admin/users','DELETE',{id,confirmation:'learner@example.test'},token)).status,200);
  assert.equal(await records.get('verified:'+id),null);assert.equal(await records.get('link:test-deletion'),null);
  assert.equal(f.sqlite.prepare('SELECT id FROM users WHERE id=?').get(id),undefined);
  assert.equal((await f.api('auth/me','GET',null,f.learner.token)).data.user,null);
  assert.equal((await f.api('auth/login','POST',{email:'learner@example.test',password:f.password})).status,401);
  assert.equal((await f.api('admin/users','DELETE',{id,confirmation:'learner@example.test'},token)).status,404);
  assert.ok((await f.api('admin/audit','GET',null,token)).data.entries.some(item=>item.action==='account_deleted'&&item.target===id));
 }finally{f.sqlite.close();}
});

test('ad delivery normalizes Cloudflare clean URLs without exposing ads to Premium accounts',async()=>{
 const f=await fixture();try{
 const clean=await f.api('site/ads?page=3dbio'),html=await f.api('site/ads?page=3dbio.html');
 assert.equal(clean.status,200);assert.ok(clean.data.ads.length);assert.deepEqual(clean.data.ads,html.data.ads);
 const premium=await f.api('site/ads?page=3dbio','GET',null,f.learner.token);assert.equal(premium.data.ads.length,0);
 }finally{f.sqlite.close();}
});

test('ad library schema failures identify the failing component without disabling other admin tools',async()=>{
 const f=await fixture();const original=console.error;try{
 f.sqlite.exec('CREATE TABLE managed_ads (id TEXT PRIMARY KEY,old_value TEXT)');f.promote();const login=await f.login();console.error=()=>{};
 const result=await f.api('admin/ads','GET',null,login.data.token);assert.equal(result.status,503);assert.match(result.data.error,/Creative library could not load/);assert.match(result.data.error,/column "value" is missing/);
 assert.equal((await f.api('admin/overview','GET',null,login.data.token)).status,200);
 }finally{console.error=original;f.sqlite.close();}
});

test('bookmarks require sign-in and remain private to the account',async()=>{
 const f=await fixture();try{
  const item={key:'3dbio.html#collapseCell',title:'Cell Biology'};
  assert.equal((await f.api('account/bookmarks')).status,401);
  assert.equal((await f.api('account/bookmarks','PUT',item,f.learner.token)).status,200);
  assert.equal((await f.api('account/bookmarks','PUT',item,f.learner.token)).data.bookmarks.length,1);
  assert.equal((await f.api('account/bookmarks','GET',null,f.owner.token)).data.bookmarks.length,0);
  assert.equal((await f.api('account/bookmarks','PUT',{key:'javascript:alert(1)',title:'Invalid'},f.learner.token)).status,400);
  assert.equal((await f.api('account/bookmarks','DELETE',item,f.learner.token)).data.bookmarks.length,0);
 }finally{f.sqlite.close();}
});
test('saved lesson revisions are admin-only and restores create new versions',async()=>{
 const f=await fixture();try{
  f.promote();const login=await f.login(),token=login.data.token;
  const lesson={key:'3dbio.html#custom-revisions',title:'First title',notes:['First notes'],published:false,kind:'topic'};
  assert.equal((await f.api('admin/content','PUT',lesson,token)).status,200);
  assert.equal((await f.api('admin/content','PUT',{...lesson,title:'Second title'},token)).status,200);
  assert.equal((await f.api('admin/content/revisions','POST',{key:lesson.key},f.learner.token)).status,401);
  const history=(await f.api('admin/content/revisions','POST',{key:lesson.key},token)).data.revisions;
  assert.equal(history.length,2);assert.equal(history[0].lesson.title,'Second title');
  const first=history.find(item=>item.lesson.title==='First title');
  const restore=await f.api('admin/content/restore','POST',{key:lesson.key,revision:first.id},token);
  assert.equal(restore.status,200);assert.equal(restore.data.lesson.title,'First title');
  assert.equal((await f.api('admin/content/revisions','POST',{key:lesson.key},token)).data.revisions.length,3);
  assert.equal((await f.api('admin/content/restore','POST',{key:lesson.key,revision:'missing'},token)).status,404);
 }finally{f.sqlite.close();}
});

test('school endpoints keep memberships private and admit only the invited teacher account',async()=>{
 const f=await fixture();try{
  assert.equal((await f.api('account/schools')).status,401);
  const created=await f.api('account/schools','POST',{action:'create',name:'Classroom School'},f.owner.token);
  assert.equal(created.status,200);
  const school=created.data.school.id;
  const invitation=await f.api('account/schools','POST',{action:'invite',school,email:f.learner.user.email},f.owner.token);
  assert.equal(invitation.status,200);
  assert.equal((await f.api('account/schools','GET',null,f.learner.token)).data.schools.length,0);
  assert.equal((await f.api('account/schools','POST',{action:'accept',code:invitation.data.code},f.learner.token)).status,200);
  const teacher=(await f.api('account/schools','GET',null,f.learner.token)).data.schools[0];
  assert.equal(teacher.isOwner,false);assert.equal(teacher.teachers.length,2);
  const classroom=await f.api('account/schools','POST',{action:'create-class',school,name:'Cell lesson',hours:1,limit:1,lessons:['3dbio.html#collapseCell']},f.learner.token);
  assert.equal(classroom.status,200);
  await f.api('account/schools','POST',{action:'remove-teacher',school,teacher:f.learner.user.id},f.owner.token);
  assert.equal((await f.api('account/schools','POST',{action:'redeem',code:classroom.data.code},f.learner.token)).status,404);
 }finally{f.sqlite.close();}
});
