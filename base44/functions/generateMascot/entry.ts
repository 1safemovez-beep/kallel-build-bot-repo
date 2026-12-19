import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Admin-only: generate a BuildBot mascot look from a short description.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const prompt = String(body.prompt || '').trim().slice(0, 600);
    if (!prompt) return Response.json({ error: 'Describe the mascot look first.' }, { status: 400 });

    const res = await base44.asServiceRole.integrations.Core.GenerateImage({
      prompt:
        'App mascot avatar for a robot named BuildBot, single character, centered, clean flat vector style, soft solid light lavender background, circular friendly face, high detail: ' +
        prompt,
    });
    const url = res && res.url;
    if (!url) return Response.json({ error: 'Image generation failed. Try again.' }, { status: 502 });
    return Response.json({ url });
  } catch (error) {
    console.error('generateMascot failed', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}