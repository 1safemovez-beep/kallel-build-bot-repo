// playPublish — base44/functions/playPublish/entry.ts
//
// Uploads a project's AAB to the Google Play Console on a chosen track
// (internal, alpha, beta, production) using the Google Play Developer API
// with a service account (GOOGLE_PLAY_SERVICE_ACCOUNT_JSON secret).
// Flow: exportArtifacts (AAB) -> service-account JWT -> Play edits API
// (create edit -> upload bundle -> assign track -> commit).

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';
import { loadNativeBundle } from '../../shared/nativeBundle.ts';
import { parseServiceAccountKey } from '../../shared/serviceAccount.ts';
import { certificateText } from '../../shared/certificate.ts';
import { notifySlack } from '../../shared/slack.ts';
import { evaluatePlayPrereqs } from '../../shared/playPrereqs.ts';
import { TRACKS, PLAY_API, PLAY_UPLOAD, slugify, packageNameFor, getServiceAccessToken, playFetch } from '../../shared/playApi.ts';

export default async function (req) {
  // Kept outside the try so the catch can name the app and the account in a
  // plain-English refusal instead of Google's raw error string.
  let errorPkg = '';
  let errorEmail = '';
  let stage = 'Checking prerequisites';
  let pendingEdit = null;
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(e => e.status === 401 ? null : Promise.reject(e));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const projectId = body.projectId;
    const track = TRACKS.includes(body.track) ? body.track : 'internal';
    const rollout = Math.min(100, Math.max(1, Number(body.rollout) || 10));
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });

    const project = await base44.entities.Project.get(projectId).catch(e => e.status === 404 ? null : Promise.reject(e));
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });
    if (user.role !== 'admin' && project.created_by_id !== user.id && !(project.shared_with || []).includes(user.email)) {
      return Response.json({ error: 'You do not have access to publish this project.' }, { status: 403 });
    }
    errorPkg = packageNameFor(project);

    if (body.action === 'attachBundle') {
      stage = 'Checking the attached bundle';
      const pkg = String(body.packageName || '').trim();
      const filename = String(body.filename || '').slice(0, 180);
      if (pkg.length > 200 || !/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(pkg) || !/\.aab$/i.test(filename)) {
        return Response.json({ error: 'Supply the exact Android package name and a signed .aab file.' }, { status: 400 });
      }
      const checked = await loadNativeBundle(base44, body.fileUri);
      const projectUpdates = { android_package_name: pkg, aab_file_uri: body.fileUri, aab_filename: filename, aab_sha256: checked.sha256 };
      await base44.entities.Project.update(projectId, projectUpdates);
      return Response.json({ attached: true, projectUpdates, sizeKb: checked.sizeKb, signatureVerified: false });
    }

    // ===== Service account key =====
    let raw;
    try {
      raw = secrets.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');
    } catch (_e) {
      raw = null;
    }
    // Accepts the raw file, a quoted copy or base64; reports what is wrong
    // (length/flags only, never the secret) when it cannot be used.
    const sa = parseServiceAccountKey(raw);
    if (!sa.key) {
      console.error('playPublish: service account key unusable', {
        length: sa.length,
        parses: sa.parses,
        missingFields: sa.missingFields,
      });
      return Response.json({ error: sa.error, configured: false, keyLength: sa.length, keyParses: sa.parses }, { status: 400 });
    }
    const serviceAccount = sa.key;
    errorEmail = serviceAccount.client_email || '';

    // ===== APP-SPECIFIC: fingerprints mode — read the certificate
    // fingerprints Google holds for this app, for the OAuth client form. =====
    if (body.action === 'fingerprints') {
      const pkg = packageNameFor(project);
      const token = await getServiceAccessToken(serviceAccount);
      const edit = await playFetch(`${PLAY_API}/applications/${pkg}/edits`, token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      pendingEdit = { pkg, token, id: edit.id };
      const certs = await playFetch(`${PLAY_API}/applications/${pkg}/edits/${edit.id}/certificates`, token, {});
      await playFetch(`${PLAY_API}/applications/${pkg}/edits/${edit.id}`, token, { method: 'DELETE' });
      pendingEdit = null;
      return Response.json({
        packageName: pkg,
        certificates: (certs.certificates || []).map((c) => ({
          type: c.certificateType,
          sha1: c.sha1,
          sha256: c.sha256,
          md5: c.md5,
        })),
      });
    }

    // ===== APP-SPECIFIC: push the Store listing answers the builder gave in
    // the Play Console answers form (app name + short description) straight to
    // Google Play, so the bot can fill the listing for them. =====
    if (body.action === 'pushListing') {
      stage = 'Reading your Play Store answers';
      const itemsRes = await base44.asServiceRole.entities.PlayChecklistItem.filter({ project_id: projectId }, { limit: 100 });
      const answers = new Map(((itemsRes.items || []) as any[]).map((i) => [i.item_key, String(i.value || '').trim()]));
      const answeredTitle = (answers.get('store_listing.app_name') || '').slice(0, 30);
      const answeredShort = (answers.get('store_listing.short_desc') || '').slice(0, 80);
      const pkg = packageNameFor(project);
      const token = await getServiceAccessToken(serviceAccount);
      stage = 'Pushing your answers to Google Play';
      const edit = await playFetch(`${PLAY_API}/applications/${pkg}/edits`, token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      pendingEdit = { pkg, token, id: edit.id };
      const fullDescription = `${String(project.description || '').replace(/\s+/g, ' ').trim()}${project.build_plan ? `\n\n${String(project.build_plan)}` : ''}`.slice(0, 4000) || `${project.name} app by BuildBot Studio.`;
      // Answered questions win; anything unanswered falls back to the project's
      // own name and description so the push still fills the listing.
      const listing = {
        title: answeredTitle || String(project.name || pkg).slice(0, 30),
        shortDescription: answeredShort || (String(project.description || '').replace(/\s+/g, ' ').trim().slice(0, 80) || `${project.name} app by BuildBot Studio.`.slice(0, 80)),
        fullDescription,
      };
      const usedAnswers = Boolean(answeredTitle || answeredShort);
      await playFetch(`${PLAY_API}/applications/${pkg}/edits/${edit.id}/listings/en-US`, token, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(listing),
      });
      stage = 'Validating the Play listing';
      await playFetch(`${PLAY_API}/applications/${pkg}/edits/${edit.id}:validate`, token, { method: 'POST' });
      stage = 'Committing your Play listing';
      await playFetch(`${PLAY_API}/applications/${pkg}/edits/${edit.id}:commit`, token, { method: 'POST' });
      pendingEdit = null;
      return Response.json({
        pushed: true,
        packageName: pkg,
        listing,
        manual: ['privacy_policy', 'data_safety', 'content_rating', 'target_audience', 'closed_test'],
        usedAnswers,
        reply: `Google Play now has your store listing: “${listing.title}”${usedAnswers ? '' : ' (built from your project name and description — answer the Store listing questions to change it)'}. The other Play Console forms (privacy policy, data safety, content rating, target audience, closed test) can only be filled in Play Console itself — your answers are ready to copy.`,
      });
    }

    const prereqs = await evaluatePlayPrereqs(base44, project);
    if (!prereqs.publishOk) {
      const first = prereqs.blocked;
      return Response.json({ error: `Not uploaded — ${first.label} is not ready. ${first.reason}`, blocked: true, prereqs: prereqs.items }, { status: 409 });
    }
    stage = 'Checking the compiled Android bundle';
    const aab = await loadNativeBundle(base44, project.aab_file_uri, project.aab_sha256);

    // Release labels are descriptive; the uploaded bundle supplies its own version code.
    const relRes = await base44.entities.Release.filter({ project_id: projectId }, { sort: '-created_date', limit: 1 });
    const release = relRes.items[0] || null;
    const version = release && release.version ? release.version : `v${project.version_code || 1}.0.0`;
    const versionCode = release ? release.version_code : project.version_code || 1;

    const pkg = packageNameFor(project);
    errorPkg = pkg;
    errorEmail = serviceAccount.client_email || '';
    const aabBytes = aab.bytes;
    const notes = (release && release.notes) || releaseNotesText(project) || 'BuildBot Studio release.';
    const token = await getServiceAccessToken(serviceAccount);

    // ===== Play edits flow: create edit, upload bundle, assign track, commit =====
    stage = 'Opening the Play release';
    const edit = await playFetch(`${PLAY_API}/applications/${pkg}/edits`, token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const editId = edit.id;
    pendingEdit = { pkg, token, id: editId };
    stage = 'Uploading the compiled Android bundle';

    const bundle = await playFetch(
      `${PLAY_UPLOAD}/applications/${pkg}/edits/${editId}/bundles?uploadType=media`,
      token,
      { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: aabBytes, timeoutMs: 120000 },
    );
    const bundleVersionCode = bundle && bundle.versionCode;
    if (!bundleVersionCode) throw Object.assign(new Error('Google did not confirm a bundle version code; no release was submitted.'), { status: 502 });

    // ===== APP-SPECIFIC: save the certificates for this app =====
    // Read while the edit is still open: the upload-key certificate becomes
    // available as soon as the bundle lands. The manifest is stored on the
    // project so the user can download it, and returned for the UI.
    let certificate = null;
    try {
      const certs = await playFetch(`${PLAY_API}/applications/${pkg}/edits/${editId}/certificates`, token, {});
      const list = (certs.certificates || []).map((c) => ({
        type: c.certificateType,
        sha1: c.sha1,
        sha256: c.sha256,
      }));
      const uploadKey = list.find((c) => c.type === 'UPLOAD') || list[0];
      if (uploadKey) {
        const text = certificateText({
          project,
          version,
          versionCode: bundleVersionCode || versionCode,
          pkg,
          sha1: uploadKey.sha1,
          sha256: uploadKey.sha256,
          googleCerts: list,
        });
        const filename = `${slugify(project.name)}-${version}-certificate.txt`;
        await base44.entities.Project.update(projectId, {
          keystore_sha1: uploadKey.sha1,
          keystore_sha256: uploadKey.sha256,
          certificate_text: text,
          certificate_saved_at: new Date().toISOString(),
        });
        certificate = { filename, text, certificates: list };
      }
    } catch (certErr) {
      console.error('playPublish: certificate read failed', certErr);
    }

    const releaseStatus = track === 'production' && rollout < 100 ? 'inProgress' : 'completed';
    const trackRelease = { name: version, versionCodes: [String(bundleVersionCode)], status: releaseStatus, releaseNotes: [{ language: 'en-US', text: notes.slice(0, 500) }] };
    if (releaseStatus === 'inProgress') trackRelease.userFraction = rollout / 100;
    const trackBody = { track, releases: [trackRelease] };
    stage = 'Assigning the Play testing or production track';
    await playFetch(`${PLAY_API}/applications/${pkg}/edits/${editId}/tracks/${track}`, token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trackBody),
    });

    // Fill the Play Console store listing (the app details form) so the listing
    // is not left empty after upload: title, short/full description, contact.
    try {
      await playFetch(`${PLAY_API}/applications/${pkg}/edits/${editId}/listings/en-US`, token, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: String(project.name || pkg).slice(0, 30),
          shortDescription: String(project.description || '').replace(/\s+/g, ' ').trim().slice(0, 80) || `${project.name} app by BuildBot Studio.`,
          fullDescription: `${String(project.description || '').replace(/\s+/g, ' ').trim()}${project.build_plan ? `\n\n${String(project.build_plan)}` : ''}`.slice(0, 4000),
        }),
      });
    } catch (listErr) {
      console.error('playPublish: store listing fill failed', listErr);
      // Listing fill is best-effort: the bundle upload still commits.
    }

    stage = 'Validating the Play release';
    await playFetch(`${PLAY_API}/applications/${pkg}/edits/${editId}:validate`, token, { method: 'POST' });
    stage = 'Committing the Play release';
    const committed = await playFetch(`${PLAY_API}/applications/${pkg}/edits/${editId}:commit`, token, { method: 'POST' });
    pendingEdit = null;

    // Record the published track on the latest release.
    if (release) {
      await base44.entities.Release.update(release.id, { track });
    }

    // Slack ping when the release goes live on the production track.
    if (track === 'production') {
      try {
        await notifySlack(
          base44.asServiceRole,
          `:package: *Release submitted to Play* — ${project.name} ${version}\n` +
            `> production track · versionCode ${bundleVersionCode || versionCode}${rollout < 100 ? ` · ${rollout}% staged rollout` : ''}\n` +
            `> Review it in Play Console to roll it out.`,
        );
      } catch (alertErr) {
        console.error('playPublish: slack alert failed', alertErr);
      }
    }

    const consoleUrl = 'https://play.google.com/console';
    return Response.json({
      reply: `Google accepted and committed versionCode ${bundleVersionCode} to the ${track} track${releaseStatus === 'inProgress' ? ` at ${rollout}% rollout` : ''}. This is not a guarantee of store approval or availability; check Play Console for review and account requirements.`,
      releaseStatus,
      submitted: true,
      editId: committed.id || editId,
      packageName: pkg,
      track,
      versionCode: bundleVersionCode || versionCode,
      version,
      consoleUrl,
      certificate,
    });
  } catch (error) {
    if (pendingEdit) {
      await playFetch(`${PLAY_API}/applications/${pendingEdit.pkg}/edits/${pendingEdit.id}`, pendingEdit.token, { method: 'DELETE' }).catch(() => {});
    }
    const raw = error?.response?.data?.error || error?.message || 'Play publish failed';
    console.error('playPublish: failed', { stage, status: error.status, reason: error.reason, message: raw });
    return Response.json({
      error: `${stage}: ${raw}`,
      stage,
      reason: error.reason || error.code || '',
      needsPlayAccess: Boolean(error.noPermission || error.appMissing),
      accountEmail: errorEmail,
      packageName: errorPkg,
    }, { status: error.status >= 400 && error.status <= 599 ? error.status : 500 });
  }
}

function releaseNotesText(project) {
  return project && project.description ? project.description.slice(0, 500) : '';
}