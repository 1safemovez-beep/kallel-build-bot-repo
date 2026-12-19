import React, { useState, useEffect } from "react";
import { KeyRound, Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";

const FERNET_KEY_RE = /^[A-Za-z0-9_-]{43}=$/;

// Stores the owner's Fernet key in AppConfig so releases/exports can be
// encrypted with it. The key is saved once and only shown masked.
export default function FernetKeyCard() {
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let alive = true;
    base44.entities.AppConfig.filter({ key: "fernet_key" }, { limit: 1 })
      .then((res) => {
        if (alive && res.items[0]) {
          setValue(res.items[0].value || "");
          setSaved(true);
        }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const handleSave = async () => {
    const clean = value.trim();
    if (clean && !FERNET_KEY_RE.test(clean)) {
      toast({
        title: "That is not a valid Fernet key",
        description: "A Fernet key is 44 characters (43 + '=') of URL-safe base64.",
      });
      return;
    }
    setBusy(true);
    try {
      const existing = await base44.entities.AppConfig.filter({ key: "fernet_key" }, { limit: 1 });
      const row = existing.items[0];
      if (clean === "") {
        if (row) await base44.entities.AppConfig.delete(row.id);
        setSaved(false);
        toast({ title: "Fernet key cleared" });
      } else {
        if (row) await base44.entities.AppConfig.update(row.id, { value: clean });
        else await base44.entities.AppConfig.create({ key: "fernet_key", value: clean });
        setSaved(true);
        toast({ title: "Fernet key saved" });
      }
    } catch (e) {
      toast({ title: "Save failed", description: e.message || "Please try again." });
    }
    setBusy(false);
  };

  return (
    <div className="bb-card p-6 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <KeyRound className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
        <h3 className="font-heading font-bold m-0">Fernet key</h3>
        {saved && <CheckCircle2 className="w-4 h-4" style={{ color: "var(--brand-accent)" }} />}
      </div>
      <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Used to encrypt exported release files. Keep it safe — losing it means the exports can't be read again.
      </p>
      <div className="flex items-center gap-2">
        <input
          type={show ? "text" : "password"}
          placeholder="Paste your Fernet key (44 characters)"
          value={value}
          onChange={(e) => { setValue(e.target.value); setSaved(false); }}
          className="h-9 flex-1 rounded-md border px-3 text-sm bg-background"
          style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
        />
        <button
          aria-label={show ? "Hide key" : "Show key"}
          className="p-2 rounded-full hover:bg-muted shrink-0"
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      <Button
        className="rounded-full w-fit font-semibold"
        style={{ background: "var(--brand-primary)" }}
        onClick={handleSave}
        disabled={busy}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {saved && !value.trim() ? "Clear saved key" : saved ? "Key saved" : "Save key"}
      </Button>
    </div>
  );
}