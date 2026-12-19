// submitTesterFeedback — public endpoint behind the tester feedback portal.
//
// Testers usually have no app account, so this endpoint is deliberately open:
// it accepts one bounded submission (message, kind, severity, project, email,
// screenshot) and stores it as a Feedback record for the builder's dashboard
// review. A `projects` action returns only project names for the portal's
// dropdown — nothing else is exposed.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { notifySlack } from '../../shared/slack.ts';

const KINDS = ['bug', 'idea', 'feedback'];
const SEVERITIES = ['low', 'medium', 'high', 'critical'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    // Public lookup: only project names + ids, for the portal dropdown.
    if (body.action === 'projects') {
      const res = await base44.asServiceRole.entities.Project.list({ sort: '-created_date', limit: 100 });
      return Response.json({
        projects: (res.items || []).map((p) => ({ id: p.id, name: p.name })),
      });
    }

    const message = String(body.message || '').trim();
    if (message.length < 5 || message.length > 4000) {
      return Response.json({ error: 'Please describe it in 5 to 4000 characters.' }, { status: 400 });
    }
    const kind = KINDS.includes(body.kind) ? body.kind : 'feedback';
    const severity = kind === 'bug' && SEVERITIES.includes(body.severity) ? body.severity : null;
    const project_name = String(body.projectName || '').trim().slice(0, 120);
    if (!project_name) {
      return Response.json({ error: 'Choose or type the project you tested.' }, { status: 400 });
    }
    const email = String(body.email || '').trim().slice(0, 160);
    const page = 'tester portal';
    const screenshot_url =
      typeof body.screenshotUrl === 'string' && body.screenshotUrl.startsWith('https://')
        ? body.screenshotUrl.slice(0, 500)
        : null;

    const created = await base44.asServiceRole.entities.Feedback.create({
      message, kind, severity, project_name, email, page, screenshot_url, status: 'open',
    });

    // Notify-me: unless the builder turned it off (AppConfig key
    // 'notify_tester_reports' = 'off'), ping the team's Slack about the
    // new report. Best-effort — a notify failure never fails the submission.
    try {
      const setting = (await base44.asServiceRole.entities.AppConfig.filter({ key: 'notify_tester_reports' }, { limit: 1 })).items?.[0];
      if (!setting || setting.value !== 'off') {
        const icon = kind === 'bug' ? ':bug:' : kind === 'idea' ? ':bulb:' : ':speech_balloon:';
        const sev = severity ? ` · severity: ${severity}` : '';
        await notifySlack(
          base44.asServiceRole,
          `${icon} *New tester report* — ${kind}${sev}\n` +
          `> project: ${project_name}${email ? ` · from: ${email}` : ''}\n` +
          `> ${message.slice(0, 300)}`,
        );
      }
    } catch (notifyErr) {
      console.error('tester report notify failed', notifyErr);
    }
    return Response.json({ ok: true, id: created.id });
  } catch (err) {
    console.error('submitTesterFeedback failed', err);
    return Response.json({ error: 'Could not submit your report. Please try again.' }, { status: 500 });
  }
}