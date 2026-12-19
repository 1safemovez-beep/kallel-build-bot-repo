import React, { useState } from "react";
import { Bug, Lightbulb, MessageSquareHeart, CheckCircle2, RotateCcw, Paperclip, Loader2, Link2, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import FeedbackVersionDialog from "@/components/reports/FeedbackVersionDialog";

const KIND_META = {
  bug: { label: "Bug", icon: Bug, color: "var(--brand-destructive)" },
  idea: { label: "Idea", icon: Lightbulb, color: "var(--brand-primary)" },
  feedback: { label: "Feedback", icon: MessageSquareHeart, color: "var(--brand-accent)" },
};

export default function FeedbackReportRow({ item, tab, busy, onStatus, projects, releases, onVersionSaved }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const meta = KIND_META[item.kind] || KIND_META.feedback;

  return (
    <div className="rounded-xl p-3 flex flex-col gap-1.5" style={{ background: "var(--brand-muted)" }}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold inline-flex items-center gap-1" style={{ background: "rgba(0,0,0,.05)", color: meta.color }}>
          <meta.icon className="w-3 h-3" /> {meta.label}
        </span>
        {item.kind === "bug" && item.severity && (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold capitalize" style={{ background: "rgba(217,52,63,.12)", color: "var(--brand-destructive)" }}>
            {item.severity}
          </span>
        )}
        <span className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>{item.project_name}</span>
        {item.version && (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 font-mono" style={{ background: "rgba(91,75,255,.12)", color: "var(--brand-primary)" }}>
            <Tag className="w-3 h-3" /> {item.version}
          </span>
        )}
        <span className="text-[11px] ml-auto" style={{ color: "var(--brand-muted-foreground)" }}>
          {item.created_date ? new Date(item.created_date).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}
        </span>
      </div>

      <p className="text-sm m-0 whitespace-pre-wrap" style={{ color: "var(--brand-text)" }}>{item.message}</p>

      <div className="flex items-center gap-3 flex-wrap">
        {item.email && <span className="text-[11px]" style={{ color: "var(--brand-muted-foreground)" }}>{item.email}</span>}
        {item.screenshot_url && (
          <a href={item.screenshot_url} target="_blank" rel="noreferrer" className="text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
            <Paperclip className="w-3 h-3" /> Screenshot
          </a>
        )}
        <button
          type="button"
          onClick={() => setLinkOpen(true)}
          className="text-[11px] font-semibold inline-flex items-center gap-1"
          style={{ color: item.version ? "var(--brand-primary)" : "var(--brand-muted-foreground)" }}
        >
          <Link2 className="w-3 h-3" /> {item.version ? "Change version" : "Link version"}
        </button>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto rounded-full text-xs font-semibold"
          disabled={busy}
          onClick={onStatus}
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : tab === "open" ? <CheckCircle2 className="w-3 h-3" /> : <RotateCcw className="w-3 h-3" />}
          {tab === "open" ? "Mark reviewed" : "Reopen"}
        </Button>
      </div>

      <FeedbackVersionDialog
        open={linkOpen}
        report={item}
        projects={projects}
        releases={releases}
        onClose={() => setLinkOpen(false)}
        onSaved={onVersionSaved}
      />
    </div>
  );
}