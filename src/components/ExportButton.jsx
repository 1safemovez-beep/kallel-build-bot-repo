import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { slugify } from "@/lib/steps";

function saveBytes(bytes, filename, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime || "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Downloads the project's full export (AAB + source code + manifest) as one ZIP.
export default function ExportButton({ projectId, projectName }) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const exportProject = async () => {
    setBusy(true);
    try {
      const res = await base44.functions.invoke("exportArtifacts", { projectId, kind: "full" });
      const dl = res.data && res.data.downloads && res.data.downloads.full;
      if (!dl) throw new Error((res.data && res.data.error) || "Export failed");
      const binary = atob(dl.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      saveBytes(bytes, dl.filename || `${slugify(projectName || "project")}-full.zip`, "application/zip");
      toast({ title: "Export downloaded", description: `${dl.filename} (${dl.sizeKb} KB) saved locally.` });
    } catch (e) {
      toast({ title: "Export failed", description: (e && e.message) || "Try again.", variant: "destructive" });
    }
    setBusy(false);
  };

  return (
    <Button variant="outline" size="sm" className="rounded-full font-semibold shrink-0" disabled={busy} onClick={exportProject}>
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export
    </Button>
  );
}