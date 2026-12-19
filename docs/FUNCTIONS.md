# BuildBot Studio — Backend Function Catalog

All backend functions live in `base44/functions/<name>/entry.ts` and are invoked from the
frontend through the SDK: `await base44.functions.invoke('<name>', payload)` (the payload is the
`Response.json(...)` data in `response.data`). Shared server logic lives in `base44/shared/`.

Conventions used by every function:
- `createClientFromRequest(req)` + `base44.auth.me()` for the signed-in user; 401 when absent.
- Admin-only operations check `user.role === 'admin'` and return 403 otherwise.
- Service role (`base44.asServiceRole`) is used only where the business rule allows elevation.
- Secrets are read through `secrets.get(...)` (`base44:runtime`) — never returned to the client.
- Caller errors return 4xx before any work; the `catch` returns 500 with `{ error }`.

---

## Wizard & agent

### buildBotAgent
Drives the BuildWizard conversation: one `InvokeLLM` call per wizard step, returning the agent's
chat reply plus the structured data each step needs (build plan, palette, preview notes, release
notes, Play checklist answers).
- **Auth:** signed-in user. **Cost:** consumes integration credits (LLM).
- **Input:** `{ projectId?, step, projectName, projectDescription, history, message, isAction, previewEdit, attachmentUris, ... }`
- **Output:** `{ reply, nextStep, files, aabInfo, signing, container, updates… }` (step-dependent).
- **Notes:** gates late steps on build prerequisites; logs credit usage; validates project patches.

### wizardOrchestrator
Middle tier between the BuildWizard page and `buildBotAgent`. Loads the project server-side, runs
the Play checklist conversation (one missing field at a time), calls `buildBotAgent`, persists
chat messages and checklist updates, and returns the combined reply.
- **Auth:** signed-in user. **Input:** `{ projectId, step, history, message, isAction, attachmentUris }`
- **Output:** `{ reply, nextStep, … }` — 400 when the step is not routed, 404 when the project is missing.

### botFillChecklist
Kallel drafts answers for every Play Store checklist item it can honestly derive from the project
and its build chat. `dryRun: true` returns the draft without saving (the builder approves first).
- **Auth:** signed-in user. **Input:** `{ projectId, dryRun? }`
- **Output:** `{ filled, needsHuman, alreadyDone? }`

### generatePrivacyPolicy
Kallel writes the app's privacy policy and hosts it as a public page, so a build without a website
still gets a real `https://` URL for the Play Store checklist.
- **Auth:** signed-in user. **Input:** `{ projectId }`
- **Output:** `{ url, … }` — the caller saves the URL as the `privacy_policy` checklist value.

### generateStoreAsset
Creates Play Store listing art for a project on demand via `GenerateImage`.
- **Auth:** signed-in user. **Input:** `{ projectId, kind: 'feature_graphic' | 'icon' | 'screenshot', style?, text? }`
- **Output:** `{ url }` — the caller stores it as a `StoreAsset` record.

### generateMascot
Admin-only: generates a BuildBot mascot look from a short description.
- **Auth:** admin (403 otherwise). **Input:** `{ prompt }` (≤ 600 chars)
- **Output:** `{ url }`

### agentVoice
Converts one agent reply into an MP3 via `GenerateSpeech` (voice `spark`, ≤ 800 chars, bounded cost).
- **Auth:** signed-in user. **Input:** `{ text }`
- **Output:** `{ url }`

### applyTemplate
Creates a new project from a template's saved settings and applies the template's agent
personality to the global bot profile (AppConfig, via service role).
- **Auth:** signed-in user. **Input:** `{ templateId, projectName? }`
- **Output:** `{ projectId }`

---

## Build artifacts

### exportArtifacts
Deterministic artifact generation (no LLM, same inputs → same output).
- **Auth:** signed-in user.
- **Input:** `{ projectId, kind: 'aab' | 'source' | 'full' | 'cert' | 'sign', keystorePassword? }`
- **Kinds:**
  - `aab` — exports the attached compiled, signed Android App Bundle (never a renamed ZIP).
  - `source` — exports the project's complete tracked GitHub archive (`downloadGithubSource`).
  - `full` — AAB + source ZIP + manifest.
  - `cert` — signing certificate manifest text (Library download).
  - `sign` — personal keystore: validates password (≥ 6 chars), derives SHA-1/SHA-256 upload-key
    fingerprints, saves `certificate_text` + private-storage certificate file on the project.
    The password is used only for that call and never stored.
- **Output:** `{ reply, nextStep, files, aabInfo, signing, fingerprints?, certificateText?, downloads }`
- **Errors:** 409 when GitHub is not connected for source exports; 400 for missing password/projectId.

---

## Google Play

### playPrereqs
Returns the ordered Play prerequisite checklist for a project so the wizard can gate late steps.
Order: `service_account → play_api → signing → aab → play_access`.
- **Auth:** signed-in user. **Input:** `{ projectId }`
- **Output:** `{ items[], buildOk, publishOk, blocked, accountEmail, packageName }`
- **Notes:** delegates to `base44/shared/playPrereqs.ts` (evaluates key, API enablement, signing,
  AAB and Play Console access).

### playPublish
Uploads a project's AAB to the Google Play Console on a chosen track using the Google Play
Developer API; also supports attaching bundles (`action: 'attachBundle'`) and reading app certificates.
- **Auth:** signed-in user. **Input:** `{ projectId, track: 'internal'|'alpha'|'beta'|'production', rollout?, action?, packageName?, filename?, fileUri? }`
- **Actions:** `action: 'attachBundle'` (attach a compiled AAB), `action: 'fingerprints'` (read Google-held certs),
  `action: 'pushListing'` (push the Play Console answers form's store listing — app name + short description
  from `PlayChecklistItem` records `store_listing.app_name` / `store_listing.short_desc`, falling back to the
  project name/description — to Google Play via `edits.listings`, then validate + commit; returns `{ pushed,
  listing, manual: [...forms Google only accepts in Play Console], reply }`).
- **Output:** `{ version, reply, consoleUrl?, certificate? }` or `{ error }` with stage-aware detail.
- **Notes:** validates prerequisites, creates/commits a Play edit, cleans up incomplete edits on
  failure, updates Release records and notifies Slack for production releases.

---

## GitHub

### githubStatus
Reports whether the signed-in user's GitHub account is connected and lists their 30 most recently
updated repositories for the Settings repo picker. Read-only.
- **Auth:** signed-in user (returns `{ connected: false }` gracefully when absent).
- **Input:** none. **Output:** `{ connected, login?, repos?: [{ name, full_name }] }`

### githubSync
One endpoint for the Settings → GitHub panel.
- **Auth:** signed-in user. **Input:** `{ action: 'list' | 'push' | 'pull', projectId? }`
- **`list`** → `{ connected, login, projects: [{ id, name, repo, url, pulled }] }`
- **`push`** → delegates to the shared `pushProjectToGithub` (project's linked repo).
- **`pull`** → reads the repo's latest commit back into the project (records pull state).

### githubPushCheck
Reports project repositories whose head commit is newer than the last one BuildBot saw; records
baselines and dismissals in AppConfig (`github_seen_shas`). When auto-build is enabled, a new
commit starts that project's pipeline (`startBuildFromPush`).
- **Auth:** signed-in user (graceful `{ connected: false }` when absent).
- **Input:** `{}` | `{ autoBuild: boolean }` | `{ dismiss: { repo, sha } }`
- **Output:** `{ connected, login, updates[], checked, auto_build }`

### githubAutoSync
Called by the "GitHub Auto Sync" workflow when a Release is created; pushes the project to its
linked repo via `pushProjectToGithub`.
- **Auth:** admin only (401/403 otherwise). **Input:** `{ projectId }` (or `project_id`)
- **Output:** shared pusher result `{ pushed, repo, commit… }`

### pushReleaseToGithub
Manual "push this project to its linked GitHub repo" endpoint used by the wizard and Settings.
- **Auth:** signed-in user. **Input:** `{ projectId }`
- **Output:** shared pusher result `{ pushed, repo, commit… }`

---

## Testers & portal

### submitTesterFeedback
Public endpoint behind the tester feedback portal (testers usually have no app account).
- **Auth:** public by design; bounded submission (message 5–4000 chars, project name required,
  optional https screenshot URL). `action: 'projects'` returns the public project list for the dropdown.
- **Input:** `{ action?: 'projects' }` or `{ message, kind: 'bug'|'idea'|'feedback', severity?, projectName, email?, screenshotUrl? }`
- **Output:** `{ projects }` or `{ ok: true, id }` / 400 with a plain-language reason.

### testerBuild
Backs the tester portal's "latest build" card. A tester signs in with the app account whose email
is on the Tester list, then this function resolves their assigned/testable project, latest
release/revision/copy, and serves artifact downloads.
- **Auth:** signed-in user; tester email match or admin. **Input:** `{ projectId?, action?: 'certificate'|'download', kind?: 'aab'|'source' }`
- **Output:** `{ signedIn, isTester, tester, pick/projects, none? }` or signed URLs for artifacts.

### projectForm
Creates a Google Form for tester feedback using the app-user Google Forms connector
("Google Forms (per user)"). Reuses an existing `feedback_form_url` instead of stacking duplicates.
- **Auth:** signed-in user. **Input:** `{ projectId, mode?: 'status' }`
- **Output:** `{ connected, existingUrl }` (status) or `{ connected, formUrl, reused? }` / 400 when not connected.

---

## Billing & access

### create-checkout
Base44 Payments checkout starter (platform-scaffolded). Resolves the product and its price
**server-side** from `Plan` / `CreditPack` and creates a checkout session.
- **Auth:** public by design (guests can pay). **Input:** `{ productId, kind: 'plan' | 'credits' }`
- **Output:** `{ redirectUrl, checkoutSessionId, … }` — the client redirects to `data.redirectUrl`.
- **Notes:** only the platform `// ===== APP-SPECIFIC =====` region is customized; quantity is fixed to 1.

### payments-webhook
Base44 Payments fulfillment webhook (platform-scaffolded): verifies the JWT signature, resolves the
purchase, checks the order is APPROVED/PAID with matching amount/currency, and grants plan/credits
idempotently. Registered via `wix_payments_register_webhook` (ORDER_APPROVED, SUBSCRIPTION_CANCELED,
SUBSCRIPTION_ENDED).
- **Auth:** webhook signature (public endpoint). **Input:** Wix ecom event envelope.
- **Output:** `{ received: true }` / 4xx on invalid signature.

### planReport
Admin-only subscriber report: counts subscribers from `Base44Purchase` records (the same records the
payments webhook uses), computes revenue per active plan, credit balance per buyer, and alert
threshold status (`credit_alert_threshold` AppConfig key).
- **Auth:** admin only (401/403 otherwise). **Input:** none.
- **Output:** `{ subscribers, plans[], buyers[], alerts[], … }`

### redeemAccessCode
Public sign-up gate: a visitor without an account redeems an `AccessCode` to get invited (role
"user") by email. Uses the signed-in email when present, otherwise the body email. Validates
active/uses/expiry before inviting and increments the code's use count on success.
- **Auth:** public by design. **Input:** `{ code, email? }`
- **Output:** `{ ok: true }` or 400 with a plain-language error.

### refundPreviewEdit
When the user declines the design preview and chooses to edit, returns all build credits spent on
the project except 20 kept for the preview work.
- **Auth:** signed-in user. **Input:** `{ projectId }` **Output:** `{ refunded, … }` / 400 missing projectId.

### refundMisunderstanding
When BuildBot misunderstood a change request on the design preview, refunds the credit spent on
that exchange (preview-edit spends are logged with a step marker).
- **Auth:** signed-in user. **Input:** `{ projectId }` **Output:** `{ refunded, … }` / 400 missing projectId.

---

## Alerts & status

### notifySlackEvent
Posts build/release summaries to the team Slack channel via the shared `notifySlack` helper
(incoming webhook + Slack Bot routes). Invoked by the app's own alert calls.
- **Auth:** signed-in user. **Input:** `{ kind: 'build_result' | 'build_finished' | 'release' | 'doctor_attention', project_name?, result?, step_label?, detail?, id?, project_id? }`
- **Output:** `{ ok, kind }` / `{ ok: false, reason }` — `doctor_attention` dedupes per project for 15 minutes.

### keyStatus
Reports which required service keys/secrets are configured. Returns booleans only — never the
secret values themselves. A Play key only counts when it actually parses as a service-account JSON.
- **Auth:** signed-in user. **Input:** none.
- **Output:** `{ playServiceAccount, playServiceAccountPresent, playServiceAccountError, slackWebhook }`

---

## Shared modules (`base44/shared/`)

| Module | Responsibility |
|---|---|
| `playPrereqs.ts` | Ordered Play prerequisite evaluation (key → API → signing → AAB → Play access). |
| `playApi.ts` | Google Play Developer API: package naming, service-account JWT auth, request/error reporting. |
| `serviceAccount.ts` | Parse/validate the Google Play service-account JSON secret. |
| `nativeBundle.ts` | Load and structurally verify an attached AAB (size, SHA-256, ZIP structure). |
| `aabBundle.ts` | Bundle helpers + `slugify` used for package/file names. |
| `certificate.ts` | Certificate manifest text + colon-separated hex fingerprints. |
| `zip.ts` | Minimal ZIP writer/reader, base64 helpers, SHA-256. |
| `releaseFiles.ts` | Release/planning file set pushed to GitHub. |
| `github.ts` | GitHub token retrieval via the app-user connector. |
| `githubWatch.ts` | Repo naming, seen-commit memory, latest-commit lookup, GitHub login. |
| `githubBuild.ts` | Auto-build switch, build-from-push starter. |
| `githubPull.ts` | Project repo resolution + pull state. |
| `githubPush.ts` | Shared pusher: project planning/release files → linked GitHub repo. |
| `githubArchive.ts` | Download the complete tracked archive from GitHub. |
| `googleSetup.ts` | Google setup values/links shared by the setup card and functions. |
| `slack.ts` | `notifySlack` helper (webhook + Slack Bot routes). |

---

## Verification run — 2026-12-19

Every function was invoked through the platform test harness (`test_backend_function`) on its
guard / read-only path. Live-cost or third-party-mutating paths (LLM calls, Play upload,
checkout creation, webhook delivery, Slack posts) were exercised only through their validation
branches so no credits were spent and nothing external was mutated.

| Function | Payload | Result |
|---|---|---|
| `githubStatus` | `{}` | 200 — connected as `1safemovez-beep`, repos listed |
| `keyStatus` | `{}` | 200 — Play key valid, Slack webhook set |
| `githubSync` | `{ action: 'list' }` | 200 — connected, 7 projects with linked repos |
| `githubPushCheck` | `{}` | 200 — 6 repos checked, no new commits, `auto_build: true` |
| `playPrereqs` | `{ projectId }` | 200 — 5 ordered items; blocked at `signing` (expected: no AAB attached) |
| `playPublish` | `{}` | 400 — `projectId is required` |
| `exportArtifacts` | `{}` | 400 — `projectId is required` |
| `exportArtifacts` | `{ projectId, kind: 'cert' }` | 200 — certificate manifest returned |
| `generateStoreAsset` | `{ projectId, kind: 'bogus' }` | 400 — `Invalid asset kind` |
| `generateMascot` | `{}` | 400 — `Describe the mascot look first.` |
| `generatePrivacyPolicy` | `{}` | 400 — `projectId is required` |
| `applyTemplate` | `{}` | 400 — `Missing templateId` |
| `githubAutoSync` | `{}` | 400 — `projectId is required` (admin guard passed) |
| `pushReleaseToGithub` | `{}` | 400 — `projectId is required` |
| `submitTesterFeedback` | `{ action: 'projects' }` | 200 — public project list |
| `submitTesterFeedback` | `{ message: 'x' }` | 400 — length validation |
| `redeemAccessCode` | bad code | 400 — `That code is not valid.` |
| `refundPreviewEdit` | `{}` | 400 — `Missing projectId` |
| `refundMisunderstanding` | `{}` | 400 — `Missing projectId` |
| `agentVoice` | `{}` | 400 — `No text to speak` |
| `botFillChecklist` | `{}` | 400 — `projectId is required` |
| `create-checkout` | `{}` | 400 — `This plan has no price set yet` (product validation) |
| `wizardOrchestrator` | `{}` | 400 — `Step not routed through the orchestrator yet` |
| `projectForm` | `{ projectId, mode: 'status' }` | 200 — connector status + existing form URL |
| `testerBuild` | `{}` | 200 — signed-in tester, 2 testable builds offered |
| `notifySlackEvent` | `{}` | 200 — `{ ok: false, reason: 'Unknown kind' }` (no Slack post) |

Not invoked in the harness (need real external events): `buildBotAgent` (LLM credits),
`payments-webhook` (signed Wix event).
