import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Github, GitCommitHorizontal, Loader2, RefreshCw, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// Offers a new build whenever a project's GitHub repo gets new commits.
// Silent unless there is something to offer.
export default function RepoUpdatesCard() {
  const navigate = useNavigate();
  const [updates, setUpdates] = useState([]);
  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busyRepo, setBusyRepo] = useState("");
  const [autoBuild, setAutoBuild] = useState(true);

  const check = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("githubPushCheck", {});
      setConnected(!!(res.data && res.data.connected));
      setUpdates((res.data && res.data.updates) || []);
      if (res.data && typeof res.data.auto_build === "boolean") setAutoBuild(res.data.auto_build);
    } catch (_e) {
      setConnected(false);
    }
    setChecking(false);
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(() => {
      if (!document.hidden) check();
    }, 90000);
    return () => clearInterval(timer);
  }, [check]);

  const dismiss = async (u) => {
    setBusyRepo(u.repo);
    setUpdates((xs) => xs.filter((x) => x.repo !== u.repo));
    try {
      await base44.functions.invoke("githubPushCheck", { dismiss: { repo: u.repo, sha: u.sha } });
    } catch (_e) {
      // the offer simply returns on the next check
    }
    setBusyRepo("");
  };

  const startBuild = async (u) => {
    await dismiss(u);
    if (u.project_id) navigate(`/build/${u.project_id}?step=describe`);
  };

  const started = updates.filter((u) => u.auto_started).length;

  if (checking || !connected || updates.length === 0) return null;

  return (
    <div className="mt-4 bb-card p-4 md:p-5 flex flex-col gap-3" style={{ borderColor: "var(--brand-primary)" }}>
      <div className="flex items-center gap-2">
        <Github className="w-4 h-4" style={{ color: "var(--brand-text)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">
          {started > 0
            ? `Build${started > 1 ? "s" : ""} started from your push`
            : `New code pushed${updates.length > 1 ? ` — ${updates.length} repos` : ""}`}
        </h3>
        <button
          type="button"
          aria-label="Check again"
          className="ml-auto p-1.5 rounded-full"
          style={{ color: "var(--brand-muted-foreground)" }}
          onClick={check}
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {updates.map((u) => (
        <div key={u.repo} className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--brand-muted)" }}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>{u.project_name}</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--brand-surface)", color: "var(--brand-muted-foreground)" }}>
              {u.repo}
            </span>
          </div>
          <p className="text-sm m-0 inline-flex items-start gap-1.5" style={{ color: "var(--brand-text)" }}>
            <GitCommitHorizontal className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--brand-primary)" }} />
            <span className="min-w-0">
              {u.message || "New commits"}
              <span className="block text-[11px] mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
                {u.short_sha}
                {u.author ? ` · ${u.author}` : ""}
                {u.date ? ` · ${new Date(u.date).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}
              </span>
            </span>
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            {u.auto_started && u.project_id ? (
              <Button
                size="sm"
                className="rounded-full font-semibold"
                style={{ background: "var(--brand-primary)" }}
                onClick={() => navigate(`/build/${u.project_id}`)}
              >
                <Play className="w-3.5 h-3.5" /> Open build
              </Button>
            ) : u.project_id ? (
              <Button
                size="sm"
                className="rounded-full font-semibold"
                style={{ background: "var(--brand-primary)" }}
                disabled={busyRepo === u.repo}
                onClick={() => startBuild(u)}
              >
                {busyRepo === u.repo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} Start new build
              </Button>
            ) : (
              <a href={u.url} target="_blank" rel="noreferrer" className="text-xs font-semibold" style={{ color: "var(--brand-primary)" }}>
                Open on GitHub
              </a>
            )}
            {!u.auto_started && (
              <Button
                size="sm"
                variant="ghost"
                className="rounded-full text-xs"
                disabled={busyRepo === u.repo}
                onClick={() => dismiss(u)}
              >
                <X className="w-3.5 h-3.5" /> Not now
              </Button>
            )}
          </div>
        </div>
      ))}

      <p className="text-[11px] m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        {autoBuild
          ? "Auto-build is on: each push records a source revision and restarts that project's build at Describe. BuildBot checks your repos while this app is open."
          : "Auto-build is off — turn it on in Settings → GitHub to start builds from a push automatically. BuildBot checks your repos while this app is open."}
      </p>
    </div>
  );
}