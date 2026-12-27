const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
if(path.relative(root,out)!=='dist')throw Error('Unexpected output path');
if(fs.existsSync(out)){if(fs.lstatSync(out).isSymbolicLink()||path.relative(fs.realpathSync(root),fs.realpathSync(out))!=='dist')throw Error('Output must stay inside this project');fs.rmSync(out,{recursive:true,force:true});}
fs.mkdirSync(out,{recursive:true});
for(const name of ['index.html','signinup.html','payment.html','security.html','privacy.html','terms.html','documentation.html','school.html','3dbio.html','3dchem.html','3dphysics.html','3dgeo.html','3dcomp.html','3dculture.html','_headers','_redirects','assets']){
 const from=path.join(root,name);if(fs.existsSync(from))fs.cpSync(from,path.join(out,name),{recursive:true,filter:source=>{if(fs.lstatSync(source).isSymbolicLink())throw Error('Public assets cannot be symlinks');return !path.basename(source).startsWith('.');}});
}
fs.mkdirSync(path.join(out,'admin'),{recursive:true});for(const name of ['index.html','login.html','admin.css','admin.js'])fs.copyFileSync(path.join(root,'admin',name),path.join(out,'admin',name));
console.log('Public-only site built in dist/');
