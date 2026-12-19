import React, { useEffect, useState } from "react";
import { Loader2, Save, Plus, Coins, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

// Admin card for managing one-time build-credit packs sold on the Pricing page.
export default function CreditPacksEditor() {
  const [packs, setPacks] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [newPack, setNewPack] = useState({ name: "", credits: "", price: "", stripe_link: "" });

  const load = () =>
    base44.entities.CreditPack.filter({}, { sort: "price", limit: 20 }).then((r) => {
      const items = r.items || [];
      setPacks(items);
      const next = {};
      items.forEach((p) => {
        next[p.id] = { name: p.name || "", credits: String(p.credits ?? 0), price: String(p.price ?? 0), stripe_link: p.stripe_link || "" };
      });
      setDrafts(next);
    });

  useEffect(() => {
    load();
  }, []);

  const setDraft = (id, field, value) => setDrafts((d) => ({ ...d, [id]: { ...d[id], [field]: value } }));

  const save = async (pack) => {
    const d = drafts[pack.id] || {};
    setBusy(pack.id);
    await base44.entities.CreditPack.update(pack.id, {
      name: d.name || pack.name,
      credits: Math.max(0, Number(d.credits) || 0),
      price: Math.max(0, Number(d.price) || 0),
      stripe_link: (d.stripe_link || "").trim(),
    });
    setBusy(null);
    setSavedId(pack.id);
    setTimeout(() => setSavedId(null), 1500);
    load();
  };

  const create = async () => {
    setBusy("new");
    await base44.entities.CreditPack.create({
      name: newPack.name.trim() || "Credit pack",
      credits: Math.max(0, Number(newPack.credits) || 0),
      price: Math.max(0, Number(newPack.price) || 0),
      stripe_link: (newPack.stripe_link || "").trim(),
      active: true,
    });
    setNewPack({ name: "", credits: "", price: "", stripe_link: "" });
    await load();
    setBusy(null);
  };

  const remove = async (pack) => {
    setBusy(pack.id);
    await base44.entities.CreditPack.delete(pack.id);
    await load();
    setBusy(null);
  };

  return (
    <div className="bb-card p-5 mt-8">
      <div className="flex items-center gap-2">
        <Coins className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Credit packs</h3>
      </div>
      <p className="text-xs mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        One-time top-up packs sold on the Pricing page, paid through your Stripe payment links.
      </p>

      {packs === null ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {packs.map((p) => {
            const d = drafts[p.id] || { name: "", credits: "0", price: "0", stripe_link: "" };
            return (
              <div key={p.id} className="grid sm:grid-cols-[1fr_110px_110px_2fr_auto_auto] gap-3 items-center border rounded-lg p-3" style={{ borderColor: "var(--brand-border)" }}>
                <Input value={d.name} onChange={(e) => setDraft(p.id, "name", e.target.value)} placeholder="Pack name" />
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Credits
                  <Input type="number" min="0" value={d.credits} onChange={(e) => setDraft(p.id, "credits", e.target.value)} className="mt-1" />
                </label>
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Price ($)
                  <Input type="number" min="0" step="0.01" value={d.price} onChange={(e) => setDraft(p.id, "price", e.target.value)} className="mt-1" />
                </label>
                <label className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  Stripe link
                  <Input type="text" value={d.stripe_link} onChange={(e) => setDraft(p.id, "stripe_link", e.target.value)} placeholder="https://buy.stripe.com/..." className="mt-1" />
                </label>
                <Button size="sm" className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => save(p)} disabled={busy !== null}>
                  {busy === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {savedId === p.id ? "Saved" : "Save"}
                </Button>
                <Button size="sm" variant="ghost" className="rounded-full" style={{ color: "var(--brand-destructive)" }} onClick={() => remove(p)} disabled={busy !== null}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}
          {packs.length === 0 && (
            <p className="text-sm text-center m-0" style={{ color: "var(--brand-muted-foreground)" }}>No credit packs yet.</p>
          )}
          <div className="grid sm:grid-cols-[1fr_110px_110px_2fr_auto] gap-3 items-center border rounded-lg p-3" style={{ borderColor: "var(--brand-border)", borderStyle: "dashed" }}>
            <Input value={newPack.name} onChange={(e) => setNewPack({ ...newPack, name: e.target.value })} placeholder="New pack name" />
            <Input type="number" min="0" value={newPack.credits} onChange={(e) => setNewPack({ ...newPack, credits: e.target.value })} placeholder="Credits" />
            <Input type="number" min="0" step="0.01" value={newPack.price} onChange={(e) => setNewPack({ ...newPack, price: e.target.value })} placeholder="Price" />
            <Input type="text" value={newPack.stripe_link} onChange={(e) => setNewPack({ ...newPack, stripe_link: e.target.value })} placeholder="Stripe link (https://buy.stripe.com/...)" />
            <Button size="sm" className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={create} disabled={busy !== null}>
              {busy === "new" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}