import React from "react";

export default function PushStateCard({ state, pushing }) {
  if (pushing) {
    return (
      <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-3">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
        <span className="text-sm font-semibold">Pushing source & docs to GitHub…</span>
      </div>
    );
  }
  if (!state) return null;

  if (state.pushed) {
    return (
      <div className="bg-card border border-border rounded-2xl p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold">{state.sourceComplete === false ? "Planning files pushed to project repo" : state.sourceComplete ? "Project repository updated" : "Linked GitHub repository"}</div>
          <div className="font-mono text-xs mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
            {state.repo}{state.files?.length ? ` · ${state.files.length} tracked files` : ""}
          </div>
          {state.warning && <p className="text-xs text-destructive mt-2">{state.warning}</p>}
        </div>
        <a
          href={state.url}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-semibold px-4 py-2 rounded-full shrink-0"
          style={{ background: "var(--brand-secondary)", color: "var(--brand-on-primary)" }}
        >
          Open repo
        </a>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="text-sm font-semibold">GitHub push skipped</div>
      <p className="text-xs mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        {state.reason || state.error || "Connect GitHub in Settings to push source & docs automatically."}
      </p>
      <a href="/settings" className="text-sm font-semibold mt-2 inline-block" style={{ color: "var(--brand-primary)" }}>
        Connect GitHub in Settings
      </a>
    </div>
  );
}