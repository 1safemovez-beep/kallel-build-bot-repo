import React from "react";
import { Pencil } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const CHIP = {
  current: { background: "var(--brand-accent)", color: "var(--brand-text)" },
  behind: { background: "var(--brand-warning)", color: "var(--brand-text)" },
  none: { background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" },
};

// A tester's install state, compared with the newest release of the app they test.
export function installState(tester, latest) {
  if (!tester.installed_version) return "none";
  if (latest && latest.version !== tester.installed_version) return "behind";
  return "current";
}

export default function TesterVersionRow({ tester, latest, onEdit }) {
  const state = installState(tester, latest);
  const label =
    state === "none" ? "Not installed" : tester.installed_version;

  return (
    <div className="flex items-start gap-3 px-4 py-3 border-b last:border-b-0" style={{ borderColor: "var(--brand-border)" }}>
      <span
        className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 font-heading font-bold"
        style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}
      >
        {(tester.name || tester.email)[0].toUpperCase()}
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold truncate">{tester.name || tester.email.split("@")[0]}</span>
          <span
            className="text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
            style={CHIP[state]}
          >
            {label}
          </span>
        </div>
        <div className="text-xs truncate" style={{ color: "var(--brand-muted-foreground)" }}>
          {tester.email}
        </div>
        <div className="text-[11px] mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
          {tester.project_name || "No app recorded"}
          {latest ? ` · latest ${latest.version}` : ""}
          {tester.installed_at
            ? ` · updated ${formatDistanceToNow(new Date(tester.installed_at), { addSuffix: true })}`
            : ""}
        </div>
      </div>

      <button
        type="button"
        aria-label={`Update installed version for ${tester.email}`}
        title="Update installed version"
        className="bb-chat-btn shrink-0"
        style={{ width: 32, height: 32 }}
        onClick={() => onEdit(tester)}
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}