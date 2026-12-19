// githubSync — base44/functions/githubSync/entry.ts
//
// One endpoint for the Settings → GitHub panel:
//   action 'list' -> connected account + every project with its repo and last pull
//   action 'push' -> push a project's source & docs to its repo (shared pusher)
//   action 'pull' -> read the repo's latest commit back into the project
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { pushProjectToGithub } from '../../shared/githubPush.ts';
import { pullProjectFromGithub, readPullState, resolveProjectRepo } from '../../shared/githubPull.ts';
import { getGithubToken } from '../../shared/github.ts';
import { githubLogin } from '../../shared/githubWatch.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = ['list', 'push', 'pull'].includes(body.action) ? body.action : 'list';
    const projectId = body.projectId ? String(body.projectId) : '';

    if (action !== 'list' && !projectId) {
      return Response.json({ error: 'projectId is required' }, { status: 400 });
    }

    if (action === 'push') {
      const result = await pushProjectToGithub(base44, projectId);
      return Response.json(result);
    }

    if (action === 'pull') {
      const result = await pullProjectFromGithub(base44, projectId);
      return Response.json(result);
    }

    // ===== list: the connected account and one row per project =====
    const token = await getGithubToken(base44).catch(() => null);
    if (!token) return Response.json({ connected: false, projects: [] });

    const login = (await githubLogin(token)) || '';
    const projectPage = await base44.entities.Project.filter({}, { sort: '-updated_date', limit: 50 });
    const projects = projectPage.items || [];
    const pullState = await readPullState(base44);

    const rows = await Promise.all(
      projects.map(async (p) => {
        const repo = await resolveProjectRepo(base44, p, login);
        const pulled = pullState.map[p.id] || null;
        return {
          id: p.id,
          name: p.name,
          repo,
          url: repo ? `https://github.com/${repo}` : '',
          pulled: pulled && pulled.repo === repo ? pulled : null,
        };
      }),
    );

    return Response.json({ connected: true, login, projects: rows });
  } catch (error) {
    console.error('githubSync: error', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}