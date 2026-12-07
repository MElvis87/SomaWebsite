# Soma administrator dashboard

The separate sign-in page is `/admin/login.html`; the dashboard is `/admin/index.html`. It uses an existing Soma account password and a dedicated administrator session. Public registration always creates a learner account, even if someone sends a role field.

## First administrator on Cloudflare Pages / D1

1. Push and deploy the project changes, including the `functions/`, `lib/`, `assets/` and `admin/` files. Keep the existing D1 binding `DB` and `SESSION_SECRET` configured.
2. Register the intended owner email through the normal Soma account page if the account does not exist yet.
3. In Cloudflare, open the project's D1 database and its SQL console. Generate the exact promotion SQL with:

   ```sh
   node scripts/admin-role.cjs promote owner@example.com --cloudflare
   ```

4. Run the printed `UPDATE` and `SELECT` statements against the production D1 database. Confirm the email is correct, `role` is `admin`, and `status` is `active`. An update matching no row means the account must first be registered, or the email is different.
5. Open `/admin/login.html` and use that account's existing password. There is no default administrator password and no public administrator registration endpoint.

The dashboard tables are created automatically on first use. No destructive migration or change to existing learner passwords is needed. The email is not hardcoded in the dashboard, so administrator ownership can change later.

## Local Node / MongoDB setup

With the usual `.env` account database settings configured and the owner account registered:

```sh
node scripts/admin-role.cjs promote owner@example.com
npm start
```

Open `http://localhost:3000/admin/login.html`. The provisioning script connects to the same `MONGODB_URI` and `MONGODB_DB` as the server. It does not create or print passwords. Production D1 and local MongoDB are different account databases; promotion must target the one you are using.

## Changing the administrator later

Promote the replacement account, sign in successfully with it, then remove the old account's administrator role:

```sh
node scripts/admin-role.cjs demote old-owner@example.com --cloudflare
# Omit --cloudflare when using the local MongoDB backend.
```

Run the printed SQL in D1 when using `--cloudflare`. Both provisioning paths refuse to demote the last active administrator. The dashboard does not permit suspending administrator accounts or promoting other users. Normal account deletion/deactivation is blocked for administrators until their admin role has been transferred. Every admin API request checks the current database role and active status, so demotion invalidates access immediately.

## Dashboard controls

- **Overview:** account totals, thirty-day page/feature counts, registration counts and persistent Cloudflare AI request counts where available. Events begin after deployment; historical visits are not reconstructed. Local AI limits are held in memory and do not provide a persistent AI report.
- **Accounts:** search by name/email, paginate, suspend authenticated access, and restore it. Administrator accounts are protected. Public lessons remain readable without an account; suspension does not make the public site private.
- **Lessons & models:** edit plain-text study notes and titles, replace the lesson's model with a GLB/GLTF URL or Sketchfab embed, set a preview image, hide a lesson, add a new lesson, or restore its project version. Blank model fields keep the original project model. Existing quizzes are not automatically rewritten, so review them when changing notes. Upload large model files through the existing repository/asset workflow and paste their URL. Biology updates also apply to its alternate page.
- **Site controls:** enable/disable registration, Soma Guide, Puzzle Pairs and usage collection; publish a short announcement. Registration and assistant restrictions are enforced on the backend. Public pages load visibility, announcement and lesson changes on their next navigation or refresh. Global game visibility combines with each learner's own preference.
- **Activity log:** the latest 100 administrator sign-ins, account access changes, settings updates and lesson changes. No passwords, payment secrets or chat text are logged.

Published content overrides are served as plain text and supported model URLs; they do not execute administrator-supplied HTML. The chatbot searches current saved notes and omits hidden lessons in its direct lesson results. Restoring a project lesson removes the saved override. Restoring a dashboard-created lesson removes it. Visibility controls are presentation controls: the baseline static HTML remains publicly accessible in the repository and must not contain confidential material.

## Usage and security details

Usage collection stores daily UTC totals for page views, custom 3D viewer launches, game opens, guide opens and submitted guide questions. It does not store visitor IDs, IP addresses, question text or a personal browsing timeline. Counts are events rather than unique people and can include repeat visits or bots. Cross-origin Sketchfab interactions cannot be counted directly. Reporting has a per-process request cap to reduce accidental flooding; do not use these counters for billing or formal auditing.

Admin sessions are random one-hour bearer tokens, held in the tab's session storage; only their SHA-256 hashes are saved in the database. They are separate from learner tokens and are revoked on dashboard logout. Sign-in attempts are limited persistently per email to eight per fifteen-minute window. Use HTTPS in production. Database backups remain part of the hosting workflow; this dashboard does not replace them.

The D1 backend saves administrative changes and their audit entries in the same batch. MongoDB stores the update and subsequent audit entry separately. No payment refunds, live billing administration, arbitrary file execution or remote Git publishing is performed by this dashboard.

Run `npm run test:admin` for API authorization, sessions, access controls, content validation and reporting checks. Run `npm run check` and the existing assistant/game tests before deployment.
