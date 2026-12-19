import React, { useEffect, useState } from "react";
import { Archive, Rocket, PackageOpen, Vault, LayoutTemplate, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import RevisionCard from "@/components/RevisionCard";
import ReleaseCard from "@/components/ReleaseCard";
import ReleasedProjectCard from "@/components/ReleasedProjectCard";
import TemplateCard from "@/components/TemplateCard";
import NewTemplateDialog from "@/components/NewTemplateDialog";
import { Button } from "@/components/ui/button";

export default function Library() {
  const [revisions, setRevisions] = useState(null);
  const [releases, setReleases] = useState(null);
  const [templates, setTemplates] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [newTemplateOpen, setNewTemplateOpen] = useState(false);
  const [tab, setTab] = useState("vault");

  const loadTemplates = () =>
    base44.entities.Template.filter({ active: true }, { sort: "name", limit: 50 })
      .then((res) => setTemplates(res.items))
      .catch(() => setTemplates([]));

  const load = () => {
    base44.entities.Revision.filter({}, { sort: "-created_date", limit: 50 })
      .then((res) => setRevisions(res.items))
      .catch(() => setRevisions([]));
    base44.entities.Release.filter({}, { sort: "-created_date", limit: 50 })
      .then((res) => setReleases(res.items))
      .catch(() => setReleases([]));
  };

  useEffect(() => {
    load();
    loadTemplates();
    base44.auth.me()
      .then((u) => setIsAdmin(!!u && u.role === "admin"))
      .catch(() => {});
  }, []);

  const loading = revisions === null || releases === null;

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto w-full">
      <h1 className="text-3xl font-bold m-0">Library</h1>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Every snapshot is bubble-wrapped and hash-verified in your vault. Revert any project to an earlier version.
      </p>

      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-1 rounded-full border p-1 w-fit" style={{ borderColor: "var(--brand-border)", background: "var(--brand-surface)" }}>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={tab === "vault" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setTab("vault")}
            >
              <Vault className="w-3.5 h-3.5" /> Vault
            </button>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={tab === "released" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setTab("released")}
            >
              <PackageOpen className="w-3.5 h-3.5" /> Released
            </button>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={tab === "templates" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setTab("templates")}
            >
              <LayoutTemplate className="w-3.5 h-3.5" /> Templates
            </button>
          </div>

          {tab === "vault" && (<>
          <div className="mt-6 flex items-center gap-2">
            <Archive className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
            <h2 className="font-heading font-bold text-lg m-0">
              Build versions <span className="text-sm font-normal" style={{ color: "var(--brand-muted-foreground)" }}>({revisions.length})</span>
            </h2>
          </div>
          {revisions.length === 0 ? (
            <div className="mt-3 rounded-xl bg-card border border-border p-10 text-center">
              <h3 className="font-heading font-bold m-0">Vault is empty</h3>
              <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
                Snapshots land here when you vault a build in the wizard.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {revisions.map((r) => (
                <RevisionCard key={r.id} revision={r} onReverted={load} />
              ))}
            </div>
          )}

          <div className="mt-8 flex items-center gap-2">
            <Rocket className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
            <h2 className="font-heading font-bold text-lg m-0">
              Release artifacts <span className="text-sm font-normal" style={{ color: "var(--brand-muted-foreground)" }}>({releases.length})</span>
            </h2>
          </div>
          {releases.length === 0 ? (
            <div className="mt-3 rounded-xl bg-card border border-border p-10 text-center">
              <h3 className="font-heading font-bold m-0">No releases yet</h3>
              <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
                Promote a build in the wizard and its release will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {releases.map((rel) => (
                <ReleaseCard key={rel.id} release={rel} />
              ))}
            </div>
          )}
          </>)}

          {tab === "templates" && (<>
            <div className="mt-6 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LayoutTemplate className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
                <h2 className="font-heading font-bold text-lg m-0">
                  Templates <span className="text-sm font-normal" style={{ color: "var(--brand-muted-foreground)" }}>({templates.length})</span>
                </h2>
              </div>
              {isAdmin && (
                <Button size="sm" className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => setNewTemplateOpen(true)}>
                  <Plus className="w-4 h-4" /> New template
                </Button>
              )}
            </div>
            <p className="text-sm mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Load saved project settings and agent personalities into the BuildWizard in one click.
            </p>
            {templates.length === 0 ? (
              <div className="mt-3 rounded-xl bg-card border border-border p-10 text-center">
                <h3 className="font-heading font-bold m-0">No templates yet</h3>
                <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
                  {isAdmin ? "Create your first template to start new builds with saved settings." : "Ask an admin to add templates."}
                </p>
              </div>
            ) : (
              <div className="mt-3 grid sm:grid-cols-2 gap-4">
                {templates.map((t) => (
                  <TemplateCard key={t.id} template={t} isAdmin={isAdmin} onDeleted={loadTemplates} />
                ))}
              </div>
            )}
            <NewTemplateDialog open={newTemplateOpen} onClose={() => setNewTemplateOpen(false)} onCreated={loadTemplates} />
          </>)}

          {tab === "released" && (
            <div className="mt-6 flex flex-col gap-3">
              <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
                Final artifacts for every released project. Each download unlocks after fingerprint verification and your private password.
              </p>
              {releases.filter((r) => r.status !== "rolled_back").length === 0 ? (
                <div className="rounded-xl bg-card border border-border p-10 text-center">
                  <h3 className="font-heading font-bold m-0">Nothing released yet</h3>
                  <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
                    Promote a build in the wizard and its final artifacts will appear here.
                  </p>
                </div>
              ) : (
                releases.filter((r) => r.status !== "rolled_back").map((rel) => (
                  <ReleasedProjectCard key={rel.id} release={rel} />
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}