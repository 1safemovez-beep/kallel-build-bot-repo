// projectForm — base44/functions/projectForm/entry.ts
//
// Creates a Google Form for a build (tester feedback) using the app-user
// Google Forms connector ("Google Forms (per user)", id below). The signed-in
// app user connects their own Google account from the wizard card; the form is
// created in THEIR account and its responder link is saved on the project.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const CONNECTOR_ID = '6acd72e29592f5b9478c4deb';
const FORMS_API = 'https://forms.googleapis.com/v1';
const TIMEOUT = 30000;

// Google's own errors are precise but cryptic. Turn the common ones into a plain
// sentence the builder can act on; the raw message still goes to the logs.
function plainFormsError(message) {
  const m = String(message || '');
  if (/Unknown name|Invalid JSON payload|Cannot find the field/i.test(m)) {
    return `Google rejected the form request: ${m}. That is a BuildBot-side form bug — the create call must send only the title, then add the description and questions in a separate update.`;
  }
  if (/PERMISSION_DENIED|insufficient permission|insufficientPermissions/i.test(m)) {
    return 'Your Google account does not have permission to create forms. Reconnect Google and approve the Forms permission.';
  }
  if (/quota|rate limit|RESOURCE_EXHAUSTED/i.test(m)) {
    return 'Google Forms is rate-limiting this account right now. Wait a minute and try again.';
  }
  if (/not been used in project|is disabled|SERVICE_DISABLED/i.test(m)) {
    return 'Google Forms API is turned off for your Google Cloud project. Enable it, wait a few minutes, then try again.';
  }
  return m || 'Google Forms could not complete the request.';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const projectId = String(body.projectId || '');
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });
    const project = await base44.entities.Project.get(projectId);
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });

    // Per-user connection: uses the signed-in app user's own Google token.
    let token = '';
    try {
      const conn = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
      token = (conn && conn.accessToken) || '';
    } catch (_e) {
      token = '';
    }

    // Status mode: the wizard card checks whether the user connected Google.
    if (body.mode === 'status') {
      return Response.json({ connected: Boolean(token), existingUrl: project.feedback_form_url || '' });
    }

    // Reuse the form already created for this build instead of stacking duplicates.
    if (project.feedback_form_url) {
      return Response.json({ connected: Boolean(token), formUrl: project.feedback_form_url, reused: true });
    }

    if (!token) {
      return Response.json({ connected: false, error: 'Connect your Google account first.' }, { status: 400 });
    }

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    // Create the form (title/documentTitle only), then add the questions.
    const createRes = await fetch(`${FORMS_API}/forms`, {
      method: 'POST',
      headers,
      // Google Forms only accepts a Form resource here — the title lives under
      // `info`. Description and questions go in the batchUpdate below.
      body: JSON.stringify({
        info: {
          title: `${project.name} — build feedback`,
          documentTitle: `${project.name} build feedback`,
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const form = await createRes.json().catch(() => ({}));
    if (!createRes.ok || !form.formId) {
      const msg = form && form.error && form.error.message ? form.error.message : `Google Forms returned ${createRes.status}`;
      const details = (form && form.error && form.error.details) || [];
      const reason = (details[0] && details[0].reason) || '';
      console.error('projectForm: create failed', form);

      // The Forms API can be off on the Google Cloud project behind the
      // connection — only the Google account owner can switch it on.
      if (reason === 'SERVICE_DISABLED' || /has not been used in project|is disabled/i.test(msg)) {
        const enableUrl =
          (details[0] && details[0].metadata && details[0].metadata.activationUrl) ||
          'https://console.cloud.google.com/apis/library/forms.googleapis.com';
        return Response.json(
          { error: 'Google Forms API is turned off for your Google Cloud project. Enable it, wait a few minutes, then try again.', code: 'api_disabled', enableUrl },
          { status: 502 }
        );
      }

      // A stale grant (consent given before the form-body scope was added) can
      // only be fixed by reconnecting — flag it so the card offers that.
      const scope = reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT';
      return Response.json(
        { error: scope ? 'Google needs your permission again to create forms. Reconnect your account.' : plainFormsError(msg), code: scope ? 'scope' : 'error' },
        { status: 502 }
      );
    }

    // Auto-fill the form with this build's own data: the project summary goes
    // into the form description so testers see the build context.
    const plan = String(project.build_plan || project.description || '').slice(0, 800);
    const description =
      `Feedback for "${project.name}" (${project.category || 'Web app'}), version v${project.version_code || 1}.0.0.\n\n` +
      `Build summary: ${plan || 'Not provided yet.'}`;

    // Kallel's questions from the wizard chat: read the conversation, have the
    // LLM extract the key questions Kallel asked and the builder's answers, and
    // push them into the form so it reflects the actual build decisions.
    let qaItems = [];
    try {
      const msgs = await base44.entities.ChatMessage.filter({ project_id: projectId }, { sort: 'created_date', limit: 120 });
      const convo = (msgs.items || [])
        .filter((m) => m && m.content)
        .map((m) => `${m.role === 'user' ? 'Builder' : 'Kallel'}: ${String(m.content).slice(0, 500)}`)
        .join('\n')
        .slice(0, 18000);
      if (convo) {
        const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt:
            `You are reviewing the conversation between Kallel (the build agent of app "${project.name}") and the builder. ` +
            `Extract the most important questions KALLEL asked about the app and the BUILDER'S answers. ` +
            `Return up to 5 pairs, each a short standalone form question plus the answer the builder gave. ` +
            `Only include pairs where the builder actually answered. If there are none, return an empty list.\n\n` +
            `CONVERSATION:\n${convo}`,
          response_json_schema: {
            type: 'object',
            properties: {
              pairs: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { question: { type: 'string' }, answer: { type: 'string' } },
                  required: ['question', 'answer'],
                },
              },
            },
            required: ['pairs'],
          },
        });
        const pairs = (llm && llm.pairs) || [];
        qaItems = pairs.slice(0, 5).map((p) => ({
          title:
            `Kallel asked: ${String(p.question).slice(0, 280)}\n` +
            `Your answer was: ${String(p.answer).slice(0, 280)}`,
          questionItem: { question: { textQuestion: {} } },
        }));
      }
    } catch (qaErr) {
      console.error('projectForm: chat Q&A extraction failed', qaErr && qaErr.message);
      // The standard feedback form still gets created without the chat items.
    }

    const items = [
      {
        title: 'Overall, how is the build so far?',
        // Google expects integer bounds plus `lowLabel`/`highLabel` strings —
        // nested objects here are rejected as "Starting an object on a scalar field".
        questionItem: { question: { required: true, scaleQuestion: { low: 1, high: 5, lowLabel: 'Needs work', highLabel: 'Loves it' } } },
      },
      { title: 'What worked well?', questionItem: { question: { textQuestion: {} } } },
      { title: 'What should we fix or add next?', questionItem: { question: { textQuestion: {} } } },
      { title: 'Anything else BuildBot should know?', questionItem: { question: { textQuestion: {} } } },
      ...qaItems,
    ];
    const fullDescription = qaItems.length
      ? `${description}\n\nKallel reviewed your build chat and added its key questions with your answers.`
      : description;
    const updRes = await fetch(`${FORMS_API}/forms/${form.formId}:batchUpdate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        requests: [
          { updateFormInfo: { info: { description: fullDescription }, updateMask: 'description' } },
          ...items.map((item, index) => ({ createItem: { item, location: { index } } })),
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    // The form exists from here on: a failed update still keeps the link, and the
    // plain reason comes back so the card can say what went wrong.
    let warning = '';
    if (!updRes.ok) {
      const upd = await updRes.json().catch(() => ({}));
      console.error('projectForm: add questions failed', upd);
      warning = `The form was created, but its description and questions could not be added: ${plainFormsError(upd && upd.error && upd.error.message)} Open the form link to add them by hand.`;
    }

    const formUrl = form.responderUri || `https://docs.google.com/forms/d/${form.formId}/viewform`;
    await base44.entities.Project.update(projectId, { feedback_form_url: formUrl });
    return Response.json({ connected: true, formUrl, formId: form.formId, qaCount: qaItems.length, warning });
  } catch (err) {
    console.error('projectForm: unhandled error', err);
    return Response.json({ error: (err && err.message) || 'Google Forms failed' }, { status: 500 });
  }
}