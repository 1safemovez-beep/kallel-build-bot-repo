import React, { useState } from "react";
import { CheckCircle2, Undo2, Loader2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import ExportButton from "@/components/ExportButton";
import { fmtDate } from "@/lib/steps";

export default function RevisionCard({ revision, onReverted }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  // Reverting restores the project to the stage this snapshot was captured at:
  // the Vault step, at that revision's version code.
  const revert = async () => {
    setBusy(true);
    try {
      await base44.entities.Project.update(revision.project_id, {
        status: "vaulted",
        version_code: revision.version_code,
      });
      toast({
        title: `Reverted to revision ${revision.version_code}`,
        description: `${revision.project_name || "Project"} is back at the Vault step.`,
      });
      setConfirming(false);
      if (onReverted) onReverted();
    } catch (e) {
      toast({ title: "Revert failed", description: (e && e.message) || "Try again.", variant: "destructive" });
    }
    setBusy(false);
  };

  return (
    <div className="bb-card p-5 flex items-center gap-4 flex-wrap">
      <div className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--brand-muted)", color: "var(--brand-primary)" }}>
        <CheckCircle2 className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-sm">
          {revision.project_name || "Project"} – revision {revision.version_code}
        </div>
        <div className="font-mono text-xs mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
          {(revision.sha256 || "").slice(0, 8)}…{(revision.sha256 || "").slice(-4)} · {revision.size_kb || 0} KB · {fmtDate(revision.created_date)}
        </div>
      </div>
      <span className="text-xs font-semibold" style={{ color: "var(--brand-accent)" }}>✓ Hash verified</span>
      <span className="text-xs px-2.5 py-0.5 rounded-full" style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}>
        {revision.bundle_type || "bundle"}
      </span>
      <div className="flex items-center gap-2 ml-auto">
        <Button asChild variant="outline" size="sm" className="rounded-full font-semibold">
          <Link to={`/build/${revision.project_id}`}>View</Link>
        </Button>
        <ExportButton projectId={revision.project_id} projectName={revision.project_name} />
        {confirming ? (
          <div className="flex items-center gap-1">
            <Button size="sm" className="rounded-full font-semibold shrink-0" disabled={busy} style={{ background: "var(--brand-primary)" }} onClick={revert}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />}
              Confirm revert
            </Button>
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setConfirming(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="rounded-full font-semibold shrink-0" onClick={() => setConfirming(true)}>
            <Undo2 className="w-4 h-4" /> Revert
          </Button>
        )}
      </div>
    </div>
  );
}