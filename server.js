const path = require("path");
const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient, ObjectId, ServerApiVersion } = require("mongodb");
require("dotenv").config();

const app = express();
app.disable("x-powered-by");
// Express 4 does not forward rejected async handlers to error middleware.
for(const method of ['get','post','put','patch','delete','use']){const register=app[method].bind(app);app[method]=(...args)=>register(...args.map(handler=>typeof handler==='function'&&handler.constructor.name==='AsyncFunction'?(req,res,next)=>Promise.resolve(handler(req,res,next)).catch(next):handler));}
const PORT = Number(process.env.PORT || 3000);
const MONGODB_URI = process.env.MONGODB_URI || "";
const DB_NAME = process.env.MONGODB_DB || "soma_education";
const JWT_SECRET = process.env.JWT_SECRET || "";
const DEFAULT_THEME_COLOR = process.env.DEFAULT_THEME_COLOR || "#0a2463";
const PUBLIC_DIR = __dirname;

let mongoClient;
let indexesReady = false;

function requireConfig() {
  const missing = [];
  if (!MONGODB_URI) missing.push("MONGODB_URI");
  if (!JWT_SECRET || JWT_SECRET === "replace-this-with-a-long-random-secret") missing.push("JWT_SECRET");
  if (missing.length) {
    throw new Error("Missing required environment value(s): " + missing.join(", "));
  }
}

function client() {
  requireConfig();
  if (!mongoClient) {
    mongoClient = new MongoClient(MONGODB_URI, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true
      }
    });
  }
  return mongoClient;
}

async function usersCollection() {
  const users = client().db(DB_NAME).collection("users");
  if (!indexesReady) {
    await users.createIndex({ email: 1 }, { unique: true });
    const {upgradeMongoAccounts}=await import('./lib/soma-account-policy.mjs');await upgradeMongoAccounts(client().db(DB_NAME));
    indexesReady = true;
  }
  return users;
}

function corsForLocalDevelopment(req,res,next){
  const origin=req.headers.origin;
  const allowed=new Set((process.env.ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(Boolean));
  allowed.add(req.protocol+'://'+req.get('host'));if(process.env.PUBLIC_SITE_URL)allowed.add(new URL(process.env.PUBLIC_SITE_URL).origin);
  if(origin&&!allowed.has(origin))return res.status(403).json({error:'This origin is not allowed.'});
  if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Credentials','true');}
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,DELETE,OPTIONS');
  if(req.method==='OPTIONS')return res.status(204).end();next();
}

function passwordInput(password){return crypto.createHash('sha256').update('Soma password v1\0'+password).digest('base64');}
function newPasswordHash(password){return bcrypt.hash(passwordInput(password),12);}
function checkPassword(password,user){return bcrypt.compare(user.passwordScheme==='bcrypt-sha256-v1'?passwordInput(password):password,user.passwordHash);}
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 48);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isHexColor(color) {
  return /^#[0-9a-f]{6}$/i.test(String(color || ""));
}

function defaultSettings(displayName) {
  return {
    displayName: displayName || "Soma learner",
    themeColor: DEFAULT_THEME_COLOR,
    avatar: "",
    miniGameEnabled: true
  };
}

function sanitizeSettings(settings = {}) {
  const safe = {};
  if (typeof settings.miniGameEnabled === 'boolean') safe.miniGameEnabled = settings.miniGameEnabled;
  if (typeof settings.displayName === "string") {
    safe.displayName = cleanName(settings.displayName);
  }
  if (isHexColor(settings.themeColor)) {
    safe.themeColor = settings.themeColor;
  }
  if (typeof settings.avatar === "string") {
    const avatar = settings.avatar.trim();
    if (!avatar || /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(avatar) || /^https?:\/\//i.test(avatar)) {
      safe.avatar = avatar.slice(0, 1_500_000);
    }
  }
  return safe;
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    email: user.email,
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    role: (user.role === "admin" ? "admin" : "premium"),
    status: user.status || "active",
    settings: {...defaultSettings(user.firstName),...user.settings,avatar:profileAvatar(user.settings?.avatar)}
  };
}

function profileAvatar(value){
  const avatar=typeof value==='string'?value.trim():'';
  if(!avatar)return '/assets/images/profile-icon.svg';
  try{const url=new URL(avatar,'https://soma.invalid');if(url.hostname==='i.pravatar.cc'&&url.pathname.replace(/\/$/,'')==='/150'&&url.searchParams.get('img')==='12')return '/assets/images/profile-icon.svg';}catch{}
  return avatar;
}

function signToken(user, remember) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: (user.role === "admin" ? "admin" : "premium"),
      nonce: crypto.randomBytes(8).toString("hex"),
      version:user.sessionVersion||0
    },
    JWT_SECRET,
    { expiresIn: remember ? "30d" : "12h" }
  );
}

function learnerCookie(res,token,remember=false){res.cookie('SomaSession',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',...(remember?{maxAge:30*86400000}:{})});}
async function learnerLimit(action,email,ip){const {authLimit}=await import('./lib/soma-security.mjs'),{mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');await authLimit(mongoSecurityStore(client().db(DB_NAME)),JWT_SECRET,action,email,ip);}
function bearerToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7);
  return "";
}

function learnerToken(req){try{return bearerToken(req)||decodeURIComponent(((req.headers.cookie||'').split(';').map(value=>value.trim()).find(value=>value.startsWith('SomaSession='))||'').slice('SomaSession='.length));}catch{return '';}}

async function authOptional(req, res, next) {
  const token=learnerToken(req);
  if (!token) {
    req.user = null;
    next();
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET,{algorithms:['HS256']});
    const {mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');if(await mongoSecurityStore(client().db(DB_NAME),ObjectId).tokenRevoked(crypto.createHash('sha256').update(token).digest('hex'))){req.user=null;return next();}
    const users = await usersCollection();
    const user = await users.findOne({ _id: new ObjectId(payload.sub), status: "active" });
    req.user = user&&(payload.version||0)===(user.sessionVersion||0)?user:null;
    if(req.user&&process.env.REQUIRE_VERIFIED_EMAIL==='true'&&user.role!=='admin'){const {mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');if(!await mongoSecurityStore(client().db(DB_NAME),ObjectId).get('verified:'+user._id))req.user=null;}
    next();
  } catch (error) {
    req.user = null;
    next();
  }
}

function authRequired(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: "Please sign in to continue." });
    return;
  }
  next();
}

import('./lib/soma-monitoring.mjs').then(m=>m.configureMonitoring(process.env));
app.disable('x-powered-by');
app.use((req,res,next)=>{const id=crypto.randomUUID();req.requestId=id;res.setHeader('X-Request-ID',id);res.on('finish',()=>{import('./lib/soma-monitoring.mjs').then(m=>m.responseSignal(req.path,res.statusCode,id)).catch(()=>{});});next();});
app.use(corsForLocalDevelopment);
app.use(['/api/admin/ads/upload','/api/admin/content/upload'],express.raw({type:()=>true,limit:'10mb'}));
app.use(express.json({ limit: "2mb" }));
app.get(['/3dbio1','/3dbio1.html'],(req,res)=>res.redirect(301,'/3dbio.html'+new URL(req.originalUrl,'https://soma.local').search));
app.use('/admin',(req,res,next)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");next();
});
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
  let pathname;try{pathname=decodeURIComponent(req.path);}catch{return res.sendStatus(400);}
  if(pathname.includes('\\')||pathname.split('/').some(part=>part==='..'||part==='.'))return res.sendStatus(400);
  const rootPages=new Set(['index','signinup','payment','3dbio','3dchem','3dphysics','3dgeo','3dcomp','3dculture','security','privacy','terms']);
  const leaf=pathname.replace(/^\//,'').replace(/\.html$/,'');
  const publicAsset=pathname.startsWith('/assets/')&&!pathname.split('/').some(part=>part.startsWith('.'));
  const adminAsset=/^\/admin\/(?:index(?:\.html)?|login(?:\.html)?|admin\.(?:js|css))?$/.test(pathname);
  if(pathname.startsWith('/api/')){req.isApiPath=true;return next();}
  if(pathname!=='/'&&!rootPages.has(leaf)&&!publicAsset&&!adminAsset)return res.sendStatus(404);
  next();
});
const servePublic=express.static(PUBLIC_DIR,{extensions:['html'],dotfiles:'deny'});
app.use((req,res,next)=>req.isApiPath?next():servePublic(req,res,next));

let assistantQuota,adminStorePromise;
async function adminStore() {
  requireConfig();
  if(!adminStorePromise)adminStorePromise=(async()=>{const {mongoAdminStore}=await import('./lib/soma-admin-mongo.mjs');return mongoAdminStore(client().db(DB_NAME),ObjectId);})().catch(error=>{adminStorePromise=null;throw error;});
  return adminStorePromise;
}
app.use('/api/admin',async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.get('host'))return res.status(403).json({error:'Use the administrator dashboard on this site.'});}catch{return res.status(403).json({error:'Invalid origin.'});}}
  try{
    const {adminRequest}=await import('./lib/soma-admin.mjs');
    if(req.path==='/content/upload'&&req.method==='POST'){
      const store=await adminStore();
      await adminRequest({path:'me',method:'GET',authorization:req.headers.authorization||'',store});
      const {storeModuleAsset,mongoModuleAssets}=await import('./lib/soma-module-assets.mjs');
      return res.json(await storeModuleAsset(new Uint8Array(req.body),mongoModuleAssets(client().db(DB_NAME))));
    }
    if(req.path==='/ads/upload'&&req.method==='POST'){
      const store=await adminStore(),actor=await adminRequest({path:'me',method:'GET',authorization:req.headers.authorization||'',store});
      if((await store.ads()).filter(ad=>!ad.archived).length>=200)return res.status(400).json({error:'Archive an ad before uploading more (200 active drafts maximum).'});
      const {uploadAd}=await import('./lib/soma-ads.mjs'),{mongoAdStorage}=await import('./lib/soma-ads-mongo.mjs');
      return res.json(await uploadAd({bytes:new Uint8Array(req.body),type:req.headers['content-type']||'',storage:mongoAdStorage(client().db(DB_NAME)),store,actor:actor.user.id}));
    }
    res.json(await adminRequest({path:req.path.replace(/^\//,''),method:req.method,input:req.method==='GET'?req.query:req.body,
      authorization:req.headers.authorization||'',store:await adminStore(),secret:JWT_SECRET,adStorageReady:true,
      verifySecondFactor:async(id,code)=>{const {verifyAdminFactor}=await import('./lib/soma-mfa.mjs');const {mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');return verifyAdminFactor(mongoSecurityStore(client().db(DB_NAME),ObjectId),id,code,process.env.MFA_ENCRYPTION_KEY||JWT_SECRET);},
      verifyPassword:(account,password)=>checkPassword(password,account)}));
  }catch(error){res.status(error.status||503).json({error:error.status?error.message:'The administrator service is unavailable.'});}
});
app.post('/api/site/feedback',async(req,res)=>{try{requireConfig();const {submitFeedback}=await import('./lib/soma-feedback.mjs'),{mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');res.json(await submitFeedback({input:req.body,store:await adminStore(),limits:mongoSecurityStore(client().db(DB_NAME),ObjectId),ip:req.ip,secret:JWT_SECRET}));}catch(error){if(!error.status)console.warn(JSON.stringify({service:'soma',event:'backend_failure',reference:req.requestId}));res.status(error.status||503).json({error:error.status?error.message:'Feedback could not be saved. Please try again.',requestId:req.requestId});}});
app.use('/api/security',authOptional,async(req,res)=>{
 try{
 const {mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs'),{identityRequest}=await import('./lib/soma-identity.mjs'),{mfaRequest}=await import('./lib/soma-mfa.mjs');
 const store=mongoSecurityStore(client().db(DB_NAME),ObjectId),users=await usersCollection(),user=publicUser(req.user),route=req.path.slice(1),input=req.body||{};
 if(req.method!==(['status','mfa/status'].includes(route)?'GET':'POST'))return res.status(405).json({error:'Method not allowed.'});
 const revokeAdmin=async id=>(await adminStore()).revokeUserSessions(id);
 if(route.startsWith('mfa/'))return res.json(await mfaRequest({path:route.slice(4),input,user,store,secret:process.env.MFA_ENCRYPTION_KEY||JWT_SECRET,revokeAdmin,checkPassword:async(id,password)=>{const row=await users.findOne({_id:new ObjectId(id),status:'active'});return !!row&&await checkPassword(password,row);}}));
 res.json(await identityRequest({path:route,input,user,store,env:process.env,defer:task=>task.catch(()=>{}),ip:req.ip,findUser:async email=>{const row=await users.findOne({email});return row?{id:String(row._id),email:row.email,status:row.status}:null;},revokeAdmin,setPassword:async(id,password)=>users.updateOne({_id:new ObjectId(id)},{$set:{passwordHash:await newPasswordHash(password),passwordScheme:"bcrypt-sha256-v1",updatedAt:new Date()}})}));
 }catch(error){if(!error.status)console.warn(JSON.stringify({service:'soma',event:'backend_failure',reference:req.requestId}));res.status(error.status||503).json({error:error.status?error.message:'Account security is temporarily unavailable.',requestId:req.requestId});}
});

app.post('/api/site/diagnostics',(req,res)=>{res.setHeader('Cache-Control','no-store');if(JSON.stringify(req.body||{}).length>512)return res.sendStatus(413);if(req.get('origin')!==req.protocol+'://'+req.get('host'))return res.sendStatus(403);if(!['viewer_failure','upload_failure','backend_failure','client_failure'].includes(req.body?.event))return res.sendStatus(400);import('./lib/soma-monitoring.mjs').then(m=>m.reportFailure(req.body.event,'',0,false)).catch(()=>{});res.sendStatus(204);});
app.use('/api/site',authOptional,async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{const {publicSiteRequest}=await import('./lib/soma-admin.mjs');
    if(req.path.startsWith('/module-assets/')&&['GET','HEAD'].includes(req.method)){
      const {moduleAsset,mongoModuleAssets}=await import('./lib/soma-module-assets.mjs');
      const response=await moduleAsset(req.path.slice('/module-assets/'.length),req,mongoModuleAssets(client().db(DB_NAME)));
      response.headers.forEach((value,key)=>res.setHeader(key,value));
      return res.status(response.status).end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
    }
    if(req.path.startsWith('/ad-media/')&&['GET','HEAD'].includes(req.method)){
      const {mediaResponse}=await import('./lib/soma-ads.mjs'),{mongoAdStorage}=await import('./lib/soma-ads-mongo.mjs');
      const response=await mediaResponse(req.path.slice(10),new Request('https://soma.local',{method:req.method,headers:req.headers.range?{range:req.headers.range}:{}}),mongoAdStorage(client().db(DB_NAME)));
      response.headers.forEach((value,key)=>res.setHeader(key,value));res.status(response.status);return res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
    }
    res.json(await publicSiteRequest({path:req.path.replace(/^\//,''),method:req.method,input:req.method==='GET'?req.query:req.body,userId:req.user?String(req.user._id):null,user:req.user,store:await adminStore(),clientKey:crypto.createHash('sha256').update(JWT_SECRET+'|usage|'+req.ip).digest('hex')}));
  }catch(error){res.status(error.status||503).json({error:error.status?error.message:'Site controls are unavailable.'});}
});
app.use("/api/assistant", authOptional, authRequired, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const siteStore=await adminStore();
    if(!(await siteStore.settings()).assistantEnabled)return res.status(503).json({error:'Soma Guide is temporarily turned off by the site administrator.',code:'ASSISTANT_DISABLED'});
    const assistant = await import("./lib/soma-assistant.mjs");
    if (req.method === "GET" && req.path === "/status") return res.json(assistant.assistantStatus(process.env));
    if (req.method === "POST" && req.path === "/chat") {
      assistantQuota ||= assistant.memoryQuota();
      return res.json(await assistant.answerQuestion(req.body, process.env, {
        userId: String(req.user._id), consumeQuota: assistantQuota, contentOverrides: await siteStore.content()
      }));
    }
    return res.status(404).json({ error: "Guide route not found." });
  } catch (error) {
    return res.status(error.status || 503).json({ error: error.status ? error.message : "Soma Guide is unavailable right now." });
  }
});

// The same sandbox payment implementation is used by Cloudflare Pages.
app.use("/api/payments", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const payments = await import("./lib/flutterwave.mjs");
    const env = { ...process.env, APP_BASE_URL: process.env.APP_BASE_URL || "http://localhost:" + PORT };
    if (req.method === "GET" && req.path === "/config") return res.json(payments.paymentConfig(env));
    if (req.method === "POST" && req.path === "/quote") return res.json(await payments.createQuote(req.body, env));
    if (req.method === "POST" && req.path === "/checkout") return res.json(await payments.createCheckout(req.body, env));
    if (req.method === "POST" && req.path === "/verify") return res.json(await payments.verifyCheckout(req.body, env));
    return res.status(404).json({ error: "Payment route not found." });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.status ? error.message : "The payment service is temporarily unavailable." });
  }
});

app.get("/api/health", async (req, res) => {
  try {
    await client().db("admin").command({ ping: 1 });
    res.json({ ok: true, database: "connected" });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/api/health',async(req,res)=>{await client().db(DB_NAME).command({ping:1});res.json({ok:true,database:'mongodb'});});

app.post("/api/auth/register", async (req, res) => {
  try{if(!(await (await adminStore()).settings()).signupEnabled)return res.status(403).json({error:'New account registration is temporarily closed.'});}
  catch{return res.status(503).json({error:'Account registration is temporarily unavailable.'});}
  const firstName = cleanName(req.body.firstName);
  const lastName = cleanName(req.body.lastName);
  const email = normalizeEmail(req.body.email);
  if(process.env.REQUIRE_VERIFIED_EMAIL==='true'){const {mailReady}=await import('./lib/soma-identity.mjs');if(!mailReady(process.env))return res.status(503).json({error:'Email verification is not configured yet.'});}
  try{await learnerLimit('register',email,req.ip);}catch(error){return res.status(error.status||503).json({error:error.status?error.message:'Registration is temporarily unavailable.'});}
  const password = String(req.body.password || "");

  if (!firstName || !lastName || !isValidEmail(email) || (password.length < 12 || password.length > 128)) {
    res.status(400).json({ error: "Enter your name, a valid email, and a password between 12 and 128 characters." });
    return;
  }

  const displayName = cleanName(firstName + " " + lastName);
  const passwordHash = await newPasswordHash(password);
  const now = new Date();
  const user = {
    firstName,
    lastName,
    email,
    passwordHash,
    passwordScheme:"bcrypt-sha256-v1",
    role: "premium",
    status: "active",
    settings: defaultSettings(displayName),
    createdAt: now,
    updatedAt: now
  };

  try {
    const users = await usersCollection();
    const result = await users.insertOne(user);
    user._id = result.insertedId;
    const {identityRequest,mailReady}=await import('./lib/soma-identity.mjs'),{mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');
    if(mailReady(process.env))await identityRequest({path:'request-verification',input:{email},store:mongoSecurityStore(client().db(DB_NAME),ObjectId),env:process.env,ip:req.ip,findUser:async()=>({id:String(user._id),email,status:'active'}),defer:task=>task.catch(()=>{})});
    if(process.env.REQUIRE_VERIFIED_EMAIL==='true')return res.status(201).json({verificationRequired:true,message:'Account created. Check your email before signing in.'});

    learnerCookie(res,signToken(user,true),true);
    res.status(201).json({ token: signToken(user, true), user: publicUser(user) });
  } catch (error) {
    if (error && error.code === 11000) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    res.status(500).json({ error: "Could not create account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || "");
  const remember = Boolean(req.body.remember);
  try{await learnerLimit('login',email,req.ip);}catch(error){return res.status(error.status||503).json({error:error.status?error.message:'Sign-in is temporarily unavailable.'});}

  const users = await usersCollection();
  const user = await users.findOne({ email });
  const passwordOk = user && await checkPassword(password,user);
  if (!passwordOk) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  if(user.status==='suspended'){
    const {SUSPENSION_MESSAGE}=await import('./lib/soma-account-policy.mjs');
    return res.status(403).json({error:SUSPENSION_MESSAGE,code:'ACCOUNT_SUSPENDED'});
  }
  if(user.status!=='active')return res.status(401).json({error:'Invalid email or password.'});
  if(process.env.REQUIRE_VERIFIED_EMAIL==='true'&&user.role!=='admin'){const {mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');if(!await mongoSecurityStore(client().db(DB_NAME),ObjectId).get('verified:'+user._id))return res.status(403).json({error:'Verify your email using Account security before signing in.',code:'EMAIL_UNVERIFIED'});}

  await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  learnerCookie(res,signToken(user,remember),remember);
  res.json({ token: signToken(user, remember), user: publicUser(user) });
});

app.post("/api/auth/logout", authOptional, async (req, res) => {
  res.clearCookie("SomaSession",{path:"/"});
  if(req.user){const token=learnerToken(req),{mongoSecurityStore}=await import('./lib/soma-security-mongo.mjs');await mongoSecurityStore(client().db(DB_NAME),ObjectId).revokeToken(crypto.createHash('sha256').update(token).digest('hex'),jwt.decode(token).exp*1000);}
  res.json({ ok: true });
});

app.get("/api/auth/me", authOptional, (req, res) => {
  if(req.user&&bearerToken(req))learnerCookie(res,bearerToken(req),true);
  res.json({ user: publicUser(req.user) });
});

app.all('/api/account/payment-history',authOptional,authRequired,async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 try{const {paymentHistoryRequest,mongoPaymentHistory}=await import('./lib/payment-history.mjs');res.json(await paymentHistoryRequest({method:req.method,input:req.body,user:publicUser(req.user),store:mongoPaymentHistory(client().db(DB_NAME)),env:process.env}));}
 catch(error){res.status(error.status||503).json({error:error.status?error.message:'Payment history is temporarily unavailable.'});}
});

app.post('/api/account/logout-all',authOptional,authRequired,async(req,res)=>{await (await usersCollection()).updateOne({_id:req.user._id},{$inc:{sessionVersion:1}});if(req.user.role==='admin')await (await adminStore()).revokeUserSessions(String(req.user._id));res.clearCookie('SomaSession',{path:'/'});res.json({ok:true});});

app.all('/api/account/schools',authOptional,authRequired,async(req,res)=>{
 try{const {schoolStore,schoolRequest,schoolLessons}=await import('./lib/soma-schools.mjs');
 res.set('Cache-Control','no-store').json(await schoolRequest({store:await schoolStore(client().db(DB_NAME),true),user:{id:String(req.user._id),email:req.user.email,name:req.user.settings?.displayName},method:req.method,input:req.body,lessons:schoolLessons(await (await adminStore()).content())}));}
 catch(error){res.status(error.status||503).json({error:error.status?error.message:'School workspaces are temporarily unavailable.'});}
});

app.all('/api/account/bookmarks',authOptional,authRequired,async(req,res)=>{
 try{const {bookmarkRequest}=await import('./lib/soma-bookmarks.mjs');res.json(await bookmarkRequest({db:client().db(DB_NAME),userId:req.user._id,method:req.method,input:req.body,mongo:true}));}
 catch(error){res.status(error.status||503).json({error:error.status?error.message:'Bookmarks are temporarily unavailable.'});}
});

app.patch("/api/account/settings", authOptional, authRequired, async (req, res) => {
  const settings = sanitizeSettings(req.body.settings || req.body || {});
  if (!Object.keys(settings).length) {
    res.status(400).json({ error: "No valid settings were supplied." });
    return;
  }

  const set = { updatedAt: new Date() };
  Object.keys(settings).forEach((key) => {
    set["settings." + key] = settings[key];
  });

  const users = await usersCollection();
  await users.updateOne({ _id: req.user._id }, { $set: set });
  const updated = await users.findOne({ _id: req.user._id });
  res.json({ user: publicUser(updated) });
});

app.post("/api/account/deactivate", authOptional, authRequired, async (req, res) => {
  if(req.user.role==='admin')return res.status(409).json({error:'Transfer administrator access before deactivating this account.'});
  const users = await usersCollection();
  await users.updateOne(
    { _id: req.user._id },
    { $set: { status: "deactivated", deactivatedAt: new Date(), updatedAt: new Date() } }
  );
  res.json({ ok: true });
});

app.patch("/api/account/password", authOptional, authRequired, async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");
  if (!currentPassword || (newPassword.length < 12 || newPassword.length > 128)) {
    res.status(400).json({ error: "Enter your current password and a new password between 12 and 128 characters." });
    return;
  }

  if (!await checkPassword(currentPassword,req.user)) {
    res.status(401).json({ error: "Your current password is incorrect." });
    return;
  }

  if (await checkPassword(newPassword,req.user)) {
    res.status(400).json({ error: "Choose a new password that differs from your current password." });
    return;
  }

  const users = await usersCollection();
  await users.updateOne(
    { _id: req.user._id },
    { $set: { passwordHash: await newPasswordHash(newPassword),passwordScheme:"bcrypt-sha256-v1", updatedAt: new Date() },$inc:{sessionVersion:1} }
  );
  if(req.user.role==='admin'){const store=await adminStore();await store.revokeUserSessions(String(req.user._id));await store.audit(String(req.user._id),'admin_password_changed',String(req.user._id),{});}
  res.clearCookie('SomaSession',{path:'/'});res.json({ ok: true });
});

app.delete("/api/account", authOptional, authRequired, async (req, res) => {
  if(req.user.role==='admin')return res.status(409).json({error:'Transfer administrator access before deleting this account.'});
  const password = String(req.body.password || "");
  const confirmation = String(req.body.confirmation || "").trim().toUpperCase();
  if (confirmation !== "DELETE") {
    res.status(400).json({ error: "Type DELETE to confirm permanent account deletion." });
    return;
  }

  if (!await checkPassword(password,req.user)) {
    res.status(401).json({ error: "Your password is incorrect." });
    return;
  }

  const users = await usersCollection();
  await users.deleteOne({ _id: req.user._id });
  res.json({ ok: true });
});

app.use((error, req, res, next) => {
  if(error.type==='entity.too.large')return res.status(413).json({error:'Upload exceeds the maximum file size.'});
  console.warn(JSON.stringify({service:'soma',event:'backend_failure',reference:req.requestId}));
  res.status(error.status||500).json({ error: error.status?error.message:"The service is temporarily unavailable.",requestId:req.requestId });
});

if(require.main===module)app.listen(PORT, () => {
  console.log("Soma education site running at http://localhost:" + PORT);
});

module.exports=app;
