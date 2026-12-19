import { base44 } from "@/api/base44Client";

// App keys are stored in AppConfig; service keys live in dashboard secrets and
// the backend reports presence only (never the values).
export const APP_KEYS = [
  { key: "fernet_key", label: "Fernet key" },
  { key: "ga_measurement_id", label: "Google Analytics ID" },
];

export const SERVICE_KEYS = [
  { key: "playServiceAccount", label: "Play Store service account" },
  { key: "slackWebhook", label: "Slack webhook" },
];

export async function loadKeyStatus() {
  const [values, svcRes] = await Promise.all([
    Promise.all(APP_KEYS.map((k) => base44.entities.AppConfig.filter({ key: k.key }, { limit: 1 }))),
    base44.functions.invoke("keyStatus", {}).catch(() => ({ data: {} })),
  ]);
  const app = {};
  APP_KEYS.forEach((k, i) => { app[k.key] = (values[i].items[0] && values[i].items[0].value) || ""; });
  const svc = svcRes.data || {};
  return { app, svc };
}

// Labels of every required key still missing (empty = all set).
export async function missingKeyLabels() {
  const { app, svc } = await loadKeyStatus();
  return [
    ...APP_KEYS.filter((k) => !app[k.key]).map((k) => k.label),
    ...SERVICE_KEYS.filter((k) => !svc[k.key]).map((k) => k.label),
  ];
}