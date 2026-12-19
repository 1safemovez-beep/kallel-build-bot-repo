import React, { useState } from "react";
import { FileArchive, Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { saveBase64 } from "@/lib/downloadFile";

// Source ZIP and AAB downloads, always at hand on every wizard step — the
// export runs on demand, so the user never has to hunt for a step to get them.
export default function AlwaysDownloadCard({ project }) {
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null);

  const run = async (kind) => {
    setBusy(kind);
    setNote(null);
    try {
      const res = await base44.functions.invoke("exportArtifacts", { projectId: project.id, kind });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      const dl = d.downloads && (kind === "source" ? d.downloads.source : d.downloads.aab);
      if (!dl || !dl.base64) throw new Error("No download was produced.");
      saveBase64(dl.base64, dl.filename, kind === "source" ? "application/zip" : "application/octet-stream");
      setNote({ ok: true, text: `${dl.filename} · ${dl.sizeKb} KB downloaded.` });
    } catch (e) {
      const data = e && e.response && e.response.data;
      setNote({ ok: false, text: (data && data.error) || (e && e.message) || "Download failed." });
    }
    setBusy("");
  };

  const hasAab = Boolean(project.aab_file_uri);

  return (
    <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2">
      <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
        Your files — always available
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" className="rounded-full font-semibold" disabled={busy !== ""} onClick={() => run("source")}>
          {busy === "source" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileArchive className="w-3.5 h-3.5" />} Download source ZIP
        </Button>
        <Button size="sm" variant="outline" className="rounded-full font-semibold" disabled={busy !== "" || !hasAab} onClick={() => run("aab")}>
          {busy === "aab" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Package className="w-3.5 h-3.5" />} Download AAB
        </Button>
      </div>
      {!hasAab && (
        <p className="text-[11px] m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          No compiled .aab is attached yet — attach your signed bundle in Google Play publishing and it becomes downloadable here.
        </p>
      )}
      {note && (
        <p className="text-[11px] m-0" style={{ color: note.ok ? "var(--brand-accent)" : "var(--brand-destructive)" }}>{note.text}</p>
      )}
    </div>
  );
}