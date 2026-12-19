import React from "react";
import { Bell, Coins } from "lucide-react";

export default function CreditAlertsCard({ alerts }) {
  return (
    <div className="bb-card mt-6 p-5">
      <div className="flex items-center gap-2">
        <Bell className="w-5 h-5" style={{ color: "var(--brand-warning)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Credit alerts</h3>
        {alerts.length > 0 && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--brand-destructive)", color: "var(--brand-destructive-foreground)" }}>
            {alerts.length} running low
          </span>
        )}
      </div>
      {alerts.length === 0 ? (
        <p className="text-sm mt-2 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          All good — no one is running low on build credits.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {alerts.map((a, i) => (
            <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm py-2 border-b last:border-0" style={{ borderColor: "var(--brand-border)" }}>
              <span className="font-semibold">{a.email}</span>
              <Coins className="w-3.5 h-3.5" style={{ color: "var(--brand-warning)" }} />
              <span>{a.remaining} of {a.granted} left</span>
              <span className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                {a.used} used · alerts at {a.threshold} or below
              </span>
              <span className="ml-auto font-semibold" style={{ color: a.remaining <= 0 ? "var(--brand-destructive)" : "var(--brand-warning)" }}>
                {a.remaining <= 0 ? "Out of credits" : "Low"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}