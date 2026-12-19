import React, { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";

// Notify-me: the builder's toggle for Slack pings on new tester reports.
// Persisted in AppConfig under the key 'notify_tester_reports'.
export default function NotifyReportsToggle() {
  const [on, setOn] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    base44.entities.AppConfig.filter({ key: "notify_tester_reports" }, { limit: 1 })
      .then((res) => {
        const item = (res.items || [])[0];
        if (alive && item) setOn(item.value !== "off");
      })
      .catch(() => {})
      .finally(() => alive && setLoaded(true));
    return () => { alive = false; };
  }, []);

  const toggle = async (next) => {
    setOn(next);
    setSaving(true);
    try {
      const res = await base44.entities.AppConfig.filter({ key: "notify_tester_reports" }, { limit: 1 });
      const item = (res.items || [])[0];
      if (item) await base44.entities.AppConfig.update(item.id, { value: next ? "on" : "off" });
      else await base44.entities.AppConfig.create({ key: "notify_tester_reports", value: next ? "on" : "off" });
    } catch (_e) {
      setOn(!next); // revert on failure
    }
    setSaving(false);
  };

  return (
    <div className="bb-card mt-6 p-5 flex items-center gap-4">
      <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: "rgba(91,75,255,.1)" }}>
        <BellRing className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-heading font-bold m-0 text-sm">Notify me on new tester reports</h3>
        <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          {on ? "Slack pings you the moment a tester submits a report." : "Off — new reports only appear in the list below."}
        </p>
      </div>
      {loaded && <Switch checked={on} disabled={saving} onCheckedChange={toggle} aria-label="Toggle tester report notifications" />}
    </div>
  );
}