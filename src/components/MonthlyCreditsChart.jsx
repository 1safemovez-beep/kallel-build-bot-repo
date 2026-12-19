import React from "react";
import { BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";

const monthLabel = (m) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
};

export default function MonthlyCreditsChart({ data = [] }) {
  const rows = data.map((d) => ({ ...d, label: monthLabel(d.month) }));
  return (
    <div className="bb-card mt-6 p-5">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Credits consumed per month</h3>
      </div>
      <p className="text-xs mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Net consumption across all agents' actions; refunds subtract.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm mt-4" style={{ color: "var(--brand-muted-foreground)" }}>
          No credit usage recorded yet.
        </p>
      ) : (
        <div style={{ width: "100%", height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={rows} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--brand-border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#615D7A" }} tickLine={false} axisLine={{ stroke: "#DCD9EA" }} />
              <YAxis tick={{ fontSize: 12, fill: "#615D7A" }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip formatter={(v) => [`${v} credits`, "Consumed"]} cursor={{ fill: "var(--brand-muted)" }} />
              <Bar dataKey="credits" fill="#5B4BFF" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}