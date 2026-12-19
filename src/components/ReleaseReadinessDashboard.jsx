import React from "react";
import { WIZARD_STEPS } from "@/lib/steps";
import { MANUAL_ITEMS } from "@/components/PlayChecklistCard";

// Release readiness dashboard: overall verdict (release-gate card from the
// design system), checklist progress bar and build status indicators.
export default function ReleaseReadinessDashboard({ project, step, issues, checklistRemaining, checklistReady }) {
  const stepLabel = (WIZARD_STEPS.find((s) => s.key === step) || {}).label || step;
  const aabReady = (project.revision_count || 0) > 0 || ["promoted", "shipped"].includes(project.status);
  const total = MANUAL_ITEMS.length + 2;
  const manualDone = total - 2 - (checklistRemaining || []).length;
  const doneCount = Math.max(0, manualDone) + 1 + (aabReady ? 1 : 0);
  const percent = Math.round((doneCount / total) * 100);

  const score = project.doctor_score || 0;
  const errors = (issues || []).filter((i) => i.severity === "error").length;
  const warnings = (issues || []).filter((i) => i.severity === "warning").length;
  const doctorReady = score >= 80 && errors === 0;
  const loaded = checklistReady !== null; // checklist not fetched yet
  const checklistComplete = (checklistRemaining || []).length === 0;
  const ready = loaded && doctorReady && checklistComplete;

  const indicators = [
    { label: "Build stage", value: stepLabel, tone: "info" },
    { label: "Play Doctor", value: `${score}/100 · ${errors} error${errors === 1 ? "" : "s"}${warnings ? ` · ${warnings} warning${warnings === 1 ? "" : "s"}` : ""} (needs 80+)`, tone: doctorReady ? "ok" : "warn" },
    { label: "Signed AAB", value: aabReady ? "In the vault" : "No revision yet", tone: aabReady ? "ok" : "warn" },
    { label: "Play Store checklist", value: loaded ? `${doneCount}/${total} complete` : "Checking…", tone: loaded && checklistComplete ? "ok" : "warn" },
    { label: "Release gate", value: ready ? "Unlocked" : "Locked", tone: ready ? "ok" : "info" },
  ];

  return (
    <div className="rrd" data-testid="release-readiness-dashboard">
      <style>{`
        .rrd{background:var(--brand-secondary);color:var(--brand-on-primary);border-radius:var(--brand-radius-lg);box-shadow:var(--brand-shadow-md);padding:var(--brand-sp-6) var(--brand-sp-5) var(--brand-sp-5);font-family:var(--brand-font-body);display:flex;flex-direction:column;gap:var(--brand-sp-3);transition:box-shadow .2s}
        .rrd:hover{box-shadow:var(--brand-shadow-lg)}
        .rrd .e{font-size:12px;font-weight:var(--brand-font-weight-semibold);text-transform:uppercase;letter-spacing:.06em;color:var(--brand-accent)}
        .rrd h3{margin:0;font-family:var(--brand-font-heading);font-size:24px;font-weight:var(--brand-font-weight-bold);letter-spacing:-.02em}
        .rrd .code{font-family:ui-monospace,monospace;font-size:12px;opacity:.75}
        .rrd .bar{height:6px;background:rgba(255,255,255,.15);border-radius:var(--brand-radius-full);overflow:hidden}
        .rrd .bar i{display:block;width:${percent}%;height:100%;background:var(--brand-accent);transition:width .4s ease}
        .rrd .note{margin:0;font-size:13px;opacity:.8;line-height:1.55}
        .rrd ul{list-style:none;margin:0;padding:0;border-top:1px solid rgba(255,255,255,.15)}
        .rrd li{display:flex;align-items:center;gap:var(--brand-sp-2);padding:var(--brand-sp-2) 0;border-bottom:1px solid rgba(255,255,255,.15);font-size:14px}
        .rrd .d{width:8px;height:8px;border-radius:var(--brand-radius-full);flex:none}
        .rrd .ok{background:var(--brand-accent)}
        .rrd .warn{background:var(--brand-warning)}
        .rrd .info{background:rgba(255,255,255,.45)}
        .rrd .lab{font-weight:var(--brand-font-weight-medium)}
        .rrd .val{margin-left:auto;font-size:12px;opacity:.85;text-align:right}
        .rrd .verdict{margin-left:auto;display:inline-flex;align-items:center;padding:2px 10px;border-radius:var(--brand-radius-full);font-size:12px;line-height:18px;font-weight:var(--brand-font-weight-semibold);white-space:nowrap}
        .rrd .v-ready{background:var(--brand-accent);color:var(--brand-text)}
        .rrd .v-not{background:var(--brand-warning);color:var(--brand-text)}
      `}</style>
      <div className="flex items-center gap-3 flex-wrap">
        <span className="e">Release readiness</span>
        <span className={ready ? "verdict v-ready" : "verdict v-not"} data-testid="readiness-verdict">
          {ready ? "Ready to release" : loaded ? "Not ready yet" : "Checking…"}
        </span>
      </div>
      <h3>{ready ? "Everything is checked" : "What's left before release"}</h3>
      <span className="code">v{project.version_code || 1}.0.0 · r{project.revision_count || 0} · {doneCount}/{total} checklist</span>
      <div className="bar"><i /></div>
      <p className="note">
        {ready
          ? "Doctor passed and the Play Store checklist is complete. Approve and promote when ready."
          : loaded
            ? `${checklistRemaining.length} checklist item${checklistRemaining.length === 1 ? "" : "s"} open${doctorReady ? "" : `, Play Doctor at ${score}/100 (needs 80+)`}.`
            : "Checking the Play Store checklist…"}
      </p>
      <ul>
        {indicators.map((it) => (
          <li key={it.label}>
            <span className={`d ${it.tone}`} />
            <span className="lab">{it.label}</span>
            <span className="val">{it.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}