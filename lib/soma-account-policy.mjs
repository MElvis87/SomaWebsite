// Temporary policy while paid signup is being configured: visitors are Free;
// every registered learner is Premium. Administrative privileges stay separate.
export function registeredRole(role){return role==='admin'?'admin':'premium';}
export const SUSPENSION_MESSAGE='Account Suspended. Reasons yet to be specified. For more information, kindly contact the admin at elvismukuru23@gmail.com.';
const initialized=new WeakMap();
export function ensurePremiumAccounts(db){
  if(!initialized.has(db))initialized.set(db,db.prepare("UPDATE users SET role='premium' WHERE role IS NULL OR role NOT IN ('premium','admin')").run().catch(error=>{initialized.delete(db);throw error;}));
  return initialized.get(db);
}
export function upgradeMongoAccounts(db){return db.collection('users').updateMany({role:{$nin:['premium','admin']}},{$set:{role:'premium'}});}
