// Pulls a project's GitHub repository back into BuildBot: reads the latest
// commit on main and records it as that project's current source, so the
// wizard, the library and the next push all agree on the same revision.
// The recorded state lives in AppConfig (github_pull_state) — no project or
// revision records are written, so nothing about a build's readiness changes.
import { getGithubToken } from './github.ts';
import { latestCommit, githubLogin, projectRepoName } from './githubWatch.ts';

const API = 'https://api.github.com';
const TIMEOUT = 15000;
const STATE_KEY = 'github_pull_state';
const BINARY_EXT = /\.(png|jpe?g|gif|webp|ico|pdf|zip|aab|apk|jar|keystore|jks|woff2?|ttf|eot|otf|mp3|mp4|wav|ogg|so)$/i;
const MAX_FILES = 60;

function headersFor(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'BuildBot-Studio',
  };
}

// { recordId, map } where map is { "<projectId>": { repo, sha, message, at } }
export async function readPullState(base44) {
  let rec = null;
  try {
    const res = await base44.entities.AppConfig.filter({ key: STATE_KEY }, { limit: 1 });
    rec = (res.items || [])[0] || null;
  } catch (_e) {
    rec = null;
  }
  let map = {};
  if (rec) {
    try {
      map = JSON.parse(rec.value || '{}') || {};
    } catch (_e) {
      map = {};
    }
  }
  return { recordId: rec ? rec.id : null, map };
}

async function writePullState(base44, recordId, map) {
  const value = JSON.stringify(map);
  if (recordId) await base44.entities.AppConfig.update(recordId, { value });
  else await base44.entities.AppConfig.create({ key: STATE_KEY, value });
}

// Each project uses its own linked repository. A studio-wide preference must
// never redirect different projects into the same source repository.
export async function resolveProjectRepo(base44, project, login) {
  try {
    const relRes = await base44.entities.Release.filter({ project_id: project.id }, { sort: '-created_date', limit: 1 });
    const rel = (relRes.items || [])[0];
    if (rel && rel.github_repo) return rel.github_repo;
  } catch (_e) {
    // fall through to the derived name
  }
  return login ? `${login}/${projectRepoName(project.name)}` : '';
}

export async function pullProjectFromGithub(base44, projectId) {
  const project = await base44.entities.Project.get(projectId);
  if (!project) return { pulled: false, reason: 'Project not found' };

  const token = await getGithubToken(base44).catch(() => null);
  if (!token) return { pulled: false, reason: 'GitHub is not connected. Connect it in Settings.' };

  const login = (await githubLogin(token)) || '';
  const repo = await resolveProjectRepo(base44, project, login);
  if (!repo) return { pulled: false, reason: 'No repository is linked to this project yet — push it once first.' };

  const commit = await latestCommit(token, repo);
  if (!commit) {
    return {
      pulled: false,
      reason: `github.com/${repo} has no commits on main yet — push this project first.`,
      repo,
      url: `https://github.com/${repo}`,
    };
  }

  const treeRes = await fetch(`${API}/repos/${repo}/git/trees/${commit.sha}?recursive=1`, {
    headers: headersFor(token),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!treeRes.ok) {
    return { pulled: false, reason: `GitHub returned ${treeRes.status} for ${repo}.`, repo, url: `https://github.com/${repo}` };
  }
  const treeJson = await treeRes.json();
  const files = (treeJson.tree || [])
    .filter((t) => t.type === 'blob' && !BINARY_EXT.test(t.path))
    .map((t) => t.path)
    .slice(0, MAX_FILES);

  const at = new Date().toISOString();
  const { recordId, map } = await readPullState(base44);
  map[projectId] = { repo, sha: commit.sha, message: commit.message, at };
  try {
    await writePullState(base44, recordId, map);
  } catch (err) {
    console.error('githubPull: could not save the pull state', err);
  }

  return {
    pulled: true,
    repo,
    url: `https://github.com/${repo}`,
    commit: commit.sha,
    short: commit.sha.slice(0, 7),
    message: commit.message,
    date: commit.date,
    files,
  };
}