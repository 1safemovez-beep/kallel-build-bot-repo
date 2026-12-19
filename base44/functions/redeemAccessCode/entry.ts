// redeemAccessCode — base44/functions/redeemAccessCode/entry.ts
//
// Public sign-up gate: a visitor without an account redeems an AccessCode to
// get invited (role "user") by email. Uses the signed-in email when present,
// otherwise the email in the body. Validates active/uses/expiry before inviting
// and increments the code's use count on success.
// Input: { code, email? }. Output: { ok: true } or a plain-language error.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    // Prefer the signed-in account's own email; fall back to the provided one.
    let email = "";
    try {
      const me = await base44.auth.me();
      if (me && me.email) email = me.email;
    } catch (_) {
      // Not a registered app user yet — that is exactly who redeems codes.
    }
    if (!email && typeof body.email === "string") email = body.email.trim();
    if (!email || !EMAIL_RE.test(email)) {
      return Response.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!code) {
      return Response.json({ error: "Enter an access code." }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const res = await svc.entities.AccessCode.filter({ code }, { limit: 1 });
    const rec = res.items && res.items[0];
    if (!rec) {
      return Response.json({ error: "That code is not valid." }, { status: 400 });
    }
    if (!rec.active) {
      return Response.json({ error: "That code is no longer active." }, { status: 400 });
    }
    if (Number(rec.max_uses || 0) > 0 && Number(rec.uses || 0) >= Number(rec.max_uses)) {
      return Response.json({ error: "That code has been fully used." }, { status: 400 });
    }
    if (rec.expires_at) {
      const exp = new Date(rec.expires_at + (rec.expires_at.length === 10 ? "T23:59:59" : ""));
      if (!isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
        return Response.json({ error: "That code has expired." }, { status: 400 });
      }
    }

    try {
      await base44.users.inviteUser(email, "user");
    } catch (e) {
      return Response.json({ error: "Could not send the invite. If this email already has access, just log in." }, { status: 400 });
    }

    await svc.entities.AccessCode.update(rec.id, { uses: Number(rec.uses || 0) + 1 });
    return Response.json({ ok: true });
  } catch (_error) {
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}