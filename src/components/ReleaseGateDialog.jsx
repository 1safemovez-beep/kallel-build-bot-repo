import React, { useState, useEffect } from "react";
import { Fingerprint, ShieldCheck, ScanFace, KeyRound, Loader2, AlertCircle } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passkeysSupported, getPasskeyInfo, registerPasskey, verifyPasskey } from "@/lib/passkey";

const passkeyErrorText = (e) => {
  const name = e && e.name;
  if (name === "NotAllowedError") return "The biometric prompt was cancelled or timed out. Try again.";
  if (name === "SecurityError") return "This passkey was set up on a different site address. Re-register it once below.";
  if (name === "InvalidStateError") return "A passkey already exists on this device for your account.";
  return "Passkey verification failed. Use the password fallback or try again.";
};

export default function ReleaseGateDialog({ open, onClose, onConfirm, version, notes, previewMode = false }) {
  const [password, setPassword] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [passkey, setPasskey] = useState({ credentialId: null, label: null });
  const [checkedSupport, setCheckedSupport] = useState(false);
  const [gateBusy, setGateBusy] = useState(false); // passkey prompt in flight
  const [gateError, setGateError] = useState("");
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    if (!open) return;
    setGateError("");
    setCheckedSupport(false);
    setShowFallback(false);
    setPasskey({ credentialId: null, label: null });
    if (passkeysSupported()) {
      getPasskeyInfo().then((info) => {
        setPasskey(info);
        setCheckedSupport(true);
        // No passkey enrolled yet: offer setup, but keep the password path
        // visible so the gate is never a dead end.
        setShowFallback(!info.credentialId);
      });
    } else {
      setShowFallback(true);
    }
  }, [open]);

  const reset = () => { setPassword(""); setVerified(false); setBusy(false); setGateBusy(false); setGateError(""); };
  const close = () => { reset(); onClose(); };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      reset();
    }
  };

  const setupPasskey = async () => {
    setGateBusy(true);
    setGateError("");
    try {
      const id = await registerPasskey();
      setPasskey({ credentialId: id, label: "" });
      setShowFallback(false);
      setVerified(true);
    } catch (e) {
      setGateError(passkeyErrorText(e));
    }
    setGateBusy(false);
  };

  const verify = async () => {
    setGateBusy(true);
    setGateError("");
    try {
      const ok = await verifyPasskey(passkey.credentialId);
      if (ok) setVerified(true);
      else setGateError("Verification did not complete. Try again.");
    } catch (e) {
      setGateError(passkeyErrorText(e));
    }
    setGateBusy(false);
  };

  const passkeyReady = checkedSupport && passkeysSupported() && !!passkey.credentialId;
  const ready = !previewMode && password.length > 0 && verified && !busy;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md border-0 text-white"
        style={{ background: "var(--brand-secondary)", borderRadius: "var(--brand-radius-lg)", color: "var(--brand-on-primary)" }}>
        <DialogHeader>
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-accent)" }}>
            Ready to publish
          </div>
          <DialogTitle className="font-heading text-2xl font-bold">{version}</DialogTitle>
          <DialogDescription style={{ color: "rgba(255,255,255,.8)" }}>
            {previewMode
              ? "Preview only. Nothing is sent until you approve for real."
              : notes ? "Approve with your passkey or password to promote this release." : "Prepare the release first, then approve."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 mt-2">
          {gateBusy ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm" style={{ color: "rgba(255,255,255,.85)" }}>
              <Loader2 className="w-4 h-4 animate-spin" /> Waiting for your biometric prompt…
            </div>
          ) : passkeyReady ? (
            <Button
              variant="outline"
              className={`rounded-full justify-start gap-2 ${verified ? "text-white" : ""}`}
              style={{
                background: verified ? "var(--brand-accent)" : "transparent",
                borderColor: "rgba(255,255,255,.25)",
                color: verified ? "var(--brand-text)" : "rgba(255,255,255,.85)",
              }}
              onClick={verify}
              disabled={verified}
            >
              {verified ? <ShieldCheck className="w-4 h-4" /> : <ScanFace className="w-4 h-4" />}
              {verified ? "Biometric verified" : "Verify with passkey / biometrics"}
            </Button>
          ) : checkedSupport && passkeysSupported() ? (
            <Button
              variant="outline"
              className="rounded-full justify-start gap-2"
              style={{
                background: "transparent",
                borderColor: "rgba(255,255,255,.25)",
                color: "rgba(255,255,255,.85)",
              }}
              onClick={setupPasskey}
            >
              <KeyRound className="w-4 h-4" />
              Set up passkey (one time)
            </Button>
          ) : null}

          {gateError && (
            <div className="flex items-start gap-2 text-xs" style={{ color: "#ffb4a8" }}>
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{gateError}</span>
            </div>
          )}

          {showFallback && (
            <div className="flex flex-col gap-2 rounded-xl p-3" style={{ background: "rgba(255,255,255,.06)" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,.6)" }}>
                Password fallback
              </div>
              <Label htmlFor="gate-pass" style={{ color: "rgba(255,255,255,.85)" }}>Password</Label>
              <Input
                id="gate-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white/10 border-white/20 text-white placeholder:text-white/40"
              />
              <Button
                variant="outline"
                className={`rounded-full justify-start gap-2 ${verified ? "text-white" : ""}`}
                style={{
                  background: verified ? "var(--brand-accent)" : "transparent",
                  borderColor: "rgba(255,255,255,.25)",
                  color: verified ? "var(--brand-text)" : "rgba(255,255,255,.85)",
                }}
                onClick={() => setVerified(true)}
                disabled={verified}
              >
                {verified ? <ShieldCheck className="w-4 h-4" /> : <Fingerprint className="w-4 h-4" />}
                {verified ? "Fingerprint verified" : "Verify fingerprint"}
              </Button>
            </div>
          )}

          {!showFallback && (
            <button
              type="button"
              className="text-xs underline-offset-2 hover:underline self-start"
              style={{ color: "rgba(255,255,255,.6)" }}
              onClick={() => setShowFallback(true)}
            >
              Use password instead
            </button>
          )}

          <Button
            className="w-full rounded-full font-semibold"
            style={{ background: "var(--brand-primary)" }}
            onClick={confirm}
            disabled={!ready}
          >
            {busy ? "Promoting…" : previewMode ? "Preview only" : "Approve & promote"}
          </Button>
          <p className="text-xs" style={{ color: "rgba(255,255,255,.6)" }}>
            Source files and documentation are pushed to your GitHub automatically on promotion.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}