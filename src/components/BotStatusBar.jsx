import React from "react";
import { AlertCircle, CheckCircle2, Hammer, Loader2, MessageCircle, Search } from "lucide-react";

// The standing status vocabulary for every bot in the studio, always visible:
// Thinking · Waiting for input · Reviewing · Generating · Completing · Failed.
const STATES = {
  thinking: { label: "Thinking", icon: Loader2, color: "var(--brand-primary)" },
  waiting: { label: "Waiting for input", icon: MessageCircle, color: "var(--brand-muted-foreground)" },
  reviewing: { label: "Reviewing", icon: Search, color: "var(--brand-primary)" },
  generating: { label: "Generating", icon: Hammer, color: "var(--brand-primary)" },
  completing: { label: "Completing", icon: CheckCircle2, color: "var(--brand-accent)" },
  failed: { label: "Failed", icon: AlertCircle, color: "var(--brand-destructive)" },
};

export default function BotStatusBar({ state = "waiting", reason = "" }) {
  const s = STATES[state] || STATES.waiting;
  const Icon = s.icon;
  return (
    <div
      className="flex items-start gap-2 rounded-full px-3 py-1.5 w-fit max-w-full"
      style={{ background: "var(--brand-muted)" }}
      role="status"
      aria-live="polite"
    >
      <Icon className={"w-3.5 h-3.5 mt-0.5 shrink-0 " + (state === "thinking" || state === "generating" ? "animate-spin" : "")} style={{ color: s.color }} />
      <span className="text-xs font-semibold" style={{ color: s.color }}>{s.label}</span>
      {reason ? (
        <span className="text-xs min-w-0" style={{ color: "var(--brand-muted-foreground)" }}>· {reason}</span>
      ) : null}
    </div>
  );
}