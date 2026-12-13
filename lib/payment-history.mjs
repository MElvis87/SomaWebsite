import {verifyCheckout} from './flutterwave.mjs';
export async function paymentHistoryRequest({method,input,user,store,env,fetcher}){
 if(!user?.id){const error=new Error('Please sign in to view payment history.');error.status=401;throw error;}
 if(method==='GET')return {payments:await store.list(user.id),sandbox:true};
 if(method!=='POST'){const error=new Error('Method not allowed.');error.status=405;throw error;}
 const result=await verifyCheckout(input,env,fetcher,user.email);
 await store.save(user.id,{reference:result.reference,amount:result.payment.amount,currency:result.payment.currency,status:'successful',sandbox:true,date:new Date().toISOString()});
 return result;
}
export function mongoPaymentHistory(db){const collection=db.collection('payment_history');return {
 async list(userId){return (await collection.find({userId},{projection:{_id:0,userId:0}}).sort({date:-1}).limit(100).toArray());},
 async save(userId,payment){await collection.updateOne({_id:payment.reference},{$setOnInsert:{userId,...payment}},{upsert:true});}
};}
export async function d1PaymentHistory(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS payment_history (reference TEXT PRIMARY KEY,user_id TEXT NOT NULL,date TEXT NOT NULL,data TEXT NOT NULL)').run();
 await db.prepare('CREATE INDEX IF NOT EXISTS idx_payment_history_user ON payment_history(user_id,date)').run();
 return {async list(id){return (await db.prepare('SELECT data FROM payment_history WHERE user_id=? ORDER BY date DESC LIMIT 100').bind(id).all()).results.map(row=>JSON.parse(row.data));},async save(id,payment){await db.prepare('INSERT OR IGNORE INTO payment_history(reference,user_id,date,data) VALUES(?,?,?,?)').bind(payment.reference,id,payment.date,JSON.stringify(payment)).run();}};
}
