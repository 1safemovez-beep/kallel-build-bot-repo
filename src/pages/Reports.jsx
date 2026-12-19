import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Loader2, Users, DollarSign, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import CreditAlertsCard from "@/components/CreditAlertsCard";
import FeedbackReviewCard from "@/components/FeedbackReviewCard";
import NotifyReportsToggle from "@/components/NotifyReportsToggle";
import CreditThresholdEditor from "@/components/CreditThresholdEditor";
import UserCreditsCard from "@/components/UserCreditsCard";
import MonthlyCreditsChart from "@/components/MonthlyCreditsChart";
import { base44 } from "@/api/base44Client";

export default function Reports() {
  const [allowed, setAllowed] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [threshold, setThreshold] = useState(20);

  useEffect(() => {
    base44.auth.me()
      .then((u) => setAllowed(!!u && u.role === "admin"))
      .catch(() => setAllowed(false));
  }, []);

  const loadReport = useCallback(() => {
    return base44.functions.invoke("planReport", {})
      .then((res) => {
        setReport(res.data);
        setThreshold(Number(res.data.alertThresholdPct) || 20);
      })
      .catch((e) => setError(e?.message || "Could not load the report"));
  }, []);

  useEffect(() => {
    if (allowed) loadReport();
  }, [allowed, loadReport]);

  if (allowed === null) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }
  if (!allowed) {
    return (
      <div className="p-8 max-w-md mx-auto text-center">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="text-sm mt-2" style={{ color: "var(--brand-muted-foreground)" }}>
          This report is only available to the app administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full">
      <div className="flex items-center gap-2">
        <BarChart3 className="w-6 h-6" style={{ color: "var(--brand-primary)" }} />
        <h1 className="text-3xl font-bold m-0">Subscriber report</h1>
      </div>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Monthly plan subscribers and revenue, updated live. Admin accounts are excluded from the counts.
      </p>

      {error && (
        <div className="bb-card mt-6 p-5">
          <p className="text-sm m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>
        </div>
      )}

      {report === null && !error && (
        <div className="flex justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      )}

      {report && (
        <>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {report.plans.map((p) => (
              <div key={p.name} className="bb-card p-5 flex flex-col gap-2">
                <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                  {p.name}
                </div>
                <div className="font-heading font-bold text-4xl">{p.subscribers.toLocaleString()}</div>
                <div className="text-sm" style={{ color: "var(--brand-muted-foreground)" }}>
                  {Number(p.price) > 0 ? `$${Number(p.price).toFixed(2)}/mo each · $${p.monthlyRevenue.toFixed(2)} monthly` : "Free tier"}
                </div>
              </div>
            ))}
            <div className="bb-card p-5 flex flex-col gap-2" style={{ borderColor: "var(--brand-primary)" }}>
              <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
                <DollarSign className="w-3 h-3" /> Monthly revenue
              </div>
              <div className="font-heading font-bold text-4xl">${Number(report.mrr || 0).toFixed(2)}</div>
              <div className="text-sm flex items-center gap-1" style={{ color: "var(--brand-muted-foreground)" }}>
                <Users className="w-3 h-3" /> {Number(report.totalSubscribers || 0).toLocaleString()} paying subscribers
              </div>
            </div>
          </div>

          <MonthlyCreditsChart data={report.monthlyCredits || []} />
          <UserCreditsCard balances={report.creditBalances || []} />

          <div className="bb-card mt-6 p-5">
            <CreditThresholdEditor threshold={threshold} onSaved={loadReport} />
          </div>

          <CreditAlertsCard alerts={report.creditAlerts || []} />
          <NotifyReportsToggle />
          <FeedbackReviewCard />

          <div className="bb-card mt-6 p-5">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
              <h3 className="font-heading font-bold m-0 text-sm">Recent payments</h3>
            </div>
            {report.recentPurchases.length === 0 ? (
              <p className="text-sm mt-2 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
                No completed payments yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {report.recentPurchases.map((r, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm py-2 border-b last:border-0" style={{ borderColor: "var(--brand-border)" }}>
                    <span className="font-semibold">{r.buyerEmail || "Anonymous buyer"}</span>
                    <span style={{ color: "var(--brand-muted-foreground)" }}>{r.productName}</span>
                    <span className="ml-auto font-semibold">
                      {r.currency === "USD" ? "$" : `${r.currency} `}{r.amount}
                    </span>
                    <span className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                      {r.paidAt ? new Date(r.paidAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""}
                    </span>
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