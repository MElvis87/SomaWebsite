import {DEFAULT_SITE_SETTINGS} from './soma-admin.mjs';
const initialized=new WeakMap();
export async function mongoAdminStore(db,ObjectId){
  if(!initialized.has(db))initialized.set(db,Promise.all([
    db.collection('admin_sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),
    db.collection('admin_audit').createIndex({createdAt:-1})
  ]).catch(error=>{initialized.delete(db);throw error;}));
  await initialized.get(db);
  const users=db.collection('users'),settings=db.collection('admin_settings'),content=db.collection('admin_content'),sessions=db.collection('admin_sessions');
  const objectId=id=>/^[a-f\d]{24}$/i.test(id)?new ObjectId(id):null;
  const publicRow=row=>row?{id:String(row._id),name:row.settings?.displayName||[row.firstName,row.lastName].filter(Boolean).join(' '),email:row.email,role:row.role||'premium',status:row.status||'active',createdAt:row.createdAt,themeColor:row.settings?.themeColor}:null;
  const store={
    async settings(){return {...DEFAULT_SITE_SETTINGS,...(await settings.findOne({_id:'site'}))?.value};},
    async content(pages){return (await content.find(pages?{'value.page':{$in:pages}}:{}).toArray()).map(row=>row.value);},
    async consumeLogin(key){const now=Date.now();const reset={$lt:[{$ifNull:['$windowStart',0]},now-900000]};
      const row=await db.collection('admin_login_limits').findOneAndUpdate({_id:key},[{$set:{attempts:{$cond:[reset,1,{$add:[{$ifNull:['$attempts',0]},1]}]},windowStart:{$cond:[reset,now,'$windowStart']}}}],{upsert:true,returnDocument:'after'});
      await db.collection('admin_login_limits').deleteMany({windowStart:{$lt:now-86400000}});return row.attempts<=8;},
    async loginUser(email){const row=await users.findOne({email});return row?{...publicRow(row),passwordHash:row.passwordHash}:null;},
    async getUser(id){return objectId(id)?publicRow(await users.findOne({_id:objectId(id)})):null;},
    async createSession(hash,id,expires){await sessions.insertOne({_id:hash,userId:id,expiresAt:new Date(expires)});},
    async sessionUser(hash){const session=await sessions.findOne({_id:hash,expiresAt:{$gt:new Date()}});return session?store.getUser(session.userId):null;},
    async deleteSession(hash){await sessions.deleteOne({_id:hash});},
    async revokeUserSessions(id){await sessions.deleteMany({userId:id});},
    async audit(actor,action,target,details){await db.collection('admin_audit').insertOne({actor_id:actor,action,target,details,createdAt:new Date().toISOString()});},
    async auditLog(){const entries=await db.collection('admin_audit').find({},{projection:{_id:0}}).sort({createdAt:-1}).limit(100).toArray();
      const ids=[...new Set(entries.map(entry=>entry.actor_id))].map(objectId).filter(Boolean);
      const names=new Map((await users.find({_id:{$in:ids}},{projection:{email:1,firstName:1,lastName:1,'settings.displayName':1}}).toArray()).map(row=>[String(row._id),publicRow(row).name]));
      return entries.map(entry=>({...entry,actor_name:names.get(entry.actor_id)||entry.actor_id}));},
    async listUsers(search,page){search=String(search).trim().slice(0,100).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');page=Math.max(1,Math.min(100000,Number(page)||1));
      const query=search?{$or:[{email:{$regex:search,$options:'i'}},{'settings.displayName':{$regex:search,$options:'i'}}]}:{};
      return {users:(await users.find(query,{projection:{passwordHash:0}}).sort({createdAt:-1}).skip((page-1)*25).limit(25).toArray()).map(publicRow),total:await users.countDocuments(query),page,pageSize:25};},
    async updateUserStatus(id,status,actor){await users.updateOne({_id:objectId(id),role:{$ne:'admin'}},{$set:{status,updatedAt:new Date()}});await store.audit(actor,'account_status',id,{status});},
    async saveSettings(changes,actor){await settings.updateOne({_id:'site'},{$set:Object.fromEntries(Object.entries(changes).map(([key,value])=>['value.'+key,value]))},{upsert:true});await store.audit(actor,'site_settings','site',changes);},
    async saveContent(lesson,actor){await content.updateOne({_id:lesson.key},{$set:{value:lesson}},{upsert:true});await store.audit(actor,'lesson_saved',lesson.key,{title:lesson.title,published:lesson.published});},
    async resetContent(key,actor){await content.deleteOne({_id:key});await store.audit(actor,'lesson_reset',key,{});},
    async track(page,event){const day=new Date().toISOString().slice(0,10);await db.collection('site_usage').updateOne({_id:day+'|'+page+'|'+event},{$setOnInsert:{day,page,event},$inc:{count:1}},{upsert:true});},
    async overview(){const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
      const counts=await Promise.all([users.countDocuments({}),users.countDocuments({status:'active'}),users.countDocuments({status:'suspended'}),users.countDocuments({role:'admin'})]);
      const traffic=await db.collection('site_usage').find({day:{$gte:since}},{projection:{_id:0}}).sort({day:1}).toArray();
      const registrations=await users.aggregate([{$match:{createdAt:{$gte:new Date(since)}}},{$group:{_id:{$dateToString:{date:'$createdAt',format:'%Y-%m-%d'}},count:{$sum:1}}},{$project:{_id:0,day:'$_id',count:1}},{$sort:{day:1}}]).toArray();
      return {totals:{accounts:counts[0],active:counts[1],suspended:counts[2],administrators:counts[3]},traffic,registrations,ai:[],periodStart:since,timezone:'UTC'};}
  };return store;
}
