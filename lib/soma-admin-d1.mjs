import {DEFAULT_SITE_SETTINGS} from './soma-admin.mjs';
const initialized=new WeakMap();
const schema=[
  `CREATE TABLE IF NOT EXISTS admin_settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_content (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS site_usage (day TEXT NOT NULL,page TEXT NOT NULL,event TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,page,event))`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_login_limits (key_hash TEXT PRIMARY KEY,window_start INTEGER NOT NULL,attempts INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_audit (id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,details TEXT NOT NULL,created_at TEXT NOT NULL)`
];
export async function d1AdminStore(db){
  if(!initialized.has(db))initialized.set(db,(async()=>{for(const sql of schema)await db.prepare(sql).run();})().catch(error=>{initialized.delete(db);throw error;}));
  await initialized.get(db);
  const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
  const rows=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results||[];
  const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
  const user=row=>row?{...row,id:row.id,name:row.display_name||[row.first_name,row.last_name].filter(Boolean).join(' '),createdAt:row.created_at,themeColor:row.theme_color}:null;
  const auditStatement=(actor,action,target,details)=>db.prepare('INSERT INTO admin_audit (id,actor_id,action,target,details,created_at) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),actor,action,target,JSON.stringify(details),new Date().toISOString());
  const store={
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
    async updateUserStatus(id,status,actor){await db.batch([db.prepare("UPDATE users SET status=?,updated_at=? WHERE id=? AND role<>'admin'").bind(status,new Date().toISOString(),id),auditStatement(actor,'account_status',id,{status})]);},
    async saveSettings(changes,actor){const settings={...await store.settings(),...changes};await db.batch([db.prepare('INSERT INTO admin_settings (id,value) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').bind(JSON.stringify(settings)),auditStatement(actor,'site_settings','site',changes)]);},
    async saveContent(lesson,actor){await db.batch([db.prepare('INSERT INTO admin_content (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(lesson.key,JSON.stringify(lesson)),auditStatement(actor,'lesson_saved',lesson.key,{title:lesson.title,published:lesson.published})]);},
    async resetContent(key,actor){await db.batch([db.prepare('DELETE FROM admin_content WHERE key=?').bind(key),auditStatement(actor,'lesson_reset',key,{})]);},
    async track(page,event){await run('INSERT INTO site_usage (day,page,event,count) VALUES (?,?,?,1) ON CONFLICT(day,page,event) DO UPDATE SET count=count+1',new Date().toISOString().slice(0,10),page,event);},
    async overview(){
      const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
      const totals=await first("SELECT COUNT(*) AS accounts,SUM(CASE WHEN status='active' THEN 1 ELSE 0 END) AS active,SUM(CASE WHEN status='suspended' THEN 1 ELSE 0 END) AS suspended,SUM(CASE WHEN role='admin' THEN 1 ELSE 0 END) AS administrators FROM users");
      const traffic=await rows('SELECT day,page,event,count FROM site_usage WHERE day>=? ORDER BY day',since);
      const registrations=await rows('SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM users WHERE created_at>=? GROUP BY substr(created_at,1,10) ORDER BY day',since);
      let ai=[];try{ai=await rows("SELECT day,requests FROM assistant_usage WHERE scope='site' AND day>=? ORDER BY day",since);}catch{/* Guide may not have been used yet. */}
      return {totals,traffic,registrations,ai,periodStart:since,timezone:'UTC'};
    }
  };return store;
}
