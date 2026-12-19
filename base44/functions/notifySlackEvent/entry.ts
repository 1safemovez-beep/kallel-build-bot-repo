// notifySlackEvent — base44/functions/notifySlackEvent/entry.ts
//
// Posts a build/release summary to the team's Slack (#random) via the shared
// notifySlack helper (incoming webhook + Slack Bot routes). Invoked by the
// entity-triggered workflows:
//   kind: 'build_finished'   id: Revision id
//   kind: 'release'          id: Release id (created, or promoted to production)
//   kind: 'doctor_attention' project_id: Project id (unresolved doctor errors)

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { notifySlack } from '../../shared/slack.ts';

const CHANNEL = '#random';
const DOCTOR_DEDUPE_MS = 15 * 60 * 1000; // one doctor alert per project per 15 minutes

export default async function(req) {
  try {
    const body = await req.json();
    const kind = body.kind || '';
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const db = base44.asServiceRole;

    // The app's own build-outcome alert (replaces the paused workflows): plain
    // words, project name, and what happened.
    if (kind === 'build_result') {
      const projectName = String(body.project_name || 'Project').slice(0, 80);
      const failed = String(body.result) === 'failed';
      const stepLabel = String(body.step_label || '').slice(0, 40);
      const detail = String(body.detail || '').slice(0, 300);
      const text =
        (failed ? `:x: *Build failed* — ${projectName}` : `:white_check_mark: *Build finished* — ${projectName}`) +
        (stepLabel ? `\n> step: ${stepLabel}` : '') +
        (detail ? `\n> ${detail}` : '');
      await notifySlack(db, text, CHANNEL);
      return Response.json({ ok: true, kind });
    }

    if (kind === 'build_finished') {
      const rev = await db.entities.Revision.get(body.id);
      if (!rev) return Response.json({ ok: false, reason: 'Revision not found' });
      const text =
        `:white_check_mark: *Build finished* — ${rev.project_name || 'Project'} v${rev.version_code}\n` +
        `> sha256 \`${rev.sha256 || 'n/a'}\` · ${rev.size_kb || '?'} KB · ${rev.bundle_type || 'bundle'}` +
        (rev.notes ? `\n> ${rev.notes}` : '');
      await notifySlack(db, text, CHANNEL);
      return Response.json({ ok: true, kind });
    }

    if (kind === 'release') {
      const rel = await db.entities.Release.get(body.id);
      if (!rel) return Response.json({ ok: false, reason: 'Release not found' });
      // "Live" means the release reached the production track (or production status).
      const live = rel.track === 'production' || rel.status === 'production';
      const headline = live
        ? ':large_green_circle: *Release is live*'
        : ':rocket: *Release ready for testing*';
      const text =
        `${headline} — ${rel.project_name || 'Project'} ${rel.version}\n` +
        `> track: ${rel.track || 'internal'} · status: ${rel.status || 'staging'} · rollout ${live ? 100 : rel.rollout_percent ?? 0}%\n` +
        `> sha256 \`${rel.sha256 || 'n/a'}\`` +
        (rel.notes ? `\n> ${rel.notes}` : '');
      await notifySlack(db, text, CHANNEL);
      return Response.json({ ok: true, kind });
    }

    if (kind === 'doctor_attention') {
      const projectId = body.project_id;
      if (!projectId) return Response.json({ ok: false, reason: 'Missing project_id' });

      // Dedupe: a doctor run creates several error issues at once — alert once.
      const markerKey = `doctor_alert_${projectId}`;
      const marker = (await db.entities.AppConfig.filter({ key: markerKey }, { limit: 1 })).items?.[0];
      if (marker && Date.now() - new Date(marker.value).getTime() < DOCTOR_DEDUPE_MS) {
        return Response.json({ ok: true, skipped: true });
      }
      await db.entities.AppConfig.upsert([{ key: markerKey, value: new Date().toISOString() }], { key: 'key' });

      const errs = (await db.entities.Issue.filter({ project_id: projectId, severity: 'error', resolved: false }, { limit: 20 })).items;
      if (!errs.length) return Response.json({ ok: true, skipped: true });
      let projectName = 'Project';
      try { projectName = (await db.entities.Project.get(projectId)).name || projectName; } catch (_e) { /* keep default */ }
      const lines = errs.map((i) => `> :red_circle: ${i.message}${i.fixable ? ' _(auto-fixable)_' : ''}`).join('\n');
      const text =
        `:warning: *Play Doctor needs your attention* — ${projectName} (${errs.length} error${errs.length === 1 ? '' : 's'})\n${lines}`;
      await notifySlack(db, text, CHANNEL);
      return Response.json({ ok: true, kind, errors: errs.length });
    }

    return Response.json({ ok: false, reason: 'Unknown kind' });
  } catch (err) {
    console.error('notifySlackEvent failed', err);
    return Response.json({ ok: false, error: err.message }, { status: 500 });
  }
}