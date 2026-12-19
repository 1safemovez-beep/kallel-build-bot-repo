import React, { useState } from "react";
import { Fingerprint, ShieldCheck, Download } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function DownloadGateDialog({ open, onClose, onConfirm, artifactLabel, version, busy }) {
  const [password, setPassword] = useState("");
  const [verified, setVerified] = useState(false);

  const close = () => { setPassword(""); setVerified(false); onClose(); };
  const ready = password.length > 0 && verified && !busy;

  const confirm = async () => {
    try {
      await onConfirm();
    } finally {
      setPassword("");
      setVerified(false);
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md border-0"
        style={{ background: "var(--brand-secondary)", borderRadius: "var(--brand-radius-lg)", color: "var(--brand-on-primary)" }}>
        <DialogHeader>
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-accent)" }}>
            Secure download
          </div>
          <DialogTitle className="font-heading text-2xl font-bold">{artifactLabel} · {version}</DialogTitle>
          <DialogDescription style={{ color: "rgba(255,255,255,.8)" }}>
            Verify your fingerprint, then enter your private password to unlock this download.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 mt-2">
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
          <div className="flex flex-col gap-2">
            <Label htmlFor="gate-pass" style={{ color: "rgba(255,255,255,.85)" }}>Private password</Label>
            <Input
              id="gate-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-white/10 border-white/20 text-white placeholder:text-white/40"
            />
          </div>
          <Button
            className="w-full rounded-full font-semibold"
            style={{ background: "var(--brand-primary)" }}
            onClick={confirm}
            disabled={!ready}
          >
            <Download className="w-4 h-4" /> {busy ? "Preparing…" : "Unlock & download"}
          </Button>
          <p className="text-xs" style={{ color: "rgba(255,255,255,.6)" }}>
            Keep your private password and keystore to yourself — never share them.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}