import React, { useState } from "react";
import { Check, Copy, ExternalLink, Loader2, Rocket, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { copyText } from "@/lib/clipboard";
import { PLAY_CONSOLE_URL, PLAY_FORMS, answersText } from "@/lib/playForms";

// Two ways to get the answers into Google Play: the bot pushes the store
// listing through the Play API, or the user pushes it themselves with
// copy-ready answers and links to each Play Console section.
export default function PlayPushChoices({ project, answers }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [copied, setCopied] = useState("");

  const botPush = async () => {
    setBusy(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke("playPublish", { projectId: project.id, action: "pushListing" });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      setResult({ ok: true, reply: d.reply });
    } catch (e) {
      const data = e && e.response && e.response.data;
      const hint = data && data.needsPlayAccess && data.accountEmail
        ? `Invite ${data.accountEmail} in Play Console → Users & permissions for ${data.packageName || "this app"}, then try again.`
        : "";
      setResult({ ok: false, error: (data && data.error) || (e && e.message) || "Google Play push failed.", hint });
    }
    setBusy(false);
  };

  const copyForm = async (form) => {
    if (await copyText(answersText(form, answers))) {
      setCopied(form.key);
      setTimeout(() => setCopied(""), 1500);
    }
  };

  return (
    <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--brand-muted)" }}>
      <span className="text-[11px] font-semibold" style={{ color: "var(--brand-text)" }}>Send your answers to Google Play</span>
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" className="rounded-full font-semibold shrink-0" style={{ background: "var(--brand-primary)" }} onClick={botPush} disabled={busy}>
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />} Bot pushes to Google
        </Button>
        <Button variant="outline" size="sm" className="rounded-full font-semibold shrink-0" onClick={() => setManualOpen((o) => !o)}>
          <Send className="w-3.5 h-3.5" /> I'll push to Google myself
        </Button>
      </div>
      {result && result.ok && (
        <p className="text-[11px] m-0" style={{ color: "var(--brand-accent)" }}>{result.reply}</p>
      )}
      {result && !result.ok && (
        <div className="flex flex-col gap-0.5">
          <p className="text-[11px] m-0" style={{ color: "var(--brand-destructive)" }}>{result.error}</p>
          {result.hint && <p className="text-[11px] m-0" style={{ color: "var(--brand-warning)" }}>{result.hint}</p>}
        </div>
      )}
      {manualOpen && (
        <div className="flex flex-col gap-1.5">
          <a href={PLAY_CONSOLE_URL} target="_blank" rel="noreferrer" className="text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
            Open Google Play Console <ExternalLink className="w-3 h-3" />
          </a>
          {PLAY_FORMS.map((form) => (
            <div key={form.key} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-semibold block" style={{ color: "var(--brand-text)" }}>{form.label}</span>
                <span className="text-[10px] block" style={{ color: "var(--brand-muted-foreground)" }}>{form.consoleHint}</span>
              </div>
              <button
                type="button"
                className="bb-chat-btn"
                style={{ width: 28, height: 28 }}
                aria-label={`Copy ${form.label} answers`}
                title="Copy your answers"
                onClick={() => copyForm(form)}
              >
                {copied === form.key ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          ))}
          <p className="text-[10px] m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Copy your answers, paste them into the matching Play Console section, then submit there. The bot can push the store listing (app name + short description) for you.
          </p>
        </div>
      )}
    </div>
  );
}