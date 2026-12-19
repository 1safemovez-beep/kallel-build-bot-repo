import React, { useEffect, useState } from "react";
import { Loader2, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import { appNames, versionsFor, versionCodeFor } from "@/lib/versionOptions";

// Links one tester report to the build version it was written against.
export default function FeedbackVersionDialog({ open, report, projects = [], releases = [], onClose, onSaved }) {
  const [app, setApp] = useState("");
  const [version, setVersion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && report) {
      setApp(report.project_name || "");
      setVersion(report.version || "");
      setError("");
      setBusy(false);
    }
  }, [open, report]);

  const apps = appNames(projects, releases);
  const versions = versionsFor(app, projects, releases);

  const save = async () => {
    const cleanVersion = version.trim();
    setBusy(true);
    setError("");
    try {
      const patch = {
        version: cleanVersion,
        version_code: cleanVersion ? versionCodeFor(app, cleanVersion, projects, releases) : 0,
      };
      if (!report.project_name && app.trim()) patch.project_name = app.trim();
      await base44.entities.Feedback.update(report.id, patch);
      onSaved(report.id, patch);
      onClose();
    } catch (e) {
      setError(e?.message || "Could not link that version.");
    }
    setBusy(false);
  };

  const clear = async () => {
    setBusy(true);
    try {
      await base44.entities.Feedback.update(report.id, { version: "", version_code: 0 });
      onSaved(report.id, { version: "", version_code: 0 });
      onClose();
    } catch (e) {
      setError(e?.message || "Could not clear the version.");
    }
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-4 h-4" style={{ color: "var(--brand-primary)" }} /> Link this report to a version
          </DialogTitle>
          <DialogDescription>
            Record which build the tester was using when they reported this, so the bug follows the right version.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div>
            <Label htmlFor="feedback-app">App</Label>
            <Input
              id="feedback-app"
              list="feedback-app-options"
              value={app}
              onChange={(e) => {
                setApp(e.target.value);
                setVersion("");
              }}
              placeholder="App name"
              className="mt-1"
            />
            <datalist id="feedback-app-options">
              {apps.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          <div>
            <Label htmlFor="feedback-version">Version</Label>
            <Input
              id="feedback-version"
              list="feedback-version-options"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="v1.2.0"
              className="mt-1"
            />
            <datalist id="feedback-version-options">
              {versions.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <p className="text-xs mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Matched against your released builds when the version is one of them.
            </p>
          </div>

          {error && (
            <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>
          )}
        </div>

        <DialogFooter className="gap-2">
          {report?.version && (
            <Button variant="ghost" className="rounded-full" onClick={clear} disabled={busy}>
              Clear
            </Button>
          )}
          <Button variant="outline" className="rounded-full" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            className="rounded-full font-semibold"
            style={{ background: "var(--brand-primary)" }}
            onClick={save}
            disabled={busy || !version.trim()}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Link version
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}