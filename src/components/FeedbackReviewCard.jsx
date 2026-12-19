import React, { useCallback, useEffect, useState } from "react";
import { MessageSquareHeart, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import FeedbackReportRow from "@/components/reports/FeedbackReportRow";

export default function FeedbackReviewCard() {
  const [tab, setTab] = useState("open");
  const [items, setItems] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [releases, setReleases] = useState([]);

  const load = useCallback(() => {
    return base44.entities.Feedback.filter({ status: tab }, { sort: "-created_date", limit: 50 })
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]));
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  // Apps and released builds feed the version picker on each report.
  useEffect(() => {
    Promise.all([
      base44.entities.Project.filter({}, { sort: "-updated_date", limit: 200 }),
      base44.entities.Release.filter({}, { sort: "-version_code", limit: 200 }),
    ])
      .then(([p, r]) => {
        setProjects(p.items || []);
        setReleases(r.items || []);
      })
      .catch(() => {
        setProjects([]);
        setReleases([]);
      });
  }, []);

  const setStatus = async (it, status) => {
    setBusyId(it.id);
    try {
      await base44.entities.Feedback.update(it.id, { status });
      setItems((xs) => (xs || []).filter((x) => x.id !== it.id));
    } catch (_e) { /* row stays until reload */ }
    setBusyId(null);
  };

  // Keep the linked version visible without a reload.
  const applyVersion = (id, patch) => {
    setItems((xs) => (xs || []).map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };

  return (
    <div className="bb-card mt-6 p-5">
      <div className="flex items-center gap-2 flex-wrap">
        <MessageSquareHeart className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Tester portal reports</h3>
        <div className="ml-auto flex gap-1">
          {["open", "reviewed"].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-3 h-7 rounded-full border text-xs font-semibold capitalize"
              style={{
                borderColor: tab === t ? "var(--brand-primary)" : "var(--brand-border)",
                background: tab === t ? "rgba(91,75,255,.1)" : "transparent",
                color: tab === t ? "var(--brand-primary)" : "var(--brand-muted-foreground)",
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {items === null ? (
        <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--brand-primary)" }} /></div>
      ) : items.length === 0 ? (
        <p className="text-sm mt-3 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          {tab === "open" ? "Nothing waiting for review — testers haven't sent anything yet." : "No reviewed reports yet."}
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {items.map((it) => (
            <FeedbackReportRow
              key={it.id}
              item={it}
              tab={tab}
              busy={busyId === it.id}
              onStatus={() => setStatus(it, tab === "open" ? "reviewed" : "open")}
              projects={projects}
              releases={releases}
              onVersionSaved={applyVersion}
            />
          ))}
        </div>
      )}
    </div>
  );
}