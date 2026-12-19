import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Package } from "lucide-react";
import PipelineSection from "@/components/pipeline/PipelineSection";
import { fmtDate } from "@/lib/steps";

// AABs that are hashed and stored but not yet promoted into a release.
export default function PendingAabList({ revisions, projectsById }) {
  return (
    <PipelineSection
      title="Pending AAB files"
      count={revisions.length}
      icon={Package}
      subtitle="Verified bundles sitting in the vault, waiting to be promoted to a release."
      empty="No bundles waiting — the next build you bubble-wrap shows up here."
    >
      {revisions.map((r, i) => {
        const project = projectsById[r.project_id];
        return (
          <div
            key={r.id}
            className="flex items-start justify-between gap-3 py-3"
            style={{ borderTop: i === 0 ? "none" : "1px solid var(--brand-border)" }}
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate" style={{ color: "var(--brand-text)" }}>
                {project ? project.name : r.project_name || "Deleted project"}
              </div>
              <div className="font-mono text-[11px] mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
                v{r.version_code} · {r.size_kb ? `${r.size_kb} KB` : "size unknown"}
                {r.sha256 ? ` · ${r.sha256.slice(0, 6)}…${r.sha256.slice(-4)}` : ""}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
                {fmtDate(r.created_date)}
              </div>
            </div>
            {project && (
              <Link
                to={`/build/${project.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                style={{ color: "var(--brand-primary)" }}
              >
                Open build <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        );
      })}
    </PipelineSection>
  );
}