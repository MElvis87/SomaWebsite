# Soma 3D Education — Project and Chatbot Guide

## Administrator dashboard

The separate `/admin/login.html` and `/admin/index.html` pages manage account access, aggregate usage reports, lesson/model overrides, site feature switches and audit history. See [ADMIN_SETUP.md](ADMIN_SETUP.md) for first-owner provisioning, changing the owner later, the MongoDB/Cloudflare deployment paths and feature boundaries. Admin privileges come from database roles, never a public sign-up field; the dashboard uses dedicated, revocable one-hour sessions. The public runtime `assets/js/soma-site.js` reads only public flags and published lesson overrides. Run `npm run test:admin` before deployment.

## Puzzle Pairs mini game

All ten pages load `assets/js/soma-mini-game.js` and `assets/css/soma-mini-game.css`. The controller launcher opens a 4 × 4 concept-matching game with six subject decks and a mixed deck (48 pairs in total). The board is created only when first opened. No game data is sent to a service, and no continuous animation or timer runs in the background. Rounds reset on page navigation. Arrow keys navigate tiles; Enter/Space flips a tile; Escape closes the panel. Opening the guide closes the game and vice versa.

Signed-in users can change **Show mini game** in Account settings and save. `settings.miniGameEnabled` defaults to true, accepts only booleans, and is stored in MongoDB account settings or the D1 `account_preferences` table. Existing D1 deployments create the preferences table automatically on the first authenticated request; no manual migration is needed. D1 foreign keys remove preferences when the associated account is deleted. Visibility is restored on sign-in and on the standalone payment page. Guest visibility defaults to on. Run `npm run test:game` to verify the game, UI behavior and account persistence.

For extended subject lessons, practice quizzes, future model assignments and custom-viewer thumbnails, see [CURRICULUM_GUIDE.md](CURRICULUM_GUIDE.md). Edit their source in `content/` and run `npm run build:curriculum` to update the pages and guide index together.

## Custom Soma Guide assistant

**Soma Guide replaces Ragmy** on both Biology pages and is included across all ten pages. It is available only to signed-in users. The custom panel follows the site's light/dark appearance and the account's accent color, supports keyboard opening/closing, shows relevant lesson links, and clears its in-memory conversation on sign-out or New chat. It does not store chat transcripts in local storage or the database.

The assistant has two explicit modes:

- **AI:** Cloudflare Workers AI generates a short reply using relevant excerpts from Soma's public content. The fixed model is `@cf/google/gemma-4-26b-a4b-it`. A model cannot change user settings, access account/payment records or run tools.
- **Quick guide:** If the AI binding is not configured, a matching site-guide excerpt and useful page links are returned without calling a model. This is not presented as an AI-generated reply. Unsupported questions get an honest navigation suggestion.

### Enable hosted AI on Cloudflare Pages

1. Push the changes and let Cloudflare Pages deploy. `wrangler.toml` declares the **Workers AI** binding named **`AI`** for the default and production environments.
2. In **Cloudflare → Workers & Pages → your Pages project → Settings → Bindings**, confirm that a Workers AI binding named `AI` is present for Production. If it is missing, add **Workers AI**, use `AI` as its variable name and redeploy. Enable Workers AI/accept provider terms in your account if Cloudflare prompts you. No OpenAI key or browser API key is required.
3. Keep the existing `DB` and `SESSION_SECRET` bindings: the guide uses the existing sign-in session. The D1 usage-counter table is created automatically on the first AI question; `schema.sql` also includes its definition for fresh databases.
4. Sign in on Soma and open the bottom-right **Soma Guide** button. Its header should say **AI**. **Quick guide** means the deployed environment has no AI binding. Reload after changing bindings.
5. To diagnose configuration while signed in, visit `/api/assistant/status`. Expected AI configuration is `"mode":"ai"`. A signed-out visitor receives HTTP 401. This endpoint never returns credentials.

See Cloudflare's [Pages Workers AI binding instructions](https://developers.cloudflare.com/pages/functions/bindings/#workers-ai) and [model documentation](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/). No live AI request is needed during installation or the automated tests.

### Free allocation and request limits

Cloudflare currently includes **10,000 neurons per day** on Workers Free, shared across the account. Requests stop at the provider's free-plan limit; usage above the allocation requires a paid plan. Some other Cloudflare models require paid billing, so the integration deliberately uses one fixed, low-cost model. Check the [current pricing and free allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/) before changing providers, plans or model IDs.

Soma applies conservative additional limits: **10 AI questions per user per UTC day**, **50 site-wide per UTC day**, and **5 seconds between a user's questions**. Input is limited to 800 characters; only six recent messages, three short source excerpts and a maximum 500 generated tokens are allowed per request. Limits are reserved before inference, so failed AI requests may still count. Simultaneous rejected requests can also consume a counter slot; these are conservative caps, not guaranteed allowances. D1 conditional upserts enforce the hosted caps across concurrent isolates. Counters older than seven days are removed; no question/reply text is written to D1.

These controls reduce consumption but do not guarantee that an account already on a paid plan cannot incur charges: other applications and account-wide usage also count. Keep the Cloudflare account on the free plan if a hard provider-enforced free limit is required, and monitor its Workers AI usage. Local or remote development inference also consumes the provider's allocation.

### Local Express development

Local sign-in still needs the existing MongoDB/JWT configuration. Quick guide works without AI credentials. For actual local AI replies, add `CLOUDFLARE_ACCOUNT_ID` and a `CLOUDFLARE_AI_API_TOKEN` with Workers AI permissions to the existing `.env`; `.env.assistant.example` contains placeholders. Restart `npm start`. Tokens stay on the server. The local server uses in-memory usage counters that reset on restart; hosted Pages uses persistent D1 counters.

### Updating the knowledge and checking changes

Run **`npm run build:assistant`** after editing lessons or public study-note data, and commit the generated `lib/soma-knowledge.mjs`. For automatic rebuilds on deployment, set the Cloudflare Pages build command to `npm run build:assistant`, with the existing root output directory. The builder reads only allowlisted public subject HTML and `assets/js/soma-topic-notes.js`, plus maintained navigation/account/payment FAQ entries. It does not read `.env`, database records, backend code or third-party embed content. Update the maintained FAQs in `scripts/build-assistant-knowledge.mjs` when site flows change.

This is retrieval-grounded generation over site content, not training/fine-tuning a new model. It uses 102 indexed entries initially. Generated source links come from the index and are checked against allowlisted site pages in the client. Model output is rendered as plain text, never HTML. Source links can open the matching accordion topic.

Run `npm run check` and `npm run test:assistant`. Tests use mocked AI replies; they cover sign-in protection, bounded prompts/history, source links, safe rendering, account accent colors, keyboard controls, sign-out, discarded late replies, errors and quota limits. They do not validate the live provider or account billing.

### Privacy and limits of the assistant

In AI mode, the user's question, up to six recent conversation messages, the current page name and relevant public site excerpts are sent to Cloudflare. The interface discloses this before a question is sent. Account IDs are used only for local/server quota counters; profiles, avatars, emails, passwords, payment records and server credentials are not automatically sent to the model. Users should not include sensitive information in messages. The service rejects recognizable secret-key patterns, but this is not a comprehensive personal-data filter.

AI replies can still be wrong. The assistant cannot verify a live payment, certify an answer, contact support, change an account, or grant Premium. Relevant links are supplied separately from its reply. Questions without matching site evidence do not trigger AI inference.

## Flutterwave sandbox checkout

The homepage Premium star, pricing button and lower Premium call to action link to `payment.html`. The page reflects the homepage's **$2.99 USD/month** plan and benefits. This integration uses **Flutterwave v3 hosted Checkout**. It accepts **test secret keys only** and makes a single mock payment for one month; it does not create a recurring subscription or change account access.

### Flutterwave account setup

1. Create/sign in to your [Flutterwave dashboard](https://app.flutterwave.com/) and switch to **Test mode**.
2. In the dashboard's API settings, obtain your **v3 test secret key**, starting with `FLWSECK_TEST-`. This integration uses hosted Checkout, so no public key or encryption key is needed. Do not use v4 OAuth client credentials.
3. Keep the key on the server. Never paste it into HTML, browser JavaScript, chat, or a committed file.

### Run locally with Node

Use Node 20 or later. Add the following to the existing root `.env` (a placeholder-only template is provided in `.env.payments.example`):

```dotenv
FLW_SECRET_KEY=FLWSECK_TEST-your-test-secret-key
APP_BASE_URL=http://localhost:3000
```

Run `npm install` if dependencies are missing, then `npm start`. Open **http://localhost:3000/index.html** and click the star, or open **http://localhost:3000/payment.html**. Use `localhost`, not a file URL or `127.0.0.1`, for Flutterwave checkout. The payment routes do not require MongoDB, but account registration/sign-in still require the existing database and authentication settings. Restart the server after changing `.env`.

### Cloudflare Pages setup

The repository also includes `functions/api/payments/[[path]].js`, backed by the same shared implementation as Node. In your **Cloudflare Pages project → Settings → Variables and Secrets**, add:

- `FLW_SECRET_KEY` as an encrypted **secret**, with your Flutterwave test secret key.
- `APP_BASE_URL` as your exact HTTPS site origin, such as `https://your-project.pages.dev` or your custom domain, with no page path.

Configure the relevant production/preview environment and redeploy for the bindings to take effect. Preview checkout must return to the same origin where you opened the page. Do not put the secret in `wrangler.toml`. For local Pages development, use ignored `.dev.vars` with the same values and the actual `http://localhost:<port>` origin.

### Make a mock payment

Enter your name and email on the payment page, then click **Pay $2.99 · Test payment**. Flutterwave hosts the card form. From its [official test-card list](https://developer.flutterwave.com/docs/testing), a PIN-authentication success card is:

- Card: `5531886652142950`
- Expiry: `09/32`
- CVV: `564`
- PIN: `3310`
- OTP: `12345`

Use only test card details. Check the official list if Flutterwave updates them. Try success, cancellation and failure; the official testing page also describes failure scenarios. Your test transactions appear in the Flutterwave test dashboard. USD card availability depends on your Flutterwave account configuration; if checkout rejects the currency, check your account's USD card collection settings. Do not silently change the checkout currency without updating the homepage price and server plan together.

The checkout request does not set `payment_options`; Flutterwave selects from your dashboard-enabled methods that support the payment currency. Enable dashboard payment options in the **Test** environment. Enabling a method cannot override currency restrictions: Uganda mobile money requires **UGX**. Customers can now select UGX to convert the $2.99 base price before checkout. See [Flutterwave payment methods](https://developer.flutterwave.com/docs/collections-inflow/payment-methods).

### International currencies and conversion

The homepage's base price remains **$2.99 USD/month**. On `payment.html`, customers choose their currency and receive a signed **15-minute quote** before paying. The order total and Pay button show the actual charge currency and amount. Uganda mobile money is eligible only when charging UGX and enabled on the merchant's Flutterwave account.

Conversion uses the free [ExchangeRate-API open-access USD feed](https://www.exchangerate-api.com/docs/free), without an API key. It updates daily and requires the attribution link included on the payment page. Only currency codes and individual price conversions are returned to the client, not the rate feed. Requests share an hourly memory cache and Cloudflare edge cache. During an outage, a cached rate no more than three days old can be used with its original update timestamp displayed. A failed refresh has a one-minute cooldown. Fallback behavior is:

1. Use a valid automatic/cached rate.
2. If none exists, use that currency's optional `FX_MANUAL_RATES` value and label it as a store backup rate.
3. Otherwise block the converted checkout and offer an explicit switch to USD. USD needs no external rate service.

Optional environment settings (local `.env` or Cloudflare Production variables/secrets) are:

```dotenv
# Only include directly charged currencies enabled for your merchant. USD stays available.
FLW_CHECKOUT_CURRENCIES=USD,UGX,KES,EUR,GBP
# EXAMPLES ONLY: set and maintain rates you approve, in currency units per 1 USD.
FX_MANUAL_RATES={"UGX":3800,"EUR":0.92}
```

Do not add these optional values unless you need to limit merchant currencies or configure backup rates. Without a restriction, directly charged currencies are USD, UGX, KES, TZS, RWF, NGN, GHS, ZAR, ZMW, XAF, XOF, EGP, EUR, GBP, CAD and COP. These are candidate currencies from Flutterwave's [accepted card currencies](https://flutterwave.com/tz/support/general/what-are-the-currencies-accepted-on-flutterwave), not a guarantee of availability on every merchant or payment method. Ambiguous or legacy currency codes in that list are deliberately not enabled. Most other currencies can be selected for an estimate, but checkout is explicitly in USD; the customer's card issuer handles conversion at its own rate/fees and must support international payments. Countries, issuers, sanctions and merchant configuration can restrict acceptance; this integration cannot guarantee payment from every currency or country.

Cloudflare can suggest a currency from its request country code, with USD as the default otherwise; the customer's saved selection takes priority. Currency amounts use standard minor-unit rounding (whole shillings for UGX, cents for USD/EUR). The quote locks the amount, currency and rate. The signed order preserves the charged amount/currency so verification never recalculates using a newer rate. Expired or tampered quotes cannot start checkout; a quote cannot be used as a paid-order token. Existing signed USD sandbox orders remain verifiable across deployment.

If the hosted Flutterwave page itself displays `read ECONNRESET` after submitting a test card, a connection was reset during payment processing. This message alone does not identify the failed connection. Start a fresh checkout with an official success test card; if it persists, report the test transaction reference, time and screenshot to Flutterwave support. Do not share secret keys or real card details. The integration can create a hosted link successfully while the provider's subsequent card-processing step fails.

On return, the server verifies the transaction's successful status, ID, signed order reference, amount, currency and customer email. A forged `status=successful` URL cannot confirm a payment. Orders expire after 24 hours; the hosted checkout session lasts 30 minutes. Verification can be retried safely. The page has no card fields and never receives card details. Test receipts follow Flutterwave's test-mode email delivery rules.

### Current scope and validation

- API routes: `GET /api/payments/config`, `POST /api/payments/quote`, `POST /api/payments/checkout`, `POST /api/payments/verify`.
- Shared server logic: `lib/flutterwave.mjs`. Frontend: `payment.html`, `assets/css/soma-payment.css`, `assets/js/soma-payment.js`.
- Run `npm run check` and `npm run test:payments`. Automated tests use mocked gateway responses and never contact Flutterwave.
- No payment ledger, webhook fulfilment, automatic renewal or paid entitlement enforcement is introduced. All registered accounts temporarily receive Premium while payment setup is in progress; visitors are the Free tier. Existing non-admin accounts are upgraded automatically without changing their access status. Mock payments do not establish a paid subscription. Before accepting real payments, implement persisted orders tied to users, idempotent verified fulfilment/webhooks, subscription lifecycle and entitlement enforcement. This sandbox deliberately rejects live keys.

Official references: [Hosted Checkout](https://developer.flutterwave.com/docs/collections-inflow/flutterwave-standard), [API keys](https://developer.flutterwave.com/docs/authentication), [Transaction verification](https://developer.flutterwave.com/docs/transaction-verification), [Test cards](https://developer.flutterwave.com/docs/testing).

## What this project is

Soma 3D Education is a browser-based learning website. Its central experience is a set of subject pages organized into expandable learning modules. Modules can include written study notes and embedded interactive 3D models. The site also has account registration and sign-in, profile settings, and a homepage that links to the subjects.

The project is primarily plain HTML, CSS, and JavaScript. It does not use a front-end framework or a build step. Bootstrap provides the main UI components, and Sketchfab embeds provide many of the 3D models.

## Fast answers for a website chatbot

- **What is Soma?** An educational website for exploring school subjects through organized lessons, study notes, and interactive 3D learning content.
- **Which subjects are available?** Biology, Chemistry, Computer Studies, Culture, Geography, and Physics.
- **Where do I start?** Open `index.html`, select a subject, then open a module on that subject's page.
- **How do I find a topic on a subject page?** Use the page's topic-finder search and move through highlighted matches.
- **Can I create an account?** The sign-in/sign-up page is `signinup.html`. The site includes registration, sign-in, account settings, and account deactivation flows.
- **Where are the actual lesson topics listed?** In the matching `3d*.html` page; the topic list below summarizes them.
- **Are all advertised items complete?** Do not assume that placeholder links or marketing copy represent a working feature. For example, several navigation/footer links use `#` rather than a destination.
- **Is this document a substitute for a lesson?** No. It is a map of the website and its code, not a complete subject textbook.

## Pages and learning content

| Page | Purpose | Learning modules |
|---|---|---|
| `index.html` | Homepage, subject navigation, site benefits, and premium-access entry point. | Links to all six subject pages. |
| `3dbio.html` | Biology learning modules. | Cell Biology; Genetics; Human Anatomy & Physiology; Ecology; Evolution; Cell Division: Mitosis; Microbiology; Plant Biology; Biochemistry; Developmental Biology; Biotechnology. |
| `3dchem.html` | Chemistry learning modules. | Introduction to Chemistry; Atomic Structure; Periodic Table; Chemical Bonding; Chemical Reactions; Stoichiometry; States of Matter; Solutions and Colloids; Acids, Bases, and Salts; Thermochemistry; Electrochemistry; Organic Chemistry; Biochemistry; Nuclear Chemistry; Analytical Chemistry; Environmental Chemistry; Industrial Chemistry. |
| `3dcomp.html` | Computer Studies learning modules. | Introduction to Computers; Computer Hardware; Computer Software; Operating Systems; Computer Memory; Computer Networks; Internet Basics; Computer Security; Computer Peripherals; Future Technologies. |
| `3dculture.html` | World cultures, traditions, and heritage modules. | Introduction to World Cultures; African Cultures & Traditions; Asian Traditions & Customs; European Heritage & Arts; North American Indigenous Cultures; South American Indigenous & Folk Cultures; Food Culture & Culinary Traditions; Traditional Clothing & Textiles; Ceremonial Artifacts & Ritual Objects; Folklore, Myths & Oral Traditions. |
| `3dgeo.html` | Geography learning modules. | Earth's Natural Systems; People and Their Environments; Human-Environment Interaction; Geographic Techniques; World Regions and Characteristics; Climate Systems. |
| `3dphysics.html` | Physics learning modules. | Classical Mechanics; Thermodynamics; Electromagnetism; Optics and Light; Modern Physics; Waves and Acoustics; Nuclear Physics; Fluid Mechanics; Solid State Physics; Astrophysics and Cosmology. |
| `signinup.html` | Registration and sign-in forms, plus premium-access information. | Account entry point, not a subject lesson. |

Subject pages use expandable accordion modules. Depending on the module, content may include explanatory text, a study-notes card, or an embedded model. A model's availability depends on the page's configured source; an empty placeholder is not itself a working model.

## Where to find each part of the project

### Pages and presentation

- `index.html` — homepage and primary navigation.
- `3dbio.html`, `3dchem.html`, `3dcomp.html`, `3dculture.html`, `3dgeo.html`, `3dphysics.html` — subject pages and their accordion markup.
- `signinup.html` — account forms and premium-access page.
- `assets/css/soma-modern.css` and `assets/css/soma-saas.css` — shared modern styling, responsive layouts, and account/site presentation. Some pages also contain page-specific inline CSS.
- `assets/css/soma-ui.css` — shared card, form, navigation and lesson styling using the established light/dark palette. All ten pages load it. `assets/css/soma-home.css` adds homepage-specific layouts, and `assets/css/soma-payment.css` owns the standalone checkout layout.
- `assets/css/soma-navigation.css` and `assets/js/soma-navigation.js` — one shared responsive navbar implementation for the nine Bootstrap pages. Subject pages expose mobile search; homepage/account pages keep their existing controls. Run `npm run test:navigation` to check control movement, state preservation and keyboard dismissal.
- `assets/css/soma-motion.css` and `assets/js/soma-motion.js` — shared cursor glow and animation layer on all pages. One delegated pointer listener batches glow updates with `requestAnimationFrame`, including dynamically inserted lesson/chat cards. Subject hero entrances wait for the loading screen to finish. Bootstrap retains control of accordion heights; only opening content receives a fade/slide. Reduced-motion preferences disable nonessential animation and glow. Run `npm run test:motion` for pointer, preference and accordion-event checks.
- Homepage entrances use one IntersectionObserver after loading finishes. Grid columns reveal once with a short stagger, independently of card hover transforms. Keyboard focus reveals pending content immediately; missing observer support and reduced-motion preferences leave content visible.
- `assets/images/` — logo, subject illustrations, favicon, and loading graphic.
- `assets/ads/` — image and video ad assets.
- `assets/3dmodels/Heart.glb` — a local 3D model asset.
- `assets/js/model-viewer.min.js` and `assets/js/draco/` — model-viewer and Draco decoder support files.

### Browser behavior

- `assets/js/soma-search.js` — finds text in the current page's learning content, highlights matches, opens containing accordion panels, and lets the visitor navigate results.
- `assets/js/soma-topic-notes.js` — adds topic-specific study notes and suggested model spaces to subject modules.
- `assets/js/soma-model-organizer.js` — formats model embeds, handles model placeholders, and adjusts nested accordion/model layouts.
- `assets/js/soma-auth-client.js` — connects the browser UI to account API routes, keeps the client session/settings state, and updates sign-in/profile controls.
- `assets/js/soma-account-settings.js` — builds the account settings interface and applies display-name, theme-color, and avatar settings.
- `assets/js/soma-ads.js` — controls the configured rotating image/video ad overlay. The script is included on the Biology page.
- `assets/js/soma-guide.js` and `assets/css/soma-guide.css` — custom signed-in guide interface. `lib/soma-assistant.mjs` handles retrieval and AI calls; `lib/soma-knowledge.mjs` is the generated public-content index.

### Accounts, data, and deployment

There are **two backend implementations** in this repository. They share some API paths but are not interchangeable in every detail:

1. **Local Express server:** `server.js` serves the website and implements account APIs using MongoDB. Configure `MONGODB_URI` and `JWT_SECRET` in the local environment before starting it with `npm start`. The default port is 3000. If a page is opened directly as a `file:` URL, the browser account client points to `http://localhost:3000`.
2. **Cloudflare Pages Functions:** `functions/api/[[path]].js` implements the hosted API using Cloudflare D1 and optional R2 avatar storage. `wrangler.toml` configures the Pages output, D1 binding (`DB`), R2 binding (`AVATARS`), and the avatar asset base URL. `schema.sql` defines the D1 `users` table.

The account-related API paths include `/api/health`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/account/settings`, and `/api/account/deactivate`. The Cloudflare function also handles `/api/account/avatar`. The exact storage fields and session handling differ between the MongoDB and D1 implementations.

`.github/workflows/static.yml` validates changes and builds a public-only artifact. Cloudflare Pages remains the deployment system: configure its build command as `npm run build` and output as `dist` before pushing. The full repository is no longer published to GitHub Pages. See [SECURITY_SETUP.md](SECURITY_SETUP.md) for activation, staging, backups and monitoring.

The `.env` file is local configuration and must not be copied into chatbot training data or shared. Use environment-variable names in documentation, never secret values.

## Running and maintaining the site

- Install the project dependencies with `npm install` when setting up a fresh local checkout.
- Run `npm start` to start the Express server. A working MongoDB connection and a non-placeholder JWT secret are required for its account APIs.
- Run `npm run check` to perform the repository's configured JavaScript syntax checks.
- Add or edit a lesson in the corresponding subject HTML file. Follow its existing accordion structure and keep accordion IDs unique.
- Add or change the note data in `assets/js/soma-topic-notes.js`. Each entry is keyed by a subject-page collapse-panel ID.
- Add a Sketchfab model with a `.model-container` element and `data-model-title` / `data-model-src` attributes. `MODEL_ORGANIZATION.md` contains example markup and the full model-authoring conventions.
- Keep account/database changes consistent with the backend being deployed. The local MongoDB server and Cloudflare D1 function have separate implementations and configuration.

## Chatbot guidance and known boundaries

- Answer navigation questions from the page map above and point users to the matching HTML page.
- Describe the site as an educational learning experience; do not promise certification, grading, live tutoring, collaborative tools, or complete coverage unless those features are independently verified.
- Treat module titles as the confirmed scope. Do not invent lesson details or claim every module contains a 3D model.
- The homepage advertises Premium at $2.99 USD/month and the payment integration is currently a sandbox. Advertised benefits are not proof of working entitlement enforcement; never claim that a mock payment activates a paid subscription.
- A `#` link is a placeholder or in-page anchor, not evidence of a separate working page. The homepage/footer contain several such links.
- This guide describes the checked-in project structure. It cannot confirm that a production deployment, database, external embed, or account service is currently available.
- Do not ingest `.env`, secrets, credentials, database records, or user profile data into a training corpus.

Admin ad controls and upload/storage setup are documented in [ADMIN_SETUP.md](ADMIN_SETUP.md#ad-management). The Ads & performance tab manages creative files, targeting, schedules and aggregate reports.

Security and operational improvements 1–5: see [SECURITY_SETUP.md](SECURITY_SETUP.md). New passwords use 12–128 characters. The web client migrates legacy browser tokens to HttpOnly cookies; session revocation, recovery, optional admin MFA and email verification share server-side security stores. Gmail credentials and infrastructure activation are owner-controlled.
