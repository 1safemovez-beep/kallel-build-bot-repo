import React, { useEffect, useState } from "react";
import { Share2, CreditCard, MessageSquare, Coins, Loader2, Mail, Check, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

export default function Pricing() {
  const [plans, setPlans] = useState(null);
  const [userPlan, setUserPlan] = useState("Free");
  const [packs, setPacks] = useState(null);
  const [shared, setShared] = useState(false);
  const [email, setEmail] = useState("");
  const [subState, setSubState] = useState("idle"); // idle | saving | done
  const [subError, setSubError] = useState("");
  const [buyBusy, setBuyBusy] = useState(null); // productId currently opening checkout
  const [buyError, setBuyError] = useState("");

  useEffect(() => {
    base44.entities.Plan.filter({ active: true }, { sort: "price", limit: 20 })
      .then((r) => setPlans(r.items))
      .catch(() => setPlans([]));
    base44.entities.CreditPack.filter({ active: true }, { sort: "price", limit: 20 })
      .then((r) => setPacks(r.items))
      .catch(() => setPacks([]));
    base44.auth.me()
      .then((u) => setUserPlan(u?.plan || "Free"))
      .catch(() => {});
  }, []);

  const share = async () => {
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({ title: "BuildBot Studio", text: "Turn ideas into Play Store apps with an AI agent", url });
        return;
      } catch (_) {
        return; // user dismissed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 1500);
    } catch (_) {}
  };

  // Every purchase opens the hosted Base44 Payments checkout for that product; the
  // payments webhook activates the plan or credits once the order is approved.
  const checkout = async (productId) => {
    setBuyError("");
    setBuyBusy(productId);
    try {
      const res = await base44.functions.invoke("create-checkout", { productId });
      if (res.data && res.data.redirectUrl) {
        window.location.href = res.data.redirectUrl;
        return;
      }
      setBuyError("Could not start checkout, please try again.");
    } catch (_) {
      setBuyError("Could not start checkout, please try again.");
    }
    setBuyBusy(null);
  };

  const upgrade = (plan) => checkout(plan.id);

  const buyCredits = (pack) => checkout(pack.id);

  const subscribe = async () => {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setSubError("Enter a valid email address");
      return;
    }
    setSubState("saving");
    setSubError("");
    try {
      const existing = await base44.entities.EmailSubscriber.filter({ email: clean }, { limit: 1 });
      if (existing.items.length) {
        await base44.entities.EmailSubscriber.update(existing.items[0].id, { active: true });
      } else {
        await base44.entities.EmailSubscriber.create({ email: clean, active: true });
      }
      setSubState("done");
    } catch (_) {
      setSubError("Could not subscribe right now");
      setSubState("idle");
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CreditCard className="w-6 h-6" style={{ color: "var(--brand-primary)" }} />
          <h1 className="text-3xl font-bold m-0">Pricing</h1>
        </div>
        <Button variant="outline" className="rounded-full font-semibold" onClick={share}>
          {shared ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
          {shared ? "Link copied" : "Share BuildBot"}
        </Button>
      </div>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Monthly plans with build credits and agent messages. Cancel any time.
      </p>

      {buyError && (
        <p className="text-sm mt-3 m-0" style={{ color: "var(--brand-destructive)" }}>{buyError}</p>
      )}

      {plans === null ? (
        <div className="flex justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const isCurrent = (userPlan || "Free").toLowerCase() === (plan.name || "").toLowerCase();
            // Below 0.50 Wix refuses the charge, so such tiers are free/included.
            const isFree = !Number(plan.price) || Number(plan.price) < 0.5;
            return (
              <div
                key={plan.id}
                className="bb-card p-5 flex flex-col gap-4"
                style={isCurrent ? { borderColor: "var(--brand-primary)", boxShadow: "var(--brand-shadow-md)" } : undefined}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold text-xl m-0">{plan.name}</h3>
                  {isCurrent && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1" style={{ background: "var(--brand-primary)", color: "var(--brand-on-primary)" }}>
                      <BadgeCheck className="w-3 h-3" /> Your plan
                    </span>
                  )}
                </div>
                <div>
                  <span className="font-heading font-bold text-3xl">
                    {isFree ? "Free" : Number(plan.price) > 0 ? `$${Number(plan.price).toFixed(2)}` : "At checkout"}
                  </span>
                  {!isFree && <span className="text-sm" style={{ color: "var(--brand-muted-foreground)" }}> / month</span>}
                </div>
                {plan.blurb && <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>{plan.blurb}</p>}
                <div className="flex flex-col gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <Coins className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
                    {Number(plan.credits || 0).toLocaleString()} build credits
                  </span>
                  <span className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
                    {Number(plan.messages || 0).toLocaleString()} agent messages
                  </span>
                </div>
                {isFree ? (
                  <Button variant="secondary" className="rounded-full font-semibold mt-auto" disabled={isCurrent}>
                    {isCurrent ? "Current plan" : "Included"}
                  </Button>
                ) : (
                  <div className="flex flex-col gap-2 mt-auto">
                    <Button
                      className="rounded-full font-semibold"
                      style={{ background: "var(--brand-primary)" }}
                      disabled={isCurrent || buyBusy === plan.id}
                      onClick={() => upgrade(plan)}
                    >
                      {isCurrent ? "Current plan" : buyBusy === plan.id ? "Opening checkout…" : "Upgrade"}
                    </Button>
                    {plan.stripe_link && !isCurrent && (
                      <Button
                        variant="outline"
                        className="rounded-full font-semibold"
                        onClick={() => window.open(plan.stripe_link, "_blank", "noopener")}
                      >
                        <CreditCard className="w-4 h-4" /> Pay with card
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {packs !== null && packs.length > 0 && (
        <div className="bb-card mt-6 p-5">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
            <h3 className="font-heading font-bold m-0 text-sm">Top-up build credits</h3>
          </div>
          <p className="text-xs mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            One-time credit packs that never expire, paid securely at checkout.
          </p>
          <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {packs.map((pack) => (
              <div key={pack.id} className="border rounded-xl p-4 flex flex-col gap-2" style={{ borderColor: "var(--brand-border)" }}>
                <div className="font-heading font-bold">{Number(pack.credits || 0).toLocaleString()} credits</div>
                <div className="text-sm" style={{ color: "var(--brand-muted-foreground)" }}>
                  ${Number(pack.price).toFixed(2)} one-time
                </div>
                <div className="flex flex-col gap-2 mt-auto">
                  <Button
                    className="rounded-full font-semibold"
                    style={{ background: "var(--brand-primary)" }}
                    disabled={buyBusy === pack.id}
                    onClick={() => buyCredits(pack)}
                  >
                    {buyBusy === pack.id ? "Opening checkout…" : "Buy credits"}
                  </Button>
                  {pack.stripe_link && (
                    <Button
                      variant="outline"
                      className="rounded-full font-semibold"
                      onClick={() => window.open(pack.stripe_link, "_blank", "noopener")}
                    >
                      <CreditCard className="w-4 h-4" /> Pay with card
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bb-card mt-8 p-5">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
          <h3 className="font-heading font-bold m-0 text-sm">Email updates</h3>
        </div>
        {subState === "done" ? (
          <p className="text-sm mt-2 m-0" style={{ color: "var(--brand-accent)" }}>
            You're subscribed. We'll email product updates and plan news.
          </p>
        ) : (
          <>
            <p className="text-xs mt-1 m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Subscribe to product updates and plan news. Unsubscribe any time.
            </p>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <Button className="rounded-full font-semibold shrink-0" style={{ background: "var(--brand-primary)" }} onClick={subscribe} disabled={subState === "saving"}>
                {subState === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Subscribe
              </Button>
            </div>
            {subError && <p className="text-xs mt-2 m-0" style={{ color: "var(--brand-destructive)" }}>{subError}</p>}
          </>
        )}
      </div>
    </div>
  );
}