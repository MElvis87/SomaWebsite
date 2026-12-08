import {SecurityError} from './soma-security.mjs';
const initialized=new WeakMap();
async function indexes(db){if(!initialized.has(db))initialized.set(db,Promise.all([db.collection('revoked_sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection('auth_limits').createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection('security_records').createIndex({expiresAt:1},{expireAfterSeconds:0})]).catch(error=>{initialized.delete(db);throw error;}));await initialized.get(db);}
export function mongoSecurityStore(db,ObjectId){const idValue=id=>ObjectId&&typeof id==='string'?new ObjectId(id):id;return {
  async tokenRevoked(hash){return !!await db.collection('revoked_sessions').findOne({_id:hash,expiresAt:{$gt:new Date()}});},
  async revokeToken(hash,expires){await indexes(db);await db.collection('revoked_sessions').updateOne({_id:hash},{$set:{expiresAt:new Date(expires)}},{upsert:true});},
  async get(key){const row=await db.collection('security_records').findOne({_id:key});return row?JSON.parse(row.value):null;},
  async set(key,value){await indexes(db);await db.collection('security_records').updateOne({_id:key},{$set:{value:JSON.stringify(value),...(value.expires?{expiresAt:new Date(value.expires)}:{})},...(!value.expires?{$unset:{expiresAt:''}}:{})},{upsert:true});},
  async take(key,value){return !!await db.collection('security_records').findOneAndDelete({_id:key,value:JSON.stringify(value)});},
  async swap(key,old,value){return (await db.collection('security_records').updateOne({_id:key,value:JSON.stringify(old)},{$set:{value:JSON.stringify(value)}})).modifiedCount===1;},
  async revoke(id){await db.collection('users').updateOne({_id:idValue(id)},{$inc:{sessionVersion:1}});},
  async version(id){return (await db.collection('users').findOne({_id:idValue(id)}))?.sessionVersion||0;},
  async limit(key,max,window=900000){await indexes(db);const now=Date.now(),collection=db.collection('auth_limits');const reset={$lt:[{$ifNull:['$started',0]},now-window]};const row=await collection.findOneAndUpdate({_id:key},[{$set:{count:{$cond:[reset,1,{$add:[{$ifNull:['$count',0]},1]}]},started:{$cond:[reset,now,'$started']},expiresAt:new Date(now+window)}}],{upsert:true,returnDocument:'after'});if(row.count>max)throw new SecurityError('Too many attempts. Please try again later.');}
};}
