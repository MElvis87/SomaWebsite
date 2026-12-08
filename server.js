const path = require("path");
const crypto = require("crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient, ObjectId, ServerApiVersion } = require("mongodb");
require("dotenv").config();

const app = express();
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

function corsForLocalDevelopment(req, res, next) {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
}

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
      nonce: crypto.randomBytes(8).toString("hex")
    },
    JWT_SECRET,
    { expiresIn: remember ? "30d" : "12h" }
  );
}

function bearerToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7);
  return "";
}

async function authOptional(req, res, next) {
  const token = bearerToken(req);
  if (!token) {
    req.user = null;
    next();
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const users = await usersCollection();
    const user = await users.findOne({ _id: new ObjectId(payload.sub), status: "active" });
    req.user = user || null;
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

app.use(corsForLocalDevelopment);
app.use('/api/admin/ads/upload',express.raw({type:()=>true,limit:'10mb'}));
app.use(express.json({ limit: "2mb" }));
app.get(['/3dbio1','/3dbio1.html'],(req,res)=>res.redirect(301,'/3dbio.html'+new URL(req.originalUrl,'https://soma.local').search));
app.use('/admin',(req,res,next)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");next();
});
app.use(express.static(PUBLIC_DIR, { extensions: ["html"] }));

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
    if(req.path==='/ads/upload'&&req.method==='POST'){
      const store=await adminStore(),actor=await adminRequest({path:'me',method:'GET',authorization:req.headers.authorization||'',store});
      if((await store.ads()).filter(ad=>!ad.archived).length>=200)return res.status(400).json({error:'Archive an ad before uploading more (200 active drafts maximum).'});
      const {uploadAd}=await import('./lib/soma-ads.mjs'),{mongoAdStorage}=await import('./lib/soma-ads-mongo.mjs');
      return res.json(await uploadAd({bytes:new Uint8Array(req.body),type:req.headers['content-type']||'',storage:mongoAdStorage(client().db(DB_NAME)),store,actor:actor.user.id}));
    }
    res.json(await adminRequest({path:req.path.replace(/^\//,''),method:req.method,input:req.method==='GET'?req.query:req.body,
      authorization:req.headers.authorization||'',store:await adminStore(),secret:JWT_SECRET,
      verifyPassword:(account,password)=>bcrypt.compare(password,account.passwordHash)}));
  }catch(error){res.status(error.status||503).json({error:error.status?error.message:'The administrator service is unavailable.'});}
});
app.use('/api/site',authOptional,async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{const {publicSiteRequest}=await import('./lib/soma-admin.mjs');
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

app.post("/api/auth/register", async (req, res) => {
  try{if(!(await (await adminStore()).settings()).signupEnabled)return res.status(403).json({error:'New account registration is temporarily closed.'});}
  catch{return res.status(503).json({error:'Account registration is temporarily unavailable.'});}
  const firstName = cleanName(req.body.firstName);
  const lastName = cleanName(req.body.lastName);
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || "");

  if (!firstName || !lastName || !isValidEmail(email) || password.length < 8) {
    res.status(400).json({ error: "Enter your name, a valid email, and a password of at least 8 characters." });
    return;
  }

  const displayName = cleanName(firstName + " " + lastName);
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();
  const user = {
    firstName,
    lastName,
    email,
    passwordHash,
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

  const users = await usersCollection();
  const user = await users.findOne({ email });
  const passwordOk = user && await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  if(user.status==='suspended'){
    const {SUSPENSION_MESSAGE}=await import('./lib/soma-account-policy.mjs');
    return res.status(403).json({error:SUSPENSION_MESSAGE,code:'ACCOUNT_SUSPENDED'});
  }
  if(user.status!=='active')return res.status(401).json({error:'Invalid email or password.'});

  await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  res.json({ token: signToken(user, remember), user: publicUser(user) });
});

app.post("/api/auth/logout", authOptional, (req, res) => {
  res.json({ ok: true });
});

app.get("/api/auth/me", authOptional, (req, res) => {
  res.json({ user: publicUser(req.user) });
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
  if (!currentPassword || newPassword.length < 8) {
    res.status(400).json({ error: "Enter your current password and a new password of at least 8 characters." });
    return;
  }

  if (!await bcrypt.compare(currentPassword, req.user.passwordHash)) {
    res.status(401).json({ error: "Your current password is incorrect." });
    return;
  }

  if (await bcrypt.compare(newPassword, req.user.passwordHash)) {
    res.status(400).json({ error: "Choose a new password that differs from your current password." });
    return;
  }

  const users = await usersCollection();
  await users.updateOne(
    { _id: req.user._id },
    { $set: { passwordHash: await bcrypt.hash(newPassword, 12), updatedAt: new Date() } }
  );
  if(req.user.role==='admin'){const store=await adminStore();await store.revokeUserSessions(String(req.user._id));await store.audit(String(req.user._id),'admin_password_changed',String(req.user._id),{});}
  res.json({ ok: true });
});

app.delete("/api/account", authOptional, authRequired, async (req, res) => {
  if(req.user.role==='admin')return res.status(409).json({error:'Transfer administrator access before deleting this account.'});
  const password = String(req.body.password || "");
  const confirmation = String(req.body.confirmation || "").trim().toUpperCase();
  if (confirmation !== "DELETE") {
    res.status(400).json({ error: "Type DELETE to confirm permanent account deletion." });
    return;
  }

  if (!await bcrypt.compare(password, req.user.passwordHash)) {
    res.status(401).json({ error: "Your password is incorrect." });
    return;
  }

  const users = await usersCollection();
  await users.deleteOne({ _id: req.user._id });
  res.json({ ok: true });
});

app.use((error, req, res, next) => {
  if(error.type==='entity.too.large')return res.status(413).json({error:'Upload exceeds the maximum file size.'});
  console.error(error);
  res.status(500).json({ error: "Server error. Check the terminal for details." });
});

app.listen(PORT, () => {
  console.log("Soma education site running at http://localhost:" + PORT);
});
