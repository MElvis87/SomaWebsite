const ready=new WeakMap();
export async function bookmarkRequest({db,userId,method,input={},mongo=false}){
  if(!userId)throw Object.assign(Error('Sign in to use bookmarks.'),{status:401});
  if(!['GET','PUT','DELETE'].includes(method))throw Object.assign(Error('Method not allowed.'),{status:405});
  const key=String(input.key||'');
  if(method!=='GET'&&!/^(3dbio|3dchem|3dphysics|3dgeo|3dcomp|3dculture)\.html#[-\w]{1,150}$/.test(key))throw Object.assign(Error('Choose a valid subject bookmark.'),{status:400});
  const title=String(input.title||'').trim().slice(0,150);
  if(method==='PUT'&&!title)throw Object.assign(Error('A bookmark needs a title.'),{status:400});
  if(mongo){
    const users=db.collection('users');
    const field='bookmarks.'+Buffer.from(key).toString('hex');
    if(method==='PUT'){
      const result=await users.updateOne({_id:userId,$or:[{[field]:{$exists:true}},{$expr:{$lt:[{$size:{$objectToArray:{$ifNull:['$bookmarks',{}]}}},500]}}]},{$set:{[field]:{key,title}}});
      if(!result.matchedCount)throw Object.assign(Error('Remove a bookmark before adding more (limit 500).'),{status:409});
    }
    if(method==='DELETE')await users.updateOne({_id:userId},{$unset:{[field]:''}});
    const user=await users.findOne({_id:userId},{projection:{bookmarks:1}});
    return {bookmarks:Object.values(user?.bookmarks||{}).slice(-500)};
  }
  if(!ready.has(db))ready.set(db,db.prepare('CREATE TABLE IF NOT EXISTS account_bookmarks (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,key TEXT NOT NULL,title TEXT NOT NULL,PRIMARY KEY(user_id,key))').run().catch(error=>{ready.delete(db);throw error;}));
  await ready.get(db);
  if(method==='PUT'){
    const result=await db.prepare('INSERT INTO account_bookmarks(user_id,key,title) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM account_bookmarks WHERE user_id=?)<500 OR EXISTS(SELECT 1 FROM account_bookmarks WHERE user_id=? AND key=?) ON CONFLICT(user_id,key) DO UPDATE SET title=excluded.title').bind(userId,key,title,userId,userId,key).run();
    if((result.meta?.changes??result.changes)===0)throw Object.assign(Error('Remove a bookmark before adding more (limit 500).'),{status:409});
  }
  if(method==='DELETE')await db.prepare('DELETE FROM account_bookmarks WHERE user_id=? AND key=?').bind(userId,key).run();
  const result=await db.prepare('SELECT key,title FROM account_bookmarks WHERE user_id=? ORDER BY title LIMIT 500').bind(userId).all();
  return {bookmarks:result.results||[]};
}
