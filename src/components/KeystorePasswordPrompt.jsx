import React, { useEffect, useState } from "react";
import { KeyRound, Loader2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

// Asks for the keystore password at the moment it is actually needed — when a
// build is signed, pushed or published. The password is used for that one
// request and never stored, so it's asked again the next time it's required.
export default function KeystorePasswordPrompt({
  open,
  busy,
  title = "Keystore password",
  description,
  actionLabel = "Sign & continue",
  error,
  onCancel,
  onSubmit,
}) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (open) {
      setPw("");
      setShow(false);
      setLocalError("");
    }
  }, [open]);

  const submit = () => {
    if (pw.length < 6) {
      setLocalError("Use at least 6 characters for the keystore password.");
      return;
    }
    setLocalError("");
    onSubmit(pw);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !busy) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading">
            <KeyRound className="w-4 h-4" style={{ color: "var(--brand-primary)" }} /> {title}
          </DialogTitle>
          <DialogDescription>
            {description ||
              "This build is signed with your own keystore. Enter its password — it is used only to sign this build and is never stored."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Input
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            placeholder="Keystore password"
            className="rounded-full"
            autoFocus
          />
          <button
            type="button"
            className="bb-chat-btn"
            aria-label={show ? "Hide password" : "Show password"}
            title={show ? "Hide password" : "Show password"}
            onClick={() => setShow((v) => !v)}
          >
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {(localError || error) && (
          <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{localError || error}</p>
        )}

        <DialogFooter className="gap-2">
          <Button variant="ghost" className="rounded-full" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            {busy ? "Signing…" : actionLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}