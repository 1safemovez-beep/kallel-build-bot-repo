// pushReleaseToGithub — base44/functions/pushReleaseToGithub/entry.ts
//
// Manual "push this project to its linked GitHub repo" endpoint used by the
// wizard and Settings → GitHub. Delegates to the shared githubPush module
// (per-project repo, preserves existing application source).
// Input: { projectId }. Output: the shared pusher result { pushed, repo, commit… }.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { pushProjectToGithub } from '../../shared/githubPush.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body = {};
    try { body = await req.json(); } catch (_e) { body = {}; }
    const projectId = body.projectId;
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });

    const result = await pushProjectToGithub(base44, projectId);
    return Response.json(result);
  } catch (error) {
    return Response.json({ pushed: false, error: error.message }, { status: 500 });
  }
}