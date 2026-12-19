import React from "react";

// Shared shell for the three pipeline lists: title, count chip, empty state.
export default function PipelineSection({ title, count, icon: Icon, subtitle, children, empty }) {
  const isEmpty = !count;
  return (
    <section className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        {Icon && <Icon className="w-4 h-4" strokeWidth={1.75} style={{ color: "var(--brand-primary)" }} />}
        <h2 className="font-heading text-lg font-bold m-0">{title}</h2>
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
          style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}
        >
          {count || 0}
        </span>
      </div>
      {subtitle && (
        <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>{subtitle}</p>
      )}
      {isEmpty ? (
        <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>{empty}</p>
      ) : (
        <div className="flex flex-col">{children}</div>
      )}
    </section>
  );
}