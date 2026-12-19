import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

export default function TesterVersionDialog({ open, tester, releases, projects, onClose, onSaved }) {
  const [app, setApp] = useState("");
  const [version, setVersion] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open || !tester) return;
    setApp(tester.project_name || "");
    setVersion(tester.installed_version || "");
  }, [open, tester]);

  const projectNames = useMemo(
    () => [...new Set([...projects.map((p) => p.name), ...releases.map((r) => r.project_name)].filter(Boolean))],
    [projects, releases]
  );
  const currentVersion = (name) => {
    const project = projects.find((p) => p.name === name);
    return project ? `v${project.version_code || 1}.0.0` : "";
  };
  const versions = useMemo(
    () =>
      [
        ...new Set(
          [
            ...releases.filter((r) => r.project_name === app.trim()).map((r) => r.version),
            currentVersion(app.trim()),
          ].filter(Boolean)
        ),
      ],
    [releases, projects, app]
  );

  const handleSave = async () => {
    if (!tester) return;
    setSaving(true);
    try {
      const cleanApp = app.trim();
      const cleanVersion = version.trim();
      const match = releases.find((r) => r.project_name === cleanApp && r.version === cleanVersion);
      const project = projects.find((p) => p.name === cleanApp);
      const code = match
        ? match.version_code
        : project && `v${project.version_code || 1}.0.0` === cleanVersion
        ? project.version_code || 1
        : 0;
      await base44.entities.Tester.update(tester.id, {
        project_name: cleanApp,
        installed_version: cleanVersion,
        version_code: code,
        installed_at: cleanVersion ? new Date().toISOString() : "",
      });
      await onSaved();
      toast({ title: "Install recorded", description: cleanVersion ? `${cleanVersion} saved for ${tester.email}` : `Cleared for ${tester.email}` });
      onClose();
    } catch (e) {
      toast({ title: "Couldn't save", description: (e && e.message) || "Please try again." });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Installed version</DialogTitle>
          <DialogDescription>
            {tester ? `Which build does ${tester.name || tester.email} have installed?` : "Record the installed build."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="td-app">App they're testing</Label>
            <Input
              id="td-app"
              list="td-app-names"
              value={app}
              placeholder="Pick a build or type an app name"
              onChange={(e) => setApp(e.target.value)}
            />
            <datalist id="td-app-names">
              {projectNames.map((n) => <option key={n} value={n} />)}
            </datalist>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="td-version">Installed version</Label>
            <Input
              id="td-version"
              list="td-version-list"
              value={version}
              placeholder="e.g. v1.2.0"
              onChange={(e) => setVersion(e.target.value)}
            />
            <datalist id="td-version-list">
              {versions.map((v) => <option key={v} value={v} />)}
            </datalist>
            <p className="text-[11px] m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Leave empty if they haven't installed a build yet.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-1">
          <Button variant="outline" className="rounded-full font-semibold" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            className="rounded-full font-semibold"
            style={{ background: "var(--brand-primary)" }}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}