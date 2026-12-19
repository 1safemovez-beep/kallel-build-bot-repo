import React, { useState } from "react";
import { ShieldCheck, Copy, Check, Download, Loader2, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { copyText } from "@/lib/clipboard";
import moment from "moment";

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

// The signing certificate and the build log for the tester's build — the two
// things needed to confirm an install came from the right key and to see what
// changed between builds.
export default function TesterBuildLog({ certificate, log, projectId }) {
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cert = certificate || {};
  const rows = log || [];

  const copy = async (label, value) => {
    if (!value) return;
    const ok = await copyText(value);
    if (!ok) return;
    setCopied(label);
    setTimeout(() => setCopied(""), 1800);
  };

  const downloadCert = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await base44.functions.invoke("testerBuild", { action: "certificate", projectId });
      const d = res.data || {};
      if (d.signedUrl) {
        const a = document.createElement("a");
        a.href = d.signedUrl;
        a.rel = "noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else if (d.text) {
        saveText(d.text, d.filename || "certificate.txt");
      } else {
        setError(d.error || "No certificate has been saved for this build yet.");
      }
    } catch (e) {
      setError((e && e.response && e.response.data && e.response.data.error) || "Certificate download failed.");
    }
    setBusy(false);
  };

  return (
    <>
      <div className="bb-card p-5">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
          <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
            Signing certificate
          </span>
        </div>

        {cert.sha1 || cert.sha256 ? (
          <div className="flex flex-col gap-2">
            {[
              { label: "SHA-1", value: cert.sha1 },
              { label: "SHA-256", value: cert.sha256 },
            ].map((f) => (
              <div key={f.label} className="rounded-xl px-3 py-2 flex items-center gap-2" style={{ background: "var(--brand-muted)" }}>
                <span className="text-[11px] font-semibold shrink-0" style={{ color: "var(--brand-muted-foreground)" }}>{f.label}</span>
                <span className="text-[11px] font-mono break-all flex-1">{f.value || "not saved yet"}</span>
                {f.value && (
                  <button
                    className="shrink-0 rounded-full p-1.5 border"
                    style={{ borderColor: "var(--brand-border)" }}
                    aria-label={`Copy ${f.label}`}
                    onClick={() => copy(f.label, f.value)}
                  >
                    {copied === f.label ? <Check className="w-3 h-3" style={{ color: "var(--brand-accent)" }} /> : <Copy className="w-3 h-3" />}
                  </button>
                )}
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" className="rounded-full font-semibold" disabled={busy} onClick={downloadCert}>
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Download certificate
              </Button>
              {cert.savedAt && (
                <span className="text-[11px]" style={{ color: "var(--brand-muted-foreground)" }}>
                  saved {moment(cert.savedAt).format("MMM D, YYYY")}
                </span>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            This build has no saved signing certificate yet — the builder can save one in the Sign step.
          </p>
        )}
        {error && <p className="text-xs mt-2 mb-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}
      </div>

      <div className="bb-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
          <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
            Build log
          </span>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Nothing logged for this build yet.
          </p>
        ) : (
          <ul className="m-0 p-0 list-none flex flex-col gap-2">
            {rows.map((row, i) => (
              <li key={`${row.kind}-${row.label}-${i}`} className="rounded-xl px-3 py-2" style={{ background: "var(--brand-muted)" }}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold">{row.label}</span>
                  {row.status && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide rounded-full px-2 py-0.5" style={{ background: "var(--brand-surface)", color: "var(--brand-muted-foreground)" }}>
                      {row.status}
                    </span>
                  )}
                  {row.track && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide rounded-full px-2 py-0.5" style={{ background: "rgba(31,191,143,.14)", color: "var(--brand-accent)" }}>
                      {row.track}
                    </span>
                  )}
                  <span className="text-[11px] ml-auto" style={{ color: "var(--brand-muted-foreground)" }}>
                    {row.date ? moment(row.date).format("MMM D, HH:mm") : ""}
                  </span>
                </div>
                {row.notes && (
                  <p className="text-xs mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>{row.notes}</p>
                )}
                {row.sha256 && (
                  <p className="text-[10px] font-mono mt-1 mb-0 break-all" style={{ color: "var(--brand-muted-foreground)" }}>
                    {row.sha256}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}