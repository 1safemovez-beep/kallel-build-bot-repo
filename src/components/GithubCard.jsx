import React, { useEffect, useState, useCallback } from "react";
import { Github, CheckCircle2, Unplug, Loader2, FolderGit2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import ProjectRepoList from "@/components/github/ProjectRepoList";

const CONNECTOR_ID = "6acaff2b51f272032e403783";

export default function GithubCard() {
  const [authed, setAuthed] = useState(true);
  const [checking, setChecking] = useState(true);
  const [connected, setConnected] = useState(false);
  const [login, setLogin] = useState("");
  const [repos, setRepos] = useState([]);
  const [repoPref, setRepoPref] = useState(null); // AppConfig value, null = not loaded yet
  const [savingRepo, setSavingRepo] = useState(false);
  const [autoBuild, setAutoBuild] = useState(true);
  const [savingAuto, setSavingAuto] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("githubStatus", {});
      setConnected(!!(res.data && res.data.connected));
      setLogin((res.data && res.data.login) || "");
      setRepos((res.data && res.data.repos) || []);
    } catch (_e) {
      setConnected(false);
    }
    setChecking(false);
  }, []);

  useEffect(() => {
    base44.auth.isAuthenticated().then(async (ok) => {
      setAuthed(ok);
      if (ok) {
        await fetchStatus();
        // Pinned source repository (saved by the repo picker below).
        const cfg = await base44.entities.AppConfig.filter({ key: "github_repo_full" }, { limit: 1 }).catch(() => ({ items: [] }));
        setRepoPref((cfg.items[0] && cfg.items[0].value) || "");
        const auto = await base44.entities.AppConfig.filter({ key: "github_auto_build" }, { limit: 1 }).catch(() => ({ items: [] }));
        setAutoBuild(!(auto.items[0] && auto.items[0].value === "off"));
      } else setChecking(false);
    });
  }, [fetchStatus]);

  // Saves the repo the wizard pulls latest source from ("" = auto per project).
  const saveRepoPref = async (value) => {
    setRepoPref(value);
    setSavingRepo(true);
    try {
      const existing = await base44.entities.AppConfig.filter({ key: "github_repo_full" }, { limit: 1 });
      if (existing.items[0]) await base44.entities.AppConfig.update(existing.items[0].id, { value });
      else await base44.entities.AppConfig.create({ key: "github_repo_full", value });
    } catch (_e) {
      // keep the selection visible; it re-syncs on next load
    }
    setSavingRepo(false);
  };

  // Auto-start a build for the project whenever its repo gets a push.
  const saveAutoBuild = async (on) => {
    setAutoBuild(on);
    setSavingAuto(true);
    try {
      await base44.functions.invoke("githubPushCheck", { autoBuild: on });
    } catch (_e) {
      setAutoBuild(!on);
    }
    setSavingAuto(false);
  };

  const handleConnect = async () => {
    try {
      const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
      const popup = window.open(url, "_blank");
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          fetchStatus();
        }
      }, 500);
    } catch (_e) {
      setChecking(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await base44.connectors.disconnectAppUser(CONNECTOR_ID);
    } finally {
      setConnected(false);
      setLogin("");
    }
  };

  return (
    <div className="bb-card p-6 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}>
          <Github className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-heading font-bold m-0">GitHub</h3>
          <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Source & docs sync
          </p>
        </div>
      </div>

      {checking ? (
        <div className="flex items-center gap-2 text-sm" style={{ color: "var(--brand-muted-foreground)" }}>
          <Loader2 className="w-4 h-4 animate-spin" /> Checking connection…
        </div>
      ) : !authed ? (
        <Button className="rounded-full w-fit" onClick={() => base44.auth.redirectToLogin()}>
          Sign in to connect GitHub
        </Button>
      ) : connected ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--brand-accent)" }}>
              <CheckCircle2 className="w-4 h-4" /> Connected{login ? ` as ${login}` : ""}
            </div>
            <Button variant="outline" className="rounded-full" onClick={handleDisconnect}>
              <Unplug className="w-4 h-4" /> Disconnect
            </Button>
          </div>
          {repoPref !== null && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-1" style={{ color: "var(--brand-muted-foreground)" }}>
                <FolderGit2 className="w-3 h-3" /> Source repository
              </label>
              <select
                aria-label="Source repository"
                value={repoPref}
                onChange={(e) => saveRepoPref(e.target.value)}
                className="h-9 rounded-lg border px-2 text-sm bg-background"
                style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
              >
                <option value="">Auto — each project's own repo</option>
                {repos.map((r) => (
                  <option key={r.full_name} value={r.full_name}>{r.full_name}</option>
                ))}
              </select>
              <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
                {savingRepo ? "Saving…" : repoPref ? "Every release pulls the latest source from this repo." : "Each release pulls from that project's own repository."}
              </p>
            </div>
          )}
          <div className="flex items-start justify-between gap-3 border-t pt-3" style={{ borderColor: "var(--brand-border)" }}>
            <div className="flex items-start gap-2 min-w-0">
              <Rocket className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--brand-primary)" }} />
              <div className="min-w-0">
                <p className="text-xs font-semibold m-0">Auto-start a build on push</p>
                <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
                  {savingAuto
                    ? "Saving…"
                    : "A new commit records a source revision and restarts that project's build at Describe."}
                </p>
              </div>
            </div>
            <Switch checked={autoBuild} onCheckedChange={saveAutoBuild} aria-label="Auto-start a build on push" />
          </div>
          <div className="border-t pt-3" style={{ borderColor: "var(--brand-border)" }}>
            <ProjectRepoList />
          </div>
        </div>
      ) : (
        <Button className="rounded-full w-fit" style={{ background: "var(--brand-primary)" }} onClick={handleConnect}>
          <Github className="w-4 h-4" /> Connect GitHub
        </Button>
      )}

      <p className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
        Push sends a project's source and docs to its private repository; Pull reads the repository's latest commit back into the project. Promoting a release pushes automatically too.
      </p>
    </div>
  );
}