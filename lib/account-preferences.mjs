// Separate preferences table avoids a manual migration for existing D1 users.
const ready = new WeakMap();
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
