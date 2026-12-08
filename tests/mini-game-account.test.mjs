import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {onRequest} from '../functions/api/[[path]].js';

test('existing D1 accounts save game visibility, restore it on sign-in, and remain isolated by session',async()=>{
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys = ON');
  // Simulate a deployed database before this feature; no manual migration is run.
  sqlite.exec((await readFile('schema.sql','utf8')).split('CREATE TABLE IF NOT EXISTS account_preferences')[0]);
  const db={prepare(sql){let args=[];return {bind(...values){args=values;return this;},
    async first(){return sqlite.prepare(sql).get(...args)||null;},
    async all(){return {results:sqlite.prepare(sql).all(...args)};},
    async run(){return sqlite.prepare(sql).run(...args);}};},
    async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
  const env={DB:db,SESSION_SECRET:'test-only-mini-game-session-secret-at-least-32-characters'};
  async function api(path,method='GET',payload,token){
    const headers={'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
    const response=await onRequest({env,params:{path:path.split('/')},request:new Request('https://soma.test/api/'+path,{method,headers,...(payload?{body:JSON.stringify(payload)}:{})})});
    return {status:response.status,data:await response.json()};
  }
  try{
    const details={firstName:'Test',lastName:'Learner',email:'one@example.test',password:'TestOnlyPassword123!'};
    const a=await api('auth/register','POST',details);assert.equal(a.status,201);
    const b=await api('auth/register','POST',{...details,email:'two@example.test'});assert.equal(b.status,201);
    const initial=await api('auth/me','GET',null,a.data.token);assert.equal(initial.data.user.settings.miniGameEnabled,true);
    const saved=await api('account/settings','PATCH',{settings:{miniGameEnabled:false}},a.data.token);
    assert.equal(saved.status,200);assert.equal(saved.data.user.settings.miniGameEnabled,false);
    assert.equal((await api('auth/me','GET',null,b.data.token)).data.user.settings.miniGameEnabled,true);
    const login=await api('auth/login','POST',{email:details.email,password:details.password});
    assert.equal(login.status,200);assert.equal(login.data.user.settings.miniGameEnabled,false);
    const profile=await api('account/settings','PATCH',{settings:{displayName:'Updated name'}},a.data.token);
    assert.equal(profile.data.user.settings.miniGameEnabled,false);
    assert.equal((await api('account/settings','PATCH',{settings:{miniGameEnabled:'false'}},a.data.token)).status,400);
    assert.equal((await api('account/settings','PATCH',{settings:{miniGameEnabled:false}})).status,401);
    const enabled=await api('account/settings','PATCH',{settings:{miniGameEnabled:true}},a.data.token);
    assert.equal(enabled.data.user.settings.miniGameEnabled,true);
    sqlite.prepare('DELETE FROM users WHERE id = ?').run(a.data.user.id);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM account_preferences WHERE user_id = ?').get(a.data.user.id).n,0);
  }finally{sqlite.close();}
});
