# Security and release setup

The code for improvements 1–5 is implemented. Production activation requires the steps below. No production emails, backups, restore operations, MFA enrolments or deployments were performed by the implementation tests.

## 1. Before the next push: Cloudflare build settings

Open **Workers & Pages → somawebsite → Settings → Builds & deployments** and set:

| Setting | Value |
|---|---|
| Build command | npm run build |
| Build output directory | dist |
| Root directory | Leave at the repository root |
| Node version | 24 (also recorded in .nvmrc) |

The build runs the dependency audit, syntax checks and tests before producing the public site. The existing wrangler.toml now declares dist as the output. Configure the build command before deploying, otherwise dist may not exist.

Only public HTML, browser assets, selected admin files and Pages header/redirect files enter dist. Functions remain in the root functions directory for Cloudflare to compile as its server-side worker. Server source, environment files, tests, database schemas, scripts, documentation and workflows are not copied as public assets. The builder refuses an output symlink and replaces only the resolved project dist directory.

The old GitHub Pages publishing workflow has been replaced with validation and an artifact build. **Cloudflare Pages remains the hosting system.** Configure GitHub branch protection for main to require the Validate Soma check and pull-request review; Cloudflare's own npm run build is also a deployment gate.

After deploying, check the homepage, a subject, normal login, admin login, uploads and Soma Guide. Check that /server.js, /schema.sql and /lib/soma-security.mjs are not publicly downloadable. Existing accounts remain Premium; visitors remain Free.

## 2. Gmail authorization: your intervention is required

Sender: **elvismukuru23@gmail.com**, configurable as MAIL_FROM. Changing it later requires authorization from the new Gmail mailbox or a Gmail send-as alias authorized by that mailbox; changing the text alone does not authorize sending.

1. Sign into the Google account that will send Soma emails.
2. Create/select a Google Cloud project and enable **Gmail API**.
3. Configure its OAuth consent screen and create an OAuth client. Use Google's documented server-side/offline authorization flow with the narrow **https://www.googleapis.com/auth/gmail.send** scope.
4. Authorize the sender mailbox and obtain its client ID, client secret and offline refresh token. Google's OAuth Playground can help with initial authorization when configured to use **your own OAuth credentials** and an approved redirect URI. Use only Google's official pages.
5. In Cloudflare, add these **secrets** to the production environment, privately:
   - GMAIL_CLIENT_ID
   - GMAIL_CLIENT_SECRET
   - GMAIL_REFRESH_TOKEN
6. Redeploy so the bindings take effect. Do not put these values in Git, chat, screenshots or wrangler.toml.

Safe production variables already prepared in wrangler.toml:

| Variable | Value |
|---|---|
| PUBLIC_SITE_URL | https://www.somaorbit.com |
| MAIL_FROM | elvismukuru23@gmail.com |
| REQUIRE_VERIFIED_EMAIL | false |

The OAuth consent-screen status affects token lifetime and Google's verification requirements. Testing-mode authorizations may expire; follow Google's production guidance before relying on delivery. Sending quotas also apply. This application never needs the Gmail account password.

Once configured, open **Account security** from the admin navigation or the normal account settings. Request a verification email for your own account and complete the link. Test password recovery with a separate test account. These are deliberate user actions; automated tests mock email delivery.

Reset/verification links expire after 30 minutes and can be used once. Only hashed link tokens are stored; link tokens are in URL fragments and the security page removes them from its visible history. Provider failures are logged without returning provider credentials or token bodies. A generic request response does not prove that an email was delivered—check the mailbox and logs when testing.

**Keep REQUIRE_VERIFIED_EMAIL=false until delivery is confirmed.** Verification and recovery can be used while enforcement is off. Setting it to true prevents unverified non-admin accounts from signing in or using authenticated APIs. Existing users are not silently marked verified. Administrators are exempt from the email-verification gate to avoid owner lockout. This gate is independent of the temporary Premium-for-all policy.

Official references:
- https://developers.google.com/workspace/gmail/api/guides/sending
- https://developers.google.com/workspace/gmail/api/auth/web-server
- https://developers.google.com/identity/protocols/oauth2/web-server

## 3. Optional administrator two-factor authentication

After deployment, sign into the normal Soma account that already has the admin role, then open **Account security**. A separate admin dashboard session alone is not a learner-account cookie.

1. Optionally configure a long, random **MFA_ENCRYPTION_KEY** secret before enrolling. This keeps authenticator encryption independent of login-signing key rotation. If omitted, the server's SESSION_SECRET (Cloudflare) or JWT_SECRET (Node) is used.
2. Enter the current account password and choose **Set up authenticator**.
3. Add the displayed setup key manually to an authenticator app as a time-based, six-digit account.
4. Enter its current code and choose **Confirm setup**.
5. Save the eight recovery codes in a private password manager. Each works once and will not be displayed again.
6. Wait for a fresh authenticator code after setup, then sign into the admin dashboard again with the password and that code (or an unused recovery code).

Secrets are encrypted at rest; recovery codes are hashed. Codes cannot be replayed and only a small clock-drift window is accepted. Enrolment/disable operations require a fresh password check, and disabling also requires the second factor. Enrolment and disabling revoke existing admin sessions.

Do not change the MFA encryption key after enrolment without planning a migration or using recovery codes to disable and re-enrol. Keep server secrets recoverable in a separate password manager. The optional factor is enforced on admin login, not ordinary learner login.

If both the authenticator and recovery codes are lost, the site owner must use trusted Cloudflare/D1 access to remove only that administrator's MFA record and revoke their admin sessions. There is no public recovery bypass. Do not delete security tables or promote an account through public registration.

## 4. Sessions and local development

The web client now uses HttpOnly cookies rather than saving new login tokens in localStorage. Existing browser tokens migrate to cookies on successful session sync. Bearer tokens remain supported for existing API clients.

Normal logout invalidates that device token. **Sign out all devices** invalidates all learner tokens and, for administrators, all admin sessions. Password changes/resets also invalidate existing sessions; reset does not disable admin MFA. Suspended/deactivated status remains enforced.

New passwords must have 12–128 characters. Existing passwords still work. Node's new password hashes pre-hash with a versioned, domain-separated SHA-256 input before bcrypt so long/Unicode passwords do not silently collide at bcrypt's byte limit; legacy hashes continue to verify. Cloudflare keeps its existing PBKDF2 scheme.

For local Node development, use HTTP localhost rather than opening HTML as a file. Add private email settings to the ignored .env if needed. Set PUBLIC_SITE_URL=http://localhost:3000 and MAIL_FROM to the authorized sender. Set NODE_ENV=production and an HTTPS PUBLIC_SITE_URL behind a trusted HTTPS proxy for a hosted Node deployment.

ALLOWED_ORIGINS is an optional comma-separated list of exact trusted origins for the local server. No wildcard or arbitrary-origin reflection is used. Leave it unset for same-origin development. Do not expose a development server directly as a production service.

## 5. Staging: configure isolated preview resources

Enable Cloudflare preview deployments for a staging branch. Create a **separate D1 database and R2 bucket**, then add their real bindings under env.preview in wrangler.toml:

- DB: the staging database ID/name, never the production database ID.
- AVATARS: the staging bucket.
- AI: the preview AI binding, if you want AI-mode testing.
- A distinct SESSION_SECRET, MFA_ENCRYPTION_KEY and sandbox-only payment/email credentials.
- PUBLIC_SITE_URL: your stable staging branch URL, not the production URL.

Preview resources are intentionally not invented or copied from production in this patch. Until you create/bind them, a preview can report incomplete server configuration. Keep staging registrations/test mail isolated and restrict access to previews as appropriate. Do not use real payment keys.

Run the normal test/build checks, test the deployed staging site, then merge/promote the tested revision. Preview deployment documentation: https://developers.cloudflare.com/pages/configuration/preview-deployments/

## 6. Encrypted database backups: configure before enabling

The daily GitHub workflow is installed but disabled by default. It exports D1, encrypts the SQL with AES-256-GCM, and uploads only the encrypted file to a private R2 bucket. It does not put SQL in GitHub artifacts or logs.

1. Create a **private backup bucket** with no public domain or r2.dev access. Do not use the public avatar/ad bucket for backups.
2. Create a GitHub environment named **backups**.
3. Add these secrets there:
   - CLOUDFLARE_API_TOKEN: limited to the account/database permissions needed for D1 export.
   - CLOUDFLARE_ACCOUNT_ID
   - R2_BACKUP_ACCESS_KEY_ID and R2_BACKUP_SECRET_ACCESS_KEY: scoped to the private backup bucket.
   - R2_ENDPOINT: your account's S3-compatible R2 endpoint.
   - BACKUP_ENCRYPTION_KEY: a private 32-byte random key encoded as base64.
4. Add repository variable SOMA_BACKUP_BUCKET with the private bucket name.
5. Save an independent copy of the encryption key in your password manager. Losing it makes encrypted exports unrecoverable.
6. Set repository variable **SOMA_BACKUPS_ENABLED=true**.
7. Run **Encrypted D1 backup** manually once and inspect the private bucket.

The schedule is 00:15 UTC (03:15 Kampala); GitHub schedules are best-effort. Configure an appropriate retention/lifecycle rule on the private backup bucket and monitor backup job failures. The encryption helper loads an export into memory; plan a streaming/managed workflow before databases approach runner memory limits.

To verify a restore, download an encrypted export privately, then run locally with BACKUP_ENCRYPTION_KEY in your environment:

~~~powershell
node scripts/backup-crypto.cjs decrypt backups/export.sql.enc backups/restore-test.sql
npx wrangler@4.171.1 d1 execute YOUR_RESTORE_TEST_DATABASE --remote --file backups/restore-test.sql
~~~

**Use a newly created, isolated restore-test database, never production, for this rehearsal.** Confirm users/roles, lessons, settings, ad records, and security records are restored. Restoring a real export was not performed without your credentials. D1 import/export has database/statement limits; a successful export alone does not establish that your production data can be restored.

D1 exports do **not** back up R2 avatar/ad files, MongoDB or environment secrets. Retain original media assets and establish a separate R2 object-copy/versioning plan and MongoDB backups if you use the local backend. Keep these resources and configuration recoverable separately.

Official D1 instructions: https://developers.cloudflare.com/d1/best-practices/import-export-data/

## 7. Monitoring and incident response

The admin Overview now includes manual service-health checks. Failed API responses include X-Request-ID; UI error messages include that reference where available. Match it to Functions logs. Health checks verify database connectivity and site configuration, not actual AI inference, successful email delivery or a completed payment.

To activate the 15-minute GitHub uptime workflow:

1. Set repository variable SOMA_SITE_URL=https://www.somaorbit.com.
2. Set SOMA_MONITOR_ENABLED=true.
3. Run **Soma uptime checks** manually.
4. Configure your GitHub Actions failure notifications. No separate email/SMS alert service is configured by this patch; without notifications enabled, failures remain in Actions.

The checker fails on an unavailable health/configuration endpoint or unexpected HTML/JSON and prints only safe endpoint/status/reference information. Scheduled checks may be delayed and do not replace full production observability.

For an outage: check Cloudflare deployment status, the health/configuration endpoints and service panel; reproduce with Functions log streaming open; use the request reference to identify the exception. Do not share credentials, reset tokens, setup keys, recovery codes or plaintext exports.

## 8. Rollback and recovery

Keep the last tested commit/deployment available. Test a rollback in staging before depending on it. A Cloudflare rollback replaces both assets and Functions; use a compatible deployment that still enforces session versions and MFA. Rolling back to older authentication code can bypass revocation/MFA protections.

If a production database restore is necessary, first rehearse on an isolated database and plan for account/password changes made since the backup. Invalidate learner/admin sessions afterwards, coordinate signing-key rotation with the separate MFA encryption key, and verify suspended/admin states before reopening access. Do not run destructive imports against production as a diagnostic step.

Current checks: npm run check; npm test; npm audit --omit=dev; npm run build:public. npm run build combines the release gate and public build. All remote activation/restore/notification steps above require your intervention.


## Google reviewer response preparation (10 December 2026)

The automated action-needed email supplies a general checklist; it does not identify every item as failed. Do not state that every requirement is met before reviewing applicable items. Privacy disclosures now describe the operator-only Gmail sending integration, its inputs, recipients/providers, protections, retention and revocation. Publish this revision before referencing it to reviewers.

### Owner actions

1. Confirm Google Cloud Data Access and the demonstrated OAuth request both contain only gmail.send. Keep the project In production while review continues.
2. Check the existing demo includes the fully expanded English permission screen, the requested Soma account email, recipient delivery and the same email in the sender's Sent folder. Add missing footage and replace the submission video URL. Keep the video unlisted or public and accessible without signing in; never show passwords, codes, credentials or account links.
3. If review requires a login, create a dedicated ordinary test account through normal registration. Share its credentials only in the official Google verification channel. Do not share a personal/admin account, sender-mailbox credentials, OAuth client secret or refresh token. Confirm the test account is active and payment is not required for review. Do not provide or promise access to the operator mailbox.
4. Reviewer path: open https://www.somaorbit.com/security. Request a recovery email using a review account whose receiving inbox the reviewer controls, or ask the reviewer which test approach they require. Open the email link, set a new password, then sign in at https://www.somaorbit.com/signinup. Verification is available on the same security page for eligible active accounts. An existing verification/reset link is not a reusable test credential.
5. The Gmail connection is operator-configured, not a public Connect Gmail feature. The demo uses OAuth Playground for that initial setup; explain this plainly. If Google needs a different authorization demonstration, ask what they require. Do not add broader permissions to satisfy a generic checklist.
6. Review the reply below, fill in the real accessible video link and any appropriate test-account instructions, and reply in the original verification email thread. Do not assert successful updates that have not been deployed.

### Suggested reply after the above checks

Hello Google OAuth Verification Team,

Soma is a public educational website at https://www.somaorbit.com. Its Gmail integration is operated solely by the site owner to send account-verification and password-reset messages. Learners do not connect Google accounts or authorize Gmail access.

The only requested scope is https://www.googleapis.com/auth/gmail.send. The backend calls Gmail users.messages.send for these account emails and does not read, list or delete mailbox messages. OAuth Playground is used by the operator for initial authorization; there is no public learner-facing Gmail connection workflow.

The privacy disclosures are available at https://www.somaorbit.com/privacy#google-data and describe access, use, transfer, protection, retention, deletion and Limited Use. Reviewer entry point: https://www.somaorbit.com/security.

Demo video: [INSERT THE ACTUAL REVIEWABLE VIDEO URL].
[Describe the checks and changes actually completed, including sender Sent-folder footage if present. Add dedicated test-account/access instructions only if needed and safe for this channel.]

Please clarify whether this operator-only sender-mailbox integration qualifies for an exemption, or identify any additional applicable evidence needed to continue review. No learner Gmail authorization is involved.

Kind regards,
Elvis Mukuru

This reply is a draft, not a sent message or a claim of Google approval. The checklist's restricted-scope/CASA and Data Portability sections do not describe Soma's declared send-only scope. Do not claim a certification or assessment that has not occurred.
