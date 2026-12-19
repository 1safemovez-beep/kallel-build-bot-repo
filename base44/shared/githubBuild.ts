// Starts a new build pipeline for a project when its GitHub repo gets a push.
// A push records a verified source revision, bumps the version and reopens the
// wizard at Describe, so the project rebuilds from the code that was pushed.
import { notifySlack } from './slack.ts';

const AUTO_KEY = 'github_auto_build';

// On unless the builder turned it off.
export async function autoBuildEnabled(base44) {
  try {
    const res = await base44.asServiceRole.entities.AppConfig.filter({ key: AUTO_KEY }, { limit: 1 });
    const rec = (res.items || [])[0];
    return !rec || rec.value !== 'off';
  } catch (e) {
    console.error('autoBuildEnabled failed:', e.message);
    return true;
  }
}

export async function setAutoBuild(base44, on) {
  const value = on ? 'on' : 'off';
  const res = await base44.asServiceRole.entities.AppConfig.filter({ key: AUTO_KEY }, { limit: 1 });
  const rec = (res.items || [])[0];
  if (rec) await base44.asServiceRole.entities.AppConfig.update(rec.id, { value });
  else await base44.asServiceRole.entities.AppConfig.create({ key: AUTO_KEY, value });
  return on;
}

export async function startBuildFromPush(base44, project, commit, repo) {
  const vc = project.version_code || 1;
  const shortSha = (commit.sha || '').slice(0, 7);
  const message = commit.message || 'new commits';

  const rev = await base44.asServiceRole.entities.Revision.create({
    project_id: project.id,
    project_name: project.name,
    version_code: vc,
    sha256: commit.sha || '',
    size_kb: 0,
    status: 'verified',
    bundle_type: 'source',
    notes: `GitHub push ${shortSha} — ${message}`,
  });

  await base44.asServiceRole.entities.Project.update(project.id, {
    version_code: vc + 1,
    revision_count: (project.revision_count || 0) + 1,
    status: 'idea',
    wizard_step: 'describe',
  });

  // Push-detected builds used to alert through the paused workflows; the app
  // now posts the notice itself. Best-effort — never blocks the build restart.
  await notifySlack(
    base44.asServiceRole,
    `:arrow_down: *New code pushed* — ${project.name}\n` +
      `> ${repo} · ${shortSha} · "${String(message).slice(0, 140)}"\n` +
      `> Build restarted at Describe.`,
  );

  await base44.asServiceRole.entities.ChatMessage.create({
    project_id: project.id,
    role: 'agent',
    step: 'describe',
    content: `New push to ${repo}: "${message}" (${shortSha}). I recorded it as a source revision and restarted the build at Describe — let's turn this code into the next release.`,
  });

  return { revision_id: rev.id, version_code: vc, build_plan: project.build_plan || '' };
}