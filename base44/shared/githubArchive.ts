const API = 'https://api.github.com';
const MAX_ARCHIVE = 30 * 1024 * 1024;
export const githubHeaders = token => ({ Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'BuildBot-Studio' });

export async function inspectGithubRepository(token, repo) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw Object.assign(new Error('No valid project repository is linked.'), { status: 409 });
  const headers = githubHeaders(token);
  const response = await fetch(`${API}/repos/${repo}`, { headers, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Object.assign(new Error(`The project repository could not be opened (${response.status}).`), { status: response.status === 404 ? 409 : 502 });
  const metadata = await response.json();
  const branch = metadata.default_branch || 'main';
  const treeResponse = await fetch(`${API}/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { headers, signal: AbortSignal.timeout(20000) });
  if (!treeResponse.ok) throw Object.assign(new Error('The repository has no readable source tree yet.'), { status: 409 });
  const tree = await treeResponse.json();
  if (tree.truncated) throw Object.assign(new Error('GitHub returned a partial file list; no incomplete source export was created.'), { status: 409 });
  const files = (tree.tree || []).filter(f => f.type === 'blob').map(f => f.path);
  const hasSource = files.some(path => /\.(jsx|tsx|py|java|kt|swift|dart|rs|go)$/.test(path) || /(?:^|\/)(?:main|index|app|server)\.(?:js|ts|mjs|cjs)$/i.test(path));
  return { branch, treeSha: tree.sha, files, hasSource };
}

export async function downloadGithubSource(token, repo) {
  // The project's linked repository is its single source of truth: export
  // exactly what it tracks, even when it only holds planning files so far.
  const info = await inspectGithubRepository(token, repo);
  // GitHub produces the complete tracked archive: no 40-file cap, binary-file
  // exclusion, per-file truncation or silent fallback to generated documents.
  const response = await fetch(`${API}/repos/${repo}/zipball/${encodeURIComponent(info.branch)}`, { headers: githubHeaders(token), signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Object.assign(new Error(`GitHub source download failed (${response.status}).`), { status: 502 });
  if (Number(response.headers.get('content-length')) > MAX_ARCHIVE) throw Object.assign(new Error('The repository archive exceeds the 30 MB in-app export limit. Download the full ZIP directly from GitHub instead.'), { status: 413 });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_ARCHIVE) throw Object.assign(new Error('The repository archive exceeds the 30 MB in-app export limit. Download the full ZIP directly from GitHub instead.'), { status: 413 });
  return { ...info, bytes };
}