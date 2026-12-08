export async function hashKey(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(byte=>byte.toString(16).padStart(2,'0')).join('');}
export class SecurityError extends Error{constructor(message,status=429){super(message);this.status=status;}}
const initialized=new WeakMap(),cleanups=new WeakMap();
export async function securityStore(db){
  if(!initialized.has(db))initialized.set(db,new Map());
  const ready=initialized.get(db),schemas={
    account_security:'CREATE TABLE IF NOT EXISTS account_security (id TEXT PRIMARY KEY, version INTEGER NOT NULL DEFAULT 0)',
    revoked_sessions:'CREATE TABLE IF NOT EXISTS revoked_sessions (hash TEXT PRIMARY KEY,expires INTEGER NOT NULL)',
    auth_limits:'CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY, started INTEGER NOT NULL, count INTEGER NOT NULL)',
    security_records:'CREATE TABLE IF NOT EXISTS security_records (key TEXT PRIMARY KEY,value TEXT NOT NULL)'
  };
  async function ensure(table){if(!ready.has(table))ready.set(table,(async()=>{const row=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(table).first();if(row?.name!==table)await db.prepare(schemas[table]).run();})().catch(error=>{ready.delete(table);throw error;}));await ready.get(table);}
  const store={
    async tokenRevoked(hash){const row=await db.prepare('SELECT hash FROM revoked_sessions WHERE hash=? AND expires>?').bind(hash,Date.now()).first();return row?.hash===hash;},
    async revokeToken(hash,expires){await db.prepare('INSERT INTO revoked_sessions (hash,expires) VALUES (?,?) ON CONFLICT(hash) DO UPDATE SET expires=excluded.expires').bind(hash,expires).run();await db.prepare('DELETE FROM revoked_sessions WHERE expires<?').bind(Date.now()).run();},
    async get(key){const row=await db.prepare('SELECT value FROM security_records WHERE key=?').bind(key).first();return row?JSON.parse(row.value):null;},
    async set(key,value){await db.prepare('INSERT INTO security_records (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify(value)).run();if(value.expires)await db.prepare("DELETE FROM security_records WHERE json_extract(value,'$.expires')<?").bind(Date.now()).run();},
    async take(key,value){return !!await db.prepare('DELETE FROM security_records WHERE key=? AND value=? RETURNING key').bind(key,JSON.stringify(value)).first();},
    async swap(key,old,value){return !!await db.prepare('UPDATE security_records SET value=? WHERE key=? AND value=? RETURNING key').bind(JSON.stringify(value),key,JSON.stringify(old)).first();},
    async version(id){return (await db.prepare('SELECT version FROM account_security WHERE id=?').bind(id).first())?.version||0;},
    async revoke(id){await db.prepare('INSERT INTO account_security (id,version) VALUES (?,1) ON CONFLICT(id) DO UPDATE SET version=version+1').bind(id).run();},
    async limit(key,max,window=900000){const now=Date.now();if(!cleanups.has(db)||now-cleanups.get(db)>3600000){await db.prepare('CREATE INDEX IF NOT EXISTS idx_auth_limits_started ON auth_limits(started)').run();await db.prepare('DELETE FROM auth_limits WHERE started<?').bind(now-86400000).run();cleanups.set(db,now);}const row=await db.prepare('INSERT INTO auth_limits (key,started,count) VALUES (?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN started<? THEN 1 ELSE count+1 END,started=CASE WHEN started<? THEN excluded.started ELSE started END RETURNING count').bind(key,now,now-window,now-window).first();if(row.count>max)throw new SecurityError('Too many attempts. Please try again later.');}
  };
  for(const [method,table] of Object.entries({tokenRevoked:'revoked_sessions',revokeToken:'revoked_sessions',get:'security_records',set:'security_records',take:'security_records',swap:'security_records',version:'account_security',revoke:'account_security',limit:'auth_limits'})){const original=store[method];store[method]=async(...args)=>{await ensure(table);return original(...args);};}
  return store;
}
export async function authLimit(store,secret,action,email,ip){
  await store.limit(await hashKey(secret+'|'+action+'|ip|'+ip),action==='register'?20:60);
  await store.limit(await hashKey(secret+'|'+action+'|account|'+String(email).trim().toLowerCase()),action==='register'?5:12);
}
