// The real Google Play Console compliance questions — one field per question.
// Keys mirror base44/functions/wizardOrchestrator/entry.ts (PLAY_FORMS), so an
// answer saved from this form and one collected in chat are the same
// PlayChecklistItem record: item_key "form.field" holds the answer and the
// summary record item_key "form" checks the form off once every field is in.

export const PLAY_CONSOLE_URL = "https://play.google.com/console";

export const PLAY_FORMS = [
  {
    key: "privacy_policy",
    label: "Privacy policy",
    consoleHint: "Play Console → App content → Privacy policy",
    botPushes: false,
    fields: [
      {
        key: "url",
        label: "Privacy policy URL",
        kind: "url",
        question: "Paste the URL of your privacy policy page (it must start with https:// — you can host it anywhere public).",
        help: "A public page describing what data the app collects and how it is used. The Play Store checklist card's “Kallel writes it” button writes and hosts one for this build.",
      },
    ],
  },
  {
    key: "data_safety",
    label: "Data safety form",
    consoleHint: "Play Console → App content → Data safety",
    botPushes: false,
    fields: [
      {
        key: "collected",
        label: "Data collected",
        kind: "text",
        question: "What data does your app collect, if any?",
        help: "List every piece of user data the app collects or transmits — names, emails, addresses, location, photos, usage data — or answer 'none'.",
      },
      {
        key: "encrypted",
        label: "Encrypted in transit",
        kind: "yesno",
        question: "Is the data your app sends over the network encrypted in transit?",
        help: "Every Base44 app talks to its backend over HTTPS, so if the app connects to any server the answer is yes.",
      },
      {
        key: "deletable",
        label: "Data deletion",
        kind: "yesno",
        question: "Can users request that their data be deleted?",
        help: "Play wants a path for users to ask you to delete their data. If your app has any contact or support route, answer yes.",
      },
    ],
  },
  {
    key: "content_rating",
    label: "Content rating questionnaire (IARC)",
    consoleHint: "Play Console → App content → Content rating",
    botPushes: false,
    fields: [
      {
        key: "violence",
        label: "Violence",
        kind: "yesno",
        question: "Does the app contain any violence, real or animated?",
        help: "This covers depictions of fighting, gore or harm in text, images or gameplay. Productivity and tool apps usually answer no.",
      },
      {
        key: "sexual",
        label: "Sexual content",
        kind: "yesno",
        question: "Does the app contain any sexual content or nudity?",
        help: "Any suggestive imagery, text or themes count. Most utility apps answer no.",
      },
      {
        key: "gambling",
        label: "Gambling",
        kind: "yesno",
        question: "Does the app include gambling or simulated gambling of any kind?",
        help: "This includes casino-style games, loot mechanics tied to real money, and betting features.",
      },
      {
        key: "drugs",
        label: "Drugs, alcohol, tobacco",
        kind: "yesno",
        question: "Does the app reference or promote drugs, alcohol or tobacco?",
        help: "Mentioning these in a neutral or educational way still counts as a reference.",
      },
      {
        key: "user_chat",
        label: "Open user chat",
        kind: "yesno",
        question: "Does the app include open user-to-user chat or sharing that is not moderated?",
        help: "Any feature where users post content others can see, without you reviewing it first, is open sharing.",
      },
    ],
  },
  {
    key: "store_listing",
    label: "Store listing",
    consoleHint: "Play Console → Grow → Store presence → Main store listing",
    botPushes: true,
    fields: [
      {
        key: "app_name",
        label: "App name",
        kind: "appname",
        question: "What is your app's name exactly as it should appear on Google Play? (30 characters max)",
        help: "The name is the title shown under your icon on the store page. Play allows 30 characters.",
      },
      {
        key: "short_desc",
        label: "Short description",
        kind: "shortdesc",
        question: "Write the short description shown under the title on the store page. (80 characters max)",
        help: "One punchy sentence that says what the app does and why someone should install it. Play allows 80 characters.",
      },
      {
        key: "assets_ready",
        label: "Listing artwork",
        kind: "yesno",
        question: "Is your listing artwork ready — a 512×512 icon, at least 2 screenshots and a 1024×500 feature graphic?",
        help: "The wizard's Store assets card and Feature graphic tool can generate the icon, screenshots and feature graphic for you; you then upload them in the Play Console.",
      },
    ],
  },
  {
    key: "target_audience",
    label: "Target audience",
    consoleHint: "Play Console → App content → Target audience and content",
    botPushes: false,
    fields: [
      {
        key: "age_groups",
        label: "Age groups",
        kind: "text",
        question: "Which age groups is your app aimed at?",
        help: "Play groups these as 13-17, 18-34, 35-44, 45-54, 55-64 and 65+. Pick every group the app is designed for.",
      },
      {
        key: "children",
        label: "Appeals to children",
        kind: "yesno",
        question: "Does your app appeal primarily to children?",
        help: "Apps designed for children trigger extra Play family-policy rules. If the app is aimed at general audiences or adults, answer no.",
      },
    ],
  },
  {
    key: "closed_test",
    label: "Closed test (12 testers, 14 days)",
    consoleHint: "Play Console → Test and release → Testing → Closed testing",
    botPushes: false,
    fields: [
      {
        key: "tester_count",
        label: "Testers opted in",
        kind: "min_testers",
        question: "How many testers are opted in? New personal developer accounts need at least 12 before production access.",
        help: "Open the Testers page in this app, add your testers' emails and invite them — each accepted invite counts toward the 12.",
      },
      {
        key: "duration",
        label: "Opt-in duration",
        kind: "yesno",
        question: "Have those testers been opted in for at least 14 days (or will they be by the time you release)?",
        help: "Play counts continuous opt-in time. If you just invited them, answer no and come back once 14 days have passed.",
      },
    ],
  },
];

// Same validation the chat flow uses (wizardOrchestrator.parseFieldAnswer).
export function parseAnswer(kind, raw) {
  const t = String(raw ?? "").trim();
  switch (kind) {
    case "url": {
      const m = t.match(/https?:\/\/[^\s<>"']+/i);
      return m
        ? { ok: true, value: String(m[0]).slice(0, 500) }
        : { ok: false, error: "Needs a full link starting with https://" };
    }
    case "yesno": {
      if (/^(y|yes|yeah|yep|sure|ok(?:ay)?|correct|done|ready|true|confirmed)\b/i.test(t)) return { ok: true, value: "yes" };
      if (/^(n|no|nope|nah|not yet|none|false)\b/i.test(t)) return { ok: true, value: "no" };
      return { ok: false, error: "This one just needs a yes or no." };
    }
    case "appname": {
      if (!t) return { ok: false, error: "Enter the app name exactly as it should appear on the store." };
      if (t.length > 30) return { ok: false, error: `That name is ${t.length} characters — Play allows 30.` };
      return { ok: true, value: t };
    }
    case "shortdesc": {
      if (!t) return { ok: false, error: "Enter the short description text." };
      if (t.length > 80) return { ok: false, error: `That description is ${t.length} characters — Play allows 80.` };
      return { ok: true, value: t };
    }
    case "min_testers": {
      const m = t.match(/\d+/);
      if (!m) return { ok: false, error: "Enter a number of testers (Play requires at least 12)." };
      const n = parseInt(m[0], 10);
      if (n < 12) return { ok: false, error: `Only ${n} so far — Play requires at least 12 testers opted in.` };
      return { ok: true, value: String(n) };
    }
    default: {
      if (!t) return { ok: false, error: "That answer is empty — type your answer." };
      return { ok: true, value: t.slice(0, 500) };
    }
  }
}

// Plain-text copy of one form's answers, ready to paste into Play Console.
export function answersText(form, answers) {
  const lines = form.fields.map((f) => {
    const v = answers[`${form.key}.${f.key}`];
    return `${f.label}: ${v || "(not answered)"}`;
  });
  return `${form.label}\n${form.consoleHint}\n\n${lines.join("\n")}`;
}