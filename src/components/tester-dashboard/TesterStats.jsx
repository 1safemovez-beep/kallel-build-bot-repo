import React from "react";
import { Users, CheckCircle2, AlertTriangle, CircleSlash } from "lucide-react";

const TONES = {
  neutral: { bg: "var(--brand-muted)", icon: "var(--brand-primary)" },
  ready: { bg: "rgba(31,191,143,0.14)", icon: "var(--brand-accent)" },
  warning: { bg: "rgba(232,154,30,0.16)", icon: "var(--brand-warning)" },
  idle: { bg: "var(--brand-muted)", icon: "var(--brand-muted-foreground)" },
};

function Tile({ label, value, tone, Icon }) {
  const t = TONES[tone] || TONES.neutral;
  return (
    <div className="rounded-xl bg-card border border-border p-4 flex items-center gap-3">
      <span
        className="flex items-center justify-center w-9 h-9 rounded-full shrink-0"
        style={{ background: t.bg, color: t.icon }}
      >
        <Icon className="w-4 h-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <div className="font-heading text-xl font-bold leading-none">{value}</div>
        <div className="text-[11px] font-semibold uppercase tracking-wide mt-1 truncate" style={{ color: "var(--brand-muted-foreground)" }}>
          {label}
        </div>
      </div>
    </div>
  );
}

export default function TesterStats({ stats }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Tile label="Testers" value={stats.total} tone="neutral" Icon={Users} />
      <Tile label="Up to date" value={stats.current} tone="ready" Icon={CheckCircle2} />
      <Tile label="Behind" value={stats.behind} tone="warning" Icon={AlertTriangle} />
      <Tile label="No install" value={stats.none} tone="idle" Icon={CircleSlash} />
    </div>
  );
}