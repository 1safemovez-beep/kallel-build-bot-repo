import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Trash2, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// One template card in the Library's Templates tab: "Use template" creates a
// prefilled project and jumps straight into the wizard; admins can delete.
export default function TemplateCard({ template, isAdmin, onDeleted }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const palette = (template.palette || "").split(",").map((s) => s.trim()).filter(Boolean);

  const use = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("applyTemplate", { templateId: template.id });
      if (res.data && res.data.projectId) {
        navigate(`/build/${res.data.projectId}`);
        return;
      }
      setError((res.data && res.data.error) || "Could not load template.");
    } catch (e) {
      setError((e && e.message) || "Could not load template.");
    }
    setBusy(false);
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await base44.entities.Template.delete(template.id);
      if (onDeleted) onDeleted();
    } catch (e) {
      setError((e && e.message) || "Delete failed.");
    }
    setDeleting(false);
  };

  return (
    <div className="bb-card p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-heading font-bold m-0">{template.name}</h3>
        {template.category && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0" style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}>
            {template.category}
          </span>
        )}
      </div>
      {template.blurb && <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>{template.blurb}</p>}

      {palette.length > 0 && (
        <div className="flex gap-1.5">
          {palette.slice(0, 6).map((c, i) => (
            <span key={i} className="w-5 h-5 rounded-full border" style={{ background: c, borderColor: "var(--brand-border)" }} />
          ))}
        </div>
      )}

      {(template.bot_name || template.bot_personality) && (
        <p className="text-xs m-0 flex items-start gap-1.5" style={{ color: "var(--brand-muted-foreground)" }}>
          <Bot className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "var(--brand-primary)" }} />
          <span>
            {template.bot_name ? `Agent: ${template.bot_name}` : "Agent traits"}
            {template.bot_personality ? ` — ${template.bot_personality}` : ""}
          </span>
        </p>
      )}

      {error && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}

      <div className="flex items-center gap-2 mt-auto">
        <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} disabled={busy} onClick={use}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Use template
        </Button>
        {isAdmin && (
          <Button variant="ghost" size="icon" className="rounded-full" style={{ color: "var(--brand-destructive)" }} aria-label="Delete template" disabled={deleting} onClick={remove}>
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}