import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Creates a new project from a template's saved settings and applies the
// template's agent personality to the global bot profile (AppConfig), which
// regular users cannot write directly, so those writes use the service role.
async function upsertAppConfig(service, key, value) {
  const existing = await service.entities.AppConfig.filter({ key }, { limit: 1 });
  if (existing.items[0]) await service.entities.AppConfig.update(existing.items[0].id, { value });
  else await service.entities.AppConfig.create({ key, value });
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const templateId = body.templateId;
    if (!templateId) return Response.json({ error: 'Missing templateId' }, { status: 400 });

    const tpl = await base44.entities.Template.get(templateId);
    if (!tpl) return Response.json({ error: 'Template not found' }, { status: 404 });

    const project = await base44.entities.Project.create({
      name: (body.projectName || '').trim() || tpl.name,
      description: tpl.description || '',
      category: tpl.category || 'Web app',
      status: 'idea',
      vibe: typeof tpl.vibe === 'number' ? tpl.vibe : 50,
      palette: tpl.palette || '',
      version_code: 1,
      revision_count: 0,
      doctor_score: 0,
    });

    if (tpl.bot_name || tpl.bot_personality) {
      const service = base44.asServiceRole;
      if (tpl.bot_name) await upsertAppConfig(service, 'bot_name', tpl.bot_name);
      if (tpl.bot_personality) await upsertAppConfig(service, 'bot_personality', tpl.bot_personality);
    }

    return Response.json({ projectId: project.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}