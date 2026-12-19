import React, { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

export default function TermsGate() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    base44.auth.me()
      .then((u) => { if (u && !u.accepted_terms) setOpen(true); })
      .catch(() => {});
  }, []);

  const accept = async () => {
    setBusy(true);
    try {
      await base44.auth.updateMe({ accepted_terms: true });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Welcome to BuildBot Studio</DialogTitle>
          <DialogDescription>Before you start, please read and accept the terms.</DialogDescription>
        </DialogHeader>
        <div className="bb-scrollbar flex flex-col gap-3 text-sm max-h-[50vh] overflow-y-auto pr-1">
          <p style={{ color: "var(--brand-muted-foreground)" }}>
            BuildBot Studio turns your ideas into installable app builds with an AI agent, pre-flight checks and GitHub releases.
          </p>
          <ul className="m-0 pl-5 flex flex-col gap-2" style={{ color: "var(--brand-muted-foreground)" }}>
            <li>Your projects, chats, revisions and releases are stored in this app, and you can delete them at any time from the Projects page or from Settings.</li>
            <li>When you promote a release, source files and documentation are pushed to your own GitHub repository.</li>
            <li>Do not use the app to build or distribute anything unlawful or harmful.</li>
          </ul>
          <div className="rounded-lg p-3 flex gap-2" style={{ background: "var(--brand-muted)" }}>
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--brand-warning)" }} />
            <p className="m-0">
              AI can make mistakes. BuildBot's AI does its best to be accurate, but it cannot guarantee error-free plans, designs, checks or artifacts. Always review before you promote or publish.
            </p>
          </div>
        </div>
        <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={accept} disabled={busy}>
          {busy ? "Saving…" : "I accept the terms"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}