import React from "react";

const TONES = {
  primary: { icon: "var(--brand-primary)", chip: "var(--brand-muted)" },
  warning: { icon: "var(--brand-warning)", chip: "rgba(232,154,30,.14)" },
  accent: { icon: "var(--brand-accent)", chip: "rgba(31,191,143,.14)" },
};

// One number in the pipeline summary row.
export default function StatTile({ label, value, hint, icon: Icon, tone = "primary" }) {
  const t = TONES[tone] || TONES.primary;
  return (
    <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span
          className="inline-flex items-center justify-center rounded-full shrink-0"
          style={{ width: 30, height: 30, background: t.chip, color: t.icon }}
        >
          {Icon && <Icon className="w-4 h-4" strokeWidth={1.75} />}
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
          {label}
        </span>
      </div>
      <div className="font-heading text-3xl font-bold leading-none" style={{ color: "var(--brand-text)" }}>
        {value}
      </div>
      {hint && (
        <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          {hint}
        </p>
      )}
    </div>
  );
}