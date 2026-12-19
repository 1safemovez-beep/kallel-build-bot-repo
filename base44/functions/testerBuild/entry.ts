// testerBuild — base44/functions/testerBuild/entry.ts
//
// Backs the tester portal's "latest build" card. A tester signs in with the app
// account whose email is on the Tester list, then this function resolves the
// project's current build and serves its artifact.
//   action: 'latest'                  -> build metadata (or the list of builds
//                                        they can open, when no project is assigned)
//   action: 'download', kind:'aab'    -> stored release copy (signed URL) or a
//                                        freshly assembled bundle (base64 zip)
//   action: 'download', kind:'source' -> the same, for the source ZIP
// Only invited testers (and admins, for previewing) get anything back.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildAabEntries, slugify } from '../../shared/aabBundle.ts';
import { buildReleaseFiles } from '../../shared/releaseFiles.ts';
import { makeZip, bytesToBase64, sha256Hex } from '../../shared/zip.ts';

// Projects that reached testing — a Release or a saved release copy exists, so
// there is something a tester can install. One entry per project, newest first.
async function testableProjects(db: any) {
  const rels = await db.entities.Release.list({ sort: '-created_date', limit: 200 });
  const latestByProject = new Map<string, any>();
  for (const r of rels.items || []) {
    if (!r.project_id || latestByProject.has(r.project_id)) continue;
    latestByProject.set(r.project_id, r);
  }
  const copiesRes = await db.entities.ReleaseCopy.list({ sort: '-created_date', limit: 200 });
  for (const c of copiesRes.items || []) {
    if (!c.project_id || latestByProject.has(c.project_id)) continue;
    latestByProject.set(c.project_id, { version: c.version, version_code: c.version_code, track: 'internal' });
  }
  const ids = [...latestByProject.keys()];
  if (!ids.length) return [];
  const projs = await db.entities.Project.filter({ id: { $in: ids } }, { limit: ids.length });
  return (projs.items || [])
    .map((p: any) => {
      const r = latestByProject.get(p.id);
      return { id: p.id, name: p.name, version: r.version, versionCode: r.version_code, track: r.track || 'internal' };
    })
    .sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ signedIn: false, error: 'Sign in to download your build.' }, { status: 401 });
    }

    const db = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));

    // The tester list is admin-only data — read it with the service role, after
    // the caller proved who they are above, and only to check their own email.
    const email = String(user.email || '').trim().toLowerCase();
    let tester = null;
    if (email) {
      const tRes = await db.entities.Tester.filter({ email }, { limit: 1 });
      tester = (tRes.items || [])[0] || null;
      if (!tester) {
        const all = await db.entities.Tester.list({ limit: 200 });
        tester = (all.items || []).find((t: any) => String(t.email || '').trim().toLowerCase() === email) || null;
      }
    }
    const isAdmin = user.role === 'admin';
    if (!tester && !isAdmin) {
      return Response.json({ signedIn: true, isTester: false, email: user.email || '' });
    }

    const testable = await testableProjects(db);

    // Which build: the tester's assigned project, a project they picked from the
    // list, or (admins) any project id.
    let project = null;
    const assignedName = String((tester && tester.project_name) || '').trim();
    const requestedId = String(body.projectId || '').trim();
    const allowedIds = new Set(testable.map((p: any) => p.id));

    if (assignedName) {
      const pRes = await db.entities.Project.filter({ name: assignedName }, { sort: '-created_date', limit: 1 });
      project = (pRes.items || [])[0] || null;
    }
    if (!project && requestedId && (isAdmin || allowedIds.has(requestedId))) {
      project = await db.entities.Project.get(requestedId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }
    if (!project) {
      if (testable.length) {
        // Nothing assigned to this tester yet: let them open a build in testing.
        return Response.json({ signedIn: true, isTester: true, tester: tester || null, pick: true, projects: testable });
      }
      return Response.json({
        signedIn: true,
        isTester: true,
        tester: tester || null,
        none: true,
        reason: 'No build has been offered for testing yet — check back after the builder promotes a release.',
      });
    }

    const relRes = await db.entities.Release.filter({ project_id: project.id }, { sort: '-created_date', limit: 1 });
    const release = (relRes.items || [])[0] || null;
    const revRes = await db.entities.Revision.filter({ project_id: project.id }, { sort: '-version_code', limit: 1 });
    const revision = (revRes.items || [])[0] || null;

    const version = release && release.version ? release.version : `v${project.version_code || 1}.0.0`;
    const versionCode = release ? release.version_code : project.version_code || 1;

    const copies = await db.entities.ReleaseCopy.filter({ project_id: project.id }, { sort: '-created_date', limit: 1 });
    const copy = (copies.items || [])[0] || null;

    if (body.action === 'certificate') {
      if (!project.certificate_file_uri) {
        if (!project.certificate_text) {
          return Response.json({ error: 'No signing certificate has been saved for this build yet.' }, { status: 404 });
        }
        return Response.json({ filename: `${slugify(project.name)}-certificate.txt`, signedUrl: null, text: project.certificate_text });
      }
      const signed = await db.integrations.Core.CreateFileSignedUrl({ file_uri: project.certificate_file_uri, expires_in: 300 });
      return Response.json({
        filename: project.certificate_filename || `${slugify(project.name)}-certificate.txt`,
        signedUrl: signed && signed.signed_url,
      });
    }

    if (body.action === 'download') {
      const kind = body.kind === 'source' ? 'source' : 'aab';
      const storedUri = kind === 'aab' ? copy && copy.aab_file_uri : copy && copy.source_file_uri;
      const base = `${slugify(project.name)}-${version}`;
      const filename = kind === 'aab' ? `${base}-app-release.aab` : `${base}-source.zip`;

      // The stored release copy is what actually shipped — serve it first.
      if (storedUri) {
        const signed = await db.integrations.Core.CreateFileSignedUrl({ file_uri: storedUri, expires_in: 300 });
        return Response.json({ filename, signedUrl: signed && signed.signed_url });
      }

      const entries = kind === 'aab'
        ? buildAabEntries(project, release, revision, version, versionCode)
        : buildReleaseFiles(project, release, revision);
      const zipBytes = makeZip(entries);
      return Response.json({
        filename,
        base64: bytesToBase64(zipBytes),
        sizeKb: Math.max(1, Math.round(zipBytes.length / 1024)),
        sha256: await sha256Hex(zipBytes),
      });
    }

    // Build log: every release and verified bundle for this project, newest
    // first, so a tester can see what changed between the builds they install.
    const [relLog, revLog] = await Promise.all([
      db.entities.Release.filter({ project_id: project.id }, { sort: '-created_date', limit: 20 }),
      db.entities.Revision.filter({ project_id: project.id }, { sort: '-created_date', limit: 20 }),
    ]);
    const log = [
      ...((relLog.items || []).map((r: any) => ({
        kind: 'release',
        label: `Release ${r.version || ''}`.trim(),
        versionCode: r.version_code || null,
        track: r.track || '',
        status: r.status || '',
        date: r.created_date || '',
        notes: String(r.notes || '').slice(0, 300),
        sha256: r.sha256 || '',
      }))),
      ...((revLog.items || []).map((v: any) => ({
        kind: 'bundle',
        label: `Bundle v${v.version_code}`,
        versionCode: v.version_code || null,
        track: '',
        status: v.status || '',
        date: v.created_date || '',
        notes: String(v.notes || '').slice(0, 300),
        sha256: v.sha256 || '',
      }))),
    ]
      .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 25);

    return Response.json({
      signedIn: true,
      isTester: true,
      tester: tester ? { name: tester.name || '', email: tester.email || '', installed_version: tester.installed_version || '' } : null,
      project: { id: project.id, name: project.name, version_code: project.version_code || 1 },
      certificate: {
        sha1: project.keystore_sha1 || '',
        sha256: project.keystore_sha256 || '',
        savedAt: project.certificate_saved_at || '',
        filename: project.certificate_filename || '',
        hasFile: Boolean(project.certificate_file_uri || project.certificate_text),
      },
      log,
      latest: {
        version,
        versionCode,
        track: (release && release.track) || 'internal',
        status: (release && release.status) || '',
        notes: String((release && release.notes) || '').slice(0, 800),
        sha256: (release && release.sha256) || (revision && revision.sha256) || '',
        sizeKb: (revision && revision.size_kb) || 0,
        publishedAt: (release && release.created_date) || (revision && revision.created_date) || '',
        hasSource: Boolean(copy && copy.source_file_uri),
      },
    });
  } catch (err) {
    console.error('testerBuild failed', err);
    return Response.json({ error: 'Could not load your build. Please try again.' }, { status: 500 });
  }
}