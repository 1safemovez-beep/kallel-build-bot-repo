import React, { useState, useEffect } from "react";
import { Bell, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

// Admin control for the low-credit alert threshold (percent of granted credits).
// Saved to AppConfig as 'credit_alert_threshold' and used by the planReport function.
export default function CreditThresholdEditor({ threshold, onSaved }) {
  const [value, setValue] = useState(String(threshold));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!saving) setValue(String(threshold));
  }, [threshold, saving]);

  const save = async () => {
    const pct = Number(value);
    if (!Number.isFinite(pct) || pct < 1 || pct > 90) return;
    setSaving(true);
    try {
      const existing = await base44.entities.AppConfig.filter({ key: "credit_alert_threshold" }, { limit: 1 });
      const rec = existing.items[0];
      if (rec) {
        await base44.entities.AppConfig.update(rec.id, { value: String(pct) });
      } else {
        await base44.entities.AppConfig.create({ key: "credit_alert_threshold", value: String(pct) });
      }
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  const invalid = !Number.isFinite(Number(value)) || Number(value) < 1 || Number(value) > 90;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Bell className="w-4 h-4 shrink-0" style={{ color: "var(--brand-warning)" }} />
      <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
        Alert below
      </label>
      <Input
        type="number"
        min="1"
        max="90"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-16 h-8 text-sm"
        aria-label="Alert threshold percent"
      />
      <span className="text-sm" style={{ color: "var(--brand-muted-foreground)" }}>% of granted</span>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full font-semibold"
        disabled={saving || invalid || Number(value) === Number(threshold)}
        onClick={save}
      >
        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save threshold
      </Button>
      {invalid && (
        <span className="text-xs" style={{ color: "var(--brand-destructive)" }}>
          Enter a number from 1 to 90.
        </span>
      )}
    </div>
  );
}