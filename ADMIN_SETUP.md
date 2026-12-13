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
- **Lessons & models:** edit plain-text study notes and titles, replace the lesson's model with a GLB/GLTF URL or Sketchfab embed, set a preview image, hide a lesson, add a new lesson, or restore its project version. Blank model fields keep the original project model. Existing quizzes are not automatically rewritten, so review them when changing notes. Upload large model files through the existing repository/asset workflow and paste their URL.
- **Site controls:** enable/disable registration, Soma Guide, Puzzle Pairs and usage collection; publish a short announcement. Registration and assistant restrictions are enforced on the backend. Public pages load visibility, announcement and lesson changes on their next navigation or refresh. Global game visibility combines with each learner's own preference.
- **Ads & performance:** upload image/video creatives as paused drafts, select pages, set destination links and schedules, activate/pause/archive ads, control the global interval and image duration, and review 30-day views, clicks, CTR and completions with daily/page breakdowns.
- **Announcements:** publish an in-app message to everyone (including guests) or up to 100 selected active accounts. Search recipients by name/email, add a title and message, optionally set an expiry in your local time, then confirm Publish. The navbar bell shows the latest 50 active announcements on all public pages. Signed-in users see their targeted messages; guests see public broadcasts only. Read status saves per account across devices, or in the guest browser. Open pages refresh within a minute while visible. Archive withdraws an announcement; expired messages also disappear. The history shows the latest 50 messages. No email, SMS, push notifications or offline delivery is sent.
- **Activity log:** the latest 100 administrator sign-ins, account access changes, settings updates and lesson changes. No passwords, payment secrets or chat text are logged.

Published content overrides are served as plain text and supported model URLs; they do not execute administrator-supplied HTML. The chatbot searches current saved notes and omits hidden lessons in its direct lesson results. Restoring a project lesson removes the saved override. Restoring a dashboard-created lesson removes it. Visibility controls are presentation controls: the baseline static HTML remains publicly accessible in the repository and must not contain confidential material.

## Usage and security details

Usage collection stores daily UTC totals for page views, custom 3D viewer launches, game opens, guide opens and submitted guide questions. It does not store visitor IDs, IP addresses, question text or a personal browsing timeline. Counts are events rather than unique people and can include repeat visits or bots. Cross-origin Sketchfab interactions cannot be counted directly. Reporting has a per-process request cap to reduce accidental flooding; do not use these counters for billing or formal auditing.

Admin sessions are random one-hour bearer tokens, held in the tab's session storage; only their SHA-256 hashes are saved in the database. They are separate from learner tokens and are revoked on dashboard logout. Sign-in attempts are limited persistently per email to eight per fifteen-minute window. Use HTTPS in production. Database backups remain part of the hosting workflow; this dashboard does not replace them.

The D1 backend saves administrative changes and their audit entries in the same batch. MongoDB stores the update and subsequent audit entry separately. No payment refunds, live billing administration, arbitrary file execution or remote Git publishing is performed by this dashboard.

Run `npm run test:admin` for API authorization, sessions, access controls, content validation and reporting checks. Run `npm run check` and the existing assistant/game tests before deployment.

Announcement storage (`site_announcements` and `announcement_reads`) is created automatically by the backend after deployment; no manual D1 migration or new environment variables are required. Publish and archive actions are included in the activity log. Targeted messages and recipient lists are never included in public site configuration.

## Ad management

After deployment, open **Ads & performance**. The original three Biology creatives are already listed and keep their current placement until edited or archived. Upload a creative, review its preview, set its title, description, destination and pages, then enable **Active** and save. Uploading alone never starts delivery. Scheduling uses your local time in the form and UTC in storage/reports. The global switch stops all ads; pausing stops one creative. Open visible pages refresh delivery within a minute. Ads also close when the page is hidden, an eligible user upgrades, or delivery is withdrawn. Learners can close ads with the close button or Escape.

Cloudflare uploads reuse the existing **AVATARS** R2 binding in `wrangler.toml`, storing files under a separate `ads/` prefix. No new key or public bucket is required. If upload reports that storage is unavailable, check the deployed environment has the `AVATARS` binding to your existing R2 bucket and redeploy. Media is served through `/api/site/ad-media/…`, including HTTP byte ranges for video seeking. Locally, the same dashboard saves media in the MongoDB `ad_media` collection; it does not write files into the checkout. Accepted formats are JPEG, PNG, GIF, WebP, MP4 and WebM (maximum **10 MiB** per file); both the declared type and file signature are checked. For larger videos, compress before uploading. Archiving retains the creative file and historical statistics, and the dashboard lists up to 200 unarchived creatives at a time.

**Temporary account policy:** all registered learners receive Premium while paid signup is being configured. Only signed-out visitors are Free and see ads. Existing non-admin accounts are upgraded automatically when the backend initializes; administrator roles and suspended/deactivated status are preserved. The Accounts table displays Premium, and the API rejects Free downgrades during this policy. Mock payments still do not prove a real payment or activate a paid subscription. Before enforcing paid signup, replace this temporary policy with verified payment entitlements and a server-side registration gate.

**Measurement:** a view is recorded after an image is visible for one second, or after a video has visibly played for at least a second. A completion is recorded only at the end of the image display or video, following a counted view. Destination clicks are counted only after a counted view. Each event is deduplicated per ad display; short-lived hashed receipts expire after 30 days. Aggregate counters store creative, page, UTC day and event, without account IDs or chat data. These ad counters are separate from the Site controls page/feature analytics switch. Counts are approximate, not unique visitors, revenue, or billing-grade third-party ad-network metrics: blockers, closed pages, failed requests and abuse can affect them. Limits reduce repeated event flooding; they do not establish fraud detection. MongoDB event receipts and counters are separate writes, so a database outage can undercount an event.

Run `npm run test:admin` for dashboard, authorization, upload/media, plan eligibility and ad statistics checks, plus `npm run check` before deploying. Ad tables/collections initialize automatically; no manual schema migration is needed. No production creative is uploaded or activated by the automated tests.

## Saving dashboard changes

Save buttons show **Saving…** while the request runs. A small dismissible confirmation appears after the server accepts the change; rejected saves show an error and keep your edits. A successful save followed by a failed refresh is reported separately, so you can refresh without re-submitting the change. Unsaved edits are marked beneath the form. Switching sections, selecting another lesson/ad, refreshing, signing out or leaving the page prompts before discarding edits; these are editing safeguards, not automatic draft backups. Forms are temporarily disabled during requests to prevent duplicate submissions.

Ad previews do not create performance events. Test actual public delivery in a signed-out/private window with the tab visible and the chatbot/game closed, after the configured interval. Dashboard videos pause when switching creatives or leaving Ads & performance.

Suspended learners who submit the correct sign-in credentials see a fading “Account Suspended” notice with the administrator contact email. They receive no login token. Wrong credentials and inactive accounts keep the usual sign-in error; restoring access removes the suspension notice on the next sign-in.

## Diagnosing backend availability

The `/api/health` endpoint checks the D1 connection, not every optional dashboard feature. Feature tables initialize on first use; ad reporting/announcement setup does not run during administrator authentication or Soma Guide status checks. Existing tables/indexes are detected before issuing schema writes. Initialization failures identify the feature and table/index in Functions logs; credentials and raw exception details are not returned to the browser.

For production failures, open the current production deployment in Cloudflare **Workers & Pages → somawebsite → View details → Functions** and click **Begin log stream**. Keep the stream open while reproducing the request in another tab. Expand the request to see its console errors. Administrator failures log `Soma administrator failure`; site configuration failures log `Soma site controls failure`; other API failures log `Soma API error`. Copy the exception message without passwords, tokens or secret keys. A successful health check alongside a failing configuration request indicates the need to inspect feature setup, schema compatibility or database limits rather than simply retrying the connection.

For the new public-only build, cookie/session protection, optional administrator MFA, account email flows, staging, encrypted backups and monitoring, follow [SECURITY_SETUP.md](SECURITY_SETUP.md) before deploying this release. Administrators can open Account security from the dashboard navigation to enrol an authenticator after signing into their normal Soma account.

## Public beta feedback
Public pages include a dismissible beta notice, a replayable five-step welcome tour and a Feedback button. Visitors and signed-in learners can send a category, message, page name and optional contact email. The API limits submissions to five per network identifier per hour; contact details are not required. Reports appear only in Admin → Feedback, latest 100 first. Set reports to New, Reviewed or Resolved; changes show the shared save confirmation. D1 creates its separate site_feedback table on first use; Mongo uses the site_feedback collection. No email notification is sent. Review stored reports regularly and remove personal information through trusted database administration when a deletion request requires it.

## Delete a learner account
In Accounts, choose Delete account and type the exact account email. Deletion is permanent and invalidates access; administrator accounts cannot be deleted through this control. The audit retains an account-deleted event with the account ID. Feedback, aggregate statistics, historical announcements and backup copies are not automatically purged by deleting an account. Review separate privacy-deletion requests for those records.

## Ad troubleshooting
Ad delivery supports both Cloudflare clean paths (such as /3dcomp) and .html paths. Admin → Ads & performance shows delivery state, R2 binding availability and reporting warnings. A reporting-table error no longer blocks creative editing; resolve its underlying database error using Functions logs rather than deleting historical tables. Previews report loading or failure and provide an Open media link. Images require valid supported bytes; videos also need a browser-supported codec. Missing browser MIME types are inferred from validated bytes. Uploads begin paused: choose target pages, activate and save, and ensure global delivery is enabled. Test live delivery in a signed-out/private window, since all registered accounts remain ad-free. Reporting is aggregate and may be affected by blockers or interrupted connections.
