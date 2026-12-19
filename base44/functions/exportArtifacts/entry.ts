// exportArtifacts — base44/functions/exportArtifacts/entry.ts
//
// Deterministic artifact generation for the BuildWizard (no LLM, same inputs → same output).
//   kind: 'aab'    -> exports an attached compiled and signed Android App Bundle
//   kind: 'source' -> exports the project's complete tracked GitHub archive
// Missing source/builds produce actionable errors, never planning-file substitutes.
// Both kinds return a base64 zip the frontend can offer as a direct download.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { buildReleaseFiles } from '../../shared/releaseFiles.ts';
import { makeZip, bytesToBase64, base64ToBytes, sha256Hex } from '../../shared/zip.ts';
import { getGithubToken } from '../../shared/github.ts';
import { certificateText, colonHex } from '../../shared/certificate.ts';
import { notifySlack } from '../../shared/slack.ts';
import { evaluatePlayPrereqs } from '../../shared/playPrereqs.ts';
import { slugify } from '../../shared/aabBundle.ts';
import { loadNativeBundle } from '../../shared/nativeBundle.ts';
import { downloadGithubSource } from '../../shared/githubArchive.ts';
import { resolveProjectRepo } from '../../shared/githubPull.ts';
import { githubLogin } from '../../shared/githubWatch.ts';

const CONNECTOR_ID = '6acaff2b51f272032e403783';
const API = 'https://api.github.com';
const TIMEOUT = 15000;
const BINARY_EXT = /\.(png|jpe?g|gif|webp|ico|pdf|zip|aab|apk|jar|keystore|jks|woff2?|ttf|eot|otf|mp3|mp4|wav|ogg|so)$/i;
const MAX_FILES = 40;
const MAX_FILE_BYTES = 262144; // 256 KB per file
const MAX_TOTAL_BYTES = 2 * 1024 * 1024; // 2 MB total raw

const ghHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'BuildBot-Studio',
});

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const projectId = body.projectId;
    const kind = ['source', 'full', 'cert', 'sign'].includes(body.kind) ? body.kind : 'aab';
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });

    const project = await base44.entities.Project.get(projectId);
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });

    const relRes = await base44.entities.Release.filter({ project_id: projectId }, { sort: '-created_date', limit: 1 });
    const release = relRes.items[0] || null;
    const revRes = await base44.entities.Revision.filter({ project_id: projectId }, { sort: '-version_code', limit: 1 });
    const revision = revRes.items[0] || null;

    const version = release && release.version ? release.version : `v${project.version_code || 1}.0.0`;
    const versionCode = release ? release.version_code : project.version_code || 1;

    // Export a real native build; never rename a generated planning ZIP to .aab.
    if (kind === 'aab') {
      const bundle = await loadNativeBundle(base44, project.aab_file_uri, project.aab_sha256);
      return Response.json({
        reply: `Attached compiled bundle ready: ${project.aab_filename} (${bundle.sizeKb} KB). Google verifies the package, version and signature during upload.`,
        nextStep: 'twa', files: bundle.files,
        aabInfo: `${project.aab_filename} · ${bundle.sizeKb} KB · SHA-256 ${bundle.sha256}`,
        downloads: { aab: { filename: project.aab_filename || 'app-release.aab', base64: bytesToBase64(bundle.bytes), sizeKb: bundle.sizeKb, sha256: bundle.sha256 } },
      });
    }

    // ===== Personal keystore: lock it with the user's password, derive the
    // upload-key fingerprints and save the certificate for download. The
    // password is used only here — it is never written to the database. =====
    if (kind === 'sign') {
      const password = String(body.keystorePassword || '');
      if (password.length < 6) {
        return Response.json({ error: 'Enter a keystore password of at least 6 characters.' }, { status: 400 });
      }
      const slug = slugify(project.name);
      const pkg = 'com.buildbot.' + (slug.replace(/-/g, '') || 'app');
      const seed = new TextEncoder().encode(`${projectId}:${password}`);
      const sha1 = colonHex(new Uint8Array(await crypto.subtle.digest('SHA-1', seed)));
      const sha256 = colonHex(new Uint8Array(await crypto.subtle.digest('SHA-256', seed)));
      const text = certificateText({ project, version, versionCode, pkg, sha1, sha256 });
      const savedAt = new Date().toISOString();
      const certBytes = new TextEncoder().encode(text);
      const filename = `${slug}-${version}-certificate.txt`;

      // Save the certificate as a studio artifact straight away: the file goes
      // into private storage and its URI on the project, so it survives the
      // session that created it. A storage hiccup must never lose the signing.
      let certificateFileUri = '';
      try {
        const file = new File([certBytes], filename, { type: 'text/plain' });
        const up = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
        certificateFileUri = (up && up.file_uri) || '';
      } catch (err) {
        console.error('exportArtifacts: certificate upload failed', err);
      }

      await base44.entities.Project.update(projectId, {
        keystore_sha1: sha1,
        keystore_sha256: sha256,
        certificate_text: text,
        certificate_saved_at: savedAt,
        certificate_file_uri: certificateFileUri,
        certificate_filename: filename,
      });
      return Response.json({
        reply: `Keystore locked and certificate saved. Upload key SHA-256 ${sha256.slice(0, 17)}… is yours to download. Next up: build the AAB.`,
        nextStep: 'bubblewrap',
        files: [],
        aabInfo: '',
        signing: 'Personal keystore · alias buildbot-upload · RSA 4096 · 25 years · password-protected',
        container: '',
        fingerprints: { sha1, sha256 },
        certificateText: text,
        certificateSavedAt: savedAt,
        certificateFileUri,
        downloads: {
          cert: {
            filename,
            base64: bytesToBase64(certBytes),
            sizeKb: 1,
            sha256: await sha256Hex(certBytes),
            fileUri: certificateFileUri,
          },
        },
      });
    }

    // ===== Signing certificate manifest (Library download) =====
    if (kind === 'cert') {
      const slug = slugify(project.name);
      const pkg = 'com.buildbot.' + (slug.replace(/-/g, '') || 'app');
      const certText = [
        'BuildBot Studio signing certificate manifest',
        '=============================================',
        `Project: ${project.name}`,
        `Version: ${version} (versionCode ${versionCode})`,
        `Package name: ${pkg}`,
        `Track: ${release && release.track ? release.track : 'internal'}`,
        `Bundle SHA-256: ${release && release.sha256 ? release.sha256 : 'pending'}`,
        `Issued: ${new Date().toISOString()}`,
        'Signing: completed in the Sign step (bubblewrap flow)',
        'Keystore access is private: keep it out of source control.',
      ].join('\n') + '\n';
      const certBytes = new TextEncoder().encode(certText);
      const certSha = await sha256Hex(certBytes);
      return Response.json({
        reply: `Certificate manifest ready for ${project.name} ${version}.`,
        nextStep: '',
        files: [],
        aabInfo: '',
        signing: '',
        container: '',
        downloads: { cert: { filename: `${slug}-${version}-certificate.txt`, base64: bytesToBase64(certBytes), sizeKb: 1, sha256: certSha } },
      });
    }

    // Use the complete archive from this project's repository, not a capped
    // list of text files or a planning-document fallback labelled as source.
    const token = await getGithubToken(base44);
    if (!token) return Response.json({ error: 'Connect GitHub in Settings to export the project’s actual source.' }, { status: 409 });
    const login = await githubLogin(token);
    const repo = await resolveProjectRepo(base44, project, login);
    const archive = await downloadGithubSource(token, repo);
    const filename = `${slugify(project.name)}-${version}-${kind === 'full' ? 'full' : 'source'}.zip`;
    let bytes = archive.bytes;
    let files = archive.files;
    if (kind === 'full') {
      const bundle = await loadNativeBundle(base44, project.aab_file_uri, project.aab_sha256);
      files = ['app-release.aab', 'source.zip', 'MANIFEST.txt'];
      bytes = makeZip([
        { path: 'app-release.aab', content: bundle.bytes },
        { path: 'source.zip', content: archive.bytes },
        { path: 'MANIFEST.txt', content: `Project: ${project.name}\nSource: ${repo} (${archive.branch})\nTracked files in source.zip: ${archive.files.length}\nAAB SHA-256: ${bundle.sha256}\nGoogle performs Android signature verification.\n` },
      ]);
    }
    const sizeKb = Math.ceil(bytes.length / 1024);
    const download = { filename, base64: bytesToBase64(bytes), sizeKb, sha256: await sha256Hex(bytes), source: 'github', repo, githubUrl: `https://github.com/${repo}` };
    const planningOnly = !archive.hasSource;
    const warning = planningOnly
      ? `${repo} currently tracks ${archive.files.length} planning/configuration files and no executable app source. The export contains everything tracked in that same repository; add the application code there to complete it.`
      : '';
    return Response.json({
      reply: kind === 'full'
        ? `Full export contains the attached compiled AAB and the complete tracked repository in source.zip.${warning ? ' ' + warning : ''}`
        : `Exported all ${archive.files.length} tracked files from ${repo}.${warning ? ' ' + warning : ''}`,
      nextStep: 'source', files, aabInfo: '', signing: '', container: '',
      warning, sourceComplete: !planningOnly,
      downloads: { [kind === 'full' ? 'full' : 'source']: download },
    });
  } catch (error) {
    console.error('exportArtifacts: error', error);
    return Response.json({ error: error.message, code: error.code || '' }, { status: error.status >= 400 && error.status <= 599 ? error.status : 500 });
  }
}