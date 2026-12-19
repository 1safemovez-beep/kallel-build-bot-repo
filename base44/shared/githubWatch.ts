// Shared GitHub watching helpers: the repo name BuildBot creates for a
// project, the last commit BuildBot already knows about, and the repo head.
const API = 'https://api.github.com';
const CONFIG_KEY = 'github_seen_shas';
const TIMEOUT = 10000;

export function projectRepoName(projectName) {
  const slug = (projectName || 'app')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'app';
  return `buildbot-${slug}`;
}

function headersFor(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'BuildBot-Studio',
  };
}

// { recordId, map } where map is { "owner/repo": { sha, at } }
export async function readSeen(base44) {
  let rec = null;
  try {
    const res = await base44.asServiceRole.entities.AppConfig.filter({ key: CONFIG_KEY }, { limit: 1 });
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

// Records the commit BuildBot has already accounted for, so it is not offered
// back to the user as a fresh push.
export async function rememberSeen(base44, repo, sha) {
  if (!repo || !sha) return;
  const { recordId, map } = await readSeen(base44);
  map[repo.toLowerCase()] = { sha, at: new Date().toISOString() };
  const value = JSON.stringify(map);
  if (recordId) await base44.asServiceRole.entities.AppConfig.update(recordId, { value });
  else await base44.asServiceRole.entities.AppConfig.create({ key: CONFIG_KEY, value });
}

export async function latestCommit(token, repo) {
  const res = await fetch(`${API}/repos/${repo}/commits?per_page=1`, {
    headers: headersFor(token),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) return null;
  const list = await res.json();
  const c = Array.isArray(list) ? list[0] : null;
  if (!c) return null;
  return {
    sha: c.sha,
    message: ((c.commit && c.commit.message) || '').split('\n')[0],
    author: (c.commit && c.commit.author && c.commit.author.name) || '',
    date: (c.commit && c.commit.author && c.commit.author.date) || '',
  };
}

export async function githubLogin(token) {
  const res = await fetch(`${API}/user`, {
    headers: headersFor(token),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.login || null;
}