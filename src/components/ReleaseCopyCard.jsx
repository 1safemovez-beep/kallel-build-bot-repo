import React, { useState, useEffect } from "react";
import { Package, FileCode2, Download, Eye, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// Turns a base64 export into a File object for UploadPrivateFile.
function b64File(base64, filename) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], filename, { type: "application/octet-stream" });
}

// Saves a pre-approval copy of the release (AAB + source ZIP + details) on the
// user's own account, before the release gate is passed.
export default function ReleaseCopyCard({ project, releaseNotes, onPreviewGate }) {
  const [copy, setCopy] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await base44.auth.me();
        const res = await base44.entities.ReleaseCopy.filter(
          { project_id: project.id, created_by_id: me.id },
          { sort: "-created_date", limit: 1 },
        );
        if (!alive) return;
        setCopy(res.items[0] || null);
      } catch (_e) { /* keep null */ }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [project.id]);

  const saveCopy = async () => {
    setBusy(true);
    setError("");
    try {
      const version = `v${project.version_code || 1}.0.0`;
      const [aabRes, srcRes] = await Promise.all([
        base44.functions.invoke("exportArtifacts", { projectId: project.id, kind: "aab" }),
        base44.functions.invoke("exportArtifacts", { projectId: project.id, kind: "source" }),
      ]);
      const aab = aabRes.data && aabRes.data.downloads && aabRes.data.downloads.aab;
      const src = srcRes.data && srcRes.data.downloads && srcRes.data.downloads.source;
      if (!aab || !src) throw new Error("Artifact export failed");
      // Copies are stored privately: access follows your app's permissions.
      const [aabUp, srcUp] = await Promise.all([
        base44.integrations.Core.UploadPrivateFile({ file: b64File(aab.base64, aab.filename) }),
        base44.integrations.Core.UploadPrivateFile({ file: b64File(src.base64, src.filename) }),
      ]);
      const rec = await base44.entities.ReleaseCopy.create({
        project_id: project.id,
        project_name: project.name,
        version,
        version_code: project.version_code || 1,
        doctor_score: project.doctor_score || 0,
        notes: releaseNotes || "",
        sha256: aab.sha256 || "",
        aab_file_uri: aabUp.file_uri,
        source_file_uri: srcUp.file_uri,
      });
      setCopy(rec);
    } catch (e) {
      setError((e && e.message) || "Saving the copy failed");
    }
    setBusy(false);
  };

  const download = async (uri, filename) => {
    setDownloading(filename);
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri });
      const a = document.createElement("a");
      a.href = signed_url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      setError((e && e.message) || "Download failed");
    }
    setDownloading("");
  };

  if (!ready) return null;

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
        Copy before approval
      </div>
      <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Keep a copy of this release on your account before anything is promoted.
      </p>

      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl p-3" style={{ background: "var(--brand-muted)" }}>
          <div className="text-xs font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>Release details</div>
          <ul className="m-0 mt-1 pl-4 text-xs" style={{ color: "var(--brand-text)" }}>
            <li>Version: {`v${project.version_code || 1}.0.0`}</li>
            <li>Doctor score: {Math.round(project.doctor_score || 0)}</li>
            {copy && copy.sha256 ? <li className="font-mono break-all">AAB SHA-256 {copy.sha256.slice(0, 12)}…</li> : null}
          </ul>
          {releaseNotes ? (
            <p className="text-xs m-0 mt-1 line-clamp-3" style={{ color: "var(--brand-muted-foreground)" }}>{releaseNotes}</p>
          ) : null}
        </div>
        <div className="rounded-xl p-3" style={{ background: "var(--brand-muted)" }}>
          <div className="text-xs font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>Files on your account</div>
          {copy ? (
            <div className="flex flex-col gap-2 mt-2">
              <Button
                variant="outline"
                className="rounded-full justify-start gap-2 text-xs h-8"
                onClick={() => download(copy.aab_file_uri, `${(project.name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${copy.version}.aab`)}
                disabled={!!downloading}
              >
                {downloading.endsWith(".aab") ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Package className="w-3.5 h-3.5" />}
                Download AAB copy
              </Button>
              <Button
                variant="outline"
                className="rounded-full justify-start gap-2 text-xs h-8"
                onClick={() => download(copy.source_file_uri, `${(project.name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${copy.version}-source.zip`)}
                disabled={!!downloading}
              >
                {downloading.endsWith(".zip") ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCode2 className="w-3.5 h-3.5" />}
                Download source copy
              </Button>
            </div>
          ) : (
            <p className="text-xs m-0 mt-2" style={{ color: "var(--brand-muted-foreground)" }}>
              No copy saved yet.
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 text-xs" style={{ color: "var(--brand-destructive)" }}>
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="rounded-full gap-2 font-semibold"
          onClick={saveCopy}
          disabled={busy || !!copy}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : copy ? <CheckCircle2 className="w-4 h-4" style={{ color: "var(--brand-accent)" }} /> : <Download className="w-4 h-4" />}
          {copy ? "Copy saved" : busy ? "Building copies…" : "Save a copy to my account"}
        </Button>
        <Button
          variant="outline"
          className="rounded-full gap-2 font-semibold"
          onClick={onPreviewGate}
        >
          <Eye className="w-4 h-4" /> Preview the gate
        </Button>
      </div>
    </div>
  );
}