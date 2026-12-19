// Shared lookup helpers for picking an app version: app names come from the
// builder's projects and its releases, versions from releases plus the
// project's current versionCode.
export function appNames(projects = [], releases = []) {
  return [...new Set([...projects.map((p) => p.name), ...releases.map((r) => r.project_name)].filter(Boolean))];
}

export function versionsFor(app, projects = [], releases = []) {
  const name = (app || "").trim();
  const project = projects.find((p) => p.name === name);
  const current = project ? `v${project.version_code || 1}.0.0` : "";
  return [
    ...new Set([
      ...releases.filter((r) => r.project_name === name).map((r) => r.version),
      current,
    ].filter(Boolean)),
  ];
}

export function versionCodeFor(app, version, projects = [], releases = []) {
  const name = (app || "").trim();
  const v = (version || "").trim();
  const match = releases.find((r) => r.project_name === name && r.version === v);
  if (match) return match.version_code || 0;
  const project = projects.find((p) => p.name === name);
  if (project && `v${project.version_code || 1}.0.0` === v) return project.version_code || 1;
  return 0;
}