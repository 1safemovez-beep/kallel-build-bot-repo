import React, { useEffect, useState } from "react";
import { LayoutGrid, KanbanSquare, Plus, Users, Gauge, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import BuildDashboard from "@/components/BuildDashboard";
import PlayChecklistView from "@/components/PlayChecklistView";
import HowItWorksCard from "@/components/HowItWorksCard";
import RepoUpdatesCard from "@/components/github/RepoUpdatesCard";
import ProjectTile from "@/components/ProjectTile";
import KanbanBoard from "@/components/KanbanBoard";
import NewProjectDialog from "@/components/NewProjectDialog";
import { base44 } from "@/api/base44Client";

export default function Projects() {
  const [projects, setProjects] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [view, setView] = useState("grid"); // "grid" | "board"
  const [sharedOnly, setSharedOnly] = useState(false);
  const [me, setMe] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setMe).catch(() => {});
  }, []);

  const load = () => {
    const query = sharedOnly && me ? { shared_with: me.email } : {};
    return base44.entities.Project.filter(query, { sort: "-created_date", limit: 50 }).then((res) => setProjects(res.items));
  };

  useEffect(() => {
    if (sharedOnly && !me) return;
    load();
  }, [sharedOnly, me]);

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto w-full">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold m-0">Projects</h1>
          <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Describe an idea, and BuildBot builds, checks, bubble-wraps and ships it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-full border"
            style={sharedOnly
              ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)", borderColor: "var(--brand-primary)" }
              : { color: "var(--brand-muted-foreground)", borderColor: "var(--brand-border)", background: "var(--brand-surface)" }}
            onClick={() => setSharedOnly(!sharedOnly)}
          >
            <Users className="w-3.5 h-3.5" /> Shared with me
          </button>
          <div className="flex items-center rounded-full border p-1" style={{ borderColor: "var(--brand-border)", background: "var(--brand-surface)" }}>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={view === "dashboard" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setView("dashboard")}
            >
              <Gauge className="w-3.5 h-3.5" /> Dashboard
            </button>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={view === "grid" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setView("grid")}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={view === "board" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setView("board")}
            >
              <KanbanSquare className="w-3.5 h-3.5" /> Board
            </button>
            <button
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={view === "checklist" ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" } : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setView("checklist")}
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Checklist
            </button>
          </div>
          <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4" /> New project
          </Button>
        </div>
      </div>

      <HowItWorksCard />

      <RepoUpdatesCard />

      {projects === null ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
        </div>
      ) : view === "dashboard" ? (
        <BuildDashboard />
      ) : view === "checklist" ? (
        <PlayChecklistView />
      ) : projects.length === 0 ? (
        <div className="mt-6 rounded-xl bg-card border border-border p-12 text-center">
          <div className="text-2xl mb-1">✨</div>
          <h3 className="font-heading font-bold m-0">No projects yet</h3>
          <p className="text-sm mt-1 mb-4" style={{ color: "var(--brand-muted-foreground)" }}>
            Hit “New project”, describe your idea, and BuildBot takes it from loose concept to a live, installable build.
          </p>
          <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4" /> New project
          </Button>
        </div>
      ) : view === "board" ? (
        <KanbanBoard projects={projects} />
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => <ProjectTile key={p.id} project={p} onDeleted={load} />)}
        </div>
      )}

      <NewProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}