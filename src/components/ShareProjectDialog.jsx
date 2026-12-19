import React, { useState, useEffect } from "react";
import { X, UserPlus, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ShareProjectDialog({ project, open, onClose, onShared }) {
  const [emails, setEmails] = useState([]);
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setEmails(project.shared_with || []);
      setInput("");
      setError("");
    }
  }, [open, project]);

  const addEmail = () => {
    const e = input.trim().toLowerCase();
    if (!e || !EMAIL_RE.test(e)) { setError("Enter a valid email address."); return; }
    if (emails.includes(e)) { setError("Already shared with this email."); return; }
    setError("");
    setEmails([...emails, e]);
    setInput("");
  };

  const removeEmail = (e) => setEmails(emails.filter((x) => x !== e));

  const save = async () => {
    setSaving(true);
    try {
      await base44.entities.Project.update(project.id, { shared_with: emails });
      if (onShared) onShared(emails);
      onClose();
    } catch (err) {
      setError((err && err.message) || "Could not save sharing settings.");
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {/* Portal clicks bubble up React's tree to the project tile's onClick — stop them here. */}
      <DialogContent className="max-w-md" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Share “{project.name}”</DialogTitle>
          <DialogDescription>
            Team members see this project's build progress and latest version code in their Projects dashboard.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <Input
            placeholder="teammate@email.com"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addEmail(); } }}
          />
          <Button variant="outline" className="shrink-0" onClick={addEmail} disabled={saving}>
            <UserPlus className="w-4 h-4" /> Add
          </Button>
        </div>

        {emails.length === 0 ? (
          <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Not shared with anyone yet.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {emails.map((e) => (
              <span key={e} className="flex items-center gap-1.5 text-xs font-medium rounded-full border px-3 py-1.5" style={{ borderColor: "var(--brand-border)" }}>
                {e}
                <button aria-label={`Remove ${e}`} onClick={() => removeEmail(e)} style={{ color: "var(--brand-muted-foreground)" }}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        {error && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button className="font-semibold" style={{ background: "var(--brand-primary)" }} onClick={save} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save sharing
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}