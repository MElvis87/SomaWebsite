// Separate preferences table avoids a manual migration for existing D1 users.
const ready = new WeakMap();
export const DEFAULT_PROFILE_ICON='/assets/images/profile-icon.svg';
export function profileAvatar(value){
  const avatar=typeof value==='string'?value.trim():'';
  if(!avatar)return DEFAULT_PROFILE_ICON;
  try{const url=new URL(avatar,'https://soma.invalid');if(url.hostname==='i.pravatar.cc'&&url.pathname.replace(/\/$/,'')==='/150'&&url.searchParams.get('img')==='12')return DEFAULT_PROFILE_ICON;}catch{}
  return avatar;
}
export function ensureAccountPreferences(db) {
  if (!ready.has(db)) {
    const promise = db.prepare(`CREATE TABLE IF NOT EXISTS account_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      mini_game_enabled INTEGER NOT NULL DEFAULT 1 CHECK (mini_game_enabled IN (0, 1))
    )`).run().catch(error => { ready.delete(db); throw error; });
    ready.set(db, promise);
  }
  return ready.get(db);
}
