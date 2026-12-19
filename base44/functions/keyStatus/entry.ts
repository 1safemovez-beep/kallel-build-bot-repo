import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';
import { parseServiceAccountKey } from '../../shared/serviceAccount.ts';

// Reports which required service keys/secrets are configured. Returns booleans
// only — never the secret values themselves.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // A key only counts when it actually parses as a service account JSON —
    // a saved placeholder or a truncated paste is reported as not ready, with
    // the reason, so the fix is obvious.
    const play = parseServiceAccountKey(secrets.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'));
    const slack = (secrets.get('SLACK_WEBHOOK_URL') || '').trim();
    return Response.json({
      playServiceAccount: !!play.key,
      playServiceAccountPresent: play.present,
      playServiceAccountError: play.key ? null : play.error,
      slackWebhook: slack.length > 0,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}