import React, { useEffect, useState } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// Public payment-return page: reached by buyers who may have no account, so it must not
// go through the auth gate (AuthenticatedApp renders it directly for this path).
export default function ThankYou() {
  const [state, setState] = useState("confirming"); // confirming | done | timeout

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const tick = async () => {
      attempts += 1;
      try {
        const me = await base44.auth.me();
        const hasPlan = me?.plan && me.plan !== "Free";
        const hasCredits = Number(me?.build_credits || 0) > 0;
        if ((hasPlan || hasCredits) && !cancelled) {
          setState("done");
          return;
        }
      } catch (_) {
        /* not signed in — keep waiting for the webhook */
      }
      if (attempts >= 10) {
        if (!cancelled) setState("timeout");
        return;
      }
      if (!cancelled) setTimeout(tick, 3000);
    };
    tick();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--brand-background)" }}>
      <div className="bb-card max-w-md w-full p-8 text-center flex flex-col items-center gap-4">
        {state === "done" ? (
          <>
            <CheckCircle2 className="w-14 h-14" style={{ color: "var(--brand-accent)" }} />
            <h1 className="text-2xl font-bold m-0">Payment confirmed</h1>
            <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Your purchase is active. Head back into the studio to start building.
            </p>
            <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => (window.location.href = "/")}>
              Go to projects
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="w-14 h-14 animate-spin" style={{ color: "var(--brand-primary)" }} />
            <h1 className="text-2xl font-bold m-0">Confirming your payment…</h1>
            <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              {state === "timeout"
                ? "This is taking longer than usual. Refresh in a minute — your plan activates automatically once payment clears."
                : "Thanks for your purchase. This usually takes just a few seconds."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}