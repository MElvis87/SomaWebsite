import {DEFAULT_AD_SETTINGS,LEGACY_ADS,AD_PAGES} from './soma-ads.mjs';
import {DEFAULT_SITE_SETTINGS} from './soma-admin.mjs';
import {registeredRole} from './soma-account-policy.mjs';
const initialized=new WeakMap();
const schema=[
 `CREATE TABLE IF NOT EXISTS site_feedback (id TEXT PRIMARY KEY,value TEXT NOT NULL,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS managed_ads (id TEXT PRIMARY KEY,value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ad_settings (id INTEGER PRIMARY KEY,value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ad_metrics (day TEXT NOT NULL,ad_id TEXT NOT NULL,page TEXT NOT NULL,event TEXT NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(day,ad_id,page,event))`,
  `CREATE TABLE IF NOT EXISTS ad_receipts (receipt TEXT NOT NULL,event TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(receipt,event))`,
  `CREATE INDEX IF NOT EXISTS idx_ad_receipts_created ON ad_receipts(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_ad_metrics_day ON ad_metrics(day)`,

  `CREATE TABLE IF NOT EXISTS site_announcements (id TEXT PRIMARY KEY,value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS announcement_reads (announcement_id TEXT NOT NULL REFERENCES site_announcements(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,read_at TEXT NOT NULL,PRIMARY KEY(announcement_id,user_id))`,
  `CREATE TABLE IF NOT EXISTS admin_settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS content_revisions (id TEXT PRIMARY KEY,key TEXT NOT NULL,value TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_content (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS site_usage (day TEXT NOT NULL,page TEXT NOT NULL,event TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,page,event))`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_login_limits (key_hash TEXT PRIMARY KEY,window_start INTEGER NOT NULL,attempts INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_audit (id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,details TEXT NOT NULL,created_at TEXT NOT NULL)`
];
const groups={feedback:['site_feedback'],
  settings:['admin_settings'],content:['admin_content','content_revisions'],usage:['site_usage'],
  sessions:['admin_sessions'],limits:['admin_login_limits'],audit:['admin_audit'],
  announcements:['site_announcements','announcement_reads'],
  ads:['managed_ads','ad_settings'],adReporting:['ad_metrics','ad_receipts','idx_ad_receipts_created','idx_ad_metrics_day']
};
export async function d1AdminStore(db){
  if(!initialized.has(db))initialized.set(db,new Map());
  const ready=initialized.get(db);
  async function ensure(group){
    if(!ready.has(group))ready.set(group,(async()=>{
      const existing=new Set(((await db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table','index')").all()).results||[]).map(row=>row.name));
      for(const sql of schema){const name=sql.match(/IF NOT EXISTS (\w+)/)[1];if(groups[group].includes(name)&&!existing.has(name)){
        try{await db.prepare(sql).run();}catch(cause){const error=new Error('Soma database setup failed for '+group+' ('+name+').',{cause});error.code='D1_SETUP_FAILED';throw error;}
      }}
    })().catch(error=>{ready.delete(group);throw error;}));
    return ready.get(group);
  }
  const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
  const rows=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results||[];
  const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
  const user=row=>row?{...row,id:row.id,role:registeredRole(row.role),name:row.display_name||[row.first_name,row.last_name].filter(Boolean).join(' '),createdAt:row.created_at,themeColor:row.theme_color}:null;
  const auditStatement=(actor,action,target,details)=>db.prepare('INSERT INTO admin_audit (id,actor_id,action,target,details,created_at) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),actor,action,target,JSON.stringify(details),new Date().toISOString());
  const store={
 async addFeedback(item){await run('INSERT INTO site_feedback (id,value,created_at) VALUES (?,?,?)',item.id,JSON.stringify(item),item.createdAt);},
 async feedback(){return (await rows('SELECT value FROM site_feedback ORDER BY created_at DESC LIMIT 100')).map(row=>JSON.parse(row.value));},
 async updateFeedback(id,status){await run("UPDATE site_feedback SET value=json_set(value,'$.status',?) WHERE id=?",status,id);},

    async ads(){const saved=(await rows('SELECT value FROM managed_ads')).map(row=>JSON.parse(row.value));return [...LEGACY_ADS.filter(ad=>!saved.some(item=>item.id===ad.id)),...saved.map(ad=>({...ad,pages:ad.pages.filter(page=>AD_PAGES.includes(page))}))];},
    async saveAd(ad,actor){await db.batch([db.prepare('INSERT INTO managed_ads (id,value) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(ad.id,JSON.stringify(ad)),auditStatement(actor,ad.archived?'ad_archived':'ad_saved',ad.id,{title:ad.title,active:ad.active})]);},
    async adSettings(){const row=await first('SELECT value FROM ad_settings WHERE id=1');return row?JSON.parse(row.value):{...DEFAULT_AD_SETTINGS};},
    async saveAdSettings(value,actor){await db.batch([db.prepare('INSERT INTO ad_settings (id,value) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(JSON.stringify(value)),auditStatement(actor,'ad_settings','ads',value)]);},
    async adStats(){return rows('SELECT day,ad_id AS id,page,event,count FROM ad_metrics WHERE day>=? ORDER BY day DESC',new Date(Date.now()-29*86400000).toISOString().slice(0,10));},
    async trackAd(id,page,event,receipt){
      const day=new Date().toISOString().slice(0,10),now=new Date().toISOString();
      await db.batch([
        db.prepare("INSERT INTO ad_receipts (receipt,event,created_at) SELECT ?,?,? WHERE (?='view' OR EXISTS(SELECT 1 FROM ad_receipts WHERE receipt=? AND event='view')) ON CONFLICT DO NOTHING").bind(receipt,event,now,event,receipt),
        db.prepare('INSERT INTO ad_metrics (day,ad_id,page,event,count) SELECT ?,?,?,?,1 WHERE changes()>0 ON CONFLICT(day,ad_id,page,event) DO UPDATE SET count=count+1').bind(day,id,page,event),
        db.prepare('DELETE FROM ad_receipts WHERE created_at<?').bind(new Date(Date.now()-30*86400000).toISOString())
      ]);
    },
    async updateUserPlan(id,role,actor){await db.batch([db.prepare("UPDATE users SET role=?,updated_at=? WHERE id=? AND role<>'admin'").bind(role,new Date().toISOString(),id),auditStatement(actor,'account_plan',id,{role})]);},

    async announcements(){return (await rows("SELECT value FROM site_announcements ORDER BY json_extract(value,'$.createdAt') DESC LIMIT 50")).map(row=>JSON.parse(row.value));},
    async getAnnouncement(id){const row=await first('SELECT value FROM site_announcements WHERE id=?',id);return row?JSON.parse(row.value):null;},
    async validRecipients(ids){return (await first("SELECT COUNT(*) AS count FROM users WHERE status='active' AND id IN ("+ids.map(()=>'?').join(',')+')',...ids)).count;},
    async publishAnnouncement(announcement,actor){await db.batch([db.prepare('INSERT INTO site_announcements (id,value) VALUES (?,?)').bind(announcement.id,JSON.stringify(announcement)),auditStatement(actor,'announcement_published',announcement.id,{title:announcement.title,audience:announcement.audience,recipients:announcement.recipientIds.length})]);},
    async archiveAnnouncement(id,actor){const announcement=await store.getAnnouncement(id);announcement.archived=true;await db.batch([db.prepare('UPDATE site_announcements SET value=? WHERE id=?').bind(JSON.stringify(announcement),id),auditStatement(actor,'announcement_archived',id,{title:announcement.title})]);},
    async inbox(userId){return (await rows(`SELECT a.value,r.read_at FROM site_announcements a
      LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.user_id=?
      WHERE json_extract(a.value,'$.archived')=0 AND (json_extract(a.value,'$.expiresAt') IS NULL OR json_extract(a.value,'$.expiresAt')>?)
      AND (json_extract(a.value,'$.audience')='all' OR EXISTS (SELECT 1 FROM json_each(a.value,'$.recipientIds') WHERE value=?))
      ORDER BY json_extract(a.value,'$.createdAt') DESC LIMIT 50`,userId||'',new Date().toISOString(),userId||'')).map(row=>{const a=JSON.parse(row.value);return {id:a.id,title:a.title,body:a.body,createdAt:a.createdAt,expiresAt:a.expiresAt,read:!!row.read_at};});},
    async markAnnouncementRead(id,userId){await run('INSERT INTO announcement_reads (announcement_id,user_id,read_at) VALUES (?,?,?) ON CONFLICT(announcement_id,user_id) DO NOTHING',id,userId,new Date().toISOString());},
    async settings(){const row=await first('SELECT value FROM admin_settings WHERE id=1');return {...DEFAULT_SITE_SETTINGS,...(row?.value?JSON.parse(row.value):{})};},
    async content(pages){return (await rows('SELECT value FROM admin_content'+(pages?' WHERE json_extract(value,\'$.page\') IN ('+pages.map(()=>'?').join(',')+')':''),...(pages||[]))).map(row=>JSON.parse(row.value));},
    async consumeLogin(key){const now=Date.now();const row=await first(`INSERT INTO admin_login_limits (key_hash,window_start,attempts) VALUES (?,?,1)
      ON CONFLICT(key_hash) DO UPDATE SET attempts=CASE WHEN window_start < ? THEN 1 ELSE attempts+1 END,
      window_start=CASE WHEN window_start < ? THEN excluded.window_start ELSE window_start END RETURNING attempts`,key,now,now-900000,now-900000);
      await run('DELETE FROM admin_login_limits WHERE window_start < ?',now-86400000);return row.attempts<=8;},
    async loginUser(email){return user(await first('SELECT * FROM users WHERE email=?',email));},
    async getUser(id){return user(await first('SELECT id,display_name,email,role,status FROM users WHERE id=?',id));},
    async createSession(hash,id,expires){await run('DELETE FROM admin_sessions WHERE expires_at < ?',Date.now());await run('INSERT INTO admin_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)',hash,id,expires);},
    async sessionUser(hash){return user(await first(`SELECT users.id,display_name,email,role,status,theme_color FROM admin_sessions JOIN users ON users.id=admin_sessions.user_id WHERE token_hash=? AND expires_at>?`,hash,Date.now()));},
    async deleteSession(hash){await run('DELETE FROM admin_sessions WHERE token_hash=?',hash);},
    async revokeUserSessions(id){await run('DELETE FROM admin_sessions WHERE user_id=?',id);},
    async audit(actor,action,target,details){await auditStatement(actor,action,target,details).run();},
    async auditLog(){return (await rows('SELECT admin_audit.*,users.display_name AS actor_name FROM admin_audit LEFT JOIN users ON users.id=admin_audit.actor_id ORDER BY admin_audit.created_at DESC LIMIT 100')).map(row=>({...row,details:JSON.parse(row.details),createdAt:row.created_at}));},
    async listUsers(search,page){
      search=String(search).trim().slice(0,100).replace(/[\\%_]/g,character=>'\\'+character);
      page=Math.max(1,Math.min(100000,Number(page)||1));
      const like='%'+search+'%',condition=" WHERE email LIKE ? ESCAPE '\\' OR display_name LIKE ? ESCAPE '\\'";
      const total=await first('SELECT COUNT(*) AS count FROM users'+condition,like,like);
      const users=await rows('SELECT id,display_name,email,role,status,created_at FROM users'+condition+' ORDER BY created_at DESC LIMIT 25 OFFSET ?',like,like,(page-1)*25);
      return {users:users.map(user),total:total.count,page,pageSize:25};
    },
    async deleteUser(id,actor){
      const tables=new Set((await rows("SELECT name FROM sqlite_master WHERE type='table'")).map(row=>row.name));
      const statements=[db.prepare("DELETE FROM users WHERE id=? AND role<>'admin'").bind(id)];
      for(const [table,column] of [['admin_sessions','user_id'],['announcement_reads','user_id'],['account_preferences','user_id'],['account_security','id']])if(tables.has(table))statements.push(db.prepare('DELETE FROM '+table+' WHERE '+column+'=? AND NOT EXISTS(SELECT 1 FROM users WHERE id=?)').bind(id,id));
      if(tables.has('security_records'))statements.push(db.prepare("DELETE FROM security_records WHERE (key IN (?,?,?,?) OR json_extract(value,'$.userId')=?) AND NOT EXISTS(SELECT 1 FROM users WHERE id=?)").bind('verified:'+id,'mfa:'+id,'mfa-pending:'+id,'pending-mfa:'+id,id,id));
      if(tables.has('assistant_usage'))statements.push(db.prepare('DELETE FROM assistant_usage WHERE scope=? AND NOT EXISTS(SELECT 1 FROM users WHERE id=?)').bind('user:'+id,id));
      statements.push(auditStatement(actor,'account_deleted',id,{}));await db.batch(statements);
    },
    async updateUserStatus(id,status,actor){await db.batch([db.prepare("UPDATE users SET status=?,updated_at=? WHERE id=? AND role<>'admin'").bind(status,new Date().toISOString(),id),auditStatement(actor,'account_status',id,{status})]);},
    async saveSettings(changes,actor){const settings={...await store.settings(),...changes};await db.batch([db.prepare('INSERT INTO admin_settings (id,value) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(JSON.stringify(settings)),auditStatement(actor,'site_settings','site',changes)]);},
    async revisions(key){return (await rows('SELECT id,value,actor,created_at FROM content_revisions WHERE key=? ORDER BY created_at DESC,rowid DESC LIMIT 30',key)).map(row=>({id:row.id,lesson:JSON.parse(row.value),actor:row.actor,createdAt:row.created_at}));},
    async saveContent(lesson,actor){await db.batch([
      db.prepare('INSERT INTO content_revisions(id,key,value,actor,created_at) SELECT ?,key,value,?,? FROM admin_content WHERE key=? AND NOT EXISTS(SELECT 1 FROM content_revisions WHERE key=?)').bind(crypto.randomUUID(),actor,new Date().toISOString(),lesson.key,lesson.key),
      db.prepare('INSERT INTO content_revisions(id,key,value,actor,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),lesson.key,JSON.stringify(lesson),actor,new Date().toISOString()),
      db.prepare('DELETE FROM content_revisions WHERE key=? AND id NOT IN(SELECT id FROM content_revisions WHERE key=? ORDER BY created_at DESC,rowid DESC LIMIT 30)').bind(lesson.key,lesson.key),db.prepare('INSERT INTO admin_content (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(lesson.key,JSON.stringify(lesson)),auditStatement(actor,'lesson_saved',lesson.key,{title:lesson.title,published:lesson.published})]);},
    async resetContent(key,actor){await db.batch([
      db.prepare('INSERT INTO content_revisions(id,key,value,actor,created_at) SELECT ?,key,value,?,? FROM admin_content WHERE key=? AND NOT EXISTS(SELECT 1 FROM content_revisions WHERE key=?)').bind(crypto.randomUUID(),actor,new Date().toISOString(),key,key),db.prepare('DELETE FROM admin_content WHERE key=?').bind(key),auditStatement(actor,'lesson_reset',key,{})]);},
    async track(page,event){await run('INSERT INTO site_usage (day,page,event,count) VALUES (?,?,?,1) ON CONFLICT(day,page,event) DO UPDATE SET count=count+1',new Date().toISOString().slice(0,10),page,event);},
    async overview(){
      const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
      const totals=await first("SELECT COUNT(*) AS accounts,SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active,SUM(CASE WHEN status='suspended' THEN 1 ELSE 0 END) AS suspended,SUM(CASE WHEN role='admin' THEN 1 ELSE 0 END) AS administrators FROM users");
      const traffic=await rows('SELECT day,page,event,count FROM site_usage WHERE day>=? ORDER BY day',since);
      const registrations=await rows('SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM users WHERE created_at>=? GROUP BY substr(created_at,1,10) ORDER BY day',since);
      let ai=[];try{ai=await rows("SELECT day,requests FROM assistant_usage WHERE scope='site' AND day>=? ORDER BY day",since);}catch{/* Guide may not have been used yet. */}
      return {totals,traffic,registrations,ai,periodStart:since,timezone:'UTC'};
    }
  };
  const dependencies={deleteUser:['audit'],addFeedback:['feedback'],feedback:['feedback'],updateFeedback:['feedback'],
    ads:['ads'],saveAd:['ads','audit'],adSettings:['ads'],saveAdSettings:['ads','audit'],adStats:['adReporting'],trackAd:['adReporting'],
    announcements:['announcements'],getAnnouncement:['announcements'],publishAnnouncement:['announcements','audit'],archiveAnnouncement:['announcements','audit'],inbox:['announcements'],markAnnouncementRead:['announcements'],
    settings:['settings'],saveSettings:['settings','audit'],content:['content'],revisions:['content'],saveContent:['content','audit'],resetContent:['content','audit'],
    consumeLogin:['limits'],createSession:['sessions'],sessionUser:['sessions'],deleteSession:['sessions'],revokeUserSessions:['sessions'],
    audit:['audit'],auditLog:['audit'],updateUserStatus:['audit'],updateUserPlan:['audit'],track:['usage'],overview:['usage']
  };
  for(const [method,needed] of Object.entries(dependencies)){const original=store[method];store[method]=async function(...args){for(const group of needed)await ensure(group);return original(...args);};}
  return store;
}
