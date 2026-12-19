import React from "react";
import { Rocket, Github, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ExportButton from "@/components/ExportButton";
import { fmtDate } from "@/lib/steps";

const STATUS_STYLES = {
  staging: { background: "var(--brand-warning)", color: "#fff", label: "Staging" },
  production: { background: "var(--brand-accent)", color: "#fff", label: "Production" },
  rolled_back: { background: "var(--brand-destructive)", color: "#fff", label: "Rolled back" },
};

const TRACK_LABELS = { internal: "Internal", alpha: "Alpha", beta: "Beta", production: "Production" };

export default function ReleaseCard({ release }) {
  const s = STATUS_STYLES[release.status] || STATUS_STYLES.staging;

  return (
    <div className="bb-card p-5 flex items-center gap-4 flex-wrap">
      <div className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--brand-muted)", color: "var(--brand-primary)" }}>
        <Rocket className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-sm flex items-center gap-2 flex-wrap">
          {release.project_name || "Project"} · {release.version}
          <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold" style={{ background: s.background, color: s.color }}>
            {s.label}
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full" style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}>
            {TRACK_LABELS[release.track] || release.track} track · {release.rollout_percent ?? 0}% rollout
          </span>
        </div>
        <div className="font-mono text-xs mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
          {(release.sha256 || "").slice(0, 8)}…{(release.sha256 || "").slice(-4)} · {fmtDate(release.created_date)}
        </div>
        {release.notes && (
          <p className="text-xs mt-1 m-0 line-clamp-2" style={{ color: "var(--brand-muted-foreground)" }}>{release.notes}</p>
        )}
      </div>
      <div className="flex items-center gap-2 ml-auto">
        {release.github_url && (
          <Button asChild variant="outline" size="sm" className="rounded-full font-semibold">
            <a href={release.github_url} target="_blank" rel="noreferrer">
              <Github className="w-4 h-4" /> Code
            </a>
          </Button>
        )}
        <ExportButton projectId={release.project_id} projectName={release.project_name} />
        <Button asChild variant="outline" size="sm" className="rounded-full font-semibold">
          <Link to={`/build/${release.project_id}`}>
            <ExternalLink className="w-4 h-4" /> Open
          </Link>
        </Button>
      </div>
    </div>
  );
}