import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { BarChart3 } from "lucide-react";

// How every release currently stands. A staged release counts as signed once
// its build has signing fingerprints saved; live means it reached production.
const BUCKETS = [
  { key: "drafted", label: "Drafted", color: "#615D7A", hint: "Staged, key not signed yet" },
  { key: "signed", label: "Signed", color: "#5B4BFF", hint: "Signed, awaiting rollout" },
  { key: "live", label: "Live", color: "#1FBF8F", hint: "In production" },
  { key: "rolledBack", label: "Rolled back", color: "#D9343F", hint: "Pulled after release" },
];

function countByStatus(releases, projectsById) {
  const counts = { drafted: 0, signed: 0, live: 0, rolledBack: 0 };
  (releases || []).forEach((r) => {
    if (r.status === "production") {
      counts.live += 1;
      return;
    }
    if (r.status === "rolled_back") {
      counts.rolledBack += 1;
      return;
    }
    const p = projectsById && projectsById[r.project_id];
    if (p && (p.keystore_sha256 || p.certificate_saved_at)) counts.signed += 1;
    else counts.drafted += 1;
  });
  return counts;
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0];
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-sm">
      <div className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>{item.name}</div>
      <div className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
        {item.value} release{item.value === 1 ? "" : "s"}
      </div>
    </div>
  );
}

export default function ReleaseStatusChart({ releases, projectsById }) {
  const counts = countByStatus(releases, projectsById);
  const total = BUCKETS.reduce((sum, b) => sum + counts[b.key], 0);
  const data = BUCKETS.filter((b) => counts[b.key] > 0).map((b) => ({
    name: b.label,
    value: counts[b.key],
    color: b.color,
  }));

  return (
    <section className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <BarChart3 className="w-4 h-4" strokeWidth={1.75} style={{ color: "var(--brand-primary)" }} />
        <h2 className="font-heading text-lg font-bold m-0">Release status</h2>
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
          style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}
        >
          {total}
        </span>
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Every release, from drafted to signed to live.
      </p>

      {total === 0 ? (
        <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          No releases yet — promote a build to start tracking them.
        </p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="relative shrink-0" style={{ width: 180, height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-heading text-2xl font-bold leading-none" style={{ color: "var(--brand-text)" }}>
                {total}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wide mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
                Releases
              </span>
            </div>
          </div>

          <ul className="flex-1 flex flex-col gap-2 list-none p-0 m-0 w-full">
            {BUCKETS.map((b) => {
              const count = counts[b.key];
              const pct = total ? Math.round((count / total) * 100) : 0;
              return (
                <li key={b.key} className="flex items-center gap-2">
                  <span className="rounded-full shrink-0" style={{ width: 10, height: 10, background: b.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold leading-tight" style={{ color: "var(--brand-text)" }}>
                      {b.label}
                    </div>
                    <div className="text-[11px] leading-tight" style={{ color: "var(--brand-muted-foreground)" }}>
                      {b.hint}
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold shrink-0" style={{ color: "var(--brand-text)" }}>
                    {count}
                  </span>
                  <span className="font-mono text-[11px] shrink-0" style={{ color: "var(--brand-muted-foreground)", width: 34, textAlign: "right" }}>
                    {pct}%
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}