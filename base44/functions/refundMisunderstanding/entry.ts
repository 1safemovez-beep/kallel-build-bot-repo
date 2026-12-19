// Preview edit misunderstanding refund — base44/functions/refundMisunderstanding/entry.ts
//
// When BuildBot misunderstood a change request on the design preview, the credit
// spent on that exchange goes back. Preview-edit spends are logged with step
// "tune-edit"; this refunds the most recent one that has no later refund entry
// for the same project, so an exchange can't be refunded twice.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const projectId = String(body.projectId || '');
    if (!projectId) return Response.json({ error: 'Missing projectId' }, { status: 400 });

    const db = base44.asServiceRole; // CreditUsage writes are admin-only by RLS
    const project = await db.entities.Project.get(projectId);
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });
    if (project.created_by_id !== user.id && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // All usage for this project, oldest first.
    const usage: any[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page: any = await db.entities.CreditUsage.filter(
        { project_id: projectId },
        { limit: 500, ...(cursor ? { cursor } : {}) }
      );
      usage.push(...(page.items || []));
      if (!page.has_more || !page.next_cursor) break;
      cursor = page.next_cursor;
    }
    usage.sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)));

    // Latest preview-edit spend...
    const edits = usage.filter((u) => u.step === 'tune-edit');
    const last = edits[edits.length - 1];
    if (!last) return Response.json({ refund: 0, reason: 'no_edit_requests' });

    // ...already refunded if a refund entry exists after it.
    const refunded = usage.some(
      (u) => u.step === 'refund-edit' && String(u.created_date) > String(last.created_date)
    );
    if (refunded) return Response.json({ refund: 0, reason: 'already_refunded' });

    const amount = Math.abs(Number(last.credits || 0));
    if (amount <= 0) return Response.json({ refund: 0, reason: 'nothing_spent' });

    // Add the credit back and log the refund as a negative usage entry.
    const fresh = await db.entities.User.get(user.id).catch(() => null);
    const balance = Number(fresh?.build_credits || 0) + amount;
    await db.entities.User.update(user.id, { build_credits: balance });
    await db.entities.CreditUsage.create({
      user_id: user.id,
      user_email: user.email || '',
      project_id: projectId,
      project_name: project.name || '',
      step: 'refund-edit',
      credits: -amount,
    });

    return Response.json({ refund: amount, balance });
  } catch (err: any) {
    console.error('refundMisunderstanding failed', err);
    return Response.json({ error: err?.message || 'Refund failed' }, { status: 500 });
  }
}