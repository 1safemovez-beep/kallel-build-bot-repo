// botFillChecklist — Kallel fills the Play Store checklist for the builder.
//
// Reads the project and its build chat, asks the LLM to draft the answer for
// every checklist item it can honestly derive, saves those as done checklist
// items, and reports which items still need a human. Never invents URLs,
// policies or tester counts.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const ITEMS = [
  { key: 'privacy_policy', label: 'Privacy policy URL', hint: 'A public https:// URL to the app privacy policy.' },
  { key: 'data_safety', label: 'Data safety form completed', hint: 'What data the app collects and how it is handled.' },
  { key: 'content_rating', label: 'Content rating questionnaire (IARC)', hint: 'The IARC rating answers for the app content.' },
  { key: 'store_listing', label: 'Store listing ready', hint: 'App name (max 30 chars), short description (max 80 chars) for the Play listing.' },
  { key: 'target_audience', label: 'Target audience declared', hint: 'Who the app is for; whether it appeals to children.' },
  { key: 'closed_test', label: 'Closed test: 12 testers for 14 days', hint: 'Real testers using the build for 14 days before production access.' },
];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const projectId = String(body.projectId || '');
    if (!projectId) return Response.json({ error: 'projectId is required' }, { status: 400 });
    // dryRun: draft only — nothing is saved; the builder reviews and approves first.
    const dryRun = !!body.dryRun;
    const project = await base44.entities.Project.get(projectId);
    if (!project) return Response.json({ error: 'Project not found' }, { status: 404 });

    const [existing, msgs] = await Promise.all([
      base44.entities.PlayChecklistItem.filter({ project_id: projectId }, { limit: 50 }),
      base44.entities.ChatMessage.filter({ project_id: projectId }, { sort: '-created_date', limit: 60 }),
    ]);
    const byKey = {};
    for (const it of existing.items || []) byKey[it.item_key] = it;

    const remaining = ITEMS.filter((i) => {
      const e = byKey[i.key];
      return !(e && e.done && (i.key !== 'privacy_policy' || e.value));
    });
    if (!remaining.length) {
      return Response.json({ filled: [], needsHuman: [], alreadyDone: true });
    }

    const projectContext = JSON.stringify({
      name: project.name,
      description: project.description || '',
      category: project.category || '',
      build_plan: String(project.build_plan || '').slice(0, 1500),
      release_notes: String(project.release_notes || '').slice(0, 500),
      status: project.status || '',
    }).slice(0, 3000);

    const convo = (msgs.items || [])
      .slice()
      .reverse()
      .filter((m) => m && m.content)
      .map((m) => `${m.role === 'user' ? 'Builder' : 'Kallel'}: ${String(m.content).slice(0, 500)}`)
      .join('\n')
      .slice(0, 16000);

    const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt:
        `You are Kallel, the build agent for the app "${project.name}". The builder asked you to fill in their ` +
        `Google Play Store checklist automatically. Use ONLY facts from the build context and conversation below — ` +
        `never invent URLs, policies, or tester counts.\n\n` +
        `For each checklist item, draft the exact answer/value the builder would enter, and set confident=true. ` +
        `If the context does not honestly support an answer, set confident=false and give one short sentence on why ` +
        `a human must do it and what they need to provide.\n\n` +
        `Hard rules:\n` +
        `- privacy_policy: confident ONLY if a real https:// privacy policy URL for this app appears in the context.\n` +
        `- closed_test: requires REAL people testing for 14 days — never confident; explain what is needed.\n` +
        `- store_listing: answer as "Name: <max 30 chars> | Short description: <max 80 chars>" from the build context.\n\n` +
        `Checklist items:\n${remaining.map((i) => `- ${i.key}: ${i.label} (${i.hint})`).join('\n')}\n\n` +
        `PROJECT CONTEXT: ${projectContext}\n\nCONVERSATION (oldest first):\n${convo || '(no conversation yet)'}`,
      response_json_schema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                answer: { type: 'string' },
                confident: { type: 'boolean' },
              },
              required: ['key', 'answer', 'confident'],
            },
          },
        },
        required: ['items'],
      },
    });

    const filled = [];
    const needsHuman = [];
    for (const draft of (llm && llm.items) || []) {
      const item = ITEMS.find((i) => i.key === draft.key);
      if (!item) continue;
      const answer = String(draft.answer || '').trim();
      if (draft.confident && answer) {
        if (item.key === 'privacy_policy' && !/^https?:\/\//.test(answer)) {
          needsHuman.push({ key: item.key, label: item.label, reason: 'Needs a real privacy policy URL.' });
          continue;
        }
        const value = answer.slice(0, 400);
        let id = null;
        if (!dryRun) {
          const current = byKey[item.key];
          if (current && current.id) {
            await base44.entities.PlayChecklistItem.update(current.id, { done: true, value });
            id = current.id;
          } else {
            const created = await base44.entities.PlayChecklistItem.create({
              project_id: projectId, item_key: item.key, done: true, value,
            });
            id = created.id;
          }
        }
        filled.push({ key: item.key, label: item.label, value, id });
      } else {
        needsHuman.push({
          key: item.key,
          label: item.label,
          reason: answer ? String(answer).slice(0, 160) : 'Needs your input.',
        });
      }
    }

    return Response.json({ filled, needsHuman });
  } catch (err) {
    console.error('botFillChecklist: unhandled error', err);
    return Response.json({ error: (err && err.message) || 'Checklist fill failed' }, { status: 500 });
  }
}