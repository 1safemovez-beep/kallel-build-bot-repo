// githubStatus — base44/functions/githubStatus/entry.ts
//
// Reports whether the signed-in user's GitHub account is connected and lists
// their 30 most recently updated repositories (name + full_name) so the
// Settings → GitHub panel can offer a source-repo picker. Read-only.
// Input: none. Output: { connected, login?, repos? } or { connected: false }.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { getGithubToken } from '../../shared/github.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ connected: false, reason: 'Not signed in' });

    let accessToken;
    try {
      accessToken = await getGithubToken(base44);
    } catch (_e) {
      return Response.json({ connected: false });
    }
    if (!accessToken) return Response.json({ connected: false });

    const res = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'BuildBot-Studio',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return Response.json({ connected: false });

    const ghUser = await res.json();

    // Recent repositories, so Settings can offer a source repo picker.
    let repos = [];
    try {
      const reposRes = await fetch('https://api.github.com/user/repos?per_page=30&sort=updated', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'BuildBot-Studio',
        },
        signal: AbortSignal.timeout(10000),
      });
      if (reposRes.ok) {
        repos = (await reposRes.json()).map((r) => ({ name: r.name, full_name: r.full_name }));
      }
    } catch (_e) {
      repos = [];
    }

    return Response.json({ connected: true, login: ghUser.login || '', repos });
  } catch (error) {
    return Response.json({ connected: false, error: error.message });
  }
}