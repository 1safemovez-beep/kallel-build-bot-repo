import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Rocket } from "lucide-react";
import PipelineSection from "@/components/pipeline/PipelineSection";
import StatusBadge from "@/components/StatusBadge";

const TRACK_LABELS = {
  internal: "Internal test",
  alpha: "Alpha",
  beta: "Beta",
  production: "Production",
};

// Releases currently in flight, with their rollout progress.
export default function DeploymentProgressList({ releases }) {
  return (
    <PipelineSection
      title="Deployment progress"
      count={releases.length}
      icon={Rocket}
      subtitle="Where each live release stands right now."
      empty="No release is rolling out — promote a build to start one."
    >
      {releases.map((r, i) => {
        const percent = r.status === "production" ? 100 : r.rollout_percent || 0;
        return (
          <div
            key={r.id}
            className="flex flex-col gap-2 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--brand-border)" }}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold" style={{ color: "var(--brand-text)" }}>
                {r.project_name || "Project"} · {r.version}
              </span>
              <StatusBadge status={r.status} />
              <span className="ml-auto font-mono text-[11px]" style={{ color: "var(--brand-muted-foreground)" }}>
                {percent}%
              </span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--brand-muted)" }}>
              <div className="h-full rounded-full" style={{ width: `${percent}%`, background: "var(--brand-accent)" }} />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px]" style={{ color: "var(--brand-muted-foreground)" }}>
                {TRACK_LABELS[r.track] || r.track} → production
              </span>
              <Link
                to="/releases"
                className="ml-auto inline-flex items-center gap-1 text-xs font-semibold"
                style={{ color: "var(--brand-primary)" }}
              >
                Release detail <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        );
      })}
    </PipelineSection>
  );
}