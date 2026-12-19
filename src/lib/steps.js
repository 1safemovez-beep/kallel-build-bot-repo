export const WIZARD_STEPS = [
  { key: "describe", label: "Describe" },
  { key: "design", label: "Design" },
  { key: "tune", label: "Tune" },
  { key: "doctor", label: "Play Doctor" },
  { key: "vault", label: "Vault" },
  { key: "promote", label: "Promote" },
  // Corrected order: signing comes before the bundle, and the bundle before
  // anything that wraps or ships it. Each step is gated by the Play prereqs.
  { key: "cert", label: "Sign" },
  { key: "bubblewrap", label: "Bubblewrap" },
  { key: "twa", label: "TWA" },
  { key: "container", label: "Container" },
  { key: "source", label: "ZIP" },
];

export const STEP_TO_STATUS = {
  describe: "idea", design: "designing", tune: "tuning", doctor: "doctor",
  vault: "vaulted", promote: "promoted", bubblewrap: "promoted", cert: "promoted",
  twa: "promoted", container: "shipped", source: "shipped",
};

export const STATUS_TO_STEP = {
  idea: "describe", designing: "design", tuning: "tune", doctor: "doctor",
  vaulted: "vault", promoted: "promote", shipped: "source",
};

// Steps routed through the wizardOrchestrator middle tier (phase 1: describe).
// Routed steps persist their data server-side; the page applies local state only.
export const ORCHESTRATOR_STEPS = ["describe", "promote"];

export const STEP_ACTIONS = {
  describe: { label: "Build this idea", text: "Here is my idea. Turn it into a concrete build plan." },
  design: { label: "Generate design", text: "Design the app: home screen, palette, layout and key screens." },
  tune: { label: "Lock vibe & continue", text: "I have set the vibe dial. Confirm the design direction." },
  doctor: { label: "Run Play Doctor", text: "Run a Play Doctor pre-flight check on this build." },
  vault: { label: "Snapshot to vault", text: "Snapshot this build into the library vault." },
  promote: { label: "Prepare release", text: "Prepare the release notes and staged rollout plan." },
  bubblewrap: { label: "Build AAB", text: "Produce the Android App Bundle with bubblewrap." },
  cert: { label: "Sign & certify", text: "Sign the bundle and generate the fingerprint and certificate." },
  twa: { label: "Build TWA", text: "Build the Trusted Web Activity wrapper from the signed bundle." },
  container: { label: "Package container", text: "Package the signed bundle into a container." },
  source: { label: "Export ZIP", text: "Export the full source code ZIP for this build." },
};

export function randSha256() {
  const chars = "0123456789abcdef";
  let s = "";
  for (let i = 0; i < 64; i++) s += chars[Math.floor(Math.random() * 16)];
  return s;
}

export function slugify(name) {
  return (name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
}

export function fmtDate(d) {
  if (!d) return "";
  try {
    return new Date(d).toLocaleDateString();
  } catch (_e) {
    return "";
  }
}