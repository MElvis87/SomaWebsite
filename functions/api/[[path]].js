import {configureMonitoring,responseSignal,diagnosticResponse,reportFailure} from '../../lib/soma-monitoring.mjs';
import {uploadModuleAsset,moduleAsset} from '../../lib/soma-module-assets.mjs';
import {readJsonBody as body} from '../../lib/soma-request-body.mjs';
import {submitFeedback} from '../../lib/soma-feedback.mjs';
import {identityRequest,mailReady} from '../../lib/soma-identity.mjs';
import {mfaRequest,verifyAdminFactor} from '../../lib/soma-mfa.mjs';
import {securityStore,authLimit,hashKey} from '../../lib/soma-security.mjs';
import { answerQuestion, assistantStatus, d1Quota } from "../../lib/soma-assistant.mjs";
import { ensureAccountPreferences,profileAvatar,DEFAULT_PROFILE_ICON } from '../../lib/account-preferences.mjs';
import { adminRequest, publicSiteRequest, digest } from '../../lib/soma-admin.mjs';
import { d1AdminStore } from '../../lib/soma-admin-d1.mjs';
import {boundedBytes,uploadAd,mediaResponse,r2AdStorage} from '../../lib/soma-ads.mjs';
import {registeredRole,ensurePremiumAccounts,SUSPENSION_MESSAGE} from '../../lib/soma-account-policy.mjs';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=UTF-8", ...headers }
  });
}

function base64Url(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 48);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64Url(salt), iterations: 100000 },
    key,
    256
  );

  return base64Url(new Uint8Array(bits));
}

function equalValues(left, right) {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return result === 0;
}

async function signingKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function createToken(userId, secret, remember, version=0) {
  const payload = {
    sub: userId,
    version,
    nonce:crypto.randomUUID(),
    exp: Math.floor(Date.now() / 1000) + (remember ? 60 * 60 * 24 * 30 : 60 * 60 * 24)
  };

  const encodedPayload = base64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    encoder.encode(encodedPayload)
  );

  return `${encodedPayload}.${base64Url(new Uint8Array(signature))}`;
}

async function readToken(token, secret) {
  try {
  if (!token || token.split(".").length!==2) return null;
  const [encodedPayload, encodedSignature] = token.split(".");
  const valid = await crypto.subtle.verify(
    "HMAC",
    await signingKey(secret),
    fromBase64Url(encodedSignature),
    encoder.encode(encodedPayload)
  );

  if (!valid) return null;

  try {
    const payload = JSON.parse(decoder.decode(fromBase64Url(encodedPayload)));
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
  } catch {
    return null;
  }
  } catch { return null; }
}

function cookieValue(request, name) {
  const match = (request.headers.get("cookie") || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));

  try { return match ? decodeURIComponent(match.slice(name.length + 1)) : ""; } catch { return ""; }
}

function sessionCookie(token, remember) {
  const maxAge = remember ? "; Max-Age=2592000" : "";
  return `SomaSession=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/${maxAge}`;
}

function clearSessionCookie() {
  return "SomaSession=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";
}

function publicUser(row) {
  if (!row) return null;

  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    role: registeredRole(row.role),
    status: row.status,
    settings: {
      displayName: row.display_name,
      themeColor: row.theme_color,
      avatar: profileAvatar(row.avatar_url),
      miniGameEnabled: row.mini_game_enabled !== 0
    }
  };
}

async function currentUser(request, env) {
  const bearer = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const token = bearer || cookieValue(request, "SomaSession");
  const payload = await readToken(token, env.SESSION_SECRET);

  if (!payload) return null;
  const sessions=await securityStore(env.DB);if((payload.version||0)!==await sessions.version(payload.sub)||await sessions.tokenRevoked(await hashKey(token)))return null;

  await ensureAccountPreferences(env.DB);
  await ensurePremiumAccounts(env.DB);

  const row = await env.DB.prepare(`
    SELECT users.id, first_name, last_name, email, role, status,
           display_name, theme_color, avatar_url, account_preferences.mini_game_enabled
    FROM users LEFT JOIN account_preferences ON account_preferences.user_id = users.id
    WHERE users.id = ? AND status = 'active'
  `).bind(payload.sub).first();

  if(row&&env.REQUIRE_VERIFIED_EMAIL==='true'&&row.role!=='admin'&&!await (await securityStore(env.DB)).get('verified:'+row.id))return null;
  return publicUser(row);
}

async function handleRequest(context) {
  const { request, env } = context;
  const path = (context.params.path || []).join("/");
  const method = request.method.toUpperCase();

  if (!env.DB || !env.SESSION_SECRET) {
    return json({ error: "Server configuration is incomplete." }, 500);
  }

  if(!['GET','HEAD','OPTIONS'].includes(method)){const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'Use Soma on its own site.'},403);}
  if (method === "OPTIONS") return new Response(null, { status: 204 });

  try {
    if(path==='site/feedback'&&method==='POST')return json(await submitFeedback({input:await body(request),store:await d1AdminStore(env.DB),limits:await securityStore(env.DB),ip:request.headers.get('cf-connecting-ip')||'local',secret:env.SESSION_SECRET}));
    if(path.startsWith('security/')&&['GET','POST'].includes(method)){
      const input=method==='POST'?await body(request):{},user=await currentUser(request,env),store=await securityStore(env.DB),route=path.slice(9);
      if(method!==(['status','mfa/status'].includes(route)?'GET':'POST'))return json({error:'Method not allowed.'},405);
      const findUser=async email=>{const row=await env.DB.prepare('SELECT id,email,status FROM users WHERE email=?').bind(email).first();return row;};
      const revokeAdmin=async id=>(await d1AdminStore(env.DB)).revokeUserSessions(id);
      if(route.startsWith('mfa/'))return json(await mfaRequest({path:route.slice(4),input,user,store,secret:env.MFA_ENCRYPTION_KEY||env.SESSION_SECRET,revokeAdmin,checkPassword:async(id,password)=>{const row=await env.DB.prepare("SELECT password_hash,password_salt FROM users WHERE id=? AND status='active'").bind(id).first();return !!row&&equalValues(await passwordHash(password,row.password_salt),row.password_hash);}}));
      return json(await identityRequest({path:route,input,user,store,env,defer:context.waitUntil?task=>context.waitUntil(task):undefined,ip:request.headers.get('cf-connecting-ip')||'local',findUser,revokeAdmin,setPassword:async(id,password)=>{const salt=base64Url(crypto.getRandomValues(new Uint8Array(16)));await env.DB.prepare('UPDATE users SET password_hash=?,password_salt=?,updated_at=? WHERE id=?').bind(await passwordHash(password,salt),salt,new Date().toISOString(),id).run();}}));
    }
    if(path.startsWith('admin/')){
      const origin=request.headers.get('origin');
      if(origin&&origin!==new URL(request.url).origin)return json({error:'Use the administrator dashboard on this site.'},403);
      try{
        if(path==='admin/content/upload'&&method==='POST'){
          const store=await d1AdminStore(env.DB);
          await adminRequest({path:'me',method:'GET',authorization:request.headers.get('authorization')||'',store});
          return json(await uploadModuleAsset(request,env.AVATARS));
        }
        if(path==='admin/ads/upload'&&method==='POST'){
          const store=await d1AdminStore(env.DB);
          const actor=await adminRequest({path:'me',method:'GET',authorization:request.headers.get('authorization')||'',store});
          if((await store.ads()).filter(ad=>!ad.archived).length>=200)return json({error:'Archive an ad before uploading more (200 active drafts maximum).'},400);
          return json(await uploadAd({bytes:await boundedBytes(request),type:request.headers.get('content-type')||'',storage:r2AdStorage(env.AVATARS),store,actor:actor.user.id}),200,{'cache-control':'no-store'});
        }
        return json(await adminRequest({path:path.slice(6),method,
        input:method==='GET'?Object.fromEntries(new URL(request.url).searchParams):await body(request),
        authorization:request.headers.get('authorization')||'',store:await d1AdminStore(env.DB),secret:env.SESSION_SECRET,adStorageReady:!!env.AVATARS,
        verifySecondFactor:async(id,code)=>verifyAdminFactor(await securityStore(env.DB),id,code,env.MFA_ENCRYPTION_KEY||env.SESSION_SECRET),
        verifyPassword:async(account,password)=>equalValues(await passwordHash(password,account.password_salt),account.password_hash)}),200,{'cache-control':'no-store'});}
      catch(error){if(!error.status)reportFailure('backend_failure',context.requestId);return json({error:error.status?error.message:'The administrator service is unavailable.'},error.status||503,{'cache-control':'no-store'});}
    }
    if(path.startsWith('site/')){
      if(path.startsWith('site/module-assets/')&&['GET','HEAD'].includes(method))return moduleAsset(path.slice('site/module-assets/'.length),request,env.AVATARS);
      if(path.startsWith('site/ad-media/')&&['GET','HEAD'].includes(method))return mediaResponse(path.slice(14),request,r2AdStorage(env.AVATARS));
      const reader=path.startsWith('site/announcements')||path.startsWith('site/ads')?await currentUser(request,env):null;
      try{return json(await publicSiteRequest({path:path.slice(5),method,
        userId:reader?.id||null,user:reader,
        input:method==='GET'?Object.fromEntries(new URL(request.url).searchParams):await body(request),
        store:await d1AdminStore(env.DB),clientKey:await digest(env.SESSION_SECRET+'|usage|'+(request.headers.get('cf-connecting-ip')||'local'))}),200,{'cache-control':'no-store'});}
      catch(error){if(!error.status)reportFailure('backend_failure',context.requestId);return json({error:error.status?error.message:'Site controls are unavailable.'},error.status||503);}
    }
    if (path === "health" && method === "GET") {
      await env.DB.prepare("SELECT 1").first();
      return json({ ok: true, database: "d1" });
    }

    if (path === "auth/register" && method === "POST") {
      if(!(await (await d1AdminStore(env.DB)).settings()).signupEnabled)return json({error:'New account registration is temporarily closed.'},403);
      const input = await body(request);
      const firstName = cleanName(input.firstName);
      const lastName = cleanName(input.lastName);
      const email = String(input.email || "").trim().toLowerCase();
      const password = String(input.password || "");

      if (!firstName || !lastName || !validEmail(email) || (password.length < 12 || password.length > 128)) {
        return json({ error: "Enter your name, a valid email, and a password between 12 and 128 characters." }, 400);
      }

      await authLimit(await securityStore(env.DB),env.SESSION_SECRET,'register',email,request.headers.get('cf-connecting-ip')||'local');
      const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
      if (exists) return json({ error: "An account with this email already exists." }, 409);

      if(env.REQUIRE_VERIFIED_EMAIL==='true'&&!mailReady(env))return json({error:'Email verification is not configured yet.'},503);
      const salt = base64Url(crypto.getRandomValues(new Uint8Array(16)));
      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      const displayName = `${firstName} ${lastName}`;

      await env.DB.prepare(`
        INSERT INTO users (
          id, first_name, last_name, email, password_hash, password_salt,
          role, status, display_name, theme_color, avatar_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'premium', 'active', ?, '#0a2463', '', ?, ?)
      `).bind(
        id, firstName, lastName, email, await passwordHash(password, salt),
        salt, displayName, now, now
      ).run();

      if(mailReady(env))await identityRequest({path:'request-verification',input:{email},store:await securityStore(env.DB),env,ip:request.headers.get('cf-connecting-ip')||'local',findUser:async()=>({id,email,status:'active'}),defer:context.waitUntil?task=>context.waitUntil(task):undefined});
      if(env.REQUIRE_VERIFIED_EMAIL==='true')return json({verificationRequired:true,message:'Account created. Check your email to verify your account before signing in.'},201);
      const token = await createToken(id, env.SESSION_SECRET, true);
      return json({
        token,
        user: {
          id, firstName, lastName, email, role: "premium", status: "active",
          settings: { displayName, themeColor: "#0a2463", avatar: DEFAULT_PROFILE_ICON, miniGameEnabled: true }
        }
      }, 201, { "set-cookie": sessionCookie(token, true) });
    }

    if (path === "auth/login" && method === "POST") {
      const input = await body(request);
      const email = String(input.email || "").trim().toLowerCase();
      const password = String(input.password || "");
      const remember = Boolean(input.remember);

      await authLimit(await securityStore(env.DB),env.SESSION_SECRET,'login',email,request.headers.get('cf-connecting-ip')||'local');
      const row = await env.DB.prepare(`
        SELECT * FROM users WHERE email = ?
      `).bind(email).first();

      if (!row || !equalValues(await passwordHash(password, row.password_salt), row.password_hash)) {
        return json({ error: "Incorrect email or password." }, 401);
      }
      if(row.status==='suspended')return json({error:SUSPENSION_MESSAGE,code:'ACCOUNT_SUSPENDED'},403,{'cache-control':'no-store','set-cookie':clearSessionCookie()});
      if(row.status!=='active')return json({error:'Incorrect email or password.'},401);
      if(env.REQUIRE_VERIFIED_EMAIL==='true'&&row.role!=='admin'&&!await (await securityStore(env.DB)).get('verified:'+row.id))return json({error:'Verify your email using Account security before signing in.',code:'EMAIL_UNVERIFIED'},403);

      const token = await createToken(row.id, env.SESSION_SECRET, remember,await (await securityStore(env.DB)).version(row.id));
      await ensureAccountPreferences(env.DB);
      const preferences = await env.DB.prepare('SELECT mini_game_enabled FROM account_preferences WHERE user_id = ?').bind(row.id).first();
      row.mini_game_enabled = preferences?.mini_game_enabled;
      return json({ token, user: publicUser(row) }, 200, {
        "set-cookie": sessionCookie(token, remember)
      });
    }

    if (path === "auth/me" && method === "GET") {
      const user=await currentUser(request,env);return json({user},200,user&&request.headers.get('authorization')?{'set-cookie':sessionCookie(request.headers.get('authorization').replace(/^Bearer\s+/i,''),true)}:{});
    }

    if (path === "auth/logout" && method === "POST") {
      const token=(request.headers.get('authorization')||'').replace(/^Bearer\s+/i,'')||cookieValue(request,'SomaSession'),payload=await readToken(token,env.SESSION_SECRET);if(payload)await (await securityStore(env.DB)).revokeToken(await hashKey(token),payload.exp*1000);
      return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
    }

    const user = await currentUser(request, env);
    if (!user) return json({ error: "Please sign in to continue." }, 401);

    if(path==='account/schools'){
      const {schoolStore,schoolRequest,schoolLessons}=await import('../../lib/soma-schools.mjs');
      try{return json(await schoolRequest({store:await schoolStore(env.DB),user,method,input:method==='GET'?{}:await body(request),lessons:schoolLessons(await (await d1AdminStore(env.DB)).content())}));}
      catch(error){return json({error:error.status?error.message:'School workspaces are temporarily unavailable.'},error.status||503);}
    }
    if(path==='account/payment-history'){
      const {paymentHistoryRequest,d1PaymentHistory}=await import('../../lib/payment-history.mjs');
      return json(await paymentHistoryRequest({method,input:method==='POST'?await body(request):{},user,env,store:await d1PaymentHistory(env.DB)}));
    }

    if (path === "assistant/status" && method === "GET") {
      if(!(await (await d1AdminStore(env.DB)).settings()).assistantEnabled)return json({error:'Soma Guide is temporarily turned off by the site administrator.',code:'ASSISTANT_DISABLED'},503);
      return json(assistantStatus(env), 200, { "cache-control": "no-store" });
    }
    if (path === "assistant/chat" && method === "POST") {
      try {
        if(!(await (await d1AdminStore(env.DB)).settings()).assistantEnabled)return json({error:'Soma Guide is temporarily turned off by the site administrator.',code:'ASSISTANT_DISABLED'},503);
        const result = await answerQuestion(await body(request), env, {
          userId: user.id, consumeQuota: id => d1Quota(env.DB, id),
          contentOverrides: await (await d1AdminStore(env.DB)).content()
        });
        return json(result, 200, { "cache-control": "no-store" });
      } catch (error) {
        return json({ error: error.status ? error.message : "Soma Guide is unavailable right now." }, error.status || 503, { "cache-control": "no-store" });
      }
    }

    if(path==='account/logout-all'&&method==='POST'){await (await securityStore(env.DB)).revoke(user.id);if(user.role==='admin')await (await d1AdminStore(env.DB)).revokeUserSessions(user.id);return json({ok:true},200,{'set-cookie':clearSessionCookie()});}

    if (path === "account/avatar" && method === "POST") {
  if (!env.AVATARS || !env.ASSET_BASE) {
    return json({ error: "Image storage is not configured yet." }, 503);
  }

  const form = await request.formData();
  const file = form.get("avatar");
  const allowed = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp"
  };

  if (!file || typeof file === "string" || !allowed[file.type]) {
    return json({ error: "Choose a PNG, JPEG, GIF, or WebP image." }, 400);
  }

  if (file.size > 2_000_000) {
    return json({ error: "Profile images must be 2 MB or smaller." }, 400);
  }

  const key = `avatars/${user.id}/${crypto.randomUUID()}.${allowed[file.type]}`;
  await env.AVATARS.put(key, await file.arrayBuffer(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: "public, max-age=31536000, immutable"
    }
  });

  const base = `${env.ASSET_BASE.replace(/\/$/, "")}/`;
  const avatar = `${base}${key}`;
  const oldAvatar = user.settings.avatar || "";

  await env.DB.prepare(`
    UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?
  `).bind(avatar, new Date().toISOString(), user.id).run();

  if (oldAvatar.startsWith(base)) {
    await env.AVATARS.delete(oldAvatar.slice(base.length));
  }

  return json({ user: await currentUser(request, env) });
}

    if(path==='account/bookmarks'){
      const {bookmarkRequest}=await import('../../lib/soma-bookmarks.mjs');
      return json(await bookmarkRequest({db:env.DB,userId:user.id,method,input:method==='GET'?{}:await body(request)}));
    }

    if (path === "account/settings" && method === "PATCH") {
      const input = await body(request);
      const settings = input.settings || input;
      const updates = [];
      const values = [];

      if (typeof settings.displayName === "string" && cleanName(settings.displayName)) {
        updates.push("display_name = ?");
        values.push(cleanName(settings.displayName));
      }

      if (/^#[0-9a-f]{6}$/i.test(String(settings.themeColor || ""))) {
        updates.push("theme_color = ?");
        values.push(settings.themeColor);
      }

      const avatar = String(settings.avatar || "").trim();
     if (!avatar || /^https?:\/\//i.test(avatar)) {
     if ("avatar" in settings) {
    updates.push("avatar_url = ?");
    values.push(avatar);
      }
    }

      const hasGameSetting = typeof settings.miniGameEnabled === 'boolean';
      if (!updates.length && !hasGameSetting) return json({ error: "No valid settings were supplied." }, 400);
      const statements = [];
      if (updates.length) {
        values.push(new Date().toISOString(), user.id);
        statements.push(env.DB.prepare(`UPDATE users SET ${updates.join(', ')}, updated_at = ? WHERE id = ?`).bind(...values));
      }
      if (hasGameSetting) statements.push(env.DB.prepare(`
        INSERT INTO account_preferences (user_id, mini_game_enabled) VALUES (?, ?)
        ON CONFLICT(user_id) DO UPDATE SET mini_game_enabled = excluded.mini_game_enabled
      `).bind(user.id, settings.miniGameEnabled ? 1 : 0));
      await env.DB.batch(statements);

      return json({ user: await currentUser(request, env) });
    }

    if (path === "account/password" && method === "PATCH") {
      const input = await body(request);
      const currentPassword = String(input.currentPassword || "");
      const newPassword = String(input.newPassword || "");

      if (!currentPassword || (newPassword.length < 12 || newPassword.length > 128)) {
        return json({ error: "Enter your current password and a new password between 12 and 128 characters." }, 400);
      }

      const row = await env.DB.prepare(`
        SELECT password_hash, password_salt FROM users WHERE id = ? AND status = 'active'
      `).bind(user.id).first();

      if (!row || !equalValues(await passwordHash(currentPassword, row.password_salt), row.password_hash)) {
        return json({ error: "Your current password is incorrect." }, 401);
      }

      if (equalValues(await passwordHash(newPassword, row.password_salt), row.password_hash)) {
        return json({ error: "Choose a new password that differs from your current password." }, 400);
      }

      const salt = base64Url(crypto.getRandomValues(new Uint8Array(16)));
      await env.DB.prepare(`
        UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?
      `).bind(
        await passwordHash(newPassword, salt),
        salt,
        new Date().toISOString(),
        user.id
      ).run();

      await (await securityStore(env.DB)).revoke(user.id);
      if(user.role==='admin'){const store=await d1AdminStore(env.DB);await store.revokeUserSessions(user.id);await store.audit(user.id,'admin_password_changed',user.id,{});}

      return json({ ok: true },200,{'set-cookie':clearSessionCookie()});
    }

    if (path === "account/deactivate" && method === "POST") {
      if(user.role==='admin')return json({error:'Transfer administrator access before deactivating this account.'},409);
      await env.DB.prepare(`
        UPDATE users SET status = 'inactive', updated_at = ? WHERE id = ?
      `).bind(new Date().toISOString(), user.id).run();

      return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
    }

    if (path === "account" && method === "DELETE") {
      if(user.role==='admin')return json({error:'Transfer administrator access before deleting this account.'},409);
      const input = await body(request);
      const password = String(input.password || "");
      const confirmation = String(input.confirmation || "").trim().toUpperCase();

      if (confirmation !== "DELETE") {
        return json({ error: "Type DELETE to confirm permanent account deletion." }, 400);
      }

      const row = await env.DB.prepare(`
        SELECT password_hash, password_salt, avatar_url FROM users WHERE id = ? AND status = 'active'
      `).bind(user.id).first();

      if (!row || !equalValues(await passwordHash(password, row.password_salt), row.password_hash)) {
        return json({ error: "Your password is incorrect." }, 401);
      }

      const avatarBase = env.ASSET_BASE ? `${env.ASSET_BASE.replace(/\/$/, "")}/` : "";
      if (env.AVATARS && avatarBase && row.avatar_url && row.avatar_url.startsWith(avatarBase)) {
        await env.AVATARS.delete(row.avatar_url.slice(avatarBase.length));
      }

      await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id).run();
      return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
    }

    return json({ error: "API route not found." }, 404);
  } catch (error) {
    if(!error.status)reportFailure('backend_failure',context.requestId);
    return json({ error: error.status?error.message:"The account service is temporarily unavailable." }, error.status||500);
  }
}

export async function onRequest(context){
 configureMonitoring(context.env,context.waitUntil?.bind(context));
 const requestId=crypto.randomUUID();
 if(new URL(context.request.url).pathname==='/api/site/diagnostics')return diagnosticResponse(context.request);
 try{const response=await handleRequest({...context,requestId,...(context.waitUntil?{waitUntil:context.waitUntil.bind(context)}:{})});responseSignal(new URL(context.request.url).pathname,response.status,requestId);const headers=new Headers(response.headers);headers.set('X-Request-ID',requestId);headers.set('X-Content-Type-Options','nosniff');if(new URL(context.request.url).pathname.startsWith('/api/')&&!/^\/api\/site\/(?:ad-media|module-assets)\//.test(new URL(context.request.url).pathname))headers.set('Cache-Control','no-store');return new Response(response.body,{status:response.status,headers});}
 catch(error){if(error.status===413)reportFailure('security_rejection',requestId,413);if(error.status===413)return json({error:'Request is too large.',requestId},413,{'X-Request-ID':requestId,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});reportFailure('backend_failure',context.requestId);return json({error:'The service is temporarily unavailable.',requestId},500,{'X-Request-ID':requestId,'Cache-Control':'no-store'});}
}
