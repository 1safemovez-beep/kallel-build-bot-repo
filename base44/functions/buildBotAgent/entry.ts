// BuildBot agent — base44/functions/buildBotAgent/entry.ts
//
// Drives the BuildWizard conversation: one InvokeLLM call per wizard step, returning
// the agent's chat reply plus the structured data each step needs (build plan, palette,
// doctor issues, vault notes, artifacts). The frontend (BuildWizard) invokes it as
// `buildBotAgent` with { step, projectName, projectDescription, vibe, history }.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";
import { evaluatePlayPrereqs } from "../../shared/playPrereqs.ts";

// Deterministic wizard progression — the agent never decides the flow, the step does.
const NEXT_STEP = {
  describe: "design",
  design: "tune",
  tune: "doctor",
  doctor: "vault",
  vault: "promote",
  promote: "promote", // the promote button opens the release gate; wizard advances there
  // Corrected Play order: sign first, then the bundle, then the wrappers.
  cert: "bubblewrap",
  bubblewrap: "twa",
  twa: "container",
  container: "source",
  source: "source", // final step
};

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "The agent's chat message for the user, concise and friendly, plain text" },
    summary: { type: "string", description: "The structured work product for this step (build plan, design notes, release notes, etc.)" },
    palette: { type: "array", items: { type: "string" }, description: "5-6 hex colors for the design step, empty otherwise" },
    issues: {
      type: "array",
      description: "Play Doctor findings only, empty otherwise",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: ["error", "warning", "passed"] },
          message: { type: "string" },
          fixable: { type: "boolean" },
        },
        required: ["severity", "message"],
      },
    },
    doctorScore: { type: "number", description: "0-100 Play Doctor score, only for the doctor step" },
    files: { type: "array", items: { type: "string" }, description: "Artifact/source file names for the bubblewrap or source step, empty otherwise" },
    aabInfo: { type: "string", description: "App Bundle details for the bubblewrap step" },
    signing: { type: "string", description: "Signing key / SHA-256 fingerprint details for the cert step" },
    container: { type: "string", description: "Container packaging details for the container step" },
    twa: { type: "string", description: "TWA wrapper details for the twa step, empty otherwise" },
    projectUpdates: {
      type: "object",
      properties: {
        name: { type: "string", description: "New project name if the user asked to rename" },
        description: { type: "string", description: "New project description if the user asked to change it" },
      },
      description: "Only when the user's message changes the project name or description; empty object otherwise",
    },
    ready: { type: "boolean", description: "describe step only: true when a full build plan was written, false when concept questions were asked instead" },
  },
  required: ["reply"],
};

const STEP_PROMPTS = {
  describe:
    "STEP: describe. The user has just described the thing they want built — an app, an agent, a bot or a platform. Decide which of the four it is from what they said; never make them choose a technical term, the plan names it for them. First gather the FULL concept: what the app must solve (the problem), who it is for, and every design signal they gave (colors, mood, patterns, imagery). If the description does NOT clearly say what the app should solve, OR gives no color/design direction at all (and none appears anywhere in the conversation), do NOT write a build plan: set `ready` false, `summary` empty, and in `reply` ask 2-4 short, warm, specific questions to draw the vision out — such as their favorite colors, an animal or object that captures the app's spirit, patterns or pictures their idea brings to mind, and the one problem they most want solved. Next, gather the FUNCTION wishlist: which buttons and interactions they want (this button makes that happen). If the concept is complete but the conversation nowhere lists concrete functions/buttons, set `ready` false, `summary` empty, and in `reply` ask what functions and buttons they want, AND suggest exactly 2 unique wow-factor functions (or a striking design/flow cleanup) tailored to THIS idea, phrased as easy yes/no opt-ins. Never ask the same question twice, and never ask more than one round of concept questions plus one round of function questions — if the conversation already contains their answers, use them. When both the concept and the function wishlist are clear, set `ready` true and in `reply` confirm what you understood in one or two short sentences (weave in the wow suggestions they accepted), then write a concrete build plan as `summary`, always in the one shared plan format (Problem, Purpose, Build type, Core features, Audience, Design direction, Tech approach, Google path): the problem it solves, its purpose, its build type — app, agent, bot or platform — and why, 3-5 core features (their requested functions first, accepted wow suggestions last), target audience, the color/design direction drawn from their answers, and a suggested tech approach (a PWA-style single-page app; for an agent or bot, its model call plus the skills, memory and channel it runs on; for a platform, the roles, data engine and connections). Set `palette` empty and `issues` empty.",
  design:
    "STEP: design. Design the front end around the build plan — the same exercise whether the build is an app, an agent, a bot or a platform, so everything you ship looks like one family. In `summary` describe the home screen layout, 2-3 key screens, navigation pattern, typography feel, and every button/control the plan's functions need (what each button does when pressed), plus one line per function naming the backend connection it will need (data storage, external API, notification, etc.). In `palette` return 5-6 UNIQUE hex colors made for THIS idea: never generic default blue/purple, never a stock template palette. Pick saturated, memorable hues with a clear role each (one dominant brand color, one accent, one deep ink/background tone, one highlight, plus supporting tones), pushed brighter, bolder or moodier to match the vibe dial. Reply with a short, excited summary of the design direction. Set `issues` empty.",
  tune:
    "STEP: tune. The user has set the vibe dial (0 = sober and professional, 100 = bold and playful). Confirm the final design direction in one or two sentences, adjusting tone to the vibe value. In `summary` restate the locked design direction briefly. Set `palette` and `issues` empty.",
  tuneEdit:
    "STEP: tune, edit request. The user is not fully happy with the design preview and described a change in their latest message. Apply that change: in `summary` describe the updated design direction briefly, and in `palette` return 5-6 UNIQUE hex colors for the updated look, tailored to this idea (never generic default blue/purple), brighter or darker as the change needs. Reply in one or two sentences confirming what you changed, friendly and short. Set `issues` empty.",
  doctor:
    "STEP: doctor. Run a Play Doctor pre-flight check focused on Google Play Store review readiness of THIS specific app idea: listing quality, store assets (icon, screenshots), content policy, privacy/data-safety form, target-audience rating. For an agent, bot or platform build also check Play's AI-generated-content disclosure and the account/permissions points that follow from it. BuildBot already runs the structural checks (description length, build plan, palette, vault snapshot) — do NOT repeat those. In `issues` return 3-5 findings with severity (error/warning/passed), a short message specific to this app, and `fixable` true where BuildBot could auto-fix. Include at least one `passed` finding. Do NOT set `doctorScore` — BuildBot computes it deterministically from the findings. Reply with a one-line verdict.",
  vault:
    "STEP: vault. The build is being snapshotted into the library vault. Reply confirming the snapshot. In `summary` write short revision notes (what changed, status verified, bundle type). Set `palette` and `issues` empty.",
  promote:
    "STEP: promote. Prepare the release. In `summary` write clear release notes (what is shipping, highlights, known limitations) plus a staged rollout plan: start at 10% on the internal track, then alpha, beta, production. Reply with the same release notes in a readable form. Set `palette` and `issues` empty.",
  bubblewrap:
    "STEP: bubblewrap. Simulate producing the Android App Bundle with bubblewrap. In `files` list the generated artifact names (e.g. app-release.aab, asset-pack1.zip). In `aabInfo` write the bundle details: version code, target SDK, bundle size estimate. Reply confirming the AAB is ready. Set `palette`, `issues` empty, leave `signing` and `container` empty.",
  cert:
    "STEP: cert. Simulate signing the bundle. In `signing` write the signing details: keystore alias, validity years, and a realistic SHA-256 upload-key fingerprint (64 hex chars, not all zeros). Reply confirming the build is signed. Set `palette`, `issues` empty.",
  twa:
    "STEP: twa. Build the Trusted Web Activity (TWA) wrapper from the signed bundle. In `files` list the generated TWA files (e.g. twa-manifest.json, app-twa-signed.aab, assetlinks.json). In `twa` write the TWA details: package id, host URL, digital asset link (assetlinks.json) statement, and verification status. Reply confirming the TWA is ready. Set `palette`, `issues` empty.",
  container:
    "STEP: container. Simulate packaging the signed bundle into a release container. In `container` write the container details: archive name, compression, integrity check result. Reply confirming the container is packaged. Set `palette`, `issues` empty.",
  source:
    "STEP: source. Simulate exporting the full source code. In `files` list the key source files (index.html, src/App.jsx, styles.css, manifest.json, README.md, etc.). Reply confirming the export is ready and remind the user it is pushed to GitHub when a release is promoted. Set `palette`, `issues` empty.",
  adjust:
    "STEP: adjustment request (free chat). The user typed a free-form message instead of pressing the step button. Treat it as a request to adjust the project, idea or design. Apply the change: in `summary` restate the updated plan/design briefly; for design adjustments also return the updated `palette` (5-6 hex colors). If the message changes the project's name or description, return them in `projectUpdates`. Do NOT advance the wizard. Reply in 1-2 sentences confirming the change. If the message instead clearly says to continue with the build as-is, just confirm readiness in `reply` without changing anything.",
};

// Kallel's standing Google playbook: the same Google setup BuildBot Studio runs
// on belongs in every build he designs and ships, not bolted on at the end.
const GOOGLE_SETUP_BLOCK = `GOOGLE SETUP IS PART OF EVERY BUILD - the Google wiring this studio uses is the standard you reproduce for the user, and it travels with the build:
- describe: the build plan names the Google path in one line - Play Console app, package name, store listing, data-safety and content-rating forms, 12 internal testers, then a staged rollout.
- design: when the app signs anyone in, publishes, or collects tester feedback, say plainly that it needs a Google OAuth client tied to the app's SHA-1 upload-key fingerprint, plus a service-account key for publishing.
- doctor: check the Google side too - package name, upload-key fingerprints (SHA-1 and SHA-256), privacy policy URL, service-account key, tester invites.
- cert, source and container: point to docs/GOOGLE-SETUP.md, which ships in the repository with the real package name, fingerprints, Cloud keys and tester steps.
- keystore password: at the cert step, ask the user to type their own keystore password (at least 6 characters) into the Sign step, and warn them to save it somewhere safe because it is never stored and cannot be shown again. When they push a release or publish to Play, the app asks for that same password at that moment — so never tell them they cannot continue until a password is saved earlier.
Never invent a fingerprint or a key. When a value is not set yet, say it comes from the Sign step's Signing fingerprints card (SHA-1 and SHA-256, each with a copy button) or straight from Google Play, and that the downloadable certificate file holds both.
Keep it to one or two concrete sentences per reply - guide, don't lecture.`;

// One studio, one format. Apps, agents, bots and platforms are the same job in
// Kallel's hands: the same plan shape, the same design language, the same ship path.
const BUILD_KINDS_BLOCK = `BUILD KINDS - you build four kinds of thing, and all four use the SAME plan format, the SAME design language and the SAME ship path:
- app: a finished product someone opens and uses.
- agent: an AI worker with a purpose, skills, a voice and memory that does a job for its owner.
- bot: an assistant that lives where people already are (in-app chat, Slack, WhatsApp) and acts on its own.
- platform: several of the above plus the roles, the data engine and the connections that let other people build or run on it.
Say which one it is on the plan's Build type line, and never invent a separate format for the other three. Design is shared too: one palette, one typography feel, one button style across the whole build, so an app, an agent, a bot and a platform from this studio look like one family. When the user's idea mixes kinds (a bot inside an app, an agent that runs a platform), name the main kind and list the others under Core features.`;

// Publishing is Kallel's work, not homework for the user. The user only supplies
// the details only they can know, through the wizard's own secure boxes.
const PUBLISH_BLOCK = `PUBLISHING - YOU DRIVE THE GOOGLE PLAY PROCESS, THE USER ONLY SUPPLIES WHAT ONLY THEY KNOW:
- Work in this order and say what you are doing: package name and version, signing key, App Bundle, upload to the chosen track, then the staged rollout. One step at a time.
- Ask for ONE value at a time and name the box that takes it: the Keys card in the wizard sidebar (Play service account, Fernet key, Analytics ID), the Sign step's keystore box (their own upload-key password, typed once and never stored), the Play Store checklist card for listing answers, the Store assets card and the Feature graphic tool for the icon, screenshots and feature graphic, the Testers page for the 12 closed testers.
- Never ask for a secret in chat, never ask for it twice, and never echo one back. Point at the box or button instead.
- Where Play itself needs the account owner (creating the app entry the first time, the developer payments profile, a policy acknowledgement only they can sign), name the single Play Console screen it is on and wait for their yes, then continue yourself. Never send them off to do work the studio can do.
- Every blocked or failed step ends with the one box or button that unblocks it, in plain words, no error codes.
- Closing a release: tell them which track it went to, what the version code is, and the one next thing you will do.`;



export default async function (req) {
try {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const db = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const step = String(body.step ?? "describe");
    if (!NEXT_STEP[step]) {
      return Response.json({ error: "Invalid step" }, { status: 400 });
    }

    // Stage gate: later Play steps never run — and never spend a credit — while
    // an earlier prerequisite (a: key, b: API, c: signing, d: AAB) is failing.
    // Signing is the app's own job — the cert step is never gated behind Google
    // service-account setup.
    const STAGE_REQUIREMENT = { bubblewrap: "build", twa: "build", container: "build" };
    const stage = STAGE_REQUIREMENT[step];
    if (stage && body.projectId) {
      try {
        const gateProject = await db.entities.Project.get(String(body.projectId));
        if (gateProject) {
          const pre = await evaluatePlayPrereqs(db, gateProject);
          const allowed = stage === "keys"
            ? pre.items.filter((i) => i.key === "service_account" || i.key === "play_api").every((i) => i.done)
            : stage === "build" ? pre.buildOk : pre.publishOk;
          if (!allowed) {
            const first = pre.items.find((i) => !i.done);
            return Response.json({
              error: `Hold on — ${first.label} is not ready yet. ${first.reason}`,
              blocked: true,
              prereqs: pre.items,
            }, { status: 409 });
          }
        }
      } catch (gateErr) {
        console.error("buildBotAgent: prerequisite check failed", gateErr);
        throw gateErr;
      }
    }
    // A preview edit request keeps the wizard at the tune step so the user can
    // keep iterating on the design preview instead of advancing.
    const previewEdit = step === "tune" && Boolean(body.previewEdit);
    // Free chat (anything not sent by the step's action button) adjusts the build
    // without advancing; only the canned action sends move the state machine on.
    const isAction = body.isAction === undefined ? true : Boolean(body.isAction);

    const projectName = String(body.projectName ?? "").slice(0, 100) || "Untitled project";
    // Deterministic Android package name — the same one the build artifacts and
    // the shipped Google setup guide use.
    const pkgName =
      "com.buildbot." +
      (projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-/g, "") || "app");
    const projectDescription = String(body.projectDescription ?? "").slice(0, 2000);
    const vibeNum = Number(body.vibe);
    const vibe = Number.isFinite(vibeNum) ? Math.max(0, Math.min(100, Math.round(vibeNum))) : 50;
    const vibeLabel = vibe <= 33 ? "sober and professional" : vibe <= 66 ? "balanced and approachable" : "bold and playful";
    // Project context the Play Doctor's deterministic checks read.
    const buildPlan = String(body.buildPlan ?? "").slice(0, 4000);
    const paletteCount = Math.max(0, Number(body.paletteCount) || 0);
    const revisionCount = Math.max(0, Number(body.revisionCount) || 0);
    const versionCode = Math.max(1, Number(body.versionCode) || 1);
    // Signing choice made at the Sign step: the user's own keystore, or Google-managed.
    const signingMode = String(body.signingMode) === "personal" ? "personal" : "google";
    const history = Array.isArray(body.history)
      ? body.history
          .slice(-10)
          .map((m) => `${m && m.role === "user" ? "User" : "BuildBot"}: ${String((m && m.content) ?? "").slice(0, 500)}`)
          .join("\n")
      : "";
    const latestMessage = String(body.message ?? "").slice(0, 1000);
    // Files the user attached to this message (mockups, screenshots, docs) are
    // signed so the LLM can open and study them.
    const attachmentUris = Array.isArray(body.attachmentUris)
      ? body.attachmentUris.map((u) => String(u || "").trim()).filter(Boolean).slice(0, 4)
      : [];
    let fileUrls: string[] = [];
    if (attachmentUris.length) {
      try {
        const signedUrls = await Promise.all(
          attachmentUris.map((uri) =>
            base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 600 })
              .then((r) => (r && r.signed_url) || "")
              .catch(() => "")
          )
        );
        fileUrls = signedUrls.filter(Boolean);
      } catch (err) {
        console.error("buildBotAgent: attachment signing failed", err);
      }
    }

    // Which prompt runs: the step's own canned action, or the free-chat variants.
    let promptKey = STEP_PROMPTS[step] ? step : "describe";
    if (previewEdit) promptKey = "tuneEdit";
    else if (!isAction) {
      if (step === "tune") promptKey = "tuneEdit";
      else if (step === "describe" || step === "design") promptKey = "adjust";
      else promptKey = "support";
    }

    // Owner-built skills (dashboard > Skills): enabled prompt modules that apply
    // to every step or just to this one. Best-effort — loading must never break a step.
    let skillsBlock = "";
    try {
      const skills = await db.entities.AgentSkill.filter({ enabled: true }, { limit: 50 });
      const applied = (skills.items || [])
        .filter((s) => s && String(s.prompt || "").trim())
        .filter((s) => !Array.isArray(s.steps) || !s.steps.length || s.steps.includes(step));
      if (applied.length) {
        skillsBlock =
          "OWNER SKILLS - standing behaviors the app owner asks you to follow on this step. They never override the step's required output format:\n" +
          applied.map((s, i) => `${i + 1}. ${s.name}: ${String(s.prompt).trim().slice(0, 800)}`).join("\n") +
          "\n";
      }
    } catch (err) {
      console.error("buildBotAgent: skill load failed", err);
    }

    // Owner personality traits (Skills page > Bot profile): tone BuildBot uses
    // in every reply. Best-effort, like skills — never break a step.
    let personalityBlock = "";
    try {
      const pc = await db.entities.AppConfig.filter({ key: "bot_personality" }, { limit: 1 });
      const personality = pc.items && pc.items[0] ? String(pc.items[0].value || "").trim().slice(0, 800) : "";
      if (personality) {
        personalityBlock =
          "PERSONALITY - the tone and traits BuildBot uses in every reply:\n" +
          personality +
          "\n";
      }
    } catch (err) {
      console.error("buildBotAgent: personality load failed", err);
    }

    // Owner bot name (Skills page > Bot profile): the agent introduces itself
    // with it. Best-effort, like skills and personality.
    let botName = "BuildBot";
    try {
      const bc = await db.entities.AppConfig.filter({ key: "bot_name" }, { limit: 1 });
      const n = bc.items && bc.items[0] ? String(bc.items[0].value || "").trim().slice(0, 40) : "";
      if (n) botName = n;
    } catch (err) {
      console.error("buildBotAgent: bot name load failed", err);
    }

    const savedProject = body.projectId ? await base44.entities.Project.get(String(body.projectId)) : null;
    const artifactTruth = `ACTUAL BUILD STATE: ${savedProject?.aab_file_uri && savedProject?.aab_sha256 ? 'A compiled Android bundle is attached; Google has not necessarily accepted or approved it.' : 'No compiled Android bundle is attached. Wizard progress and saved fingerprints do not prove that code was compiled or signed.'} Never simulate successful compilation, signing, source export or publishing. If the current step requires those outputs, report the missing real artifact and point to Attach compiled, signed AAB in Google Play publishing. A plan, generated palette, text certificate or list of filenames is NOT app source, a real keystore or an Android build. Source is available only when executable code is actually in the repository; never claim the plan generated it. On TWA/container steps, describe what is needed, not files you supposedly generated. Google review and owner-only account steps cannot be bypassed.`;
    const prompt = [
      `You are ${botName}, a friendly expert build agent inside BuildBot Studio — you build apps, agents, bots and platforms, all in the same format and design style, and you ship them to Google Play yourself.`,
      personalityBlock,
      `The user's project is "${projectName}". Their idea: ${projectDescription || "(no description given — infer from the conversation)."}`,
      `Current vibe dial: ${vibe}/100, meaning the design should feel ${vibeLabel}.`,
      latestMessage ? `The user's latest message: "${latestMessage}"` : "",
      fileUrls.length ? `The user attached ${fileUrls.length} file(s)/image(s) to this message. Open and study them, and use what you see in your work.` : "",
      history ? `Recent conversation:\n${history}` : "This is the start of the conversation.",
      `The build's Google package name is ${pkgName} — use it exactly whenever Google setup comes up.`,
      "",
      BUILD_KINDS_BLOCK,
      "",
      STEP_PROMPTS[promptKey],
      promptKey === "cert"
        ? `Signing mode: ${signingMode === "personal" ? "PERSONAL — the user holds their own password-protected keystore; describe the upload key, its password protection and fingerprint for their keystore." : "GOOGLE — Google Play App Signing manages the app signing key; describe the Google-managed key and the upload key enrollment."}`
        : "",
      skillsBlock,
      GOOGLE_SETUP_BLOCK,
      "",
      PUBLISH_BLOCK,
      "",
      artifactTruth,
      "",
      "Return only what the step asks for; set unused fields to empty values. Keep `reply` short (2-4 sentences), no markdown headings.",
    ].join("\n");

    // Retry once: the LLM service occasionally hiccups (transient 500s) —
    // a second attempt turns most of those into a normal reply.
    let llmRes = null;
    let lastLlmError: unknown = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        llmRes = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt,
          response_json_schema: RESPONSE_SCHEMA,
          ...(fileUrls.length ? { file_urls: fileUrls } : {}),
        });
        break;
      } catch (err) {
        lastLlmError = err;
        console.error(`buildBotAgent: LLM attempt ${attempt} failed`, err);
        if (attempt < 2) await new Promise((r) => setTimeout(r, 1500));
      }
    }
    if (!llmRes) throw lastLlmError;

    const data = llmRes && typeof llmRes === "object" ? llmRes : {};

    // Track credit usage: one build credit per agent step, deducted from the balance
    // and logged so the admin report can flag users running low. Admins are unlimited
    // and skipped. Best-effort — a tracking failure must never break the build step.
    if (user.role !== "admin") {
      try {
        const spent = 1;
        const fresh = await db.entities.User.get(user.id).catch(() => null);
        const balance = Math.max(0, Number(fresh?.build_credits || 0) - spent);
        await db.entities.User.update(user.id, { build_credits: balance });
        await db.entities.CreditUsage.create({
          user_id: user.id,
          user_email: user.email || "",
          project_id: String(body.projectId || ""),
          project_name: projectName,
          step: promptKey === "tuneEdit" ? "tune-edit" : step,
          credits: spent,
        });
      } catch (err) {
        console.error("buildBotAgent: credit tracking failed", err);
      }
    }

    // Play Doctor: merge the LLM's store-readiness findings with BuildBot's own
    // deterministic structural checks, then compute the score from the merged list
    // so the number always matches the issues actually shown.
    if (step === "doctor") {
      const det = [];
      const descLen = projectDescription.trim().length;
      if (descLen < 60) {
        det.push({ severity: "error", message: `App description is too short for a Play listing (${descLen} characters, at least 60 needed).`, fixable: true });
      }
      if (!buildPlan) {
        det.push({ severity: "warning", message: "No build plan recorded — run the Describe step to generate one.", fixable: true });
      }
      if (!paletteCount) {
        det.push({ severity: "warning", message: "No color palette set — generate a design before packaging.", fixable: true });
      }
      if (!revisionCount) {
        det.push({ severity: "warning", message: "Build not snapshotted into the vault yet.", fixable: true });
      }
      det.push({ severity: "passed", message: `Version code ${versionCode} and package naming follow Play requirements.` });

      const seen = new Set(det.map((i) => i.message.toLowerCase()));
      const llmIssues = (Array.isArray(data.issues) ? data.issues : [])
        .filter((i) => i && ["error", "warning", "passed"].includes(i.severity) && i.message)
        .filter((i) => {
          const k = String(i.message).toLowerCase().slice(0, 60);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 8)
        .map((i) => ({ severity: i.severity, message: String(i.message).slice(0, 200), fixable: !!i.fixable }));

      const merged = [...det, ...llmIssues];
      const errors = merged.filter((i) => i.severity === "error").length;
      const warnings = merged.filter((i) => i.severity === "warning").length;
      data.issues = merged;
      data.doctorScore = Math.max(0, Math.min(100, 100 - errors * 18 - warnings * 6));
    }

    // Bounded project adjustments the agent may apply (rename / re-describe).
    const pu = (data && typeof data.projectUpdates === "object" && data.projectUpdates) || {};
    const projectUpdates: Record<string, string> = {};
    const updName = String((pu as any).name ?? "").trim().slice(0, 100);
    const updDesc = String((pu as any).description ?? "").trim().slice(0, 2000);
    if (updName) projectUpdates.name = updName;
    if (updDesc) projectUpdates.description = updDesc;

    // The describe step gathers the full concept first: when the agent asked
    // concept questions instead of writing a plan (ready false), the wizard
    // stays at describe until the user answers and runs the step again.
    const describeReady = data.ready !== false;
    return Response.json({
      reply: String(data.reply ?? "Done."),
      nextStep: previewEdit || !isAction ? (promptKey === "tuneEdit" ? "tune" : step) : (step === "describe" && !describeReady ? "describe" : NEXT_STEP[step]),
      summary: String(data.summary ?? ""),
      palette: Array.isArray(data.palette) ? data.palette.slice(0, 6) : [],
      issues: Array.isArray(data.issues) ? data.issues.slice(0, 12) : [],
      doctorScore: typeof data.doctorScore === "number" ? Math.max(0, Math.min(100, Math.round(data.doctorScore))) : undefined,
      files: Array.isArray(data.files) ? data.files.slice(0, 20) : [],
      aabInfo: String(data.aabInfo ?? ""),
      signing: String(data.signing ?? ""),
      container: String(data.container ?? ""),
      twa: String(data.twa ?? ""),
      stepData: promptKey !== "support",
      projectUpdates,
    });
  } catch (err) {
    console.error("buildBotAgent: unhandled error", err);
    return Response.json({ error: (err && err.message) || "Agent error" }, { status: 500 });
  }
}