import { base44 } from "@/api/base44Client";

// Ordered Play prerequisites: a key → b API → c signing → d bundle → e Play access.
export const PREREQ_ORDER = ["service_account", "play_api", "signing", "aab", "play_access"];

// What each late wizard step needs before it is allowed to run.
export const STEP_REQUIREMENTS = {
  // Signing is the app's own job: creating the keystore and its certificate
  // needs nothing from Google, so the Sign step is never gated behind setup.
  cert: [],
  bubblewrap: ["signing", "aab"],
  twa: ["signing", "aab"],
  container: ["signing", "aab"],
  source: [],
};

export async function loadPlayPrereqs(projectId) {
  try {
    const res = await base44.functions.invoke("playPrereqs", { projectId });
    const d = res.data || {};
    return {
      items: d.items || [],
      buildOk: !!d.buildOk,
      publishOk: !!d.publishOk,
      blocked: d.blocked || null,
      accountEmail: d.accountEmail || "",
      packageName: d.packageName || "",
    };
  } catch (e) {
    const data = e && e.response && e.response.data;
    return {
      items: [],
      buildOk: false,
      publishOk: false,
      error: (data && data.error) || "Could not check the Play prerequisites just now.",
    };
  }
}

// Requirements still failing for a step (empty = the step may run).
export function missingForStep(step, prereqs) {
  const needs = STEP_REQUIREMENTS[step];
  if (!needs || !prereqs || !Array.isArray(prereqs.items) || !prereqs.items.length) return [];
  return prereqs.items.filter((i) => needs.includes(i.key) && !i.done);
}

export function fixHint(item) {
  switch (item && item.fix) {
    case "settings":
      return "Set the Play service account key in Settings → Secrets.";
    case "enable":
      return "Enable the Play Android Developer API in your Google Cloud project, then check again.";
    case "console":
      return "Invite the service account in Play Console → Users & permissions.";
    case "permission":
      return "In Play Console → Users & permissions, invite the service account email with \"Release to testing tracks\" (and \"Manage production releases\" for production), then check again.";
    case "sign":
      return "Go to the Sign step and lock your keystore password.";
    case "aab":
      return "Attach the compiled, signed .aab in the Google Play publishing card; a source ZIP is not an Android build.";
    default:
      return "";
  }
}