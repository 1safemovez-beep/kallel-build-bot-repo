// Wizard orchestrator — middle tier between the BuildWizard page and buildBotAgent.
//
// The page sends { projectId, step, history, message, isAction, attachmentUris };
// the orchestrator loads the project server-side, calls buildBotAgent, persists
// the step work products (project fields, wizard step advance, agent chat
// message) and returns only what the page needs to render. One writer per
// routed step: the page applies local state only, never entity writes, for
// routed steps.
//
// BuildBot2 promote step: instead of one question per Play Store requirement,
// the agent walks EVERY compliance form field by field — it asks only for the
// specific data still missing, validates each answer against Play's real
// limits (URL format, 30-char name, 80-char description, 12-tester minimum),
// saves each answer, and checks a form off only when all its fields are in.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";

// Steps routed through the orchestrator — later phases add keys here.
const ROUTED_STEPS = { describe: true, promote: true };

const STEP_TO_STATUS = {
  describe: "idea",
  design: "designing",
  tune: "tuning",
  doctor: "doctor",
  vault: "vaulted",
  promote: "promoted",
};

type PlayField = { key: string; label: string; kind: string; question: string; help: string };
type PlayForm = { key: string; label: string; fields: PlayField[] };

// The Play Store compliance forms, one field per question. The summary record
// (item_key === form key) is what the Play Store checklist card reads; the
// per-field records (item_key "form.field") hold the collected answers.
const PLAY_FORMS: PlayForm[] = [
  {
    key: "privacy_policy",
    label: "Privacy policy",
    fields: [
      {
        key: "url",
        label: "Privacy policy URL",
        kind: "url",
        question: "First up, the privacy policy. Paste the URL of your privacy policy page here (it must start with https:// — you can host it anywhere public).",
        help: "A privacy policy is a public page describing what data the app collects and how it is used. You don't need to write one: the Play Store checklist card's Generate button writes it for this build and hosts it, then adds the link here. A published Notion or Google Docs page works too; just paste the link.",
      },
    ],
  },
  {
    key: "data_safety",
    label: "Data safety form",
    fields: [
      {
        key: "collected",
        label: "Data collected",
        kind: "text",
        question: "Data safety form, question 1 of 3: what data does your app collect, if any? (e.g. name, email, location — or reply 'none')",
        help: "List every piece of user data the app collects or transmits: names, emails, addresses, location, photos, usage data. If it collects nothing at all, reply 'none'.",
      },
      {
        key: "encrypted",
        label: "Encrypted in transit",
        kind: "yesno",
        question: "Data safety form, question 2 of 3: is the data your app sends over the network encrypted in transit? (yes or no)",
        help: "Every Base44 app talks to its backend over HTTPS, so if your app connects to any server the answer is yes.",
      },
      {
        key: "deletable",
        label: "Data deletion",
        kind: "yesno",
        question: "Data safety form, question 3 of 3: can users request that their data be deleted? (yes or no)",
        help: "Play wants a path for users to ask you to delete their data. If your app has any contact or support route, answer yes.",
      },
    ],
  },
  {
    key: "content_rating",
    label: "Content rating questionnaire (IARC)",
    fields: [
      {
        key: "violence",
        label: "Violence",
        kind: "yesno",
        question: "Content rating, question 1 of 5: does the app contain any violence, real or animated? (yes or no)",
        help: "This covers depictions of fighting, gore or harm in text, images or gameplay. Productivity and tool apps usually answer no.",
      },
      {
        key: "sexual",
        label: "Sexual content",
        kind: "yesno",
        question: "Content rating, question 2 of 5: does the app contain any sexual content or nudity? (yes or no)",
        help: "Any suggestive imagery, text or themes count. Most utility apps answer no.",
      },
      {
        key: "gambling",
        label: "Gambling",
        kind: "yesno",
        question: "Content rating, question 3 of 5: does the app include gambling or simulated gambling of any kind? (yes or no)",
        help: "This includes casino-style games, loot mechanics tied to real money, and betting features.",
      },
      {
        key: "drugs",
        label: "Drugs, alcohol, tobacco",
        kind: "yesno",
        question: "Content rating, question 4 of 5: does the app reference or promote drugs, alcohol or tobacco? (yes or no)",
        help: "Mentioning these in a neutral or educational way still counts as a reference.",
      },
      {
        key: "user_chat",
        label: "Open user chat",
        kind: "yesno",
        question: "Content rating, question 5 of 5: does the app include open user-to-user chat or sharing that is not moderated? (yes or no)",
        help: "Any feature where users post content others can see, without you reviewing it first, is open sharing.",
      },
    ],
  },
  {
    key: "store_listing",
    label: "Store listing",
    fields: [
      {
        key: "app_name",
        label: "App name",
        kind: "appname",
        question: "Store listing, question 1 of 3: what is your app's name exactly as it should appear on Google Play? (30 characters max)",
        help: "The name is the title shown under your icon on the store page. Play allows 30 characters.",
      },
      {
        key: "short_desc",
        label: "Short description",
        kind: "shortdesc",
        question: "Store listing, question 2 of 3: write the short description shown under the title on the store page. (80 characters max)",
        help: "One punchy sentence that says what the app does and why someone should install it. Play allows 80 characters.",
      },
      {
        key: "assets_ready",
        label: "Listing artwork",
        kind: "yesno",
        question: "Store listing, question 3 of 3: is your listing artwork ready — a 512×512 icon, at least 2 screenshots and a 1024×500 feature graphic? (yes or no)",
        help: "The wizard's Store assets card and Feature graphic tool can generate the icon, screenshots and feature graphic for you; you then upload them in the Play Console.",
      },
    ],
  },
  {
    key: "target_audience",
    label: "Target audience",
    fields: [
      {
        key: "age_groups",
        label: "Age groups",
        kind: "text",
        question: "Target audience, question 1 of 2: which age groups is your app aimed at? (e.g. 13+, 18+, or 13-17 and 18+)",
        help: "Play groups these as 13-17, 18-34, 35-44, 45-54, 55-64 and 65+. Pick every group the app is designed for.",
      },
      {
        key: "children",
        label: "Appeals to children",
        kind: "yesno",
        question: "Target audience, question 2 of 2: does your app appeal primarily to children? (yes or no)",
        help: "Apps designed for children trigger extra Play family-policy rules. If the app is aimed at general audiences or adults, answer no.",
      },
    ],
  },
  {
    key: "closed_test",
    label: "Closed test (12 testers, 14 days)",
    fields: [
      {
        key: "tester_count",
        label: "Testers opted in",
        kind: "min_testers",
        question: "Closed test, question 1 of 2: how many testers are opted in? New personal developer accounts need at least 12 before production access. (The Testers page invites them.)",
        help: "Open the Testers page in this app, add your testers' emails and invite them — each accepted invite counts toward the 12.",
      },
      {
        key: "duration",
        label: "Opt-in duration",
        kind: "yesno",
        question: "Closed test, question 2 of 2: have those testers been opted in for at least 14 days (or will they be by the time you release)? (yes or no)",
        help: "Play counts continuous opt-in time. If you just invited them, answer no and come back once 14 days have passed.",
      },
    ],
  },
];

const HELP_RE = /need help|help me|not sure|what is|what's|how do|how does|explain|guide me/i;

function parseFieldAnswer(kind: string, text: string): { ok: boolean; value?: string; error?: string } {
  const t = text.trim();
  switch (kind) {
    case "url": {
      const m = t.match(/https?:\/\/[^\s<>"']+/i);
      return m
        ? { ok: true, value: String(m[0]).slice(0, 500) }
        : { ok: false, error: "I need a full link starting with https:// — paste the URL of the page itself." };
    }
    case "yesno": {
      if (/^(y|yes|yeah|yep|sure|ok(?:ay)?|correct|done|ready|true|confirmed)\b/i.test(t)) return { ok: true, value: "yes" };
      if (/^(n|no|nope|nah|not yet|none|false)\b/i.test(t)) return { ok: true, value: "no" };
      return { ok: false, error: "This one just needs a yes or no." };
    }
    case "appname": {
      if (!t) return { ok: false, error: "Reply with the app name exactly as it should appear on the store." };
      if (t.length > 30) return { ok: false, error: `That name is ${t.length} characters — Play allows 30. Try a shorter one.` };
      return { ok: true, value: t };
    }
    case "shortdesc": {
      if (!t) return { ok: false, error: "Reply with the short description text." };
      if (t.length > 80) return { ok: false, error: `That description is ${t.length} characters — Play allows 80. Trim it down and send it again.` };
      return { ok: true, value: t };
    }
    case "min_testers": {
      const m = t.match(/\d+/);
      if (!m) return { ok: false, error: "Reply with a number of testers (Play requires at least 12)." };
      const n = parseInt(m[0], 10);
      if (n < 12) return { ok: false, error: `Only ${n} so far — Play requires at least 12 testers opted in before production access. The Testers page invites them in a few clicks.` };
      return { ok: true, value: String(n) };
    }
    default: {
      if (!t) return { ok: false, error: "That answer came through empty — send it again as text." };
      return { ok: true, value: t.slice(0, 500) };
    }
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const db = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const projectId = String(body.projectId || "");
    const step = String(body.step || "");
    if (!projectId || !ROUTED_STEPS[step]) {
      return Response.json({ error: "Step not routed through the orchestrator yet" }, { status: 400 });
    }

    const project = await db.entities.Project.get(projectId).catch(() => null);
    if (!project) return Response.json({ error: "Project not found" }, { status: 404 });

    // Play Store compliance state — release preparation walks every open form
    // one missing field at a time, so BuildBot collects each answer in chat.
    const checklist = await db.entities.PlayChecklistItem.filter({ project_id: projectId }, { limit: 100 }).catch(() => ({ items: [] }));
    let checklistUpdated = false;
    let llmReplyPrefix = "";
    const latestMessage = String(body.message ?? "");

    if (step === "promote") {
      const byKey = new Map((checklist.items || []).map((i) => [i.item_key, i]));
      const isCannedAction = body.isAction === undefined ? true : Boolean(body.isAction);
      const latest = latestMessage.trim();

      const findPending = () => {
        for (const form of PLAY_FORMS) {
          const summary = byKey.get(form.key);
          if (summary && summary.done) continue;
          for (const f of form.fields) {
            const rec = byKey.get(`${form.key}.${f.key}`);
            if (!(rec && rec.done)) return { form, field: f };
          }
        }
        return null;
      };

      // Try the typed message as the answer to the current question. A canned
      // step button never counts as an answer, and one message answers ONE
      // field (a privacy URL is not a data safety answer).
      let savedNote = "";
      let errorNote = "";
      if (!isCannedAction && latest && !HELP_RE.test(latest)) {
        const current = findPending();
        if (current) {
          const parsed = parseFieldAnswer(current.field.kind, latest);
          if (parsed.ok && parsed.value !== undefined) {
            const recKey = `${current.form.key}.${current.field.key}`;
            const existing = byKey.get(recKey);
            if (existing && existing.id) {
              await db.entities.PlayChecklistItem.update(existing.id, { done: true, value: parsed.value });
            } else {
              const created = await db.entities.PlayChecklistItem.create({ project_id: projectId, item_key: recKey, done: true, value: parsed.value });
              byKey.set(recKey, created);
            }
            checklistUpdated = true;
            const formNowComplete = !current.form.fields.some((f) => {
              const rec = byKey.get(`${current.form.key}.${f.key}`);
              return !(rec && rec.done);
            });
            if (formNowComplete) {
              // A form only checks off when every field is in.
              const summaryValue = current.form.key === "privacy_policy"
                ? (byKey.get("privacy_policy.url")?.value ?? "Completed")
                : "Completed";
              const summaryRec = byKey.get(current.form.key);
              if (summaryRec && summaryRec.id) {
                await db.entities.PlayChecklistItem.update(summaryRec.id, { done: true, value: summaryValue });
              } else {
                await db.entities.PlayChecklistItem.create({ project_id: projectId, item_key: current.form.key, done: true, value: summaryValue });
              }
              savedNote = `✓ ${current.form.label} complete.`;
            } else {
              savedNote = `Saved — ${current.field.label}: ${parsed.value}`;
            }
          } else {
            errorNote = parsed.error || "I couldn't use that answer — let's try again.";
          }
        }
      }

      const pending = findPending();
      if (pending) {
        // Ask for the next missing field without an LLM call or a credit, and
        // stay at the promote step.
        const askingHelp = !isCannedAction && HELP_RE.test(latest);
        let reply = "";
        if (errorNote) reply += `${errorNote}\n\n`;
        else if (savedNote) reply += `${savedNote}\n\n`;
        reply += askingHelp
          ? `No problem — here's what that question is really asking: ${pending.field.help}\n\n${pending.field.question}`
          : pending.field.question;
        // The user answers here; the Play Console side stays BuildBot's job.
        reply += "\n\nJust answer here and I'll carry the rest of the Play Store process for you.";
        await db.entities.ChatMessage.create({ project_id: projectId, role: "agent", content: reply, step });
        return Response.json({ reply, nextStep: step, summary: "", projectUpdates: {}, status: null, checklistUpdated });
      }

      // Every Play Store requirement is collected and saved — continue into
      // release preparation.
      llmReplyPrefix = "All Play Store compliance forms are complete and saved. ";
    }

    // Same payload shape the page sends to buildBotAgent today, assembled from
    // the stored project so the caller can never spoof the build context.
    const res = await base44.functions.invoke("buildBotAgent", {
      projectId,
      step,
      projectName: project.name,
      projectDescription: project.description || "",
      vibe: typeof project.vibe === "number" ? project.vibe : 50,
      buildPlan: project.build_plan || "",
      paletteCount: (project.palette || "").split(",").filter(Boolean).length,
      revisionCount: project.revision_count || 0,
      versionCode: project.version_code || 1,
      history: Array.isArray(body.history) ? body.history.slice(-10) : [],
      message: latestMessage,
      // Freshly collected answers continue straight into release preparation,
      // so the promote prompt runs even though the message was free chat.
      isAction: step === "promote" && checklistUpdated ? true : body.isAction,
      attachmentUris: Array.isArray(body.attachmentUris) ? body.attachmentUris : [],
    });
    const data = res && res.data ? res.data : null;
    if (!data || data.error) throw new Error((data && data.error) || "Agent error");

    // Persist the step work products server-side.
    const patch = {};
    const pu = data.projectUpdates || {};
    if (pu.name) patch.name = String(pu.name).slice(0, 100);
    if (pu.description) patch.description = String(pu.description).slice(0, 2000);
    if (step === "describe" && data.summary) patch.build_plan = String(data.summary).slice(0, 4000);
    if (step === "promote" && data.summary) patch.release_notes = String(data.summary).slice(0, 4000);
    const nextStep = data.nextStep;
    if (nextStep && nextStep !== step) {
      patch.wizard_step = nextStep;
      patch.status = STEP_TO_STATUS[nextStep] || project.status || "idea";
    }
    if (Object.keys(patch).length) {
      await db.entities.Project.update(projectId, patch);
    }

    // The agent's chat message is persisted here; the page renders the reply
    // without creating its own record.
    await db.entities.ChatMessage.create({
      project_id: projectId,
      role: "agent",
      content: String(llmReplyPrefix + (data.reply ?? "Done.")),
      step,
    });

    return Response.json({
      reply: String(llmReplyPrefix + (data.reply ?? "Done.")),
      nextStep: nextStep || step,
      summary: data.summary || "",
      projectUpdates: pu,
      status: patch.status || null,
      checklistUpdated,
    });
  } catch (err) {
    console.error("wizardOrchestrator: unhandled error", err);
    return Response.json({ error: (err && err.message) || "Orchestrator error" }, { status: 500 });
  }
}