import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { evaluatePlayPrereqs } from '../../shared/playPrereqs.ts';

// Returns the ordered Play prerequisite checklist for a project so the wizard
// can lock later steps (and show the plain reason) until the earlier ones pass.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const projectId = String(body.projectId || '');
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });

    const project = await base44.entities.Project.get(projectId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });

    const prereqs = await evaluatePlayPrereqs(base44.asServiceRole, project);
    return Response.json(prereqs);
  } catch (error) {
    console.error('playPrereqs: error', error);
    return Response.json({ error: error.message || 'Could not check the Play prerequisites.' }, { status: 500 });
  }
}