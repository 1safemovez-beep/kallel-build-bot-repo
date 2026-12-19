// Preview edit refund — base44/functions/refundPreviewEdit/entry.ts
//
// When the user declines the design preview and chooses to edit, they get all
// build credits spent on the project back, except 20 kept for the preview work.
// Cumulative-safe: refunds already given for the project are logged as negative
// CreditUsage entries and netted out, so a second decline can't over-refund.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const KEEP = 20;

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

    // Net spend = all usage records for this project (positive spends, negative refunds).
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
    const net = usage.reduce((s, u) => s + Number(u.credits || 0), 0);
    const refund = Math.max(0, net - KEEP);
    if (refund <= 0) {
      return Response.json({ refund: 0, net });
    }

    // Add the credits back and log the refund as a negative usage entry.
    const fresh = await db.entities.User.get(user.id).catch(() => null);
    const balance = Number(fresh?.build_credits || 0) + refund;
    await db.entities.User.update(user.id, { build_credits: balance });
    await db.entities.CreditUsage.create({
      user_id: user.id,
      user_email: user.email || '',
      project_id: projectId,
      project_name: project.name || '',
      step: 'refund',
      credits: -refund,
    });

    return Response.json({ refund, net, balance });
  } catch (err: any) {
    console.error('refundPreviewEdit failed', err);
    return Response.json({ error: err?.message || 'Refund failed' }, { status: 500 });
  }
}