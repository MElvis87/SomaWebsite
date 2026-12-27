import {DEFAULT_AD_SETTINGS,LEGACY_ADS,AD_PAGES} from './soma-ads.mjs';
import {DEFAULT_SITE_SETTINGS} from './soma-admin.mjs';
import {registeredRole,upgradeMongoAccounts} from './soma-account-policy.mjs';
const initialized=new WeakMap();
export async function mongoAdminStore(db,ObjectId){
  if(!initialized.has(db))initialized.set(db,Promise.all([
    db.collection('ad_receipts').createIndex({expiresAt:1},{expireAfterSeconds:0}),
    db.collection('ad_metrics').createIndex({day:1}),
    db.collection('admin_sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),
    db.collection('admin_audit').createIndex({createdAt:-1}),
    db.collection('announcement_reads').createIndex({announcementId:1,userId:1},{unique:true}),
    db.collection('site_announcements').createIndex({createdAt:-1})
  ]).then(()=>upgradeMongoAccounts(db)).catch(error=>{initialized.delete(db);throw error;}));
  await initialized.get(db);
  const users=db.collection('users'),settings=db.collection('admin_settings'),content=db.collection('admin_content'),sessions=db.collection('admin_sessions');
  const objectId=id=>/^[a-f\d]{24}$/i.test(id)?new ObjectId(id):null;
  const publicRow=row=>row?{id:String(row._id),name:row.settings?.displayName||[row.firstName,row.lastName].filter(Boolean).join(' '),email:row.email,role:registeredRole(row.role),status:row.status||'active',createdAt:row.createdAt,themeColor:row.settings?.themeColor}:null;
  const store={
 async addFeedback(item){await db.collection('site_feedback').insertOne({_id:item.id,...item});},
 async feedback(){return db.collection('site_feedback').find({},{projection:{_id:0}}).sort({createdAt:-1}).limit(100).toArray();},
 async updateFeedback(id,status){await db.collection('site_feedback').updateOne({id},{$set:{status}});},

    async ads(){const saved=await db.collection('managed_ads').find({},{projection:{_id:0}}).toArray();return [...LEGACY_ADS.filter(ad=>!saved.some(item=>item.id===ad.id)),...saved.map(ad=>({...ad,pages:ad.pages.filter(page=>AD_PAGES.includes(page))}))];},
    async saveAd(ad,actor){await db.collection('managed_ads').updateOne({id:ad.id},{$set:ad},{upsert:true});await store.audit(actor,ad.archived?'ad_archived':'ad_saved',ad.id,{title:ad.title,active:ad.active});},
    async adSettings(){return (await db.collection('ad_settings').findOne({_id:'ads'}))?.value||{...DEFAULT_AD_SETTINGS};},
    async saveAdSettings(value,actor){await db.collection('ad_settings').updateOne({_id:'ads'},{$set:{value}},{upsert:true});await store.audit(actor,'ad_settings','ads',value);},
    async adStats(){return db.collection('ad_metrics').find({day:{$gte:new Date(Date.now()-29*86400000).toISOString().slice(0,10)}},{projection:{_id:0}}).sort({day:-1}).toArray();},
    async trackAd(id,page,event,receipt){
      const receipts=db.collection('ad_receipts');if(event!=='view'&&!await receipts.findOne({_id:receipt+'|view'}))return;
      try{await receipts.insertOne({_id:receipt+'|'+event,expiresAt:new Date(Date.now()+30*86400000)});}catch(error){if(error.code===11000)return;throw error;}
      const day=new Date().toISOString().slice(0,10);await db.collection('ad_metrics').updateOne({_id:day+'|'+id+'|'+page+'|'+event},{$setOnInsert:{day,id,page,event},$inc:{count:1}},{upsert:true});
    },
    async updateUserPlan(id,role,actor){await users.updateOne({_id:objectId(id),role:{$ne:'admin'}},{$set:{role,updatedAt:new Date()}});await store.audit(actor,'account_plan',id,{role});},

    async announcements(){return db.collection('site_announcements').find({},{projection:{_id:0}}).sort({createdAt:-1}).limit(50).toArray();},
    async getAnnouncement(id){return db.collection('site_announcements').findOne({id},{projection:{_id:0}});},
    async validRecipients(ids){return users.countDocuments({_id:{$in:ids.map(objectId).filter(Boolean)},status:'active'});},
    async publishAnnouncement(announcement,actor){await db.collection('site_announcements').insertOne({_id:announcement.id,...announcement});await store.audit(actor,'announcement_published',announcement.id,{title:announcement.title,audience:announcement.audience,recipients:announcement.recipientIds.length});},
    async archiveAnnouncement(id,actor){await db.collection('site_announcements').updateOne({id},{$set:{archived:true}});await store.audit(actor,'announcement_archived',id,{});},
    async inbox(userId){const items=await db.collection('site_announcements').find({archived:false,$and:[{$or:[{expiresAt:null},{expiresAt:{$gt:new Date().toISOString()}}]},{$or:[{audience:'all'},...(userId?[{recipientIds:userId}]:[])]}]}).sort({createdAt:-1}).limit(50).toArray();
      const read=new Set(userId?(await db.collection('announcement_reads').find({userId,announcementId:{$in:items.map(item=>item.id)}}).toArray()).map(item=>item.announcementId):[]);
      return items.map(item=>({id:item.id,title:item.title,body:item.body,createdAt:item.createdAt,expiresAt:item.expiresAt,read:read.has(item.id)}));},
    async markAnnouncementRead(id,userId){await db.collection('announcement_reads').updateOne({announcementId:id,userId},{$setOnInsert:{readAt:new Date().toISOString()}},{upsert:true});},
    async settings(){return {...DEFAULT_SITE_SETTINGS,...(await settings.findOne({_id:'site'}))?.value};},
    async content(pages){return (await content.find(pages?{'value.page':{$in:pages}}:{value:{$exists:true}}).toArray()).map(row=>row.value);},
    async consumeLogin(key){const now=Date.now();const reset={$lt:[{$ifNull:['$windowStart',0]},now-900000]};
      const row=await db.collection('admin_login_limits').findOneAndUpdate({_id:key},[{$set:{attempts:{$cond:[reset,1,{$add:[{$ifNull:['$attempts',0]},1]}]},windowStart:{$cond:[reset,now,'$windowStart']}}}],{upsert:true,returnDocument:'after'});
      await db.collection('admin_login_limits').deleteMany({windowStart:{$lt:now-86400000}});return row.attempts<=8;},
    async loginUser(email){const row=await users.findOne({email});return row?{...publicRow(row),passwordHash:row.passwordHash,passwordScheme:row.passwordScheme}:null;},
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
    async deleteUser(id,actor){
      const result=await users.deleteOne({_id:objectId(id),role:{$ne:'admin'}});if(!result.deletedCount)throw Object.assign(new Error('Account is unavailable or protected.'),{status:409});
      await sessions.deleteMany({userId:id});await db.collection('announcement_reads').deleteMany({userId:id});
      await db.collection('security_records').deleteMany({$or:[{_id:{$in:['verified:'+id,'mfa:'+id,'mfa-pending:'+id,'pending-mfa:'+id]}},{value:{$regex:'"userId":"'+id+'"'}}]});
      await store.audit(actor,'account_deleted',id,{});
    },
    async updateUserStatus(id,status,actor){await users.updateOne({_id:objectId(id),role:{$ne:'admin'}},{$set:{status,updatedAt:new Date()}});await store.audit(actor,'account_status',id,{status});},
    async saveSettings(changes,actor){await settings.updateOne({_id:'site'},{$set:Object.fromEntries(Object.entries(changes).map(([key,value])=>['value.'+key,value]))},{upsert:true});await store.audit(actor,'site_settings','site',changes);},
    async revisions(key){const row=await content.findOne({_id:key});return (row?.history||[]).slice().reverse();},
    async saveContent(lesson,actor){const previous=await content.findOne({_id:lesson.key});const history=[];
      if(previous?.value&&!previous.history?.length)history.push({id:crypto.randomUUID(),lesson:previous.value,actor,createdAt:new Date().toISOString()});
      history.push({id:crypto.randomUUID(),lesson,actor,createdAt:new Date().toISOString()});
      const recent={$reverseArray:{$slice:[{$concatArrays:[{$ifNull:['$history',[]]},{$literal:history}]},-30]}};
      const bounded={$reduce:{input:recent,initialValue:{items:[],bytes:0},in:{
        $cond:[
          {$lte:[{$add:['$$value.bytes',{$bsonSize:'$$this'}]},4*1024*1024]},
          {items:{$concatArrays:['$$value.items',['$$this']]},bytes:{$add:['$$value.bytes',{$bsonSize:'$$this'}]}},
          '$$value'
        ]
      }}};
      await content.updateOne({_id:lesson.key},[{$set:{
        value:{$literal:lesson},
        history:{$let:{vars:{bounded},in:{$reverseArray:'$$bounded.items'}}}
      }}],{upsert:true});await store.audit(actor,'lesson_saved',lesson.key,{title:lesson.title,published:lesson.published});},
    async resetContent(key,actor){await content.updateOne({_id:key},[{$set:{history:{$cond:[
      {$gt:[{$size:{$ifNull:['$history',[]]}},0]},'$history',
      {$cond:[{$ne:[{$type:'$value'},'missing']},[{id:crypto.randomUUID(),lesson:'$value',actor:{$literal:actor},createdAt:new Date().toISOString()}],[]]}
    ]}}},{$unset:'value'}]);await store.audit(actor,'lesson_reset',key,{});},
    async track(page,event){const day=new Date().toISOString().slice(0,10);await db.collection('site_usage').updateOne({_id:day+'|'+page+'|'+event},{$setOnInsert:{day,page,event},$inc:{count:1}},{upsert:true});},
    async overview(){const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
      const counts=await Promise.all([users.countDocuments({}),users.countDocuments({status:'active'}),users.countDocuments({status:'suspended'}),users.countDocuments({role:'admin'})]);
      const traffic=await db.collection('site_usage').find({day:{$gte:since}},{projection:{_id:0}}).sort({day:1}).toArray();
      const registrations=await users.aggregate([{$match:{createdAt:{$gte:new Date(since)}}},{$group:{_id:{$dateToString:{date:'$createdAt',format:'%Y-%m-%d'}},count:{$sum:1}}},{$project:{_id:0,day:'$_id',count:1}},{$sort:{day:1}}]).toArray();
      return {totals:{accounts:counts[0],active:counts[1],suspended:counts[2],administrators:counts[3]},traffic,registrations,ai:[],periodStart:since,timezone:'UTC'};}
  };return store;
}
