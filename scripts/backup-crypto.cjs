// Never print encryption keys or SQL. Output files are created without overwriting.
const fs=require('node:fs'),crypto=require('node:crypto');
const [mode,input,output]=process.argv.slice(2),key=Buffer.from(process.env.BACKUP_ENCRYPTION_KEY||'','base64');
if(!['encrypt','decrypt'].includes(mode)||!input||!output||key.length!==32){console.error('Usage: BACKUP_ENCRYPTION_KEY=<32-byte base64 key> node scripts/backup-crypto.cjs encrypt|decrypt input output');process.exitCode=1;}
else{try{const bytes=fs.readFileSync(input);let result;
 if(mode==='encrypt'){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);result=Buffer.concat([Buffer.from('SOMABK01'),iv,cipher.update(bytes),cipher.final(),cipher.getAuthTag()]);}
 else{if(bytes.length<36||bytes.subarray(0,8).toString()!=='SOMABK01')throw Error('Invalid backup format');const decipher=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(8,20));decipher.setAuthTag(bytes.subarray(-16));result=Buffer.concat([decipher.update(bytes.subarray(20,-16)),decipher.final()]);}
 fs.writeFileSync(output,result,{flag:'wx',mode:0o600});console.log('Backup operation completed.');
 }catch{console.error('Backup operation failed. Check the key, input file and whether the output already exists.');process.exitCode=1;}}
