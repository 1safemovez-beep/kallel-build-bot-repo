import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { getGithubToken } from '../../shared/github.ts';
import { projectRepoName, readSeen, rememberSeen, latestCommit, githubLogin } from '../../shared/githubWatch.ts';
import { autoBuildEnabled, setAutoBuild, startBuildFromPush } from '../../shared/githubBuild.ts';

// Reports project repositories whose head commit is newer than the last one
// BuildBot saw. The client turns each entry into an offer to start a new build.
// `dismiss: { repo, sha }` records a commit as handled (also used when the user
// declines or starts the rebuild) so it is not offered twice.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ connected: false, updates: [], reason: 'Not signed in' });

    const body = await req.json().catch(() => ({}));

    // The auto-build switch: turning it on/off needs no GitHub call.
    if (typeof body.autoBuild === 'boolean') {
      const on = await setAutoBuild(base44, body.autoBuild);
      return Response.json({ connected: true, auto_build: on, updates: [] });
    }

    let accessToken = null;
    try {
      accessToken = await getGithubToken(base44);
    } catch (_e) {
      accessToken = null;
    }
    if (!accessToken) return Response.json({ connected: false, updates: [] });

    if (body.dismiss && body.dismiss.repo && body.dismiss.sha) {
      await rememberSeen(base44, body.dismiss.repo, body.dismiss.sha);
      return Response.json({ connected: true, dismissed: body.dismiss.sha, updates: [] });
    }

    const login = await githubLogin(accessToken);
    if (!login) return Response.json({ connected: false, updates: [] });

    const projects = (await base44.entities.Project.filter({}, { sort: '-updated_date', limit: 20 })).items;
    let pinned = '';
    try {
      const cfg = await base44.entities.AppConfig.filter({ key: 'github_repo_full' }, { limit: 1 });
      pinned = (cfg.items[0] && cfg.items[0].value) || '';
    } catch (_e) {
      pinned = '';
    }

    const watched = projects.map((p) => ({
      repo: `${login}/${projectRepoName(p.name)}`,
      project_id: p.id,
      project_name: p.name,
    }));
    if (pinned && !watched.some((w) => w.repo.toLowerCase() === pinned.toLowerCase())) {
      const match = projects.find((p) => `${login}/${projectRepoName(p.name)}`.toLowerCase() === pinned.toLowerCase());
      watched.push({
        repo: pinned,
        project_id: match ? match.id : '',
        project_name: match ? match.name : pinned.split('/')[1],
      });
    }

    // One GitHub call per repo, batched and capped.
    const targets = watched.slice(0, 6);
    const seen = await readSeen(base44);
    const results = await Promise.allSettled(targets.map((w) => latestCommit(accessToken, w.repo)));

    const updates = [];
    const baseline = [];
    results.forEach((r, i) => {
      const w = targets[i];
      const commit = r.status === 'fulfilled' ? r.value : null;
      if (!commit) return;
      const prev = seen.map[w.repo.toLowerCase()];
      if (!prev || !prev.sha) {
        baseline.push({ repo: w.repo, sha: commit.sha });
        return;
      }
      if (prev.sha === commit.sha) return;
      updates.push({
        repo: w.repo,
        project_id: w.project_id,
        project_name: w.project_name,
        sha: commit.sha,
        short_sha: commit.sha.slice(0, 7),
        message: commit.message,
        author: commit.author,
        date: commit.date,
        url: `https://github.com/${w.repo}`,
      });
    });

    // A repo seen for the first time only gets its current head recorded.
    await Promise.allSettled(baseline.map((b) => rememberSeen(base44, b.repo, b.sha)));

    // Auto-build: a new commit starts that project's pipeline immediately.
    const auto = await autoBuildEnabled(base44);
    if (auto && updates.length) {
      const byId = new Map(projects.map((p) => [p.id, p]));
      for (const u of updates.slice(0, 2)) {
        const project = u.project_id ? byId.get(u.project_id) : null;
        if (!project) continue;
        try {
          const started = await startBuildFromPush(base44, project, { sha: u.sha, message: u.message }, u.repo);
          u.auto_started = true;
          u.revision_id = started.revision_id;
          u.version_code = started.version_code;
          await rememberSeen(base44, u.repo, u.sha);
        } catch (e) {
          console.error('auto build failed:', u.repo, e.message);
          u.auto_error = e.message;
        }
      }
    }

    return Response.json({ connected: true, login, updates, checked: targets.length, auto_build: auto });
  } catch (error) {
    console.error('githubPushCheck failed:', error.message);
    return Response.json({ connected: false, updates: [], error: error.message }, { status: 500 });
  }
}