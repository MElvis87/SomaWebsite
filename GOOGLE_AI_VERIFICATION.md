# Google AI / Gmail verification evidence

Prepared: 14 December 2026 (Africa/Kampala).

## Review scope and result
Application-source review covers lib/, functions/, server.js, the guide browser client, package dependencies and wrangler.toml. An AI-provider search covered the repository excluding generated/vendor/binary files. Only variable names (not secret values) were inspected in local .env files. No other AI inference provider was found. This review cannot establish external integrations configured outside the project, deployed commit equality, billing ownership, or a review outcome.

- Provider: Cloudflare Workers AI; model: @cf/google/gemma-4-26b-a4b-it (Google-authored, Cloudflare-hosted).
- Live configuration: AI binding in wrangler.toml. Local alternative: direct Cloudflare REST /ai/run/{model}; same model and provider.
- No application AI Gateway, aggregator, tools, attachments, training adapters or fine-tuning job configured.
- Workers Free is strongly indicated by the supplied dashboard's 100,000 requests/day allowance and Upgrade control. This is screenshot evidence, not billing API confirmation. Workers AI has its own daily allocation, separate from the Workers request limit.

## Data paths
1. Account registration/recovery -> identity handlers -> server-built account email -> Google OAuth token endpoint -> Gmail messages/send -> recipient mailbox. Successful send response bodies are not consumed as AI context.
2. Authenticated learner chat -> validation -> public lesson retrieval -> per-user/site quota -> allowlisted AI runtime view -> fixed Workers AI model -> bounded answer and public source links.
3. Authentication identifiers are used locally for access/quota; no automatic account profile, payment record or Gmail record is included in model messages. A learner can type arbitrary content: no text filter can guarantee exclusion of every sensitive passage.

## Changes prepared
- privacy.html: provider/model, hosted-vs-offline distinction, inference inputs, no configured aggregator/Gateway, policy link and retention caveats; Google-data restrictions cover inference and generalized training.
- lib/soma-assistant.mjs: discard unrelated environment bindings from the AI runtime view; reject recognizable Google credentials and account-link tokens in questions/history; reject those patterns in retrieved model context.
- tests/assistant.test.mjs: Google-secret/history rejection and canary tests for unknown fields, user identifiers and unrelated bindings.
- No model/provider replacement, paid upgrade, new scope, secret change, mail send, production deployment or verification submission performed.

## Evidence anchors
- lib/soma-assistant.mjs: ASSISTANT_MODEL, validateQuestion, runModel, answerQuestion.
- lib/soma-identity.mjs: server-side OAuth refresh and Gmail messages/send; no inference call.
- wrangler.toml: production AI binding.
- functions/api/[[path]].js and server.js: separate authenticated assistant and account-security routes.
- privacy.html: #soma-guide-data and #google-data.

## Complete before replying
1. Commit/push the changes through the established deployment workflow; wait for a successful Cloudflare Pages deployment.
2. Open the live /privacy#soma-guide-data page and verify the 14 December 2026 revision is visible.
3. Confirm the screenshot reflects the correct Cloudflare account/project. If Billing shows a different Workers tier, replace the tier sentence in the reply.
4. Send only the reply text (or reply text plus this PDF as supporting evidence) in the existing verification email thread. Do not send credentials, unredacted logs or original private attachments.
5. A new demo video is not automatically required by this email. Provide one if Google asks or if the actual data architecture changes.

## Official sources consulted
- Google Workspace data policy: https://developers.google.com/workspace/workspace-api-user-data-developer-policy
- Workers AI data usage: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Configured model: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers AI pricing/allocation: https://developers.cloudflare.com/workers-ai/platform/pricing/

The prepared reply is output/pdf/Soma-Google-Verification-Reply.txt. The accompanying PDF distinguishes local evidence, completed validation and remaining deployment steps. Neither document is evidence of Google approval.
