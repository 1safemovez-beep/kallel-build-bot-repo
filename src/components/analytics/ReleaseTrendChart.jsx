import React from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const TOKEN = (name, fallback) =>
  (typeof document !== "undefined" &&
    window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback;

export default function ReleaseTrendChart({ data }) {
  const primary = TOKEN("--brand-primary", "#5B4BFF");
  const border = TOKEN("--brand-border", "#DCD9EA");
  const muted = TOKEN("--brand-muted-foreground", "#615D7A");

  if (!data || data.length === 0) return null;

  return (
    <div className="bb-card p-5">
      <h3 className="font-heading font-bold m-0 text-sm">Releases per week</h3>
      <div style={{ width: "100%", height: 220 }}>
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 16, right: 12, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="relGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={primary} stopOpacity={0.35} />
                <stop offset="100%" stopColor={primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={border} vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: muted }} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: muted }} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: border }}
              contentStyle={{ borderRadius: 12, border: `1px solid ${border}`, fontSize: 12 }}
            />
            <Area type="monotone" dataKey="count" name="Releases" stroke={primary} strokeWidth={2.5} fill="url(#relGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}