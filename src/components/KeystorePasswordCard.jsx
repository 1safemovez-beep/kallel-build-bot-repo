import React, { useState } from "react";
import { KeyRound, Loader2, Download, Copy, Check, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { copyText } from "@/lib/clipboard";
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

function saveBase64(base64, filename) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function certFilename(project) {
  const slug = (project.name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
  return `${slug}-v${project.version_code || 1}-certificate.txt`;
}

// Bubblewrap keystore: asks for the password that protects the user's own
// signing key, then shows the fingerprints and saves a downloadable certificate.
export default function KeystorePasswordCard({ project, onSaved }) {
  // A keystore only counts as done when its certificate came back too —
  // fingerprints alone would leave the user with nothing to keep.
  const locked = Boolean(project.keystore_sha256 && project.certificate_text);
  const [editing, setEditing] = useState(!locked);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [download, setDownload] = useState(null);
  const [copied, setCopied] = useState("");
  const [showPw, setShowPw] = useState(false);

  const copy = async (label, value) => {
    if (!value) return;
    const ok = await copyText(value);
    if (ok) {
      setCopied(label);
      setTimeout(() => setCopied(""), 1500);
    }
  };

  const lock = async () => {
    setError("");
    if (pw.length < 6) {
      setError("Use at least 6 characters for the keystore password.");
      return;
    }
    if (pw !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("exportArtifacts", {
        projectId: project.id,
        kind: "sign",
        keystorePassword: pw,
      });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      const cert = (d.downloads && d.downloads.cert) || null;
      setDownload(cert);
      // Hand the certificate straight to the user at the moment it is created,
      // so it never stays only inside the app.
      if (cert && cert.base64) saveBase64(cert.base64, cert.filename);
      setPw("");
      setConfirm("");
      setEditing(false);
      if (onSaved) {
        onSaved({
          keystore_sha1: d.fingerprints ? d.fingerprints.sha1 : "",
          keystore_sha256: d.fingerprints ? d.fingerprints.sha256 : "",
          certificate_text: d.certificateText || "",
          certificate_saved_at: d.certificateSavedAt || "",
          certificate_file_uri: d.certificateFileUri || "",
          certificate_filename: (d.downloads && d.downloads.cert && d.downloads.cert.filename) || "",
        });
      }
    } catch (e) {
      setError((e && e.message) || "Could not lock the keystore.");
    }
    setBusy(false);
  };

  const downloadCert = async () => {
    if (download && download.base64) return saveBase64(download.base64, download.filename);
    // After a reload the file lives in studio storage — fetch it from there.
    if (project.certificate_file_uri) {
      return downloadPrivateFile(project.certificate_file_uri, project.certificate_filename || certFilename(project));
    }
    if (project.certificate_text) return saveText(project.certificate_text, certFilename(project));
  };

  const Field = ({ label, value, id }) => (
    <div className="flex items-center gap-2 py-1">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
          {label}
        </div>
        <input
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.target.select()}
          className="w-full mt-1 rounded-lg border px-2 py-1 text-[11px] font-mono"
          style={{ color: "var(--brand-text)", background: "var(--brand-muted)", borderColor: "var(--brand-border)" }}
        />
      </div>
      <button
        className="bb-chat-btn"
        style={{ width: 30, height: 30 }}
        aria-label={`Copy ${id}`}
        title={`Copy ${id}`}
        onClick={() => copy(id, value)}
      >
        {copied === id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <KeyRound className="w-3.5 h-3.5" /> Signing keystore · password &amp; certificate
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        {project.signing_mode === "google"
          ? "Google Play App Signing keeps the key it ships with, but the bundle you upload is still signed with your own upload key. Set that password here — it protects the key, is used only to sign, and is never stored."
          : "Your bundle is signed with your own key. Set the keystore password now — it protects the key, is used only to sign, and is never stored."}
      </p>

      <p className="text-[11px] m-0 rounded-xl px-3 py-2" style={{ color: locked ? "var(--brand-accent)" : "var(--brand-warning)", background: "var(--brand-muted)" }}>
        {locked
          ? `Keystore exists${project.certificate_saved_at ? ` · created ${new Date(project.certificate_saved_at).toLocaleString()}` : ""} — the certificate file and both fingerprints below are yours to download and copy.`
          : "No keystore for this build yet. This box is the one place that creates it: type a password, press the button, and the certificate downloads to you straight away."}
      </p>

      {editing ? (
        <>
          <div>
            <label className="text-[11px] font-semibold" htmlFor="keystore-pw">Keystore password</label>
            <div className="flex items-center gap-2 mt-1">
              <Input
                id="keystore-pw"
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                placeholder="At least 6 characters"
                className="rounded-full"
              />
              <button
                type="button"
                className="bb-chat-btn"
                aria-label={showPw ? "Hide password" : "Show password"}
                title={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <button
                type="button"
                className="bb-chat-btn"
                aria-label="Copy password"
                title="Copy password"
                onClick={() => copy("pw", pw)}
                disabled={!pw}
              >
                {copied === "pw" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[10px] mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Copy it somewhere safe before you lock — it is never stored, so it can't be shown later.
            </p>
          </div>
          <div>
            <label className="text-[11px] font-semibold" htmlFor="keystore-pw2">Confirm password</label>
            <Input
              id="keystore-pw2"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type it again"
              className="rounded-full mt-1"
            />
          </div>
          {error && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={lock} disabled={busy}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              {busy ? "Creating keystore…" : "Create keystore & get certificate"}
            </Button>
            {locked && (
              <Button variant="ghost" size="sm" className="rounded-full text-xs font-semibold" onClick={() => { setEditing(false); setError(""); }} disabled={busy}>
                Cancel
              </Button>
            )}
          </div>
          {locked && (
            <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>
              A new password creates a new fingerprint — Play stops accepting builds signed with the old one.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "var(--brand-accent)" }}>
            <ShieldCheck className="w-3.5 h-3.5" /> Keystore locked · alias buildbot-upload
          </div>
          {project.keystore_sha1 && <Field label="SHA-1 fingerprint" value={project.keystore_sha1} id="sha1" />}
          {project.keystore_sha256 && <Field label="SHA-256 fingerprint" value={project.keystore_sha256} id="sha256" />}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="rounded-full font-semibold" onClick={downloadCert} disabled={!download && !project.certificate_text}>
              <Download className="w-3.5 h-3.5" /> Download certificate file
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full font-semibold"
              onClick={() => copy("cert", project.certificate_text)}
              disabled={!project.certificate_text}
            >
              {copied === "cert" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied === "cert" ? "Copied" : "Copy certificate"}
            </Button>
            <Button variant="ghost" size="sm" className="rounded-full text-xs font-semibold" onClick={() => setEditing(true)}>
              Change password
            </Button>
          </div>
          {project.certificate_saved_at && (
            <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Certificate saved {new Date(project.certificate_saved_at).toLocaleString()}
            </p>
          )}
        </>
      )}
    </div>
  );
}