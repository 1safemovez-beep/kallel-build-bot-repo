import React, { useEffect, useState } from "react";
import { History, Loader2, Github, ExternalLink } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { fmtDate } from "@/lib/steps";

const STATUS_STYLES = {
  staging: { background: "var(--brand-warning)", color: "#fff", label: "Staging" },
  production: { background: "var(--brand-accent)", color: "#fff", label: "Production" },
  rolled_back: { background: "var(--brand-destructive)", color: "#fff", label: "Rolled back" },
};

const TRACK_LABELS = { internal: "Internal", alpha: "Alpha", beta: "Beta", production: "Production" };

const slug = (name) => (name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";

export default function ReleaseHistoryTable({ releases }) {
  const [copies, setCopies] = useState(null); // ReleaseCopy records by project
  const [busy, setBusy] = useState(null); // `${releaseId}:${field}` while signing

  useEffect(() => {
    let alive = true;
    base44.entities.ReleaseCopy.filter({}, { sort: "-created_date", limit: 200 })
      .then((res) => alive && setCopies(res.items))
      .catch(() => alive && setCopies([]));
    return () => { alive = false; };
  }, []);

  const findCopy = (r) => {
    if (!copies) return null;
    return (
      copies.find((c) => c.project_id === r.project_id && c.version_code === r.version_code) ||
      copies.find((c) => c.project_id === r.project_id) ||
      null
    );
  };

  // Signs the private stored artifact and triggers a browser download.
  const download = async (r, copy, field, ext) => {
    const busyKey = `${r.id}:${field}`;
    setBusy(busyKey);
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: copy[field] });
      const a = document.createElement("a");
      a.href = signed_url;
      a.download = `${slug(r.project_name)}-${r.version}-${ext}`;
      a.click();
    } catch (_e) {
      // signing failed — nothing to download
    }
    setBusy(null);
  };

  if (!releases || releases.length === 0) return null;

  return (
    <div className="bb-card p-5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <History className="w-3.5 h-3.5" /> Deployment history
      </div>
      <div className="mt-3 overflow-x-auto bb-scrollbar">
        <table className="w-full min-w-[760px] text-sm" style={{ color: "var(--brand-text)" }}>
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
              <th className="py-2 pr-3 font-semibold">Project</th>
              <th className="py-2 pr-3 font-semibold">Version</th>
              <th className="py-2 pr-3 font-semibold">Track</th>
              <th className="py-2 pr-3 font-semibold">Status</th>
              <th className="py-2 pr-3 font-semibold">Rollout</th>
              <th className="py-2 pr-3 font-semibold">Deployed</th>
              <th className="py-2 pr-3 font-semibold">Updated</th>
              <th className="py-2 font-semibold">Assets</th>
            </tr>
          </thead>
          <tbody>
            {releases.map((r) => {
              const s = STATUS_STYLES[r.status] || STATUS_STYLES.staging;
              const copy = findCopy(r);
              const aabBusy = busy === `${r.id}:aab_file_uri`;
              const srcBusy = busy === `${r.id}:source_file_uri`;
              return (
                <tr key={r.id} className="border-t" style={{ borderColor: "var(--brand-border)" }}>
                  <td className="py-2.5 pr-3 font-medium">{r.project_name || "Project"}</td>
                  <td className="py-2.5 pr-3 font-mono text-xs">{r.version}{r.version_code ? ` (${r.version_code})` : ""}</td>
                  <td className="py-2.5 pr-3 text-xs">{TRACK_LABELS[r.track] || r.track}</td>
                  <td className="py-2.5 pr-3">
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold" style={{ background: s.background, color: s.color }}>{s.label}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-xs">{r.rollout_percent ?? 0}%</td>
                  <td className="py-2.5 pr-3 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{fmtDate(r.created_date)}</td>
                  <td className="py-2.5 pr-3 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{fmtDate(r.updated_date)}</td>
                  <td className="py-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {copy && copy.aab_file_uri && (
                        <button
                          aria-label={`Download AAB for ${r.version}`}
                          disabled={aabBusy}
                          onClick={() => download(r, copy, "aab_file_uri", "aab")}
                          className="text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          style={{ color: "var(--brand-primary)" }}
                        >
                          {aabBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <span aria-hidden="true">⬇</span>} AAB
                        </button>
                      )}
                      {copy && copy.source_file_uri && (
                        <button
                          aria-label={`Download source for ${r.version}`}
                          disabled={srcBusy}
                          onClick={() => download(r, copy, "source_file_uri", "source.zip")}
                          className="text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          style={{ color: "var(--brand-primary)" }}
                        >
                          {srcBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <span aria-hidden="true">⬇</span>} Source
                        </button>
                      )}
                      {r.github_url && (
                        <a href={r.github_url} target="_blank" rel="noreferrer" className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
                          <Github className="w-3 h-3" /> Code <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {!copy && !r.github_url && <span className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>—</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {copies === null && (
        <div className="flex items-center gap-2 mt-2 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
          <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "var(--brand-primary)" }} /> Loading assets…
        </div>
      )}
    </div>
  );
}