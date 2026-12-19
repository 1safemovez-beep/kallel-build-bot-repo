// generatePrivacyPolicy — Kallel writes the app's privacy policy and hosts it
// as a public page, so a build without a website still gets a real https://
// URL for the Play Store checklist. The URL is returned so the checklist card
// can save it as the privacy_policy value.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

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

    const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt:
        `You are Kallel, the build agent for the app "${project.name}". Write the privacy policy ` +
        `this app will publish for its Google Play Store listing. Base it ONLY on the app facts below — ` +
        `do not invent third-party services, analytics tools, advertisers or contact addresses.\n` +
        `If the facts do not describe data collection, write an honest policy for an app that does not ` +
        `collect personal data, and still cover the sections Google Play expects: what data is (and is ` +
        `not) collected, local storage, children's data, permissions used, changes to the policy, and ` +
        `how to contact the developer. Keep every section short, plain and factual.\n\n` +
        `APP FACTS: name="${project.name}", category="${project.category || ''}", ` +
        `description="${String(project.description || '').slice(0, 800)}", ` +
        `build_plan="${String(project.build_plan || '').slice(0, 1500)}"`,
      response_json_schema: {
        type: 'object',
        properties: {
          intro: { type: 'string', description: 'One short opening paragraph for the policy.' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                text: { type: 'string' },
              },
              required: ['heading', 'text'],
            },
          },
        },
        required: ['intro', 'sections'],
      },
    });

    // The LLM sometimes answers in markdown — strip hash marks from headings
    // and drop a "contact" section the template adds itself.
    const clean = (s) => String(s || '').replace(/^#+\s*/gm, '').trim();
    const sectionsHtml = ((llm && llm.sections) || [])
      .filter((s) => !/^contact\b/i.test(clean(s.heading)))
      .map(
        (s) =>
          `<h2>${esc(clean(s.heading))}</h2>\n<p>${esc(clean(s.text))}</p>`
      )
      .join('\n');

    const app = esc(project.name);
    const contact = esc(user.email || '');
    const updated = esc(new Date().toISOString().slice(0, 10));

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Privacy Policy — ${app}</title>
<style>
  body { margin: 0; background: #f6f5fb; color: #15132b; font-family: Arial, Helvetica, sans-serif; line-height: 1.6; }
  main { max-width: 720px; margin: 0 auto; padding: 40px 20px 64px; }
  header { margin-bottom: 8px; }
  h1 { font-size: 28px; margin: 0 0 4px; }
  .meta { color: #615d7a; font-size: 14px; margin: 0 0 24px; }
  h2 { font-size: 18px; margin: 28px 0 8px; }
  p { margin: 0 0 12px; font-size: 15px; }
  .card { background: #ffffff; border: 1px solid #dcd9ea; border-radius: 16px; padding: 32px; }
</style>
</head>
<body>
<main>
  <div class="card">
    <header><h1>Privacy Policy — ${app}</h1></header>
    <p class="meta">Last updated: ${updated}</p>
    <p>${esc(clean(llm && llm.intro))}</p>
    ${sectionsHtml}
    <h2>Contact</h2>
    <p>Questions about this policy? Contact the developer at ${contact}</p>
  </div>
</main>
</body>
</html>`;

    const file = new File([html], `privacy-policy-${projectId}.html`, { type: 'text/html' });
    const { file_url } = await base44.asServiceRole.integrations.Core.UploadPublicFile({ file });
    return Response.json({ url: file_url });
  } catch (err) {
    console.error('generatePrivacyPolicy failed', err);
    return Response.json({ error: (err && err.message) || 'Could not generate the privacy policy.' }, { status: 500 });
  }
}