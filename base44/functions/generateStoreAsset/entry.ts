import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Kallel creates Play Store listing art for a project on demand.
// Input: { projectId, kind } where kind is feature_graphic | icon | screenshot.
// Output: { url } — the caller stores it on the project's StoreAsset record.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const kind = body.kind;
    if (!['feature_graphic', 'icon', 'screenshot'].includes(kind)) {
      return Response.json({ error: 'Invalid asset kind' }, { status: 400 });
    }
    const projectId = String(body.projectId || '');
    if (!projectId) return Response.json({ error: 'Missing projectId' }, { status: 400 });

    const project = await base44.entities.Project.get(projectId);
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });

    const palette = (project.palette || '').split(',').filter(Boolean).slice(0, 5).join(', ');
    const idea = project.build_plan || project.description || project.name;
    const briefs = {
      feature_graphic: 'a wide 1024x500 Google Play feature graphic banner (very wide horizontal format)',
      icon: 'a square 512x512 Google Play app icon, full-bleed rounded tile, bold simple shapes, no text',
      screenshot: 'a clean phone-screen app interface in 9:16 portrait, realistic UI mockup for a store listing',
    };
    // Optional controls from the feature-graphic tool: a headline to render
    // and a named style preset. Absent = the classic Kallel look.
    const style = ['bold', 'gradient', 'scene', 'geometric'].includes(body.style) ? body.style : null;
    const text = String(body.text || '').trim().slice(0, 60);
    const styleLines = {
      bold: 'Style: bold flat vector illustration, strong simple shapes, crisp edges.',
      gradient: 'Style: smooth color gradient background with soft glowing translucent shapes.',
      scene: 'Style: playful illustrated scene with a friendly character, flat vector.',
      geometric: 'Style: clean minimal geometric composition, generous negative space, crisp shapes.',
    };
    const styleLine = style && styleLines[style]
      ? styleLines[style]
      : 'Style: modern flat vector illustration, crisp edges, professional app-store quality, generous margins, no watermark, no extra brands.';
    const textLine = text && kind === 'feature_graphic'
      ? `Render the headline text "${text}" in large bold typography, spelled exactly "${text}".`
      : '';
    const prompt = [
      `Design ${briefs[kind]} for the app "${project.name}".`,
      `What the app does: ${idea}.`,
      textLine,
      styleLine,
      palette ? `Use this color palette: ${palette}.` : 'Use a confident, modern palette.',
      'High contrast so it reads clearly even at small sizes.',
    ].filter(Boolean).join(' ');

    const img = await base44.asServiceRole.integrations.Core.GenerateImage({ prompt });
    if (!img || !img.url) return Response.json({ error: 'Image generation failed' }, { status: 502 });
    return Response.json({ url: img.url });
  } catch (e) {
    return Response.json({ error: e.message || 'Generation failed' }, { status: 500 });
  }
}