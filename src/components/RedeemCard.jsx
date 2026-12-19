import React, { useState } from "react";
import { KeyRound, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

export default function RedeemCard() {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const redeem = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await base44.functions.invoke("redeemAccessCode", {
        code: code.trim(),
        email: email.trim() || undefined,
      });
      const d = res.data;
      if (d && d.error) setError(d.error);
      else if (d && d.ok) setDone(true);
      else setError("Something went wrong. Try again.");
    } catch (e) {
      setError((e && e.message) || "Something went wrong. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="max-w-md w-full p-8 bg-white rounded-lg shadow-lg border border-slate-100 mt-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-indigo-100">
          <KeyRound className="w-5 h-5 text-indigo-600" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 m-0">Have a free access code?</h2>
          <p className="text-sm text-slate-600 m-0">Redeem it to get into the app.</p>
        </div>
      </div>

      {done ? (
        <div className="flex items-center gap-2 p-4 bg-emerald-50 rounded-md text-sm text-emerald-800">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>
            Invite sent to <strong>{email || "your email"}</strong>. Open it from your inbox and accept to get in, then log in here.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Access code (e.g. FREE-XXXX-XXXX)"
            className="font-mono uppercase"
          />
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email (only if asked)"
          />
          <Button onClick={redeem} disabled={!code.trim() || busy}>
            {busy ? "Redeeming…" : "Redeem code"}
          </Button>
          {error && <p className="text-sm text-red-600 m-0">{error}</p>}
        </div>
      )}
    </div>
  );
}