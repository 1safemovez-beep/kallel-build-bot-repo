import React, { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, CircleDot, Loader2, ExternalLink, RefreshCw, Lock, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import { PREREQ_ORDER, STEP_REQUIREMENTS, fixHint } from "@/lib/playPrereqs";

// The Play pipeline in order: a key, b API, c signing, d bundle. Later steps
// stay locked — with the plain reason — until the earlier ones pass.
export default function PlayPrereqGate({ prereqs, loading, step, onGoStep, onRefresh }) {
  const needs = STEP_REQUIREMENTS[step] || PREREQ_ORDER;
  const [copied, setCopied] = useState("");
  const copyEmail = async (value) => {
    if (!value) return;
    if (await copyText(value)) {
      setCopied("email");
      setTimeout(() => setCopied(""), 1500);
    }
  };
  if (loading && !prereqs) {
    return (
      <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-2 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking the Play steps…
      </div>
    );
  }
  const items = (prereqs && prereqs.items) || [];
  if (!items.length) {
    return prereqs && prereqs.error ? (
      <div className="bg-card border border-border rounded-2xl p-4 text-xs" style={{ color: "var(--brand-destructive)" }}>
        {prereqs.error}
      </div>
    ) : null;
  }

  const ordered = PREREQ_ORDER.map((k) => items.find((i) => i.key === k)).filter(Boolean);
  const locked = ordered.filter((i) => needs.includes(i.key) && !i.done);

  return (
    <div className="bg-card border rounded-2xl p-4 flex flex-col gap-2" style={{ borderColor: locked.length ? "var(--brand-warning)" : "var(--brand-border)" }}>
      <div className="flex items-center gap-2">
        <Lock className="w-3.5 h-3.5" style={{ color: locked.length ? "var(--brand-warning)" : "var(--brand-accent)" }} />
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
          Play prerequisites · in this order
        </span>
        {onRefresh && (
          <button type="button" aria-label="Check again" className="ml-auto p-1 rounded-full" style={{ color: "var(--brand-muted-foreground)" }} onClick={onRefresh}>
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {ordered.map((it, i) => (
        <div key={it.key} className="flex items-start gap-2">
          {it.done ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--brand-accent)" }} />
          ) : (
            <CircleDot className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--brand-warning)" }} />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>
              {i + 1}. {it.label}
            </div>
            <div className="text-[11px]" style={{ color: it.done ? "var(--brand-muted-foreground)" : "var(--brand-destructive)" }}>
              {it.reason}
            </div>
            {!it.done && fixHint(it) && (
              <div className="text-[11px] mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>{fixHint(it)}</div>
            )}
            {!it.done && it.fix === "enable" && it.enableUrl && (
              <a href={it.enableUrl} target="_blank" rel="noreferrer" className="text-[11px] font-semibold inline-flex items-center gap-1 mt-0.5" style={{ color: "var(--brand-primary)" }}>
                Open Google Cloud <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {!it.done && it.fix === "settings" && (
              <Link to="/settings" className="text-[11px] font-semibold inline-flex items-center gap-1 mt-0.5" style={{ color: "var(--brand-primary)" }}>
                Open Settings <ExternalLink className="w-3 h-3" />
              </Link>
            )}
            {!it.done && it.fix === "permission" && (
              <div className="mt-1 flex flex-col gap-1">
                {it.accountEmail && (
                  <div className="flex items-center gap-1.5">
                    <input
                      readOnly
                      value={it.accountEmail}
                      onFocus={(e) => e.target.select()}
                      onClick={(e) => e.target.select()}
                      className="min-w-0 flex-1 rounded-lg border px-2 py-1 text-[10px] font-mono"
                      style={{ color: "var(--brand-text)", background: "var(--brand-muted)", borderColor: "var(--brand-border)" }}
                    />
                    <button type="button" className="bb-chat-btn" style={{ width: 26, height: 26 }} aria-label="Copy service account email" title="Copy service account email" onClick={() => copyEmail(it.accountEmail)}>
                      {copied === "email" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                )}
                <a href={it.consoleUrl || "https://play.google.com/console/users"} target="_blank" rel="noreferrer" className="text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
                  Open Play Console → Users &amp; permissions <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
            {!it.done && it.fix === "aab" && (
              <a href="#play-publishing" className="text-[11px] font-semibold text-primary inline-block mt-1">Attach signed AAB</a>
            )}
            {!it.done && it.fix === "sign" && onGoStep && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full text-[11px] h-6 px-2 mt-1"
                onClick={() => onGoStep(it.fix === "sign" ? "cert" : "bubblewrap")}
              >
                Go to {it.fix === "sign" ? "Sign" : "Bubblewrap"}
              </Button>
            )}
          </div>
        </div>
      ))}

      {locked.length > 0 ? (
        <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>
          This step stays locked until {locked[0].label.toLowerCase()} passes — nothing runs and no credit is spent.
        </p>
      ) : step === "cert" ? (
        <p className="text-xs m-0" style={{ color: "var(--brand-accent)" }}>
          Signing runs here without any Google setup — the two Play items above are only needed before the upload.
        </p>
      ) : (
        <p className="text-xs m-0" style={{ color: "var(--brand-accent)" }}>
          Everything this step needs has passed.
        </p>
      )}
    </div>
  );
}