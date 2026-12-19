import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Admin-only subscriber report. The User entity can't be listed from functions,
// so subscribers are counted from Base44Purchase records — the same records the
// payments webhook uses to grant plans. A purchase's status flips to 'canceled'
// when its subscription is revoked, so paid-only = currently active subscribers.
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const db = base44.asServiceRole;

    // Active plans with their monthly price, for revenue math.
    const plansRes: any = await db.entities.Plan.filter({ active: true }, { sort: 'price', limit: 50 });
    const planDefs: any[] = plansRes.items || [];
    const planById = new Map(planDefs.map((p) => [p.id, p]));

    // Credit packs, to resolve one-time pack purchases for credit-balance math.
    const packsRes: any = await db.entities.CreditPack.filter({ active: true }, { limit: 50 });
    const packById = new Map(((packsRes.items || []) as any[]).map((p) => [p.id, p]));

    // Admin-configured alert threshold: warn when remaining credits fall below
    // this percent of what the buyer was granted (AppConfig key, default 20%).
    let alertPct = 20;
    const cfgRes: any = await db.entities.AppConfig.filter({ key: 'credit_alert_threshold' }, { limit: 1 });
    const cfgVal = Number(((cfgRes.items || [])[0] || {}).value);
    if (Number.isFinite(cfgVal) && cfgVal >= 1 && cfgVal <= 90) alertPct = cfgVal;

    // All completed-or-canceled purchases, paginated.
    const purchases: any[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page: any = await db.entities.Base44Purchase.filter(
        { status: { $in: ['paid', 'canceled'] } },
        { limit: 500, ...(cursor ? { cursor } : {}) }
      );
      purchases.push(...(page.items || []));
      if (!page.has_more || !page.next_cursor) break;
      cursor = page.next_cursor;
    }

    // Latest purchase per buyer, resolved to its plan.
    const latest = new Map();
    for (const p of purchases) {
      const buyer = p.appUserId || (p.buyerEmail ? `email:${String(p.buyerEmail).toLowerCase()}` : p.checkoutSessionId);
      const prev = latest.get(buyer);
      if (!prev || String(p.paidAt || '') > String(prev.paidAt || '')) latest.set(buyer, p);
    }

    const counts: Record<string, number> = {};
    const receipts: any[] = [];
    for (const p of latest.values()) {
      if (p.status !== 'paid') continue; // canceled subscription => not an active subscriber
      const plan = planById.get(p.productId);
      if (!plan) continue; // credit packs are one-time, not subscribers
      counts[plan.name] = (counts[plan.name] || 0) + 1;
    }
    for (const p of purchases) {
      if (p.status !== 'paid') continue;
      const plan = planById.get(p.productId);
      receipts.push({
        buyerEmail: p.buyerEmail || '',
        productName: plan ? plan.name : (p.productName || 'Credit pack'),
        amount: p.amount || '',
        currency: p.currency || 'USD',
        paidAt: p.paidAt || '',
      });
    }
    receipts.sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)));

    // Credit-balance alerts: remaining = total credits granted via paid purchases
    // (plans + one-time packs) minus total credits consumed (CreditUsage log,
    // written by buildBotAgent). A buyer is flagged when 20% or less remains.
    const granted = new Map();
    for (const p of purchases) {
      if (p.status !== 'paid') continue;
      const buyer = p.appUserId || (p.buyerEmail ? `email:${String(p.buyerEmail).toLowerCase()}` : p.checkoutSessionId);
      const plan = planById.get(p.productId);
      let credits = 0;
      if (plan) {
        credits = Number(plan.credits || 0);
      } else {
        const pack = packById.get(p.productId);
        if (pack) credits = Number(pack.credits || 0) * Math.max(1, Number(p.quantity || 1));
      }
      if (credits > 0) granted.set(buyer, (granted.get(buyer) || 0) + credits);
    }

    const usedById = new Map();
    const usedByEmail = new Map();
    const monthlyMap = new Map();
    let usageCursor: string | undefined;
    for (;;) {
      const page: any = await db.entities.CreditUsage.list({ limit: 500, ...(usageCursor ? { cursor: usageCursor } : {}) });
      for (const u of (page.items || []) as any[]) {
        const c = Number(u.credits || 0);
        if (u.user_id) usedById.set(u.user_id, (usedById.get(u.user_id) || 0) + c);
        if (u.user_email) {
          const k = String(u.user_email).toLowerCase();
          usedByEmail.set(k, (usedByEmail.get(k) || 0) + c);
        }
        // Net consumption per month: refunds are negative entries, so they subtract here.
        const month = String(u.created_date || '').slice(0, 7);
        if (month) {
          const cur = monthlyMap.get(month) || { month, credits: 0, actions: 0 };
          cur.credits += c;
          cur.actions += 1;
          monthlyMap.set(month, cur);
        }
      }
      if (!page.has_more || !page.next_cursor) break;
      usageCursor = page.next_cursor;
    }
    const monthlyCredits = [...monthlyMap.values()]
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-12);

    // Full credit balances: one row per paying buyer with credits granted,
    // so the admin can see everyone's remaining balance and spot top-ups.
    const balances: any[] = [];
    for (const p of latest.values()) {
      if (p.status !== 'paid') continue;
      const buyer = p.appUserId || (p.buyerEmail ? `email:${String(p.buyerEmail).toLowerCase()}` : p.checkoutSessionId);
      const plan = planById.get(p.productId);
      const totalGranted = granted.get(buyer) || 0;
      if (totalGranted <= 0) continue; // never granted credits — nothing to report
      const used = p.appUserId
        ? (usedById.get(p.appUserId) || 0)
        : (p.buyerEmail ? (usedByEmail.get(String(p.buyerEmail).toLowerCase()) || 0) : 0);
      const remaining = totalGranted - used;
      balances.push({
        email: p.buyerEmail || 'Unknown buyer',
        userId: p.appUserId || '',
        plan: plan ? plan.name : (p.productName || 'Credit pack'),
        granted: totalGranted,
        used,
        remaining: Math.max(0, remaining),
      });
    }
    balances.sort((a, b) => a.remaining - b.remaining);

    // Alerts are the low-balance slice of the same balances list (threshold % or less left).
    const alerts: any[] = balances
      .map((b) => ({ ...b, threshold: Math.max(1, Math.ceil(b.granted * (alertPct / 100))) }))
      .filter((b) => b.remaining <= b.threshold)
      .slice(0, 10);

    const rows = planDefs.map((p) => {
      const subscribers = counts[p.name] || 0;
      const price = Number(p.price || 0);
      return { name: p.name, price, subscribers, monthlyRevenue: subscribers * price };
    });

    return Response.json({
      plans: rows,
      totalSubscribers: rows.reduce((s, r) => s + r.subscribers, 0),
      mrr: rows.reduce((s, r) => s + r.monthlyRevenue, 0),
      recentPurchases: receipts.slice(0, 10),
      creditBalances: balances,
      creditAlerts: alerts,
      alertThresholdPct: alertPct,
      monthlyCredits,
    });
  } catch (error: any) {
    console.error('planReport failed', error);
    return Response.json({ error: error?.message || 'Report failed' }, { status: 500 });
  }
}