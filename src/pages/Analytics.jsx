import React, { useMemo, useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import ReleaseTrendChart from "@/components/analytics/ReleaseTrendChart";
import ProjectEngagementChart from "@/components/analytics/ProjectEngagementChart";
import { Activity, Loader2, Rocket, FolderOpen, Coins, Copy, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";

const TRACK_LABEL = { internal: "Internal", alpha: "Alpha", beta: "Beta", production: "Production" };
const STATUS_LABEL = { staging: "Staging", production: "Production", rolled_back: "Rolled back" };

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);
  const [trend, setTrend] = useState([]);
  const [engagement, setEngagement] = useState([]);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [releaseCount, projectIds, creditsAgg, copiesCount, feedbackCount, trendAgg, recentRel] =
          await Promise.all([
            base44.entities.Release.count({}),
            base44.entities.Release.filter({}, { distinct: "project_id" }),
            base44.entities.CreditUsage.aggregate({ groupBy: "project_name", sum: "credits", sort: "-sum_credits", limit: 8 }),
            base44.entities.ReleaseCopy.count({}),
            base44.entities.Feedback.count({ status: "open" }),
            base44.entities.Release.aggregate({ dateBucket: { field: "created_date", unit: "week" } }),
            base44.entities.Release.filter({}, { sort: "-created_date", limit: 10 }),
          ]);
        if (!alive) return;
        setStats({
          releases: releaseCount,
          projects: (projectIds.items || []).length,
          credits: (creditsAgg.rows || []).reduce((a, r) => a + (r.sum_credits || 0), 0),
          copies: copiesCount,
          feedback: feedbackCount,
        });
        setEngagement((creditsAgg.rows || []).filter((r) => r.project_name));
        const rows = (trendAgg.rows || [])
          .map((r) => {
            const raw = String(r.created_date ?? r.date ?? r.week ?? "");
            const key = raw.slice(0, 10);
            const d = new Date(key);
            return { key, label: isNaN(d) ? key : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), count: r.count || 0 };
          })
          .filter((r) => r.key)
          .sort((a, b) => a.key.localeCompare(b.key))
          .slice(-8);
        setTrend(rows);
        setRecent(recentRel.items || recentRel);
      } catch (e) {
        if (alive) setError(e?.message || "Could not load analytics");
      }
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-md mx-auto text-center">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-sm mt-2" style={{ color: "var(--brand-destructive)" }}>{error}</p>
      </div>
    );
  }

  const empty = !stats || stats.releases === 0;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full">
      <div className="flex items-center gap-2">
        <Activity className="w-6 h-6" style={{ color: "var(--brand-primary)" }} />
        <h1 className="text-3xl font-bold m-0">Analytics</h1>
      </div>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        How people use BuildBot and engage with your releases, from your own build data.
      </p>

      {empty ? (
        <div className="bb-card mt-6 p-8 text-center">
          <Rocket className="w-8 h-8 mx-auto" style={{ color: "var(--brand-primary)" }} />
          <h3 className="font-heading font-bold mt-3 m-0">No releases yet</h3>
          <p className="text-sm mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Once you promote your first release, its numbers will show up here.
          </p>
          <Link to="/releases" className="text-sm font-semibold mt-3 inline-block" style={{ color: "var(--brand-primary)" }}>
            Go to Releases
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiCard icon={Rocket} label="Releases" value={stats.releases} />
            <KpiCard icon={FolderOpen} label="Projects released" value={stats.projects} />
            <KpiCard icon={Coins} label="Credits used" value={stats.credits.toLocaleString()} />
            <KpiCard icon={Copy} label="Release copies saved" value={stats.copies} />
            <KpiCard icon={MessageSquare} label="Open feedback" value={stats.feedback} />
          </div>

          <div className="mt-6">
            <ReleaseTrendChart data={trend} />
          </div>
          <div className="mt-6">
            <ProjectEngagementChart data={engagement} />
          </div>

          <div className="bb-card mt-6 p-5">
            <h3 className="font-heading font-bold m-0 text-sm">Recent releases</h3>
            {recent.length === 0 ? (
              <p className="text-sm mt-2 m-0" style={{ color: "var(--brand-muted-foreground)" }}>Nothing recorded yet.</p>
            ) : (
              <div className="mt-3 flex flex-col">
                <div className="hidden md:flex text-xs font-semibold uppercase tracking-wide pb-2" style={{ color: "var(--brand-muted-foreground)" }}>
                  <span className="flex-1">Project</span>
                  <span className="w-24">Version</span>
                  <span className="w-28">Track</span>
                  <span className="w-28">Status</span>
                  <span className="w-28 text-right">Date</span>
                </div>
                {recent.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm py-2.5 border-t" style={{ borderColor: "var(--brand-border)" }}>
                    <span className="flex-1 min-w-0 truncate font-semibold">{r.project_name || "Untitled project"}</span>
                    <span className="w-24 font-mono text-xs">{r.version || `v${r.version_code}`}</span>
                    <span className="w-28 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{TRACK_LABEL[r.track] || r.track || "Internal"}</span>
                    <span className="w-28 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{STATUS_LABEL[r.status] || r.status}</span>
                    <span className="w-28 text-right text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{fmtDate(r.created_date)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value }) {
  return (
    <div className="bb-card p-5 flex flex-col gap-2">
      <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
        <Icon className="w-3 h-3" style={{ color: "var(--brand-primary)" }} /> {label}
      </div>
      <div className="font-heading font-bold text-3xl">{value}</div>
    </div>
  );
}