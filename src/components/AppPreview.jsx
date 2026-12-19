import React from "react";
import { SlidersHorizontal } from "lucide-react";

const FALLBACK = ["#5B4BFF", "#1FBF8F", "#15132B", "#F4F4F9"];

const OptionRow = ({ label, value }) => (
  <div className="flex items-start justify-between gap-3 py-1.5 border-b last:border-0" style={{ borderColor: "var(--brand-border)" }}>
    <span className="text-xs font-semibold shrink-0" style={{ color: "var(--brand-muted-foreground)" }}>{label}</span>
    <span className="text-xs text-right min-w-0 break-words" style={{ color: "var(--brand-text)" }}>{value}</span>
  </div>
);

export default function AppPreview({ project }) {
  const palette = (project.palette || "").split(",").map((s) => s.trim()).filter(Boolean);
  const [c1, c2, c3, c4] = palette.length >= 3 ? palette : FALLBACK;
  const initial = (project.name || "?").charAt(0).toUpperCase();
  const vibe = typeof project.vibe === "number" ? project.vibe : 50;

  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex justify-between text-xs font-mono mb-3" style={{ color: "var(--brand-muted-foreground)" }}>
        <span>LIVE PREVIEW</span>
        <span>{project.name}</span>
      </div>
      <div className="mx-auto w-full max-w-[240px] rounded-3xl border border-border overflow-hidden bg-white" style={{ boxShadow: "var(--brand-shadow-md)" }}>
        <div
          className="flex items-center justify-center font-heading font-bold text-white"
          style={{ height: 96, background: `linear-gradient(135deg, ${c1}, ${c2})`, fontSize: 40 }}
        >
          {initial}
        </div>
        <div className="p-4 flex flex-col gap-2">
          <div className="h-2.5 rounded-full w-4/5" style={{ background: c3 }} />
          <div className="h-2 rounded-full w-full" style={{ background: "var(--brand-muted)" }} />
          <div className="h-2 rounded-full w-3/4" style={{ background: "var(--brand-muted)" }} />
          <div className="flex gap-2 mt-2">
            <div className="h-7 flex-1 rounded-full" style={{ background: c1 }} />
            <div className="h-7 flex-1 rounded-full" style={{ background: c2 }} />
          </div>
          <div className="flex justify-around mt-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-10 h-6 rounded-lg"
                style={{ background: i === 1 ? c1 : "var(--brand-muted)", color: "white" }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* All build options, in one place. */}
      <div className="mt-4">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--brand-primary)" }}>
          <SlidersHorizontal className="w-3.5 h-3.5" /> Build options
        </div>
        <OptionRow label="Category" value={project.category || "Web app"} />
        <OptionRow label="Vibe" value={`${vibe} / 100`} />
        <OptionRow label="Version" value={`v${project.version_code || 1} · r${project.revision_count || 0}`} />
        <div className="flex items-center justify-between gap-3 py-1.5 border-b" style={{ borderColor: "var(--brand-border)" }}>
          <span className="text-xs font-semibold shrink-0" style={{ color: "var(--brand-muted-foreground)" }}>Palette</span>
          <span className="flex gap-1.5">
            {(palette.length ? palette : FALLBACK).map((c, i) => (
              <span key={i} className="w-5 h-5 rounded-full border border-border" style={{ background: c }} />
            ))}
          </span>
        </div>
        {project.description && (
          <OptionRow label="Idea" value={project.description.length > 140 ? project.description.slice(0, 140) + "…" : project.description} />
        )}
        {project.build_plan && (
          <div className="pt-2">
            <span className="text-xs font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>Build plan</span>
            <p className="text-xs mt-1 mb-0 whitespace-pre-wrap max-h-40 overflow-y-auto bb-scrollbar" style={{ color: "var(--brand-text)" }}>
              {project.build_plan}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}