import React from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const TOKEN = (name, fallback) =>
  (typeof document !== "undefined" &&
    window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback;

export default function ProjectEngagementChart({ data }) {
  const accent = TOKEN("--brand-accent", "#1FBF8F");
  const border = TOKEN("--brand-border", "#DCD9EA");
  const muted = TOKEN("--brand-muted-foreground", "#615D7A");

  if (!data || data.length === 0) return null;

  const rows = data.map((r) => ({ name: r.project_name, credits: r.sum_credits || 0 }));

  return (
    <div className="bb-card p-5">
      <h3 className="font-heading font-bold m-0 text-sm">Where users spend their credits</h3>
      <div style={{ width: "100%", height: Math.max(160, rows.length * 44) }}>
        <ResponsiveContainer>
          <BarChart data={rows} layout="vertical" margin={{ top: 16, right: 24, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={border} horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: muted }} tickLine={false} axisLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              tick={{ fontSize: 12, fill: muted }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => (String(v).length > 16 ? `${String(v).slice(0, 15)}…` : v)}
            />
            <Tooltip
              cursor={{ fill: "rgba(91,75,255,0.06)" }}
              contentStyle={{ borderRadius: 12, border: `1px solid ${border}`, fontSize: 12 }}
            />
            <Bar dataKey="credits" name="Credits" fill={accent} radius={[0, 6, 6, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}