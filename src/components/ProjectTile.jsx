import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2, Share2, Users } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import DeleteProjectDialog from "@/components/DeleteProjectDialog";
import ShareProjectDialog from "@/components/ShareProjectDialog";

export default function ProjectTile({ project, onDeleted }) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [sharedWith, setSharedWith] = useState(project.shared_with || []);
  const initial = (project.name || "?").charAt(0).toUpperCase();

  return (
    <div
      className="relative text-left w-full overflow-hidden rounded-xl bg-card border border-border cursor-pointer"
      style={{ transition: "box-shadow .2s, transform .2s" }}
      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--brand-shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--brand-shadow-sm)"; e.currentTarget.style.transform = "translateY(0)"; }}
      onClick={() => navigate(`/build/${project.id}`)}
    >
      <div
        className="flex items-center justify-center font-heading font-bold"
        style={{
          height: 120,
          background: "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
          color: "var(--brand-on-primary)",
          fontSize: 44,
          letterSpacing: "-0.02em",
        }}
      >
        {initial}
      </div>
      <div className="absolute top-2.5 right-2.5 flex gap-1.5">
        <button
          aria-label="Share project"
          className="p-2 rounded-full"
          style={{ background: "rgba(255,255,255,.22)", color: "var(--brand-on-primary)" }}
          onClick={(e) => { e.stopPropagation(); setShareOpen(true); }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--brand-primary)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,.22)"; }}
        >
          <Share2 className="w-4 h-4" />
        </button>
        <button
          aria-label="Delete project"
          className="p-2 rounded-full"
          style={{ background: "rgba(255,255,255,.22)", color: "var(--brand-on-primary)" }}
          onClick={(e) => { e.stopPropagation(); setConfirmOpen(true); }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "var(--brand-destructive)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,.22)"; }}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 flex flex-col gap-3">
        <span className="text-xs uppercase tracking-wide font-medium" style={{ color: "var(--brand-muted-foreground)" }}>
          {project.category || "Web app"}
        </span>
        <h3 className="font-heading text-lg font-bold m-0">{project.name}</h3>
        <p className="text-sm m-0 line-clamp-2" style={{ color: "var(--brand-muted-foreground)" }}>
          {project.description || "No description yet."}
        </p>
        <div className="flex items-center justify-between">
          <StatusBadge status={project.status} />
          <span className="font-mono text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
            v{project.version_code || 1} · r{project.revision_count || 0}
          </span>
        </div>
        {sharedWith.length > 0 && (
          <span className="flex items-center gap-1.5 text-xs font-medium w-fit" style={{ color: "var(--brand-primary)" }}>
            <Users className="w-3.5 h-3.5" /> Shared with {sharedWith.length}
          </span>
        )}
      </div>
      <ShareProjectDialog project={project} open={shareOpen} onClose={() => setShareOpen(false)} onShared={setSharedWith} />
      <DeleteProjectDialog project={project} open={confirmOpen} onClose={() => setConfirmOpen(false)} onDeleted={onDeleted} />
    </div>
  );
}