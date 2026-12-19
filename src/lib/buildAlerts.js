import { base44 } from "@/api/base44Client";
import { WIZARD_STEPS } from "@/lib/steps";

// Slack alerts for build outcomes. These used to come from Base44 workflows
// (entity triggers on Revision / Release / Issue); the app now posts them
// itself, since workflows are paused. Every alert is best-effort: a failed
// post is swallowed so it can never break a build.

const stepLabel = (step) => (WIZARD_STEPS.find((s) => s.key === step) || {}).label || "Build";

const post = (payload) => base44.functions.invoke("notifySlackEvent", payload).catch(() => {});

export function notifyBuildFinished({ projectName, step, detail }) {
  return post({ kind: "build_result", result: "finished", project_name: projectName, step_label: stepLabel(step), detail });
}

export function notifyBuildFailed({ projectName, step, detail }) {
  return post({ kind: "build_result", result: "failed", project_name: projectName, step_label: stepLabel(step), detail });
}

export function notifyReleaseEvent(releaseId) {
  return releaseId ? post({ kind: "release", id: releaseId }) : Promise.resolve();
}

export function notifyDoctorAttention(projectId) {
  return projectId ? post({ kind: "doctor_attention", project_id: projectId }) : Promise.resolve();
}