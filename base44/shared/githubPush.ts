// Pushes a project's source snapshot and release docs to the connected
// GitHub account, creating/reusing a `buildbot-<slug>` repo. Used by both
// the manual pushReleaseToGithub endpoint and the automatic sync workflow.
// Returns a result object instead of a Response so callers can wrap it.
import { buildReleaseFiles, toBase64 } from './releaseFiles.ts';
import { getGithubToken } from './github.ts';
import { projectRepoName, rememberSeen } from './githubWatch.ts';
import { resolveProjectRepo } from './githubPull.ts';
import { inspectGithubRepository } from './githubArchive.ts';

const API = 'https://api.github.com';
const TIMEOUT = 15000;

export async function pushProjectToGithub(base44, projectId) {
  const project = await base44.entities.Project.get(projectId);
  if (!project) return { pushed: false, reason: 'Project not found' };

  const relRes = await base44.entities.Release.filter({ project_id: projectId }, { sort: '-created_date', limit: 1 });
  const release = relRes.items[0] || null;
  const revRes = await base44.entities.Revision.filter({ project_id: projectId }, { sort: '-version_code', limit: 1 });
  const revision = revRes.items[0] || null;

  let accessToken;
  try {
    accessToken = await getGithubToken(base44);
  } catch (_e) {
    accessToken = null;
  }
  if (!accessToken) {
    return { pushed: false, reason: 'GitHub is not connected. Connect it in Settings.' };
  }

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': 'BuildBot-Studio',
  };

  // 1. Resolve the GitHub account of the connected user
  const meRes = await fetch(`${API}/user`, { headers, signal: AbortSignal.timeout(TIMEOUT) });
  if (!meRes.ok) {
    return { pushed: false, reason: `GitHub auth check failed (${meRes.status}). Try reconnecting in Settings.` };
  }
  const ghUser = await meRes.json();

  const fullName = await resolveProjectRepo(base44, project, ghUser.login);
  const [repoOwner, repoName] = fullName.split('/');

  // 2. Create the project repo (reused if it already exists from a previous promotion)
  let repoRes = await fetch(`${API}/repos/${fullName}`, { headers, signal: AbortSignal.timeout(TIMEOUT) });
  if (repoRes.status === 404 && repoOwner === ghUser.login && repoName === projectRepoName(project.name)) {
    repoRes = await fetch(`${API}/user/repos`, {
      method: 'POST', headers,
      body: JSON.stringify({ name: repoName, description: `${project.name} — BuildBot project files`, private: true, auto_init: false }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
  }
  if (!repoRes.ok) return { pushed: false, reason: `The linked repository is not writable (${repoRes.status}). No other repository was substituted.` };
  const repoInfo = await repoRes.json();
  const branch = repoInfo.default_branch || 'main';

  // 3. Use the repository's actual default branch, never assume main.
  let baseCommit = null;
  const refRes = await fetch(`${API}/repos/${fullName}/git/ref/heads/${encodeURIComponent(branch)}`, { headers, signal: AbortSignal.timeout(TIMEOUT) });
  if (refRes.ok) {
    const refJson = await refRes.json();
    baseCommit = refJson.object ? refJson.object.sha : null;
  }

  // 4. Upload every file as a blob
  const existing = baseCommit ? await inspectGithubRepository(accessToken, fullName) : { hasSource: false, files: [] };
  const generated = buildReleaseFiles(project, release, revision);
  // Once real code exists, never replace its README, package/native config or
  // theme with generated planning files. Preserve every tracked source blob.
  const files = generated.map(f => ({ ...f, path: existing.hasSource ? `.buildbot/${f.path}` : f.path }));

  // 4b. A repo created with auto_init:false is empty and the Git trees API
  // refuses it (409 "Git Repository is empty"), so seed the first commit
  // through the contents API, then continue with the normal tree flow.
  if (!baseCommit && files.length) {
    const seed = files[0];
    const seedPath = seed.path.split('/').map(encodeURIComponent).join('/');
    const seedRes = await fetch(`${API}/repos/${fullName}/contents/${seedPath}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ message: 'Initial project planning files (not application source)', content: toBase64(seed.content), branch }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (seedRes.ok) {
      const seedJson = await seedRes.json();
      baseCommit = seedJson.commit ? seedJson.commit.sha : null;
    }
  }
  const blobs = files.map(f => ({ path: f.path, mode: '100644', type: 'blob', content: f.content }));

  // 5. Build the tree on top of the previous commit
  const treeBody = { tree: blobs };
  if (baseCommit) {
    const baseRes = await fetch(`${API}/repos/${fullName}/git/commits/${baseCommit}`, { headers, signal: AbortSignal.timeout(TIMEOUT) });
    const baseJson = await baseRes.json();
    if (baseJson.tree && baseJson.tree.sha) treeBody.base_tree = baseJson.tree.sha;
  }
  const treeRes = await fetch(`${API}/repos/${fullName}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify(treeBody),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const treeJson = await treeRes.json();
  if (!treeJson.sha) {
    return { pushed: false, reason: 'GitHub refused the tree update.', detail: JSON.stringify(treeJson).slice(0, 300) };
  }

  // 6. Commit and move the main branch
  const commitRes = await fetch(`${API}/repos/${fullName}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: release ? `Release ${release.version} — update build planning documents` : 'Update build planning documents',
      tree: treeJson.sha,
      parents: baseCommit ? [baseCommit] : [],
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const commitJson = await commitRes.json();
  if (!commitJson.sha) {
    return { pushed: false, reason: 'GitHub refused the commit.', detail: JSON.stringify(commitJson).slice(0, 300) };
  }

  const updateRes = await fetch(`${API}/repos/${fullName}/git/refs${baseCommit ? `/heads/${encodeURIComponent(branch)}` : ''}`, {
    method: baseCommit ? 'PATCH' : 'POST', headers,
    body: JSON.stringify(baseCommit ? { sha: commitJson.sha, force: false } : { ref: `refs/heads/${branch}`, sha: commitJson.sha }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!updateRes.ok) {
    const detail = await updateRes.json().catch(() => ({}));
    return { pushed: false, reason: `GitHub did not update ${branch}: ${detail.message || updateRes.status}. Your existing branch was preserved.` };
  }
  const updated = await updateRes.json();
  if (updated.object?.sha !== commitJson.sha) return { pushed: false, reason: 'GitHub did not confirm the new branch revision.' };

  // BuildBot's own commit must never come back as a "new push" offer.
  await rememberSeen(base44, fullName, commitJson.sha).catch(() => {});

  const url = `https://github.com/${fullName}`;
  if (release) {
    await base44.entities.Release.update(release.id, { github_repo: fullName, github_url: url });
  }

  return {
    pushed: true,
    repo: fullName,
    url,
    commit: commitJson.sha,
    files: [...new Set([...existing.files, ...files.map(f => f.path)])],
    sourceComplete: existing.hasSource,
    warning: existing.hasSource ? '' : 'Pushed to the project’s linked repository. It currently holds only planning/configuration files; the application’s executable source belongs in this same repository.',
  };
}