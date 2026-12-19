import React, { useState, useEffect } from "react";
import { KeyRound, CheckCircle2, AlertCircle, Loader2, Eye, EyeOff, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { SERVICE_KEYS, loadKeyStatus } from "@/lib/keyStatus";

const KEYS = [
  {
    key: "fernet_key",
    label: "Fernet key",
    hint: "Encrypts exported release files (44 characters).",
    placeholder: "Paste your Fernet key",
    valid: (v) => /^[A-Za-z0-9_-]{43}=$/.test(v),
    error: "A Fernet key is 44 characters (43 + '=') of URL-safe base64.",
  },
  {
    key: "ga_measurement_id",
    label: "Google Analytics ID",
    hint: "Records visits and build activity (G-XXXXXXXXXX).",
    placeholder: "G-XXXXXXXXXX",
    format: (v) => v.trim().toUpperCase(),
    valid: (v) => /^G-[A-Z0-9]{6,}$/.test(v.trim().toUpperCase()),
    error: "Measurement IDs look like G-XXXXXXXXXX.",
  },
];

const SERVICE_HINTS = {
  playServiceAccount: "Publishes releases to Google Play.",
  slackWebhook: "Sends build alerts to your Slack channel.",
};

// Wizard sidebar card: checks every app key, and prompts the user to type any
// that is still missing. Saved keys are masked with a reveal toggle.
export default function KeyPromptCard() {
  const [state, setState] = useState(null); // key -> stored value ("" = missing)
  const [drafts, setDrafts] = useState({}); // key -> typed value
  const [show, setShow] = useState({});
  const [service, setService] = useState(null); // service key -> boolean (set or not)
  const [saving, setSaving] = useState(null);
  const [errors, setErrors] = useState({});

  // Load key status now and re-check every 30s so keys set in Settings or the
  // dashboard appear without a reload.
  useEffect(() => {
    let alive = true;
    const load = () =>
      loadKeyStatus().then(({ app, svc }) => {
        if (!alive) return;
        setState(app);
        setService(svc);
      });
    load().catch(() => alive && setState({}));
    const iv = setInterval(() => load().catch(() => {}), 30000);
    return () => { alive = false; clearInterval(iv); };
  }, []);

  const save = async (def) => {
    const raw = (drafts[def.key] || "").trim();
    if (!raw) return;
    const value = def.format ? def.format(raw) : raw;
    if (!def.valid(value)) {
      setErrors((e) => ({ ...e, [def.key]: def.error }));
      return;
    }
    setSaving(def.key);
    try {
      const existing = await base44.entities.AppConfig.filter({ key: def.key }, { limit: 1 });
      if (existing.items[0]) await base44.entities.AppConfig.update(existing.items[0].id, { value });
      else await base44.entities.AppConfig.create({ key: def.key, value });
      setState((s) => ({ ...s, [def.key]: value }));
      setDrafts((d) => ({ ...d, [def.key]: "" }));
      setErrors((e) => ({ ...e, [def.key]: "" }));
    } catch (e) {
      setErrors((errs) => ({ ...errs, [def.key]: (e && e.message) || "Save failed" }));
    }
    setSaving(null);
  };

  if (state === null) {
    return (
      <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-2">
        <KeyRound className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>Keys</span>
        <Loader2 className="w-4 h-4 animate-spin ml-auto" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  const missingCount = KEYS.filter((k) => !state[k.key]).length
    + SERVICE_KEYS.filter((k) => !service || !service[k.key]).length;

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <KeyRound className="w-3.5 h-3.5" /> Keys
        {missingCount > 0 ? (
          <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(232,154,30,0.15)", color: "var(--brand-warning)" }}>
            {missingCount} missing
          </span>
        ) : (
          <CheckCircle2 className="w-4 h-4 ml-auto" style={{ color: "var(--brand-accent)" }} />
        )}
      </div>

      {KEYS.map((def) => {
        const set = !!state[def.key];
        return (
          <div key={def.key} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              {set
                ? <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--brand-accent)" }} />
                : <AlertCircle className="w-4 h-4 shrink-0" style={{ color: "var(--brand-warning)" }} />}
              <span className="text-sm" style={{ color: set ? "var(--brand-text)" : "var(--brand-muted-foreground)" }}>{def.label}</span>
              {set && (
                <button aria-label={show[def.key] ? "Hide key" : "Show key"} className="ml-auto p-1 rounded-full hover:bg-muted" onClick={() => setShow((v) => ({ ...v, [def.key]: !v[def.key] }))}>
                  {show[def.key] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
            {!set ? (
              <>
                <div className="flex items-center gap-1.5 pl-6">
                  <input
                    type="password"
                    placeholder={def.placeholder}
                    value={drafts[def.key] || ""}
                    onChange={(e) => setDrafts((d) => ({ ...d, [def.key]: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && save(def)}
                    className="h-8 w-full rounded-lg border px-2 text-xs bg-background"
                    style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
                  />
                  <button
                    aria-label={`Save ${def.label}`}
                    className="p-1.5 rounded-full hover:bg-muted shrink-0"
                    disabled={saving === def.key}
                    onClick={() => save(def)}
                  >
                    {saving === def.key
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "var(--brand-primary)" }} />
                      : <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "var(--brand-primary)" }} />}
                  </button>
                </div>
                {errors[def.key] && (
                  <p className="text-xs m-0 pl-6" style={{ color: "var(--brand-destructive)" }}>{errors[def.key]}</p>
                )}
              </>
            ) : show[def.key] ? (
              <span className="text-xs pl-6 font-mono truncate" style={{ color: "var(--brand-muted-foreground)" }}>{state[def.key]}</span>
            ) : (
              <span className="text-xs pl-6" style={{ color: "var(--brand-muted-foreground)" }}>Saved ••••••</span>
            )}
          </div>
        );
      })}

      {SERVICE_KEYS.map((def) => {
        const set = !!(service && service[def.key]);
        return (
          <div key={def.key} className="flex items-start gap-2 py-1.5">
            {set
              ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--brand-accent)" }} />
              : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--brand-warning)" }} />}
            <div className="min-w-0 flex-1">
              <span className="text-sm" style={{ color: set ? "var(--brand-text)" : "var(--brand-muted-foreground)" }}>{def.label}</span>
              <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>{SERVICE_HINTS[def.key]}</p>
              {/* A saved key that cannot be used (wrong format) says why here. */}
              {!set && service && service[`${def.key}Error`] && (
                <p className="text-xs m-0 mt-1" style={{ color: "var(--brand-destructive)" }}>{service[`${def.key}Error`]}</p>
              )}
            </div>
            {set ? (
              <span className="text-xs font-semibold shrink-0" style={{ color: "var(--brand-accent)" }}>Connected</span>
            ) : (
              <Link to="/settings" className="text-xs font-semibold shrink-0 inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
                <Settings className="w-3 h-3" /> Set up
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}