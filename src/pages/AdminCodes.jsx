import React, { useEffect, useState } from "react";
import { KeyRound, Copy, Check, Trash2, Power, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import PlanEditor from "@/components/PlanEditor";
import CreditPacksEditor from "@/components/CreditPacksEditor";

const genCode = () => {
  const chunk = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  return `FREE-${chunk()}-${chunk()}`;
};

export default function AdminCodes() {
  const [allowed, setAllowed] = useState(null);
  const [codes, setCodes] = useState(null);
  const [maxUses, setMaxUses] = useState("10");
  const [expiresAt, setExpiresAt] = useState("");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    base44.auth.me()
      .then((u) => setAllowed(!!u && u.role === "admin"))
      .catch(() => setAllowed(false));
  }, []);

  const load = () =>
    base44.entities.AccessCode.filter({}, { sort: "-created_date", limit: 100 }).then((r) => setCodes(r.items));

  useEffect(() => {
    if (allowed) load();
  }, [allowed]);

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
          You need an admin account to manage access codes.
        </p>
      </div>
    );
  }

  const create = async () => {
    setCreating(true);
    await base44.entities.AccessCode.create({
      code: genCode(),
      max_uses: Math.max(1, Number(maxUses) || 1),
      uses: 0,
      active: true,
      expires_at: expiresAt || "",
      note: note.trim(),
    });
    setNote("");
    setExpiresAt("");
    await load();
    setCreating(false);
  };

  const toggle = async (c) => {
    await base44.entities.AccessCode.update(c.id, { active: !c.active });
    load();
  };

  const remove = async (c) => {
    await base44.entities.AccessCode.delete(c.id);
    load();
  };

  const copy = (c) => {
    navigator.clipboard.writeText(c.code);
    setCopied(c.id);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto w-full">
      <div className="flex items-center gap-2">
        <KeyRound className="w-6 h-6" style={{ color: "var(--brand-primary)" }} />
        <h1 className="text-3xl font-bold m-0">Free access codes</h1>
      </div>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Generate codes and share them. Whoever redeems one gets invited into the app for free.
      </p>

      <div className="bb-card p-5 mt-6">
        <h3 className="font-heading font-bold m-0 text-sm">New code</h3>
        <div className="mt-3 grid sm:grid-cols-[100px_170px_1fr_auto] gap-3 items-center">
          <Input type="number" min="1" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Max uses" />
          <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional, e.g. launch promo)" />
          <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={create} disabled={creating}>
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Generate
          </Button>
        </div>
      </div>

      {codes === null ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
        </div>
      ) : codes.length === 0 ? (
        <div className="bb-card p-10 mt-5 text-center">
          <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            No codes yet. Generate one above and share it.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid sm:grid-cols-2 gap-4">
          {codes.map((c) => {
            const expired = c.expires_at && new Date(c.expires_at + "T23:59:59").getTime() < Date.now();
            const exhausted = Number(c.max_uses || 0) > 0 && Number(c.uses || 0) >= Number(c.max_uses);
            const dead = !c.active || expired || exhausted;
            return (
              <div key={c.id} className="bb-card p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-sm" style={{ color: dead ? "var(--brand-muted-foreground)" : "var(--brand-text)" }}>
                    {c.code}
                  </span>
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: dead ? "var(--brand-muted)" : "rgba(31,191,143,.12)",
                      color: dead ? "var(--brand-muted-foreground)" : "var(--brand-accent)",
                    }}
                  >
                    {dead ? "Inactive" : "Active"}
                  </span>
                </div>
                <div className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
                  {c.uses || 0} / {c.max_uses || "∞"} used
                  {c.expires_at ? ` · expires ${c.expires_at}` : " · no expiry"}
                  {c.note ? ` · ${c.note}` : ""}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="rounded-full" onClick={() => copy(c)}>
                    {copied === c.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === c.id ? "Copied" : "Copy"}
                  </Button>
                  <Button variant="outline" size="sm" className="rounded-full" onClick={() => toggle(c)}>
                    <Power className="w-3.5 h-3.5" /> {c.active ? "Deactivate" : "Activate"}
                  </Button>
                  <Button variant="ghost" size="sm" className="rounded-full" style={{ color: "var(--brand-destructive)" }} onClick={() => remove(c)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PlanEditor />
      <CreditPacksEditor />
    </div>
  );
}