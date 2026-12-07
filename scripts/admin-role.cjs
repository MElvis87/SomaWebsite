// Owner-only provisioning from a trusted terminal. No public promotion endpoint exists.
require('dotenv').config({quiet:true});
const [operation,rawEmail,...options]=process.argv.slice(2);
const email=String(rawEmail||'').trim().toLowerCase();
if(!['promote','demote'].includes(operation)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  console.error('Usage: node scripts/admin-role.cjs promote|demote account@example.com [--cloudflare]');process.exitCode=1;
}else if(options.includes('--cloudflare')){
  const escaped=email.replace(/'/g,"''");
  console.log(operation==='promote'?`UPDATE users SET role='admin' WHERE email='${escaped}' AND status='active';`:
    `UPDATE users SET role='premium' WHERE email='${escaped}' AND role='admin' AND (SELECT COUNT(*) FROM users WHERE role='admin' AND status='active')>1;`);
  console.log(`SELECT email,role,status FROM users WHERE email='${escaped}';`);
}else{
  (async()=>{
    if(!process.env.MONGODB_URI)throw Error('MONGODB_URI is required for MongoDB provisioning. Use --cloudflare to print D1 SQL instead.');
    const {MongoClient}=require('mongodb'),client=new MongoClient(process.env.MONGODB_URI);
    try{await client.connect();const users=client.db(process.env.MONGODB_DB||'soma_education').collection('users');const user=await users.findOne({email});
      if(!user)throw Error('Register this account on Soma first.');
      if(operation==='promote'){
        if(user.status!=='active')throw Error('Only an active account can be promoted.');
        await users.updateOne({_id:user._id},{$set:{role:'admin',updatedAt:new Date()}});
      }else{
        if(user.role!=='admin')throw Error('This account is not an administrator.');
        if(await users.countDocuments({role:'admin',status:'active'})<=1)throw Error('Promote and verify a replacement administrator before removing the last active administrator.');
        await users.updateOne({_id:user._id},{$set:{role:'premium',updatedAt:new Date()}});
      }
      console.log(operation==='promote'?'Administrator access granted to '+email:'Administrator access removed from '+email);
    }finally{await client.close();}
  })().catch(error=>{console.error(error.message);process.exitCode=1;});
}
