// Ordered Google Play prerequisites (a → e). Every build/publish stage checks
// this list before it runs, so a later step can never execute — or spend a
// credit — while an earlier requirement is still failing.
//
//   a. Play service account key valid
//   b. Google Play Android Developer API enabled
//   c. Signing / keystore in place
//   d. Android App Bundle built
//   e. Play Console access — the service account invited to this app
import { secrets } from 'base44:runtime';
import { parseServiceAccountKey } from './serviceAccount.ts';
import { getServiceAccessToken, playFetchResult, packageNameFor, PLAY_API } from './playApi.ts';

const hasSignedBundle = project => Boolean(project.aab_file_uri && project.aab_sha256);
const USERS_URL = 'https://play.google.com/console/users';

function item(key, label, done, reason, extra = {}) {
  return { key, label, done: Boolean(done), reason: reason || '', ...extra };
}

export async function evaluatePlayPrereqs(base44, project) {
  const pkg = packageNameFor(project);
  const items = [];

  // a. Service account key
  let raw = '';
  try {
    raw = secrets.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');
  } catch (_e) {
    raw = '';
  }
  const sa = parseServiceAccountKey(raw);
  const accountEmail = (sa.key && sa.key.client_email) || '';
  items.push(item(
    'service_account',
    'Play service account key',
    Boolean(sa.key),
    sa.key ? 'The key is saved and readable.' : sa.error,
    { fix: 'settings' },
  ));

  // b. Android Developer API enabled (probed live with the key itself).
  // `playAccess` is the separate, upload-only question: has the Play Console
  // actually given this service account access to the app?
  let playAccess = false;
  let playAccessReason = '';

  if (!sa.key) {
    items.push(item('play_api', 'Google Play Android Developer API', false, 'Waiting for a valid service account key first.', { fix: 'settings' }));
  } else {
    let token = null;
    let tokenError = '';
    try {
      token = await getServiceAccessToken(sa.key);
    } catch (e) {
      tokenError = (e && e.message) || 'Google rejected the key';
    }
    if (!token) {
      items.push(item('play_api', 'Google Play Android Developer API', false, `Google could not use this key: ${tokenError}`, { fix: 'settings' }));
    } else {
      const probe = await playFetchResult(`${PLAY_API}/applications/${pkg}/edits`, token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (probe.ok) {
        const editId = probe.json && probe.json.id;
        if (editId) {
          // Leave no open edit behind.
          await playFetchResult(`${PLAY_API}/applications/${pkg}/edits/${editId}`, token, { method: 'DELETE' }).catch(() => {});
        }
        playAccess = true;
        items.push(item('play_api', 'Google Play Android Developer API', true, 'Enabled, and this app is already in Play Console.', { fix: 'console' }));
      } else if (probe.apiDisabled) {
        items.push(item('play_api', 'Google Play Android Developer API', false, 'The Play Android Developer API is switched off for the key\'s Google Cloud project.', { fix: 'enable', enableUrl: probe.activationUrl }));
      } else if (probe.appMissing) {
        items.push(item('play_api', 'Google Play Android Developer API', true, 'Enabled.', { fix: 'console' }));
        playAccessReason = `${pkg} is not in Play Console yet. Create the app there with that exact package name (one time), then check again.`;
      } else if (probe.noPermission) {
        items.push(item('play_api', 'Google Play Android Developer API', true, 'Enabled.', { fix: 'console' }));
        playAccessReason = `Google denied this service account access to ${pkg}. Confirm the exact package ID against the existing Play Console app, then check that account’s app access; this response alone does not distinguish a wrong package from missing permission.`;
      } else {
        items.push(item('play_api', 'Google Play Android Developer API', false, probe.message || 'Google did not confirm the API is enabled.', { fix: 'console' }));
      }
    }
  }

  // c. Signing / keystore in place
  const signed = hasSignedBundle(project);
  items.push(item(
    'signing',
    'Signing / keystore',
    signed,
    signed ? 'The attached AAB contains signing files; Google validates its actual signature on upload.' : 'A saved fingerprint is not a signed Android build. Attach a compiled, signed AAB in Google Play publishing.',
    { fix: 'aab' },
  ));

  // d. AAB built
  const hasBundle = hasSignedBundle(project);
  items.push(item(
    'aab',
    'Android App Bundle built',
    hasBundle,
    hasBundle ? 'A compiled bundle is attached with a saved checksum.' : 'No compiled AAB is attached. A wizard step or planning snapshot is not proof of an Android build.',
    { fix: 'aab' },
  ));

  // e. Play Console access — the one step Google itself must grant. Without it
  // every upload is refused, so it is checked before the upload, not after.
  items.push(item(
    'play_access',
    'Play Console access for the service account',
    playAccess,
    playAccess
      ? 'The service account can manage this app in Play Console.'
      : playAccessReason || 'Waiting for the Play Android Developer API to pass first.',
    { fix: 'permission', accountEmail, packageName: pkg, consoleUrl: USERS_URL },
  ));

  const done = (key) => items.some((i) => i.key === key && i.done);
  return {
    packageName: pkg,
    accountEmail,
    items,
    // Building and packaging are local: key + API + signing (and the bundle)
    // never wait on a Play Console permission.
    buildOk: done('signing') && done('aab'),
    publishOk: done('service_account') && done('play_api') && done('signing') && done('aab') && done('play_access'),
    blocked: items.find((i) => !i.done) || null,
  };
}