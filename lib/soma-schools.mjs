import catalog from './soma-admin-catalog.mjs';
// School workspaces use optimistic compare-and-swap for atomic seat and code limits.
const ready=new WeakMap(),mongoReady=new WeakMap();
function fail(message,status=400){throw Object.assign(Error(message),{status});}
async function hash(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(byte=>byte.toString(16).padStart(2,'0')).join('');}
const token=()=>crypto.randomUUID().replaceAll('-','');
export async function schoolStore(db,mongo=false){
 if(mongo){
  const collection=db.collection('school_workspaces');
  if(!mongoReady.has(db))mongoReady.set(db,Promise.all([
    collection.createIndex({'value.owner':1}),
    collection.createIndex({'value.teachers.id':1}),
    collection.createIndex({'value.classes.students':1}),
    collection.createIndex({'value.invitations.hash':1}),
    collection.createIndex({'value.classes.hash':1})
  ]).catch(error=>{mongoReady.delete(db);throw error;}));
  await mongoReady.get(db);
  return {
   async forUser(id){return (await collection.find({$or:[{'value.owner':id},{'value.teachers.id':id},{'value.classes.students':id}]}).toArray()).map(row=>({id:row._id,value:row.value,version:row.version}));},
   async findCode(hash,action){const row=await collection.findOne({[action==='accept'?'value.invitations.hash':'value.classes.hash']:hash});return row?{id:row._id,value:row.value,version:row.version}:null;},
   async get(id){const row=await collection.findOne({_id:id});return row?{id:row._id,value:row.value,version:row.version}:null;},
   async create(value){await collection.insertOne({_id:value.id,value,version:0});},
   async update(row,value){return (await collection.updateOne({_id:row.id,version:row.version},{$set:{value},$inc:{version:1}})).modifiedCount===1;}
  };
 }
 if(!ready.has(db))ready.set(db,db.prepare('CREATE TABLE IF NOT EXISTS school_workspaces(id TEXT PRIMARY KEY,value TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 0)').run().catch(error=>{ready.delete(db);throw error;}));
 await ready.get(db);
 const decode=row=>row?{id:row.id,value:JSON.parse(row.value),version:row.version}:null;
 return {
  async forUser(id){return ((await db.prepare("SELECT s.id,s.value,s.version FROM school_workspaces AS s WHERE json_extract(s.value,'$.owner')=? OR EXISTS(SELECT 1 FROM json_each(s.value,'$.teachers') AS entry WHERE json_extract(entry.value,'$.id')=?) OR EXISTS(SELECT 1 FROM json_each(s.value,'$.classes') AS c,json_each(c.value,'$.students') AS student WHERE student.value=?)").bind(id,id,id).all()).results||[]).map(decode);},
  async findCode(hash,action){const path=action==='accept'?'$.invitations':'$.classes';return decode(await db.prepare("SELECT s.id,s.value,s.version FROM school_workspaces AS s WHERE EXISTS(SELECT 1 FROM json_each(s.value,?) AS entry WHERE json_extract(entry.value,'$.hash')=?) LIMIT 1").bind(path,hash).first());},
  async get(id){return decode(await db.prepare('SELECT id,value,version FROM school_workspaces WHERE id=?').bind(id).first());},
  async create(value){await db.prepare('INSERT INTO school_workspaces(id,value,version) VALUES(?,?,0)').bind(value.id,JSON.stringify(value)).run();},
  async update(row,value){const result=await db.prepare('UPDATE school_workspaces SET value=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(value),row.id,row.version).run();return (result.meta?.changes??result.changes)===1;}
 };
}
export async function schoolRequest({store,user,method,input={},now=Date.now(),lessons=catalog}){
 if(!user?.id)fail('Sign in to use school workspaces.',401);
 const action=input.action;
 const email=String(user.email||'').toLowerCase();
 function publicSchool(s){
  const owner=s.owner===user.id,teacher=s.teachers.some(item=>item.id===user.id);
  if(!owner&&!teacher)return null;
  return {id:s.id,name:s.name,owner:s.owner,isOwner:owner,seatLimit:20,teachers:s.teachers,
   invitations:owner?s.invitations.filter(item=>item.expires>now).map(({hash,...item})=>item):[],
   classes:s.classes.filter(item=>item.expires>now&&(owner||item.teacher===user.id)).map(({hash,students,...item})=>({...item,used:students.length})),
   beta:true};
 }
 if(method==='GET'){
  const schools=await store.forUser(user.id);
  return {lessons:lessons.map(item=>({key:item.key,title:item.title,subject:item.subject||({'3dbio.html':'Biology','3dchem.html':'Chemistry','3dphysics.html':'Physics','3dgeo.html':'Geography','3dcomp.html':'Computer Studies','3dculture.html':'Culture'}[item.page]||'Subject')})),schools:schools.map(row=>publicSchool(row.value)).filter(Boolean),
   classroomAccess:schools.flatMap(row=>row.value.classes.filter(item=>item.expires>now&&item.students.includes(user.id)&&row.value.teachers.some(t=>t.id===item.teacher)).map(item=>({school:row.value.name,name:item.name,lessons:item.lessons,expires:item.expires})))};
 }
 if(method!=='POST')fail('Method not allowed.',405);
 if(action==='create'){
  const name=String(input.name||'').trim();if(!name||name.length>100)fail('Enter a school name of up to 100 characters.');
  const existing=await store.get('school-'+user.id);
  if(existing)fail('Your account already administers a school.',409);
  const value={id:'school-'+user.id,name,owner:user.id,teachers:[{id:user.id,email,name:user.name||user.settings?.displayName||email}],invitations:[],classes:[]};
  try{await store.create(value);}catch{fail('A school could not be created. Refresh before retrying.',409);}
  return {school:publicSchool(value)};
 }
 let schoolId=String(input.school||''),secretHash;
 if(action==='accept'||action==='redeem'){
  const code=String(input.code||'').trim();
  if(!/^[a-f0-9]{32}$/i.test(code))fail('Enter the complete invitation or classroom code.');
  secretHash=await hash(code.toLowerCase());
  const row=await store.findCode(secretHash,action);
  if(!row)fail('This code is invalid or revoked.',404);
  schoolId=row.id;
 }
 for(let retry=0;retry<6;retry++){
  const row=await store.get(schoolId);if(!row)fail('School not found.',404);
  const s=structuredClone(row.value),owner=s.owner===user.id,teacher=s.teachers.some(item=>item.id===user.id);
  let result={};
  s.invitations=s.invitations.filter(item=>item.expires>now);
  if(action==='invite'){
   if(!owner)fail('Only the school administrator can invite teachers.',403);
   const address=String(input.email||'').trim().toLowerCase();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||address.length>254)fail('Enter a valid teacher email.');
   if(s.teachers.some(item=>item.email===address)||s.invitations.some(item=>item.email===address))fail('This teacher already has a seat or invitation.',409);
   if(s.teachers.length+s.invitations.length>=20)fail('All 20 teacher seats are assigned or reserved.',409);
   const code=token();s.invitations.push({id:crypto.randomUUID(),email:address,hash:await hash(code),expires:now+7*86400000});
   result={code,expires:now+7*86400000};
  }else if(action==='accept'){
   const invitation=s.invitations.find(item=>item.hash===secretHash);
   if(!invitation)fail('Invitation expired or revoked.',409);
   if(invitation.email!==email)fail('Sign in using the email this invitation was issued to.',403);
   if(s.teachers.length>=20)fail('The school has no available teacher seats.',409);
   if(!teacher)s.teachers.push({id:user.id,email,name:user.name||user.settings?.displayName||email});
   s.invitations=s.invitations.filter(item=>item.id!==invitation.id);
  }else if(action==='remove-teacher'){
   if(!owner)fail('Only the school administrator can remove teachers.',403);
   if(input.teacher===s.owner)fail('The school administrator seat is protected.');
   s.teachers=s.teachers.filter(item=>item.id!==input.teacher);
   s.classes=s.classes.filter(item=>item.teacher!==input.teacher);
  }else if(action==='revoke-invite'){
   if(!owner)fail('Only the school administrator can revoke invitations.',403);
   s.invitations=s.invitations.filter(item=>item.id!==input.invitation);
  }else if(action==='create-class'){
   if(!teacher)fail('A teacher membership is required.',403);
   const name=String(input.name||'').trim(),hours=Number(input.hours),limit=Number(input.limit);
   if(!name||name.length>100||!Number.isInteger(hours)||hours<1||hours>720||!Number.isInteger(limit)||limit<1||limit>200)fail('Choose a class name, expiry of 1–720 hours, and 1–200 students.');
   if(!Array.isArray(input.lessons))fail('Choose lesson links for this class.');
   const chosen=[...new Set(input.lessons)];
   if(!chosen.length||chosen.length>20||chosen.some(key=>typeof key!=='string'||!/^(3dbio|3dchem|3dphysics|3dgeo|3dcomp|3dculture)\.html#[-\w]{1,120}$/.test(key)))fail('Choose 1–20 valid lesson links.');
   s.classes=s.classes.filter(item=>item.expires>now);
   if(s.classes.length>=50)fail('Revoke an existing class before creating more.',409);
   if(chosen.some(key=>!lessons.some(lesson=>lesson.key===key)))fail('Choose published lessons from the available list.');
   const code=token(),id=crypto.randomUUID();
   s.classes.push({id,name,teacher:user.id,hash:await hash(code),expires:now+hours*3600000,limit,lessons:chosen,students:[]});
   result={code,expires:now+hours*3600000};
  }else if(action==='redeem'){
   const classroom=s.classes.find(item=>item.hash===secretHash);
   if(!classroom||classroom.expires<=now||!s.teachers.some(item=>item.id===classroom.teacher))fail('Classroom access expired or was revoked.',409);
   if(!classroom.students.includes(user.id)){
    if(classroom.students.length>=classroom.limit)fail('The classroom student limit has been reached.',409);
    classroom.students.push(user.id);
   }
   result={classroom:{name:classroom.name,lessons:classroom.lessons,expires:classroom.expires}};
  }else if(action==='revoke-class'){
   const classroom=s.classes.find(item=>item.id===input.classroom);
   if(!owner&&(!classroom||classroom.teacher!==user.id))fail('Only its teacher or school administrator can revoke this class.',403);
   s.classes=s.classes.filter(item=>item.id!==input.classroom);
  }else fail('Choose a valid school action.');
  if(await store.update(row,s))return {...result,...(owner||teacher||action==='accept'?{school:publicSchool(s)}:{})};
 }
 fail('The workspace changed while saving. Refresh and try again.',409);
}

export function schoolLessons(changes=[]){
 const byKey=new Map(catalog.map(item=>[item.key,item]));
 for(const change of changes)byKey.set(change.key,{...byKey.get(change.key),...change});
 return [...byKey.values()].filter(lesson=>{
  const seen=new Set();let item=lesson;
  while(item){
   if(item.published===false||seen.has(item.key))return false;
   seen.add(item.key);
   if(item.placement?.target){item=byKey.get(item.page+'#'+item.placement.target);if(!item)return false;}else item=null;
  }
  return true;
 });
}
