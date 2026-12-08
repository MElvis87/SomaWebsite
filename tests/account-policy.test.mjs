import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {ensurePremiumAccounts,registeredRole,upgradeMongoAccounts} from '../lib/soma-account-policy.mjs';
import {adFree} from '../lib/soma-ads.mjs';

test('existing D1 accounts become Premium while administrator roles and access status are preserved',async()=>{
  const sqlite=new DatabaseSync(':memory:');
  try{
    sqlite.exec("CREATE TABLE users(id TEXT,role TEXT,status TEXT); INSERT INTO users VALUES ('owner','admin','active'),('learner','free','active'),('suspended','free','suspended'),('old',NULL,'deactivated'),('paid','premium','active')");
    let writes=0;const db={prepare(sql){return {async run(){writes++;return sqlite.prepare(sql).run();}};}};
    await Promise.all([ensurePremiumAccounts(db),ensurePremiumAccounts(db)]);assert.equal(writes,1);
    const rows=sqlite.prepare('SELECT * FROM users ORDER BY id').all();
    for(const row of rows)assert.equal(row.role,row.id==='owner'?'admin':'premium');
    assert.equal(rows.find(row=>row.id==='suspended').status,'suspended');assert.equal(rows.find(row=>row.id==='old').status,'deactivated');
  }finally{sqlite.close();}
});
test('the Mongo upgrade changes only account tiers and failed D1 initialization can retry',async()=>{
  let update;await upgradeMongoAccounts({collection(name){assert.equal(name,'users');return {async updateMany(query,change){update={query,change};}};}});
  assert.deepEqual(update,{query:{role:{$nin:['premium','admin']}},change:{$set:{role:'premium'}}});
  let fail=true;const db={prepare(){return {async run(){if(fail)throw Error('temporary outage');}};}};
  await assert.rejects(ensurePremiumAccounts(db));fail=false;await ensurePremiumAccounts(db);
});
test('visitors are Free; every registered account is Premium without gaining administrator privileges',()=>{
  assert.equal(adFree(null),false);
  for(const role of ['free','premium',undefined]){assert.equal(registeredRole(role),'premium');assert.equal(adFree({id:'learner',role}),true);}
  assert.equal(registeredRole('admin'),'admin');
});
