import React, { useEffect, useState } from "react";
import { Loader2, Save, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

// Admin card for editing the Plan tiers' price, credits and messages.
export default function PlanEditor() {
  const [plans, setPlans] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [savedId, setSavedId] = useState(null);

  const load = () =>
    base44.entities.Plan.filter({}, { sort: "price", limit: 20 }).then((r) => {
      setPlans(r.items);
      const next = {};
      r.items.forEach((p) => {
        next[p.id] = { price: String(p.price ?? 0), credits: String(p.credits ?? 0), messages: String(p.messages ?? 0), stripe_link: p.stripe_link || "" };
      });
      setDrafts(next);
    });

  useEffect(() => {
    load();
  }, []);

  const setDraft = (id, field, value) => setDrafts((d) => ({ ...d, [id]: { ...d[id], [field]: value } }));

  const save = async (plan) => {
    const d = drafts[plan.id] || {};
    setSavingId(plan.id);
    await base44.entities.Plan.update(plan.id, {
      price: Math.max(0, Number(d.price) || 0),
      credits: Math.max(0, Number(d.credits) || 0),
      messages: Math.max(0, Number(d.messages) || 0),
      stripe_link: (d.stripe_link || "").trim(),
    });
    setSavingId(null);
    setSavedId(plan.id);
    setTimeout(() => setSavedId(null), 1500);
    load();
  };

  return (
    <div className="bb-card p-5 mt-8">
      <div className="flex items-center gap-2">
        <Tag className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Plan tiers</h3>
      </div>
      <p className="text-xs mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Set each tier's monthly price, build credits, agent messages and Stripe payment link. These appear on the Pricing page.
      </p>

      {plans === null ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {plans.map((p) => {
            const d = drafts[p.id] || { price: "0", credits: "0", messages: "0", stripe_link: "" };
            return (
              <div key={p.id} className="grid sm:grid-cols-[90px_1fr_1fr_1fr_2fr_auto] gap-3 items-center border rounded-lg p-3" style={{ borderColor: "var(--brand-border)" }}>
                <span className="font-heading font-bold text-sm">{p.name}</span>
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Price ($/mo)
                  <Input type="number" min="0" step="0.01" value={d.price} onChange={(e) => setDraft(p.id, "price", e.target.value)} className="mt-1" />
                </label>
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Credits
                  <Input type="number" min="0" value={d.credits} onChange={(e) => setDraft(p.id, "credits", e.target.value)} className="mt-1" />
                </label>
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Messages
                  <Input type="number" min="0" value={d.messages} onChange={(e) => setDraft(p.id, "messages", e.target.value)} className="mt-1" />
                </label>
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Stripe link
                  <Input type="text" value={d.stripe_link} onChange={(e) => setDraft(p.id, "stripe_link", e.target.value)} placeholder="https://buy.stripe.com/..." className="mt-1" />
                </label>
                <Button size="sm" className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => save(p)} disabled={savingId !== null}>
                  {savingId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : savedId === p.id ? <Save className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                  {savedId === p.id ? "Saved" : "Save"}
                </Button>
              </div>
            );
          })}
          {plans.length === 0 && (
            <p className="text-sm text-center m-0" style={{ color: "var(--brand-muted-foreground)" }}>No plans defined.</p>
          )}
        </div>
      )}
    </div>
  );
}