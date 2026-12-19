import React from "react";
import { Package, FileCode2, Download, FolderGit2, Smartphone, Award } from "lucide-react";
import { downloadPrivateFile } from "@/lib/certificateDownload";

function saveText(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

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

export default function ArtifactsPanel({ artifacts, project }) {
  const { files, aabInfo, signing, container, twa, downloads } = artifacts;
  const sha1 = (project && project.keystore_sha1) || "";
  const hasCert = Boolean((downloads && downloads.cert) || (project && project.certificate_text));
  const empty = !aabInfo && !signing && !container && !twa && !hasCert && (!files || files.length === 0);
  if (empty) return null;

  const downloadCert = async () => {
    if (downloads && downloads.cert && downloads.cert.base64) {
      return saveBase64(downloads.cert.base64, downloads.cert.filename, "text/plain");
    }
    // The saved artifact in studio storage outlives the session that made it.
    if (project && project.certificate_file_uri) {
      return downloadPrivateFile(project.certificate_file_uri, project.certificate_filename);
    }
    if (project && project.certificate_text) {
      const slug = (project.name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
      saveText(project.certificate_text, `${slug}-v${project.version_code || 1}-certificate.txt`);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
      <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
        Artifacts
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        {aabInfo && (
          <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "var(--brand-muted)" }}>
            <Package className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--brand-primary)" }} />
            <div>
              <div className="text-sm font-semibold">AAB</div>
              <div className="text-xs font-mono break-all" style={{ color: "var(--brand-muted-foreground)" }}>{aabInfo}</div>
              {downloads && downloads.aab && (
                <button
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold rounded-full px-3 py-1.5"
                  style={{ background: "var(--brand-primary)", color: "#fff" }}
                  onClick={() => saveBase64(downloads.aab.base64, downloads.aab.filename, "application/octet-stream")}
                >
                  <Download className="w-3.5 h-3.5" /> Download AAB
                </button>
              )}
            </div>
          </div>
        )}
        {signing && (
          <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "var(--brand-muted)" }}>
            <Package className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--brand-primary)" }} />
            <div>
              <div className="text-sm font-semibold">Signing</div>
              <div className="text-xs font-mono break-all" style={{ color: "var(--brand-muted-foreground)" }}>{signing}</div>
            </div>
          </div>
        )}
        {twa && (
          <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "var(--brand-muted)" }}>
            <Smartphone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--brand-primary)" }} />
            <div>
              <div className="text-sm font-semibold">TWA</div>
              <div className="text-xs font-mono break-all" style={{ color: "var(--brand-muted-foreground)" }}>{twa}</div>
            </div>
          </div>
        )}
        {container && (
          <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "var(--brand-muted)" }}>
            <Package className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--brand-primary)" }} />
            <div>
              <div className="text-sm font-semibold">Container</div>
              <div className="text-xs font-mono break-all" style={{ color: "var(--brand-muted-foreground)" }}>{container}</div>
            </div>
          </div>
        )}
        {hasCert && (
          <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "var(--brand-muted)" }}>
            <Award className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--brand-primary)" }} />
            <div className="min-w-0">
              <div className="text-sm font-semibold">Certificate</div>
              <div className="text-xs font-mono break-all" style={{ color: "var(--brand-muted-foreground)" }}>
                {sha1 ? `SHA-1 ${sha1}` : "saved with this build"}
              </div>
              <button
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold rounded-full px-3 py-1.5"
                style={{ background: "var(--brand-primary)", color: "#fff" }}
                onClick={downloadCert}
              >
                <Download className="w-3.5 h-3.5" /> Download certificate
              </button>
            </div>
          </div>
        )}
      </div>
      {files && files.length > 0 && (
        <div className="rounded-xl p-4" style={{ background: "var(--brand-muted)" }}>
          <div className="flex items-center gap-2 text-sm font-semibold mb-2 flex-wrap">
            <FileCode2 className="w-4 h-4" style={{ color: "var(--brand-primary)" }} /> Source files
            {downloads && downloads.source && downloads.source.source === "github" && (
              <span className="inline-flex items-center gap-1 text-xs font-normal" style={{ color: "var(--brand-muted-foreground)" }}>
                <FolderGit2 className="w-3.5 h-3.5" /> {downloads.source.repo}
              </span>
            )}
            {downloads && downloads.source && (
              <button
                className="ml-auto inline-flex items-center gap-1 text-xs font-semibold rounded-full px-3 py-1.5"
                style={{ background: "var(--brand-primary)", color: "#fff" }}
                onClick={() => saveBase64(downloads.source.base64, downloads.source.filename, "application/zip")}
              >
                <Download className="w-3.5 h-3.5" /> Download ZIP
              </button>
            )}
          </div>
          <ul className="m-0 p-0 list-none">
            {files.map((f, i) => (
              <li key={i} className="text-xs font-mono py-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
                {typeof f === "string" ? f : f.path || f.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}