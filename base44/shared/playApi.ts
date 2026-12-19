// Shared Google Play Developer API plumbing: the package name BuildBot derives
// for a project, the service-account token exchange and a fetch wrapper that
// reports what Google actually said (so the UI can show a plain reason).
export const TRACKS = ['internal', 'alpha', 'beta', 'production'];
export const PLAY_API = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
export const PLAY_UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ANDROIDPUBLISHER_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const TIMEOUT = 30000;

export function slugify(name) {
  return (name || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'app';
}

export function packageNameFor(project) {
  if (project && project.android_package_name) return project.android_package_name;
  const slug = slugify(project && project.name);
  return 'com.buildbot.' + (slug.replace(/-/g, '') || 'app');
}

function b64urlBytes(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlStr(str) {
  return b64urlBytes(new TextEncoder().encode(str));
}

function pemToDer(pem) {
  const body = String(pem)
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const bin = atob(body);
  const der = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) der[i] = bin.charCodeAt(i);
  return der;
}

// Exchanges the service-account JSON key for a short-lived access token.
export async function getServiceAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: serviceAccount.client_email,
    scope: ANDROIDPUBLISHER_SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${b64urlStr(JSON.stringify(header))}.${b64urlStr(JSON.stringify(claims))}`;
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(serviceAccount.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${b64urlBytes(new Uint8Array(sig))}`;

  const tokenRes = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }).toString(),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || `Google token exchange failed (${tokenRes.status})`);
  }
  return tokenJson.access_token;
}

// Preserve Google's status/reason instead of flattening every failure into 500.
export async function playFetch(url, token, options = {}) {
  const result = await playFetchResult(url, token, options);
  if (!result.ok) {
    throw Object.assign(new Error(result.message), { status: result.status, reason: result.reason, apiDisabled: result.apiDisabled, noPermission: result.noPermission, appMissing: result.appMissing, activationUrl: result.activationUrl });
  }
  return result.json;
}

// Non-throwing variant used by the prerequisite checks, which need Google's own
// reason (API disabled / app missing / no permission) rather than an exception.
export async function playFetchResult(url, token, options = {}) {
  const { timeoutMs = TIMEOUT, ...requestOptions } = options;
  const res = await fetch(url, { ...requestOptions, headers: { ...(requestOptions.headers || {}), Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(timeoutMs) });
  const json = await res.json().catch(() => ({}));
  const err = (json && json.error) || {};
  const details = Array.isArray(err.details) ? err.details : [];
  const reason = (details[0] && details[0].reason) || err.status || '';
  const message = err.message || (res.ok ? '' : `Play API returned ${res.status}`);
  return {
    ok: res.ok,
    status: res.status,
    json,
    message,
    reason,
    apiDisabled: reason === 'SERVICE_DISABLED' || /has not been used in project|is disabled/i.test(message),
    activationUrl: (details[0] && details[0].metadata && details[0].metadata.activationUrl) || 'https://console.cloud.google.com/apis/library/androidpublisher.googleapis.com',
    appMissing: res.status === 404 || /application not found|app not found/i.test(message),
    noPermission: reason === 'PERMISSION_DENIED' || /permission|forbidden/i.test(message || ''),
  };
}