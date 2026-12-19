import React from "react";
import { Users, Coins } from "lucide-react";

export default function UserCreditsCard({ balances }) {
  const lowCount = balances.filter((b) => b.remaining <= 0).length;
  return (
    <div className="bb-card mt-6 p-5">
      <div className="flex items-center gap-2 flex-wrap">
        <Users className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Credit balances</h3>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}>
          {balances.length} active
        </span>
        {lowCount > 0 && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--brand-destructive)", color: "var(--brand-destructive-foreground)" }}>
            {lowCount} out of credits
          </span>
        )}
      </div>
      {balances.length === 0 ? (
        <p className="text-sm mt-2 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          No paying users yet.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {balances.map((b, i) => {
            const pct = b.granted > 0 ? Math.min(100, Math.max(0, Math.round((b.remaining / b.granted) * 100))) : 0;
            return (
              <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm py-2 border-b last:border-0" style={{ borderColor: "var(--brand-border)" }}>
                <span className="font-semibold">{b.email}</span>
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}>
                  {b.plan}
                </span>
                <span className="flex items-center gap-1" style={{ color: "var(--brand-muted-foreground)" }}>
                  <Coins className="w-3.5 h-3.5" style={{ color: pct <= 20 ? "var(--brand-warning)" : "var(--brand-accent)" }} />
                  <span className="font-semibold" style={{ color: b.remaining <= 0 ? "var(--brand-destructive)" : pct <= 20 ? "var(--brand-warning)" : "inherit" }}>
                    {b.remaining}
                  </span>
                  of {b.granted} left
                </span>
                <div className="ml-auto flex items-center gap-3">
                  <div className="w-24 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--brand-muted)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: b.remaining <= 0 ? "var(--brand-destructive)" : pct <= 20 ? "var(--brand-warning)" : "var(--brand-accent)" }}
                    />
                  </div>
                  <span className="text-xs w-16 text-right" style={{ color: "var(--brand-muted-foreground)" }}>
                    {b.used} used
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}