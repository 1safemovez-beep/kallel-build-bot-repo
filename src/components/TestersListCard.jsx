import React, { useState } from "react";
import { Loader2, Plus, Send, Trash2, UserPlus, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TestersListCard({ testers, onChanged }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [inviting, setInviting] = useState(null);
  const { toast } = useToast();

  const handleAdd = async () => {
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      toast({ title: "Enter a valid email address", description: "Example: alex@example.com" });
      return;
    }
    if (testers.some((t) => t.email === clean)) {
      toast({ title: "Already on the list", description: clean });
      return;
    }
    setAdding(true);
    try {
      await base44.entities.Tester.create({ email: clean, name: name.trim() || undefined, invited: false });
      setEmail("");
      setName("");
      await onChanged();
      toast({ title: "Tester added", description: clean });
    } catch (e) {
      toast({ title: "Couldn't add tester", description: (e && e.message) || "Please try again." });
    } finally {
      setAdding(false);
    }
  };

  const handleInvite = async (tester) => {
    setInviting(tester.id);
    try {
      await base44.users.inviteUser(tester.email, "user");
      await base44.entities.Tester.update(tester.id, { invited: true, invited_at: new Date().toISOString() });
      await onChanged();
      toast({ title: "Invite sent", description: `BuildBot is on its way to ${tester.email}.` });
    } catch (e) {
      toast({ title: "Invite failed", description: e.message || "Please try again." });
    }
    setInviting(null);
  };

  const handleRemove = async (tester) => {
    await base44.entities.Tester.delete(tester.id);
    await onChanged();
  };

  const invitedCount = testers.filter((t) => t.invited).length;

  return (
    <>
      <div className="rounded-xl bg-card border border-border p-5">
        <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
          <Input
            placeholder="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Input
            placeholder="Name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button
            className="rounded-full font-semibold"
            style={{ background: "var(--brand-primary)" }}
            onClick={handleAdd}
            disabled={adding}
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add
          </Button>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-card border border-border overflow-hidden">
        <div
          className="flex items-center gap-2 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide border-b"
          style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)", borderColor: "var(--brand-border)" }}
        >
          <Mail className="w-3.5 h-3.5" style={{ color: "var(--brand-primary)" }} />
          {testers.length} {testers.length === 1 ? "tester" : "testers"} · {invitedCount} invited
        </div>
        {testers.length === 0 ? (
          <p className="text-sm px-4 py-8 m-0 text-center" style={{ color: "var(--brand-muted-foreground)" }}>
            No testers yet. Add their email above to build your list.
          </p>
        ) : (
          <div>
            {testers.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3 px-4 py-3 border-b last:border-b-0"
                style={{ borderColor: "var(--brand-border)" }}
              >
                <span
                  className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 font-heading font-bold"
                  style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}
                >
                  {(t.name || t.email)[0].toUpperCase()}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{t.name || t.email.split("@")[0]}</div>
                  <div className="text-xs truncate" style={{ color: "var(--brand-muted-foreground)" }}>
                    {t.email}
                  </div>
                </div>
                {t.invited ? (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide shrink-0"
                    style={{ background: "rgba(31,191,143,0.15)", color: "var(--brand-accent)" }}
                  >
                    Invited
                  </span>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full shrink-0 font-semibold"
                    onClick={() => handleInvite(t)}
                    disabled={inviting === t.id}
                  >
                    {inviting === t.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    Invite
                  </Button>
                )}
                <button
                  aria-label={`Remove ${t.email}`}
                  className="p-2 rounded-full hover:bg-muted shrink-0"
                  style={{ color: "var(--brand-destructive)" }}
                  onClick={() => handleRemove(t)}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg p-4" style={{ background: "var(--brand-muted)" }}>
        <UserPlus className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--brand-primary)" }} />
        <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          Invited testers get a BuildBot account invite by email, so they can sign in and try your builds before release.
        </p>
      </div>
    </>
  );
}