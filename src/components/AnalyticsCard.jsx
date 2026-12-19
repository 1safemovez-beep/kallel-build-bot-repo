import React, { useEffect, useState } from "react";
import { BarChart3, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { initAnalytics } from "@/lib/analytics";

const KEY = "ga_measurement_id";
const VALID = /^G-[A-Z0-9]{6,}$/;

export default function AnalyticsCard() {
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [u, res] = await Promise.all([
          base44.auth.me().catch(() => null),
          base44.entities.AppConfig.filter({ key: KEY }, { limit: 1 }),
        ]);
        const items = res.items || res;
        const id = (items[0] && items[0].value) || "";
        setIsAdmin(!!u && u.role === "admin");
        setActive(id);
        if (u && u.role === "admin") setValue(id);
      } catch (_) {}
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    const clean = value.trim().toUpperCase();
    try {
      const res = await base44.entities.AppConfig.filter({ key: KEY }, { limit: 1 });
      const items = res.items || res;
      if (items[0]) await base44.entities.AppConfig.update(items[0].id, { value: clean });
      else await base44.entities.AppConfig.create({ key: KEY, value: clean });
      setSaved(clean);
      setActive(clean);
      await initAnalytics();
    } catch (_) {}
    setSaving(false);
  };

  const valid = VALID.test(value.trim().toUpperCase());

  return (
    <div className="bb-card p-6 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}>
          <BarChart3 className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-heading font-bold m-0">Google Analytics</h3>
          <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            {loading ? "Checking…" : active ? `Tracking with ${active}` : "Not configured yet"}
          </p>
        </div>
      </div>
      <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Paste your Google Analytics 4 Measurement ID (looks like G-XXXXXXXXXX, from analytics.google.com → Admin → Data streams). BuildBot then records site visits, sign-ups and build activity.
      </p>
      {isAdmin && (
        <>
          <div className="flex gap-2">
            <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="G-XXXXXXXXXX" />
            <Button className="rounded-full font-semibold shrink-0" style={{ background: "var(--brand-primary)" }} disabled={saving || !valid} onClick={save}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
            </Button>
          </div>
          {value.trim() && !valid && (
            <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>Measurement IDs look like G-XXXXXXXXXX.</p>
          )}
          {saved && <p className="text-xs m-0" style={{ color: "var(--brand-accent)" }}>Saved. Tracking starts on the next page load.</p>}
        </>
      )}
    </div>
  );
}