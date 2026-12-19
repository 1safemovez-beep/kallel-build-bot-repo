import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { ArrowRight, Activity, Circle, Table2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

const STATUS_STYLES = {
  idea: { bg: "var(--brand-muted)", fg: "var(--brand-muted-foreground)" },
  designing: { bg: "rgba(91,75,255,0.12)", fg: "var(--brand-primary)" },
  tuning: { bg: "rgba(232,154,30,0.15)", fg: "var(--brand-warning)" },
  doctor: { bg: "rgba(232,154,30,0.15)", fg: "var(--brand-warning)" },
  promoted: { bg: "rgba(31,191,143,0.15)", fg: "var(--brand-accent)" },
  shipped: { bg: "rgba(31,191,143,0.15)", fg: "var(--brand-accent)" },
  vaulted: { bg: "var(--brand-muted)", fg: "var(--brand-muted-foreground)" },
};

const ACTIVE = ["idea", "designing", "tuning", "doctor", "promoted"];

function StatusPill({ status }) {
  const st = STATUS_STYLES[status] || STATUS_STYLES.idea;
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide"
      style={{ background: st.bg, color: st.fg }}
    >
      <Circle className="w-1.5 h-1.5 fill-current" /> {status}
    </span>
  );
}

const STABLE = "rgba(31,191,143,1)";
const SHAKY = "rgba(232,154,30,1)";
const UNSTABLE = "rgba(217,52,63,1)";

function stabilityColor(score) {
  if (!score || score < 50) return UNSTABLE;
  if (score < 80) return SHAKY;
  return STABLE;
}

function StabilityBar({ score }) {
  const pct = Math.max(0, Math.min(100, Math.round(score || 0)));
  const color = stabilityColor(score);
  return (
    <div className="flex items-center gap-2 w-full max-w-[120px]">
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--brand-muted)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-[11px] font-bold tabular-nums" style={{ color }}>
        {score ? pct : "—"}
      </span>
    </div>
  );
}

function SummaryTable({ projects, credits }) {
  if (projects === null) return null;
  const totalCredits = projects.reduce((sum, p) => sum + (credits[p.id] || 0), 0);
  return (
    <div className="mt-6 rounded-xl bg-card border border-border overflow-hidden">
      <div
        className="flex items-center gap-2 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide border-b"
        style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)", borderColor: "var(--brand-border)" }}
      >
        <Table2 className="w-3.5 h-3.5" style={{ color: "var(--brand-primary)" }} /> All projects
      </div>
      {projects.length === 0 ? (
        <p className="text-sm px-4 py-6 m-0 text-center" style={{ color: "var(--brand-muted-foreground)" }}>
          No projects yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm min-w-[480px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                <th className="font-semibold px-4 py-2.5 border-b" style={{ borderColor: "var(--brand-border)" }}>Project</th>
                <th className="font-semibold px-4 py-2.5 border-b w-32" style={{ borderColor: "var(--brand-border)" }}>Status</th>
                <th className="font-semibold px-4 py-2.5 border-b w-36" style={{ borderColor: "var(--brand-border)" }}>Stability</th>
                <th className="font-semibold px-4 py-2.5 border-b w-24 text-right" style={{ borderColor: "var(--brand-border)" }}>Credits</th>
                <th className="font-semibold px-4 py-2.5 border-b w-36" style={{ borderColor: "var(--brand-border)" }}>Last update</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id} className="border-b last:border-b-0" style={{ borderColor: "var(--brand-border)" }}>
                  <td className="px-4 py-3">
                    <Link to={`/build/${p.id}`} className="font-semibold truncate block max-w-[240px] hover:underline" style={{ color: "var(--brand-text)" }}>
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3"><StatusPill status={p.status} /></td>
                  <td className="px-4 py-3"><StabilityBar score={p.doctor_score} /></td>
                  <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">{credits[p.id] || 0}</td>
                  <td className="px-4 py-3 whitespace-nowrap" style={{ color: "var(--brand-muted-foreground)" }}>
                    {p.updated_date ? formatDistanceToNow(new Date(p.updated_date), { addSuffix: true }) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="px-4 py-2.5 font-bold" colSpan={3}>Total</td>
                <td className="px-4 py-2.5 text-right font-bold">{totalCredits}</td>
                <td className="px-4 py-2.5" style={{ color: "var(--brand-muted-foreground)" }}>
                  {projects.length} {projects.length === 1 ? "project" : "projects"}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

export default function BuildDashboard() {
  const [builds, setBuilds] = useState(null);
  const [allProjects, setAllProjects] = useState(null);
  const [credits, setCredits] = useState({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      base44.entities.Project.filter(
        { status: { $in: ACTIVE } },
        { sort: "-updated_date", limit: 50, fields: ["name", "category", "status", "version_code", "doctor_score", "updated_date"] },
      ),
      base44.entities.CreditUsage.aggregate({ groupBy: "project_id", sum: ["credits"] }),
      base44.entities.Project.filter(
        {},
        { sort: "-updated_date", limit: 100, fields: ["name", "category", "status", "doctor_score", "updated_date"] },
      ),
    ]).then(([projRes, aggRes, allRes]) => {
      if (cancelled) return;
      const creditMap = {};
      for (const row of (aggRes.rows || [])) creditMap[row.project_id] = row.sum_credits || 0;
      setCredits(creditMap);
      setBuilds((projRes.items || []).map((p) => ({ ...p, creditsUsed: creditMap[p.id] || 0 })));
      setAllProjects(allRes.items || []);
    }).catch(() => { if (!cancelled) { setBuilds([]); setAllProjects([]); } });
    return () => { cancelled = true; };
  }, []);

  if (builds === null) {
    return (
      <div className="flex justify-center py-24">
        <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
      </div>
    );
  }

  if (builds.length === 0) {
    return (
      <>
        <SummaryTable projects={allProjects} credits={credits} />
        <div className="mt-6 rounded-xl bg-card border border-border p-12 text-center">
          <div className="text-2xl mb-1">🛠️</div>
          <h3 className="font-heading font-bold m-0">No active builds</h3>
          <p className="text-sm mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Start a new project and it will appear here with its live status and credit usage.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <SummaryTable projects={allProjects} credits={credits} />
      <div className="mt-6 rounded-xl bg-card border border-border overflow-hidden">
        <div
          className="flex items-center gap-3 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide border-b"
          style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)", borderColor: "var(--brand-border)" }}
        >
          <span className="flex-1 min-w-0">Project</span>
          <span className="hidden sm:block w-24 text-center">Doctor</span>
          <span className="w-28 text-center">Credits used</span>
          <span className="w-28 text-right">Build</span>
        </div>
        {builds.map((b) => (
          <div key={b.id} className="flex items-center gap-3 px-4 py-3.5 border-b last:border-b-0" style={{ borderColor: "var(--brand-border)" }}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--brand-primary)" }} />
                <span className="font-semibold truncate">{b.name}</span>
                <StatusPill status={b.status} />
              </div>
              <p className="text-xs m-0 mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
                {b.category} · updated {new Date(b.updated_date).toLocaleDateString()}
              </p>
            </div>
            <span className="hidden sm:block w-24 text-center text-sm font-semibold">
              {b.doctor_score ? `${Math.round(b.doctor_score)}` : "—"}
            </span>
            <span className="w-28 text-center text-sm font-semibold">{b.creditsUsed}</span>
            <Link
              to={`/build/${b.id}`}
              className="w-28 inline-flex items-center justify-end gap-1 text-xs font-bold shrink-0 hover:underline"
              style={{ color: "var(--brand-primary)" }}
            >
              Open build <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}