import React, { useState } from "react";
import { Rocket, Package, FileCode2, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import DownloadGateDialog from "@/components/DownloadGateDialog";
import { base44 } from "@/api/base44Client";
import { fmtDate } from "@/lib/steps";
import { useToast } from "@/components/ui/use-toast";

function saveBase64(base64, filename, mime) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime || "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const DOWNLOADS = [
  { kind: "aab", label: "AAB", icon: Package },
  { kind: "source", label: "Source ZIP", icon: FileCode2 },
  { kind: "cert", label: "Certificate", icon: Award },
];

export default function ReleasedProjectCard({ release }) {
  const [gate, setGate] = useState(null); // 'aab' | 'source' | 'cert'
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const download = async (kind) => {
    setBusy(true);
    try {
      const res = await base44.functions.invoke("exportArtifacts", { projectId: release.project_id, kind });
      const data = res.data || {};
      const d = data.downloads && data.downloads[kind];
      if (!d) throw new Error(data.error || "Artifact is not available yet.");
      saveBase64(d.base64, d.filename, kind === "cert" ? "text/plain" : "application/zip");
      toast({ title: "Download started", description: d.filename });
    } catch (e) {
      toast({ title: "Download failed", description: (e && e.message) || "Please try again." });
    }
    setBusy(false);
  };

  const active = DOWNLOADS.find((b) => b.kind === gate);

  return (
    <div className="bb-card p-5 flex items-center gap-4 flex-wrap">
      <div className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--brand-muted)", color: "var(--brand-accent)" }}>
        <Rocket className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-sm">
          {release.project_name || "Project"} · {release.version}
        </div>
        <div className="font-mono text-xs mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
          {(release.sha256 || "").slice(0, 8)}…{(release.sha256 || "").slice(-4)} · {fmtDate(release.created_date)}
        </div>
        {release.notes && (
          <p className="text-xs mt-1 m-0 line-clamp-2" style={{ color: "var(--brand-muted-foreground)" }}>{release.notes}</p>
        )}
      </div>
      <div className="flex items-center gap-2 ml-auto flex-wrap">
        {DOWNLOADS.map((b) => (
          <Button key={b.kind} variant="outline" size="sm" className="rounded-full font-semibold" onClick={() => setGate(b.kind)}>
            <b.icon className="w-4 h-4" /> {b.label}
          </Button>
        ))}
      </div>
      <DownloadGateDialog
        open={!!gate}
        onClose={() => setGate(null)}
        onConfirm={() => download(gate)}
        artifactLabel={active ? active.label : ""}
        version={release.version}
        busy={busy}
      />
    </div>
  );
}