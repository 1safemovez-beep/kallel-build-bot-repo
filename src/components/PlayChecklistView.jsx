import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, Loader2, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { MANUAL_ITEMS } from "@/components/PlayChecklistCard";

export default function PlayChecklistView() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [projRes, itemRes] = await Promise.all([
          base44.entities.Project.filter({}, { sort: "-updated_date", limit: 100, fields: ["name", "status", "revision_count", "updated_date"] }),
          base44.entities.PlayChecklistItem.filter({}, { limit: 500 }),
        ]);
        if (cancelled) return;
        const byProject = {};
        for (const it of itemRes.items) {
          if (!byProject[it.project_id]) byProject[it.project_id] = {};
          // A privacy policy only counts once its URL is stored.
          byProject[it.project_id][it.item_key] =
            it.item_key === "privacy_policy" ? !!(it.done && it.value) : !!it.done;
        }
        const total = MANUAL_ITEMS.length + 2;
        const rows = (projRes.items || []).map((p) => {
          const state = byProject[p.id] || {};
          const aabReady = (p.revision_count || 0) > 0 || ["promoted", "shipped"].includes(p.status);
          const done = (aabReady ? 2 : 1) + MANUAL_ITEMS.filter((i) => state[i.key]).length;
          const open = [
            ...(aabReady ? [] : ["Signed AAB bundle"]),
            ...MANUAL_ITEMS.filter((i) => !state[i.key]).map((i) => i.label),
          ];
          return { id: p.id, name: p.name, done, total, percent: Math.round((done / total) * 100), open };
        }).sort((a, b) => b.done - a.done);
        setRows(rows);
      } catch (_e) {
        if (!cancelled) setRows([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="mt-6 rounded-xl bg-card border border-border overflow-hidden">
      <div
        className="flex items-center gap-2 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide border-b"
        style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)", borderColor: "var(--brand-border)" }}
      >
        <ClipboardCheck className="w-3.5 h-3.5" style={{ color: "var(--brand-primary)" }} /> Play Store release checklist
      </div>
      {rows === null ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm px-4 py-6 m-0 text-center" style={{ color: "var(--brand-muted-foreground)" }}>
          No projects yet — start one and its release checklist will appear here.
        </p>
      ) : (
        <div className="flex flex-col">
          {rows.map((r) => (
            <div key={r.id} className="px-4 py-3.5 border-b last:border-b-0" style={{ borderColor: "var(--brand-border)" }}>
              <div className="flex items-center gap-3 flex-wrap">
                <Link to={`/build/${r.id}`} className="font-semibold truncate hover:underline" style={{ color: "var(--brand-text)" }}>
                  {r.name}
                </Link>
                <div className="flex-1 min-w-[120px] h-1.5 rounded-full overflow-hidden" style={{ background: "var(--brand-muted)" }}>
                  <div className="h-full rounded-full" style={{ width: `${r.percent}%`, background: r.percent === 100 ? "var(--brand-accent)" : "var(--brand-primary)" }} />
                </div>
                <span className="text-xs font-semibold tabular-nums" style={{ color: r.percent === 100 ? "var(--brand-accent)" : "var(--brand-muted-foreground)" }}>
                  {r.done}/{r.total}
                </span>
                <Link
                  to={`/build/${r.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold hover:underline shrink-0"
                  style={{ color: "var(--brand-primary)" }}
                >
                  Open build <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {r.open.length > 0 && (
                <p className="text-xs mt-1.5 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
                  Still open: {r.open.join(" · ")}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}