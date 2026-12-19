import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Smartphone, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import TesterStats from "@/components/tester-dashboard/TesterStats";
import TesterVersionRow, { installState } from "@/components/tester-dashboard/TesterVersionRow";
import TesterVersionDialog from "@/components/tester-dashboard/TesterVersionDialog";

const ORDER = { behind: 0, none: 1, current: 2 };

export default function TesterDashboard() {
  const [testers, setTesters] = useState(null);
  const [releases, setReleases] = useState([]);
  const [projects, setProjects] = useState([]);
  const [editing, setEditing] = useState(null);
  const [reloading, setReloading] = useState(false);

  const load = async () => {
    const [t, r, p] = await Promise.all([
      base44.entities.Tester.filter({}, { sort: "created_date", limit: 200 }),
      base44.entities.Release.filter({}, { sort: "-version_code", limit: 200 }),
      base44.entities.Project.filter({}, { sort: "-updated_date", limit: 200 }),
    ]);
    setTesters(t.items);
    setReleases(r.items);
    setProjects(p.items);
  };

  useEffect(() => {
    load().catch(() => {
      setTesters([]);
      setReleases([]);
      setProjects([]);
    });
  }, []);

  const reload = async () => {
    setReloading(true);
    await load();
    setReloading(false);
  };

  // Newest build per app: the highest release versionCode, falling back to the
  // project's current version so builds without a release still compare.
  const latestByProject = useMemo(() => {
    const map = {};
    for (const p of projects) {
      if (!p.name) continue;
      map[p.name] = { project_name: p.name, version: `v${p.version_code || 1}.0.0`, version_code: p.version_code || 1 };
    }
    for (const r of releases) {
      const key = r.project_name || "";
      if (!map[key] || (r.version_code || 0) > (map[key].version_code || 0)) map[key] = r;
    }
    return map;
  }, [releases, projects]);

  const rows = useMemo(() => {
    const list = (testers || []).map((t) => ({ tester: t, latest: latestByProject[t.project_name || ""] || null }));
    return list.sort((a, b) => {
      const sa = installState(a.tester, a.latest);
      const sb = installState(b.tester, b.latest);
      return ORDER[sa] - ORDER[sb];
    });
  }, [testers, latestByProject]);

  const stats = useMemo(() => {
    const out = { total: rows.length, current: 0, behind: 0, none: 0 };
    for (const { tester, latest } of rows) out[installState(tester, latest)] += 1;
    return out;
  }, [rows]);

  if (testers === null) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto w-full">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-bold m-0">Tester dashboard</h1>
          <p className="text-sm mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Who is testing what, and which build they have installed.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="rounded-full font-semibold ml-auto"
          onClick={reload}
          disabled={reloading}
        >
          {reloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Refresh
        </Button>
      </div>

      <div className="mt-5">
        <TesterStats stats={stats} />
      </div>

      <div className="mt-4 rounded-xl bg-card border border-border overflow-hidden">
        <div
          className="flex items-center gap-2 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide border-b"
          style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)", borderColor: "var(--brand-border)" }}
        >
          <Smartphone className="w-3.5 h-3.5" style={{ color: "var(--brand-primary)" }} />
          Installs
        </div>

        {rows.length === 0 ? (
          <p className="text-sm px-4 py-8 m-0 text-center" style={{ color: "var(--brand-muted-foreground)" }}>
            No testers yet. <Link to="/testers" className="font-semibold" style={{ color: "var(--brand-primary)" }}>Add your first tester</Link> to start tracking installs.
          </p>
        ) : (
          rows.map(({ tester, latest }) => (
            <TesterVersionRow key={tester.id} tester={tester} latest={latest} onEdit={setEditing} />
          ))
        )}
      </div>

      <p className="text-xs mt-4 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Play Console doesn't report installs per tester, so record a version when someone confirms they're running it.
      </p>

      <TesterVersionDialog
        open={!!editing}
        tester={editing}
        releases={releases}
        projects={projects}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
    </div>
  );
}