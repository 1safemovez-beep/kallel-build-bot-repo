import React, { useState } from "react";
import { Play, Rocket, ExternalLink, Loader2, Award, Download, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { copyText } from "@/lib/clipboard";
import KeystorePasswordPrompt from "@/components/KeystorePasswordPrompt";
import BundleUploadField from "@/components/BundleUploadField";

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

const TRACK_LABELS = {
  internal: "Internal test",
  alpha: "Alpha (closed)",
  beta: "Beta (open)",
  production: "Production",
};

function packageNameFor(name) {
  const slug = (name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return "com.buildbot." + (slug.replace(/-/g, "") || "app");
}

export default function PlayPublishCard({ project, prereqs, onCertificates, onBundleSaved }) {
  const [track, setTrack] = useState("internal");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState("");
  const [pwOpen, setPwOpen] = useState(false);
  const [pwError, setPwError] = useState("");
  const [signing, setSigning] = useState(false);
  const { toast } = useToast();

  const copy = async (label, value) => {
    if (!value) return;
    if (await copyText(value)) {
      setCopied(label);
      setTimeout(() => setCopied(""), 1500);
    }
  };
  // A personal keystore signs the upload: the password is asked for right here,
  // at publish time, and never stored.
  const needsKeystore = project.signing_mode === "personal" && !project.keystore_sha256 && !project.aab_file_uri;

  // Upload is the last link in the chain: it stays locked until key → API →
  // signing → bundle have all passed, with the plain reason shown.
  const gateBlocked = prereqs && Array.isArray(prereqs.items) && prereqs.items.length
    ? prereqs.items.find((i) => !i.done)
    : null;
  const locked = !prereqs?.publishOk || !project.aab_file_uri;

  const publish = async (alreadySigned = false) => {
    if (project.signing_mode === "personal" && !alreadySigned && needsKeystore) {
      setPwError("");
      setPwOpen(true);
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke("playPublish", { projectId: project.id, track });
      const data = res.data;
      if (!data || data.error) throw new Error((data && data.error) || "Play publish failed");
      setResult(data);
      if (data.certificate && onCertificates) {
        onCertificates({
          keystore_sha1: (data.certificate.certificates.find((c) => c.type === "UPLOAD") || data.certificate.certificates[0] || {}).sha1 || "",
          keystore_sha256: (data.certificate.certificates.find((c) => c.type === "UPLOAD") || data.certificate.certificates[0] || {}).sha256 || "",
          certificate_text: data.certificate.text,
          certificate_saved_at: new Date().toISOString(),
        });
      }
      toast({
        title: "Release committed to Play",
        description: data.certificate
          ? `${data.version} sent to the ${TRACK_LABELS[track]} track. Certificates saved.`
          : `${data.version} sent to the ${TRACK_LABELS[track]} track.`,
      });
    } catch (e) {
      // The server's own explanation (which names the service account and the
      // Play Console step) beats axios' "Request failed with status code 403".
      const data = e && e.response && e.response.data;
      setResult({ error: (data && data.error) || (e && e.message) || "Play publish failed" });
    }
    setBusy(false);
  };

  // Sign the build with the password the user just typed, save the certificate,
  // then carry straight on into the Play upload.
  const signThenPublish = async (password) => {
    setSigning(true);
    setPwError("");
    try {
      const res = await base44.functions.invoke("exportArtifacts", {
        projectId: project.id,
        kind: "sign",
        keystorePassword: password,
      });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      if (onCertificates) {
        onCertificates({
          keystore_sha1: d.fingerprints ? d.fingerprints.sha1 : "",
          keystore_sha256: d.fingerprints ? d.fingerprints.sha256 : "",
          certificate_text: d.certificateText || "",
          certificate_saved_at: d.certificateSavedAt || "",
        });
      }
      setPwOpen(false);
      setSigning(false);
      publish(true);
    } catch (e) {
      setPwError((e && e.message) || "Could not sign the build with that password.");
      setSigning(false);
    }
  };

  return (
    <div id="play-publishing" className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-accent)" }}>
        <Play className="w-3.5 h-3.5" /> Google Play publishing
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Submits your compiled, signed Android build to the selected track; Google still controls review and availability. Package name: <span className="font-mono">{project.android_package_name || packageNameFor(project.name)}</span>
      </p>
      <BundleUploadField project={project} disabled={busy || signing} onSaved={async patch => { setResult(null); if (onBundleSaved) await onBundleSaved(patch); }} />
      {project.signing_mode === "personal" && (
        <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          {needsKeystore
            ? "Your own key signs this upload — press Publish and you'll be asked for the keystore password. It is never stored."
            : "Signed with your own keystore. Publishing doesn't need the password again."}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={track}
          onChange={(e) => setTrack(e.target.value)}
          disabled={busy}
          className="h-9 rounded-full border px-3 text-sm bg-background"
          style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
        >
          {Object.entries(TRACK_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <Button
          className="rounded-full font-semibold"
          style={{ background: "var(--brand-primary)" }}
          onClick={() => publish()}
          disabled={busy || signing || locked}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />} Publish to Play
        </Button>
      </div>
      {locked && gateBlocked && (
        <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>
          Locked — {gateBlocked.label} is not ready. {gateBlocked.reason} Nothing is uploaded and no credit is spent until it passes.
        </p>
      )}
      <KeystorePasswordPrompt
        open={pwOpen}
        busy={signing}
        title="Keystore password"
        description="The upload is signed with your own keystore. Enter its password to sign this build and publish — it is used only for this signing and never stored."
        actionLabel="Sign & publish"
        error={pwError}
        onCancel={() => { setPwOpen(false); setPwError(""); }}
        onSubmit={signThenPublish}
      />
      {result && result.error && (
        <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{result.error}</p>
      )}
      {result && !result.error && (
        <div className="text-xs flex flex-col gap-1">
          <p className="m-0" style={{ color: "var(--brand-muted-foreground)" }}>{result.reply}</p>
          {result.consoleUrl && (
            <a href={result.consoleUrl} target="_blank" rel="noreferrer" className="font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
              Open Play Console <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {result.certificate && (
            <div className="rounded-xl p-3 mt-1 flex flex-col gap-1" style={{ background: "var(--brand-muted)" }}>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "var(--brand-accent)" }}>
                <Award className="w-3.5 h-3.5" /> Certificates saved with this build
              </div>
              {result.certificate.certificates.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold uppercase" style={{ color: "var(--brand-muted-foreground)" }}>
                      {c.type === "UPLOAD" ? "Upload key" : "App signing key"} · SHA-1
                    </div>
                    <input
                      readOnly
                      value={c.sha1}
                      onFocus={(e) => e.target.select()}
                      onClick={(e) => e.target.select()}
                      className="w-full rounded-lg border px-2 py-1 text-[10px] font-mono"
                      style={{ color: "var(--brand-text)", background: "var(--brand-surface)", borderColor: "var(--brand-border)" }}
                    />
                  </div>
                  <button
                    type="button"
                    className="bb-chat-btn"
                    style={{ width: 28, height: 28 }}
                    aria-label="Copy SHA-1"
                    title="Copy SHA-1"
                    onClick={() => copy(`s1-${i}`, c.sha1)}
                  >
                    {copied === `s1-${i}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              ))}
              <button
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold rounded-full px-3 py-1.5 w-fit"
                style={{ background: "var(--brand-primary)", color: "#fff" }}
                onClick={() => saveText(result.certificate.text, result.certificate.filename)}
              >
                <Download className="w-3.5 h-3.5" /> Download certificate
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}