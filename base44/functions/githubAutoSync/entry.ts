import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { pushProjectToGithub } from '../../shared/githubPush.ts';

// Called by the "GitHub Auto Sync" workflow when a Release is created.
// Workflows invoke this as an app admin, so it authenticates and restricts
// to admins before touching app data.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    let body = {};
    try { body = await req.json(); } catch (_e) { body = {}; }
    const projectId = body.projectId || body.project_id;
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });

    const result = await pushProjectToGithub(base44, projectId);
    return Response.json(result);
  } catch (error) {
    return Response.json({ pushed: false, error: error.message }, { status: 500 });
  }
}