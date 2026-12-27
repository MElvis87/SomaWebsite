import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {schoolStore,schoolRequest,schoolLessons} from '../lib/soma-schools.mjs';

async function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 const db={prepare(sql){let args=[];return {bind(...values){args=values;return this;},async run(){return sqlite.prepare(sql).run(...args);},async first(){return sqlite.prepare(sql).get(...args);},async all(){return {results:sqlite.prepare(sql).all(...args)};}};}};
 const store=await schoolStore(db);
 const owner={id:'owner',email:'owner@example.test'};
 const call=(user,action,input={},now=1000)=>schoolRequest({store,user,method:'POST',input:{action,...input},now});
 const created=await call(owner,'create',{name:'Sample school'});
 return {sqlite,store,owner,school:created.school,call,get:user=>schoolRequest({store,user,method:'GET',now:1000})};
}
test('school membership reserves 20 seats, binds invites to email and protects the owner',async()=>{
 const f=await fixture();try{
  const invite=await f.call(f.owner,'invite',{school:f.school.id,email:'teacher@example.test'});
  await assert.rejects(f.call({id:'wrong',email:'wrong@example.test'},'accept',{code:invite.code}),{status:403});
  const teacher={id:'teacher',email:'teacher@example.test'};
  await f.call(teacher,'accept',{code:invite.code});
  assert.equal((await f.get(teacher)).schools[0].teachers.length,2);
  await assert.rejects(f.call(teacher,'invite',{school:f.school.id,email:'other@example.test'}),{status:403});
  for(let i=0;i<18;i++)await f.call(f.owner,'invite',{school:f.school.id,email:'teacher'+i+'@example.test'});
  await assert.rejects(f.call(f.owner,'invite',{school:f.school.id,email:'extra@example.test'}),{status:409});
  await assert.rejects(f.call(f.owner,'remove-teacher',{school:f.school.id,teacher:f.owner.id}),{status:400});
  const data=(await f.store.get(f.school.id)).value;
  assert.ok(!JSON.stringify(data).includes(invite.code));
  assert.ok(!(await f.get({id:'outsider',email:'x@example.test'})).schools.length);
 }finally{f.sqlite.close();}
});
test('classroom limits, idempotent redemption, expiry and revocation are enforced',async()=>{
 const f=await fixture();try{
  const classroom=await f.call(f.owner,'create-class',{school:f.school.id,name:'Cells',hours:1,limit:1,lessons:['3dbio.html#collapseCell']});
  const student={id:'student',email:'student@example.test'},other={id:'other',email:'other@example.test'};
  await f.call(student,'redeem',{code:classroom.code});
  await f.call(student,'redeem',{code:classroom.code});
  assert.equal((await f.get(student)).classroomAccess.length,1);
  await assert.rejects(f.call(other,'redeem',{code:classroom.code}),{status:409});
  await assert.rejects(f.call(student,'redeem',{code:classroom.code},4000000),{status:409});
  const classes=(await f.get(f.owner)).schools[0].classes;
  await assert.rejects(f.call(other,'revoke-class',{school:f.school.id,classroom:classes[0].id}),{status:403});
  await f.call(f.owner,'revoke-class',{school:f.school.id,classroom:classes[0].id});
  assert.equal((await f.get(student)).classroomAccess.length,0);
  await assert.rejects(f.call(student,'redeem',{code:classroom.code}),{status:404});
 }finally{f.sqlite.close();}
});
test('revoking teacher membership also revokes their classroom grants',async()=>{
 const f=await fixture();try{
  const teacher={id:'teacher',email:'teacher@example.test'};
  const invite=await f.call(f.owner,'invite',{school:f.school.id,email:teacher.email});
  await f.call(teacher,'accept',{code:invite.code});
  const classroom=await f.call(teacher,'create-class',{school:f.school.id,name:'Cells',hours:1,limit:10,lessons:['3dbio.html#collapseCell']});
  const student={id:'student',email:'student@example.test'};
  await f.call(student,'redeem',{code:classroom.code});
  await f.call(f.owner,'remove-teacher',{school:f.school.id,teacher:teacher.id});
  assert.equal((await f.get(student)).classroomAccess.length,0);
  assert.equal((await f.get(teacher)).schools.length,0);
  await assert.rejects(f.call(teacher,'create-class',{school:f.school.id,name:'Class',hours:1,limit:1,lessons:['3dbio.html#collapseCell']}),{status:403});
 }finally{f.sqlite.close();}
});
test('concurrent invites reserve seats atomically and expired invitations free seats',async()=>{
 const f=await fixture();try{
  for(let i=0;i<18;i++)await f.call(f.owner,'invite',{school:f.school.id,email:'t'+i+'@example.test'});
  const results=await Promise.allSettled(['a','b'].map(name=>f.call(f.owner,'invite',{school:f.school.id,email:name+'@example.test'})));
  assert.equal(results.filter(item=>item.status==='fulfilled').length,1);
  assert.equal((await f.get(f.owner)).schools[0].invitations.length,19);
  await f.call(f.owner,'invite',{school:f.school.id,email:'new@example.test'},8*86400000);
  assert.equal((await f.store.get(f.school.id)).value.invitations.length,1);
 }finally{f.sqlite.close();}
});
test('school access requires sign-in and hidden topics are excluded from lesson selection',async()=>{
 const f=await fixture();try{
  await assert.rejects(schoolRequest({store:f.store,user:null,method:'GET'}),{status:401});
  assert.equal(schoolLessons([{key:'3dbio.html#collapseCell',id:'collapseCell',page:'3dbio.html',published:false}]).some(item=>item.key==='3dbio.html#collapseCell'),false);
 }finally{f.sqlite.close();}
});
