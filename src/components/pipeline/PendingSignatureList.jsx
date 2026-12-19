import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Fingerprint } from "lucide-react";
import PipelineSection from "@/components/pipeline/PipelineSection";

// Builds whose signing key is not settled yet: no upload-key fingerprint and
// no certificate from Google Play.
export default function PendingSignatureList({ items }) {
  return (
    <PipelineSection
      title="Pending signatures"
      count={items.length}
      icon={Fingerprint}
      subtitle="Signing keys that still need a password or a first upload to Play."
      empty="Every build in flight has its signing key and fingerprints captured."
    >
      {items.map((item, i) => (
        <div
          key={item.project.id}
          className="flex items-start justify-between gap-3 py-3"
          style={{ borderTop: i === 0 ? "none" : "1px solid var(--brand-border)" }}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
              Project
            </div>
            <div className="text-sm font-semibold truncate" style={{ color: "var(--brand-text)" }}>
              {item.project.name}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "var(--brand-warning)" }}>
              {item.title}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
              {item.detail}
            </div>
          </div>
          <Link
            to={`/build/${item.project.id}?step=cert`}
            className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
            style={{ color: "var(--brand-primary)" }}
          >
            Set it up <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      ))}
    </PipelineSection>
  );
}