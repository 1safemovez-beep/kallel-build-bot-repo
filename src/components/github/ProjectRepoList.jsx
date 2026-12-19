import React, { useCallback, useEffect, useState } from "react";
import { Upload, Download, Loader2, ExternalLink, GitCommitHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// Every project with its repository and one Push / one Pull — so version
// control happens from one place instead of only at the release step.
export default function ProjectRepoList() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("githubSync", { action: "list" });
      setRows((res.data && res.data.projects) || []);
    } catch (_e) {
      setRows([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (row, action) => {
    setBusy(`${row.id}:${action}`);
    setMsg((m) => ({ ...m, [row.id]: null }));
    try {
      const res = await base44.functions.invoke("githubSync", { action, projectId: row.id });
      const d = res.data || {};
      if (action === "push") {
        setMsg((m) => ({
          ...m,
          [row.id]: d.pushed
            ? { ok: !d.warning, text: d.warning || `Updated ${d.repo} · ${String(d.commit || "").slice(0, 7)}` }
            : { ok: false, text: d.reason || d.error || "Push failed" },
        }));
      } else {
        setMsg((m) => ({
          ...m,
          [row.id]: d.pulled
            ? { ok: true, text: `Pulled ${d.short} — ${d.message || "latest commit"} (${(d.files || []).length} files)` }
            : { ok: false, text: d.reason || d.error || "Pull failed" },
        }));
      }
      await load();
    } catch (e) {
      const data = e && e.response && e.response.data;
      setMsg((m) => ({ ...m, [row.id]: { ok: false, text: (data && data.error) || (e && e.message) || "GitHub sync failed" } }));
    }
    setBusy("");
  };

  if (rows === null) {
    return (
      <div className="flex items-center gap-2 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading your repositories…
      </div>
    );
  }
  if (!rows.length) {
    return (
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        No projects yet — create one and its repository appears here.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
        Project repositories · push &amp; pull
      </span>
      {rows.map((row) => (
        <div key={row.id} className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--brand-muted)" }}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>{row.name}</span>
            {row.repo && (
              <a href={row.url} target="_blank" rel="noreferrer" className="text-[10px] font-mono inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
                {row.repo} <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
          {row.pulled && (
            <span className="text-[10px] inline-flex items-center gap-1" style={{ color: "var(--brand-muted-foreground)" }}>
              <GitCommitHorizontal className="w-3 h-3" />
              {String(row.pulled.sha || "").slice(0, 7)} · pulled {new Date(row.pulled.at).toLocaleString()}
            </span>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              className="rounded-full text-xs font-semibold"
              disabled={!!busy}
              onClick={() => run(row, "push")}
            >
              {busy === `${row.id}:push` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Push
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full text-xs font-semibold"
              disabled={!!busy}
              onClick={() => run(row, "pull")}
            >
              {busy === `${row.id}:pull` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Pull
            </Button>
          </div>
          {msg[row.id] && (
            <span className="text-[11px]" style={{ color: msg[row.id].ok ? "var(--brand-accent)" : "var(--brand-destructive)" }}>
              {msg[row.id].text}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}