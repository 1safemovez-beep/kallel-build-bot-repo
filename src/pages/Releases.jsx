import React, { useEffect, useState } from "react";
import { ExternalLink, Github } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import ReleaseHistoryTable from "@/components/ReleaseHistoryTable";
import { base44 } from "@/api/base44Client";
import { fmtDate } from "@/lib/steps";

export default function Releases() {
  const [releases, setReleases] = useState(null);

  useEffect(() => {
    base44.entities.Release.filter({}, { sort: "-created_date", limit: 50 }).then((res) => setReleases(res.items));
  }, []);

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto w-full">
      <h1 className="text-3xl font-bold m-0">Releases</h1>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Staged rollouts, gates and rollback history.
      </p>

      {releases === null ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
        </div>
      ) : releases.length === 0 ? (
        <div className="mt-6 rounded-xl bg-card border border-border p-12 text-center">
          <h3 className="font-heading font-bold m-0">No releases yet</h3>
          <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
            Promote a project in the wizard to stage its first release.
          </p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {releases.map((r) => (
            <div key={r.id} className="rounded-xl p-6 flex flex-col gap-3" style={{ background: "var(--brand-secondary)", color: "var(--brand-on-primary)" }}>
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className="font-heading text-xl font-bold m-0">{r.version} ({r.version_code})</h3>
                <StatusBadge status={r.status} />
                <span className="font-mono text-xs" style={{ opacity: 0.75 }}>
                  {r.sha256 ? `sha256 ${r.sha256.slice(0, 4)}…${r.sha256.slice(-4)}` : ""} · {r.track} → production
                </span>
                <span className="ml-auto text-xs" style={{ opacity: 0.6 }}>{fmtDate(r.created_date)}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,.15)" }}>
                <div className="h-full rounded-full" style={{ width: `${r.rollout_percent || 0}%`, background: "var(--brand-accent)" }} />
              </div>
              <p className="text-sm m-0" style={{ opacity: 0.8 }}>{r.notes || "No release notes."}</p>
              {r.github_url && (
                <a href={r.github_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold w-fit" style={{ color: "var(--brand-accent)" }}>
                  <Github className="w-4 h-4" /> {r.github_repo} <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {releases !== null && releases.length > 0 && (
        <div className="mt-8">
          <ReleaseHistoryTable releases={releases} />
        </div>
      )}
    </div>
  );
}