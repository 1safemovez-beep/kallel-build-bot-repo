import React from "react";

const MAP = {
  idea: { label: "Idea", kind: "info" },
  designing: { label: "Designing", kind: "info" },
  tuning: { label: "Tuning", kind: "info" },
  doctor: { label: "In doctor", kind: "warning" },
  vaulted: { label: "Vaulted", kind: "ready" },
  promoted: { label: "Promoted", kind: "ready" },
  shipped: { label: "Shipped", kind: "ready" },
  staging: { label: "Staging", kind: "warning" },
  production: { label: "Production", kind: "ready" },
  rolled_back: { label: "Rolled back", kind: "error" },
  verified: { label: "Verified", kind: "ready" },
  archived: { label: "Archived", kind: "info" },
};

const STYLES = {
  ready: { background: "var(--brand-accent)", color: "var(--brand-text)" },
  warning: { background: "var(--brand-warning)", color: "var(--brand-text)" },
  error: { background: "var(--brand-destructive)", color: "var(--brand-on-primary)" },
  info: { background: "var(--brand-muted)", color: "var(--brand-text)" },
};

export default function StatusBadge({ status }) {
  const st = MAP[status] || MAP.idea;
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
      style={STYLES[st.kind]}
    >
      {st.label}
    </span>
  );
}