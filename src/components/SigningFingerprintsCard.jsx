import React, { useState } from "react";
import { Fingerprint, Loader2, Copy, Check, ShieldCheck, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { copyText } from "@/lib/clipboard";

// The signing fingerprints for this build: always visible, always copyable,
// and readable straight from Google Play for the upload key + app signing key.
export default function SigningFingerprintsCard({ project }) {
  const [busy, setBusy] = useState(false);
  const [certs, setCerts] = useState([]);
  const [error, setError] = useState("");
  const [enableUrl, setEnableUrl] = useState("");
  const [copied, setCopied] = useState("");

  const copy = async (label, value) => {
    if (!value) return;
    if (await copyText(value)) {
      setCopied(label);
      setTimeout(() => setCopied(""), 1500);
    }
  };

  const readFromPlay = async () => {
    setBusy(true);
    setError("");
    setEnableUrl("");
    try {
      const res = await base44.functions.invoke("playPublish", { projectId: project.id, action: "fingerprints" });
      const list = (res.data && res.data.certificates) || [];
      setCerts(list);
      if (!list.length) {
        setError("Google hasn't generated a certificate for this app yet — it appears after the first AAB upload.");
      }
    } catch (e) {
      const data = (e && e.response && e.response.data) || {};
      const msg = data.error || e.message || "";
      if (/has not been used in project|is disabled|SERVICE_DISABLED|PERMISSION_DENIED/i.test(msg)) {
        const url = (msg.match(/https:\/\/[^\s]+/) || [])[0];
        setEnableUrl(url || "https://console.cloud.google.com/apis/library/androidpublisher.googleapis.com");
        setError("The Google Play Developer API is turned off for the key's Google Cloud project. Turn it on, wait a minute, then try again.");
      } else if (data.configured === false) {
        setError("The Play service account key isn't usable yet — replace it in Settings (Secrets).");
      } else {
        setError(msg || "Could not read fingerprints from Google Play.");
      }
    }
    setBusy(false);
  };

  const Row = ({ label, value, id }) => (
    <div className="flex items-center gap-2 py-1">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
          {label}
        </div>
        <input
          readOnly
          value={value || ""}
          placeholder="Not available yet"
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.target.select()}
          className="w-full mt-1 rounded-lg border px-2 py-1 text-[11px] font-mono"
          style={{ color: "var(--brand-text)", background: "var(--brand-muted)", borderColor: "var(--brand-border)" }}
        />
      </div>
      <button
        type="button"
        className="bb-chat-btn"
        style={{ width: 30, height: 30 }}
        aria-label={`Copy ${label}`}
        title={`Copy ${label}`}
        onClick={() => copy(id, value)}
        disabled={!value}
      >
        {copied === id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <Fingerprint className="w-3.5 h-3.5" /> Signing fingerprints
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        These are the values Google asks for when you add the app to Play Console or set up an API key. Copy them straight from here.
      </p>

      <div className="rounded-xl px-3 py-2" style={{ background: "var(--brand-muted)" }}>
        <div className="text-[11px] font-semibold mb-1" style={{ color: "var(--brand-text)" }}>
          This build's upload key
        </div>
        <Row label="SHA-1" value={project.keystore_sha1} id="sha1" />
        <Row label="SHA-256" value={project.keystore_sha256} id="sha256" />
        {!project.keystore_sha256 && (
          <p className="text-[10px] mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Not generated yet — lock the keystore below and both values fill in here.
          </p>
        )}
      </div>

      <Button variant="outline" size="sm" className="rounded-full font-semibold w-fit" onClick={readFromPlay} disabled={busy}>
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
        {busy ? "Reading Play…" : "Read from Google Play"}
      </Button>

      {certs.length > 0 && (
        <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--brand-muted)" }}>
          {certs.map((c, i) => (
            <div key={i}>
              <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                {c.type === "UPLOAD" ? "Upload key held by Play" : "App signing key held by Play"}
              </div>
              <Row label="SHA-1" value={c.sha1} id={`play1-${i}`} />
              <Row label="SHA-256" value={c.sha256} id={`play256-${i}`} />
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>{error}</p>}
      {enableUrl && (
        <a href={enableUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
          <ExternalLink className="w-3 h-3" /> Turn on the Play Developer API
        </a>
      )}
    </div>
  );
}