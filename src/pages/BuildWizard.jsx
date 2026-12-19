import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { STEP_TO_STATUS, STATUS_TO_STEP, STEP_ACTIONS, WIZARD_STEPS, ORCHESTRATOR_STEPS, randSha256 } from "@/lib/steps";
import StatusBadge from "@/components/StatusBadge";
import WizardSteps from "@/components/WizardSteps";
import ChatPanel from "@/components/ChatPanel";
import AppPreview from "@/components/AppPreview";
import ColorScaleCard from "@/components/ColorScaleCard";
import VibeDial from "@/components/VibeDial";
import DoctorRail from "@/components/DoctorRail";
import ArtifactsPanel from "@/components/ArtifactsPanel";
import ReleaseGateDialog from "@/components/ReleaseGateDialog";
import ReleaseCopyCard from "@/components/ReleaseCopyCard";
import KeyPromptCard from "@/components/KeyPromptCard";
import GoogleFormsCard from "@/components/GoogleFormsCard";
import PushStateCard from "@/components/PushStateCard";
import PlayPublishCard from "@/components/PlayPublishCard";
import PlayChecklistCard, { MANUAL_ITEMS as CHECKLIST_KEYS } from "@/components/PlayChecklistCard";
import PlayAnswersForm from "@/components/PlayAnswersForm";
import AlwaysDownloadCard from "@/components/AlwaysDownloadCard";
import StoreAssetsCard from "@/components/StoreAssetsCard";
import FeatureGraphicTool from "@/components/FeatureGraphicTool";
import SigningModeCard from "@/components/SigningModeCard";
import KeystorePasswordCard from "@/components/KeystorePasswordCard";
import SigningFingerprintsCard from "@/components/SigningFingerprintsCard";
import KeystorePasswordPrompt from "@/components/KeystorePasswordPrompt";
import GoogleSetupCard from "@/components/GoogleSetupCard";
import PlayPrereqGate from "@/components/PlayPrereqGate";
import BotStatusBar from "@/components/BotStatusBar";
import { loadPlayPrereqs, missingForStep } from "@/lib/playPrereqs";
import DeleteProjectDialog from "@/components/DeleteProjectDialog";
import PreviewDecisionCard from "@/components/PreviewDecisionCard";
import ReleaseReadinessDashboard from "@/components/ReleaseReadinessDashboard";
import { missingKeyLabels } from "@/lib/keyStatus";
import { notifyBuildFinished, notifyBuildFailed, notifyReleaseEvent, notifyDoctorAttention } from "@/lib/buildAlerts";
import { useToast } from "@/components/ui/use-toast";

// The Play Store checklist must be fully complete before a release can be
// promoted. Returns the labels of the requirements still open (empty = ready).
const checklistRemainingItems = (items) => {
  // A privacy policy only counts once its URL is actually stored — a bare
  // checkmark with no link keeps the requirement open (the release gate
  // requires the URL too, so both views must agree).
  const done = new Set(
    (items || [])
      .filter((i) => i.done && (i.item_key !== "privacy_policy" || i.value))
      .map((i) => i.item_key)
  );
  return CHECKLIST_KEYS.filter((k) => !done.has(k.key)).map((k) => k.label);
};

export default function BuildWizard() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState([]);
  const [issues, setIssues] = useState([]);
  const [vibe, setVibe] = useState(50);
  const [step, setStep] = useState("describe");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [releaseNotes, setReleaseNotes] = useState("");
  const [artifacts, setArtifacts] = useState({ files: [], aabInfo: "", signing: "", container: "", twa: "" });
  const [gateOpen, setGateOpen] = useState(false);
  const [gatePreview, setGatePreview] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pushState, setPushState] = useState(null);
  const [pushing, setPushing] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [checklistReady, setChecklistReady] = useState(null);
  const [checklistRemaining, setChecklistRemaining] = useState([]);
  const [checklistTick, setChecklistTick] = useState(0);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwError, setPwError] = useState("");
  const [signingKey, setSigningKey] = useState(false);
  const [prereqs, setPrereqs] = useState(null);
  const [prereqBusy, setPrereqBusy] = useState(false);
  const { toast } = useToast();

  // Ordered Play prerequisites (key → API → signing → bundle). Re-checked when
  // the step changes or the keystore gets locked.
  const refreshPrereqs = useCallback(async () => {
    setPrereqBusy(true);
    const data = await loadPlayPrereqs(projectId);
    setPrereqs(data);
    setPrereqBusy(false);
  }, [projectId]);

  useEffect(() => {
    refreshPrereqs();
  }, [refreshPrereqs, step, project ? project.keystore_sha256 : ""]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const p = await base44.entities.Project.get(projectId);
        if (!alive) return;
        setProject(p);
        setVibe(typeof p.vibe === "number" ? p.vibe : 50);
        // A pipeline link can jump straight to a step (e.g. the Sign step).
        const requested = new URLSearchParams(window.location.search).get("step");
        setStep(
          WIZARD_STEPS.some((s) => s.key === requested)
            ? requested
            : WIZARD_STEPS.some((s) => s.key === p.wizard_step)
            ? p.wizard_step
            : STATUS_TO_STEP[p.status] || "describe"
        );
        const [msgs, iss, rels, cl] = await Promise.all([
          base44.entities.ChatMessage.filter({ project_id: projectId }, { sort: "created_date", limit: 200 }),
          base44.entities.Issue.filter({ project_id: projectId }, { limit: 50 }),
          base44.entities.Release.filter({ project_id: projectId }, { sort: "-created_date", limit: 1 }),
          base44.entities.PlayChecklistItem.filter({ project_id: projectId }, { limit: 50 }),
        ]);
        if (!alive) return;
        setMessages(msgs.items);
        setIssues(iss.items.filter((i) => !i.resolved));
        const remaining = checklistRemainingItems(cl.items);
        setChecklistRemaining(remaining);
        setChecklistReady(remaining.length === 0);
        const rel = rels.items[0];
        if (rel) {
          setReleaseNotes(rel.notes || p.release_notes || "");
          if (rel.github_url) setPushState({ pushed: true, url: rel.github_url, repo: rel.github_repo, files: [] });
        }
      } catch (_e) {
        if (alive) setNotFound(true);
      }
    })();
    return () => { alive = false; };
  }, [projectId]);

  const handleStepData = useCallback(async (data, actingStep) => {
    // Project adjustments the agent applied (rename / re-describe) persist immediately.
    if (data.projectUpdates && (data.projectUpdates.name || data.projectUpdates.description)) {
      await base44.entities.Project.update(projectId, data.projectUpdates);
      setProject((p) => ({ ...p, ...data.projectUpdates }));
    }
    if (actingStep === "describe" && data.summary) {
      await base44.entities.Project.update(projectId, { build_plan: data.summary });
      setProject((p) => ({ ...p, build_plan: data.summary }));
    }
    if (actingStep === "doctor") {
      await base44.entities.Issue.deleteMany({ project_id: projectId });
      if (Array.isArray(data.issues) && data.issues.length) {
        await base44.entities.Issue.bulkCreate(
          data.issues.map((i) => ({
            project_id: projectId,
            severity: i.severity,
            message: i.message,
            fixable: !!i.fixable,
            resolved: false,
          }))
        );
      }
      const iss = await base44.entities.Issue.filter({ project_id: projectId }, { limit: 50 });
      setIssues(iss.items.filter((i) => !i.resolved));
      await base44.entities.Project.update(projectId, { doctor_score: typeof data.doctorScore === "number" ? data.doctorScore : 0 });
      setProject((p) => ({ ...p, doctor_score: data.doctorScore ?? 0 }));
      notifyDoctorAttention(projectId);
      if ((data.doctorScore || 0) >= 80 && !(data.issues || []).some((i) => i.severity === "error")) {
        confetti({ particleCount: 180, spread: 80, origin: { y: 0.6 }, colors: ["#5B4BFF", "#1FBF8F", "#1B1838"] });
      }
    }
    if (actingStep === "tune" && Array.isArray(data.palette) && data.palette.length) {
      const palette = data.palette.join(",");
      const build_plan = data.summary || project.build_plan || "";
      await base44.entities.Project.update(projectId, { palette, build_plan });
      setProject((p) => ({ ...p, palette, build_plan }));
    }
    if (actingStep === "design") {
      const palette = Array.isArray(data.palette) ? data.palette.join(",") : "";
      await base44.entities.Project.update(projectId, { palette, build_plan: data.summary || "" });
      setProject((p) => ({ ...p, palette, build_plan: data.summary || "" }));
    }
    if (actingStep === "vault") {
      const vc = project.version_code || 1;
      await base44.entities.Revision.create({
        project_id: projectId,
        project_name: project.name,
        version_code: vc,
        sha256: randSha256(),
        size_kb: 180 + Math.floor(Math.random() * 400),
        status: "verified",
        bundle_type: "bundle",
        notes: data.summary || "Auto snapshot",
      });
      const next = { revision_count: (project.revision_count || 0) + 1, version_code: vc + 1 };
      await base44.entities.Project.update(projectId, next);
      setProject((p) => ({ ...p, ...next }));
      notifyBuildFinished({
        projectName: project.name,
        step: "vault",
        detail: `Snapshot v${vc}.0.0 saved to the vault — revision ${next.revision_count}.`,
      });
    }
    if (actingStep === "promote") {
      const notes = data.reply || data.summary || "Release ready.";
      setReleaseNotes(notes);
      await base44.entities.Project.update(projectId, { release_notes: notes });
    }
    if (actingStep === "bubblewrap" || actingStep === "cert" || actingStep === "twa" || actingStep === "container" || actingStep === "source") {
      setArtifacts((a) => ({
        files: data.files || a.files,
        aabInfo: data.aabInfo || a.aabInfo,
        signing: data.signing || a.signing,
        container: data.container || a.container,
        twa: data.twa || a.twa,
        downloads: { ...(a.downloads || {}), ...(data.downloads || {}) },
      }));
    }
  }, [projectId, project]);

  // Persist the exact wizard step so a build resumes where it left off.
  const goStep = useCallback(async (next) => {
    setStep(next);
    const status = STEP_TO_STATUS[next] || (project && project.status) || "idea";
    await base44.entities.Project.update(projectId, { wizard_step: next, status });
    setProject((p) => ({ ...p, wizard_step: next, status }));
  }, [projectId, project]);

  // Re-check checklist readiness whenever a checklist item is toggled or the
  // wizard enters the promote step.
  const checkChecklist = useCallback(async () => {
    try {
      const cl = await base44.entities.PlayChecklistItem.filter({ project_id: projectId }, { limit: 50 });
      const remaining = checklistRemainingItems(cl.items);
      setChecklistRemaining(remaining);
      setChecklistReady(remaining.length === 0);
    } catch (_e) {
      setChecklistReady(false);
      setChecklistRemaining(CHECKLIST_KEYS.map((k) => k.label));
    }
  }, [projectId]);

  // Both checklist cards share one refresh: either one changing re-checks the
  // release gate and reloads the other.
  const onChecklistChanged = useCallback(() => {
    checkChecklist();
    setChecklistTick((t) => t + 1);
  }, [checkChecklist]);

  const callAgent = useCallback(async (history, actingStep, extra = {}) => {
    setLoading(true);
    setError(null);
    try {
      // Steps routed through the middle-tier orchestrator: it persists the step
      // data, the agent message and the step advance server-side — the page
      // applies local state only (one writer per routed step).
      if (ORCHESTRATOR_STEPS.includes(actingStep)) {
        const res = await base44.functions.invoke("wizardOrchestrator", {
          projectId,
          step: actingStep,
          history,
          message: extra.message ?? "",
          isAction: extra.isAction,
          attachmentUris: extra.attachmentUris ?? [],
        });
        const data = res.data;
        if (!data || data.error) throw new Error((data && data.error) || "Agent error");
        setMessages((prev) => [...prev, { role: "agent", content: data.reply, step: actingStep }]);
        if (data.projectUpdates && (data.projectUpdates.name || data.projectUpdates.description)) {
          setProject((p) => ({ ...p, ...data.projectUpdates }));
        }
        if (data.summary && actingStep === "promote") {
          setReleaseNotes(data.summary);
          setProject((p) => ({ ...p, release_notes: data.summary }));
        } else if (data.summary) {
          setProject((p) => ({ ...p, build_plan: data.summary }));
        }
        if (data.checklistUpdated) {
          setChecklistTick((t) => t + 1);
          checkChecklist();
        }
        if (data.nextStep && data.nextStep !== actingStep) {
          setStep(data.nextStep);
          setProject((p) => ({ ...p, wizard_step: data.nextStep, status: data.status || p.status }));
        }
        setLoading(false);
        return;
      }
      // Bubblewrap and source are deterministic artifact exports (no LLM), so the AAB
      // and source ZIP are identical for identical project data and hash-verified.
      const artifactStep = actingStep === "bubblewrap" || actingStep === "source";
      const res = await base44.functions.invoke(
      artifactStep ? "exportArtifacts" : "buildBotAgent",
      artifactStep
      ? { projectId, kind: actingStep === "bubblewrap" ? "aab" : "source" }
      : {
        projectId,
        step: actingStep,
              projectName: project.name,
              projectDescription: project.description || "",
              vibe,
              buildPlan: project.build_plan || "",
              signingMode: project.signing_mode || "google",
              paletteCount: (project.palette || "").split(",").filter(Boolean).length,
              revisionCount: project.revision_count || 0,
              versionCode: project.version_code || 1,
              history,
              ...extra,
            }
      );
      const data = res.data;
      if (!data || data.error) throw new Error((data && data.error) || "Agent error");
      const agentMsg = { role: "agent", content: data.reply, step: actingStep };
      setMessages((prev) => [...prev, agentMsg]);
      await base44.entities.ChatMessage.create({ project_id: projectId, role: "agent", content: data.reply, step: actingStep });
      await handleStepData(data, data.stepData === false ? "" : actingStep);
      if (data.nextStep && data.nextStep !== actingStep) {
        await goStep(data.nextStep);
      }
    } catch (e) {
      const message = e.response?.data?.error || e.message || "The step stopped before it could finish.";
      setError(message);
      notifyBuildFailed({
        projectName: (project && project.name) || "Project",
        step: actingStep,
        detail: message,
      });
    }
    setLoading(false);
  }, [projectId, project, vibe, handleStepData, checkChecklist]);

  const handleSend = useCallback((text, isAction = false, attachments = []) => {
    // Warn immediately when a build starts with required keys still missing.
    if (step === "describe") {
      missingKeyLabels()
        .then((missing) => {
          if (missing.length) {
            toast({
              title: `${missing.length} key${missing.length === 1 ? "" : "s"} missing`,
              description: `Needed before this build can ship: ${missing.join(", ")}. Set them in the sidebar or Settings.`,
            });
          }
        })
        .catch(() => {});
    }
    const atts = (attachments || []).slice(0, 4);
    setMessages((prev) => [...prev, { role: "user", content: text, step, attachment_names: atts.map((a) => a.name) }]);
    base44.entities.ChatMessage.create({ project_id: projectId, role: "user", content: text, step, attachment_uris: atts.map((a) => a.uri), attachment_names: atts.map((a) => a.name) }).catch(() => {});
    const history = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
    callAgent(history, step, { isAction, message: text, attachmentUris: atts.map((a) => a.uri) });
  }, [messages, step, projectId, callAgent, toast]);

  const handleAction = useCallback(() => {
    const act = STEP_ACTIONS[step];
    if (act) handleSend(act.text, true);
  }, [step, handleSend]);

  // Preview decision at the tune step: agreeing continues the build; editing
  // refunds all project credits except 20 and returns to the describe step.
  const handlePreviewAgree = useCallback(() => {
    handleSend(STEP_ACTIONS.tune.text, true);
  }, [handleSend]);

  // Agent-talk on the preview card: a change request stays at the tune step and
  // spends credits as usual (no refund for edits).
  const handlePreviewEditSend = useCallback((text) => {
    setMessages((prev) => [...prev, { role: "user", content: text, step: "tune" }]);
    base44.entities.ChatMessage.create({ project_id: projectId, role: "user", content: text, step: "tune" }).catch(() => {});
    callAgent(messages.slice(-10).map((m) => ({ role: m.role, content: m.content })), "tune", { previewEdit: true, isAction: false, message: text });
  }, [messages, callAgent, projectId]);

  // The bot misunderstood a change request: refund the credit that exchange spent.
  const handleRefundMisunderstood = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("refundMisunderstanding", { projectId });
      const refunded = (res.data && res.data.refund) || 0;
      toast({
        title: refunded > 0 ? `${refunded} credit${refunded === 1 ? "" : "s"} back` : "Nothing to refund",
        description: refunded > 0 ? "Refunded for the misunderstood change request." : "No unrefunded change requests on this build.",
      });
    } catch (e) {
      setError((e && e.message) || "Refund failed");
    }
  }, [projectId, toast]);

  // Delete instead: refund all project credits except 20, remove the build, go home.
  const handlePreviewDelete = useCallback(async () => {
    setPreviewBusy(true);
    try {
      const res = await base44.functions.invoke("refundPreviewEdit", { projectId });
      const refunded = (res.data && res.data.refund) || 0;
      await base44.entities.ChatMessage.deleteMany({ project_id: projectId });
      await base44.entities.Issue.deleteMany({ project_id: projectId });
      await base44.entities.Revision.deleteMany({ project_id: projectId });
      await base44.entities.Release.deleteMany({ project_id: projectId });
      await base44.entities.Project.delete(projectId);
      toast({
        title: refunded > 0 ? `${refunded} credits refunded` : "Build deleted",
        description: refunded > 0 ? "20 credits kept for the preview work." : "",
      });
      navigate("/");
    } catch (e) {
      setError((e && e.message) || "Delete failed");
    }
    setPreviewBusy(false);
  }, [projectId, toast, navigate]);

  // Auto-run the Play Doctor the first time the wizard reaches the check with
  // no results yet, so projects are always checked before a release.
  const autoDoctorRef = useRef(false);
  useEffect(() => {
    if (!project || autoDoctorRef.current) return;
    if (step === "doctor" && issues.length === 0 && !(project.doctor_score > 0) && !loading) {
      autoDoctorRef.current = true;
      handleSend(STEP_ACTIONS.doctor.text, true);
    }
  }, [project, step, issues, loading, handleSend]);

  const rerunDoctor = useCallback(async () => {
    setMessages((prev) => [...prev, { role: "user", content: STEP_ACTIONS.doctor.text, step: "doctor" }]);
    await goStep("doctor");
    await callAgent(messages.slice(-10).map((m) => ({ role: m.role, content: m.content })), "doctor");
  }, [goStep, messages, callAgent]);

  // Requirements this step still needs — the action stays locked while any fail.
  const blockedPrereqs = missingForStep(step, prereqs);
  const prereqReason = blockedPrereqs.length
    ? `${blockedPrereqs[0].label} is not ready. ${blockedPrereqs[0].reason}`
    : "";

  const doctorErrors = issues.filter((i) => i.severity === "error").length;
  const doctorReady = (project?.doctor_score || 0) >= 80 && doctorErrors === 0;

  useEffect(() => {
    if (project && step === "promote") checkChecklist();
  }, [project, step, checkChecklist]);

  const saveVibe = async () => {
    await base44.entities.Project.update(projectId, { vibe });
    setProject((p) => ({ ...p, vibe }));
  };

  const confirmPromote = async (alreadySigned = false) => {
    // A personal keystore signs the push: ask for its password right here,
    // at the moment it's needed. It is used only to sign and never stored.
    if (!alreadySigned && project.signing_mode === "personal" && !project.keystore_sha256) {
      setGateOpen(false);
      setPwError("");
      setPwOpen(true);
      return;
    }
    const vc = project.version_code || 1;
    const rel = await base44.entities.Release.create({
      project_id: projectId,
      project_name: project.name,
      revision_id: "",
      version: `v${vc}.0.0`,
      version_code: vc,
      sha256: randSha256(),
      status: "staging",
      rollout_percent: 10,
      track: "internal",
      notes: releaseNotes || "Release ready.",
    });
    notifyReleaseEvent(rel.id);
    setGateOpen(false);
    setPushing(true);
    try {
      const res = await base44.functions.invoke("pushReleaseToGithub", { projectId, releaseId: rel.id });
      setPushState(res.data);
      if (res.data && res.data.pushed) {
        confetti({ particleCount: 220, spread: 100, origin: { y: 0.5 }, colors: ["#5B4BFF", "#1FBF8F", "#1B1838"] });
      }
    } catch (_e) {
      setPushState({ pushed: false, reason: "GitHub is not connected. Connect it in Settings." });
    }
    // Automatically pull the latest source from GitHub for this release so the
    // artifacts panel always shows fresh files without a manual export.
    try {
      const src = await base44.functions.invoke("exportArtifacts", { projectId, kind: "source" });
      const d = src.data;
      if (d && !d.error) {
        setArtifacts((a) => ({
          files: d.files || a.files,
          aabInfo: a.aabInfo,
          signing: a.signing,
          container: a.container,
          twa: a.twa,
          downloads: { ...(a.downloads || {}), ...(d.downloads || {}) },
        }));
        if (d.downloads && d.downloads.source && d.downloads.source.source === "github") {
          toast({ title: "Latest source pulled", description: `${d.files.length} files from ${d.downloads.source.repo}.` });
        }
      }
    } catch (_e) {
      // Source stays on the manual export step; nothing to block here.
    }
    setPushing(false);
    await goStep("bubblewrap");
  };

  // Sign with the password typed at promote time, then continue the push.
  const signThenPromote = async (password) => {
    setSigningKey(true);
    setPwError("");
    try {
      const res = await base44.functions.invoke("exportArtifacts", {
        projectId,
        kind: "sign",
        keystorePassword: password,
      });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      setProject((p) => ({
        ...p,
        keystore_sha1: d.fingerprints ? d.fingerprints.sha1 : "",
        keystore_sha256: d.fingerprints ? d.fingerprints.sha256 : "",
        certificate_text: d.certificateText || "",
        certificate_saved_at: d.certificateSavedAt || "",
      }));
      setPwOpen(false);
      setSigningKey(false);
      setGatePreview(false);
      await confirmPromote(true);
    } catch (e) {
      setPwError((e && e.message) || "Could not sign the build with that password.");
      setSigningKey(false);
    }
  };

  if (notFound) {
    return (
      <div className="p-8 max-w-md mx-auto text-center">
        <h1 className="text-2xl font-bold">Project not found</h1>
        <p className="text-sm mt-2" style={{ color: "var(--brand-muted-foreground)" }}>
          This project may have been deleted.
        </p>
        <Link to="/" className="text-sm font-semibold mt-4 inline-block" style={{ color: "var(--brand-primary)" }}>Back to Projects</Link>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto w-full">
      <div className="flex items-center gap-3 flex-wrap">
        <Link to="/" className="flex items-center gap-1 text-sm font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>
          <ArrowLeft className="w-4 h-4" /> Projects
        </Link>
        <span className="text-border">·</span>
        <h1 className="font-heading text-2xl font-bold m-0">{project.name}</h1>
        <StatusBadge status={project.status} />
        <span className="ml-auto font-mono text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
          v{project.version_code || 1} · r{project.revision_count || 0}
        </span>
        <button
          aria-label="Delete project"
          className="p-2 rounded-full hover:bg-muted"
          style={{ color: "var(--brand-destructive)" }}
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-4">
        <WizardSteps current={step} onSelect={goStep} />
      </div>

      {/* Mobile: main flow, then the side panel, then the release tail — so the
          preview/vibe/doctor panel is reachable without a long scroll. */}
      <div className="mt-5 grid lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="flex flex-col gap-5 min-w-0 order-1">
          <ReleaseReadinessDashboard project={project} step={step} issues={issues} checklistRemaining={checklistRemaining} checklistReady={checklistReady} />
          <BotStatusBar
            state={error ? "failed" : loading ? "thinking" : pushing || signingKey || previewBusy ? "generating" : "waiting"}
            reason={error || prereqReason}
          />

          <AlwaysDownloadCard project={project} />

          {["cert", "bubblewrap", "twa", "container", "source"].includes(step) && (
            <PlayPrereqGate
              prereqs={prereqs}
              loading={prereqBusy}
              step={step}
              onGoStep={goStep}
              onRefresh={refreshPrereqs}
            />
          )}

          <ChatPanel
            messages={messages}
            loading={loading}
            error={error}
            action={STEP_ACTIONS[step]}
            onAction={handleAction}
            onSend={handleSend}
            actionDisabled={blockedPrereqs.length > 0}
            actionDisabledReason={prereqReason}
          />

          {/* The keystore password box is available on every step — it is the one
              place the signing key and its certificate are created, so the user
              never has to hunt for a later step to find it. */}
          {!["cert", "bubblewrap", "twa", "container"].includes(step) && (
            <>
              <KeystorePasswordCard
                project={project}
                onSaved={(patch) => setProject((p) => ({ ...p, ...patch }))}
              />
              <SigningFingerprintsCard project={project} />
            </>
          )}

          {step === "tune" && (
            <PreviewDecisionCard busy={previewBusy || loading} onAgree={handlePreviewAgree} onDelete={handlePreviewDelete} onSendEdit={handlePreviewEditSend} onMisunderstood={handleRefundMisunderstood} />
          )}

          {step === "cert" && (
            <>
              <SigningModeCard project={project} onSaved={(mode) => base44.entities.Project.update(projectId, { signing_mode: mode }).then(() => setProject((p) => ({ ...p, signing_mode: mode })))} />
              <KeystorePasswordCard
                project={project}
                onSaved={(patch) => setProject((p) => ({ ...p, ...patch }))}
              />
              <SigningFingerprintsCard project={project} />
              <GoogleSetupCard project={project} />
            </>
          )}

          {step === "promote" && (
            <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-accent)" }}>
                Release
              </div>
              <p className="text-sm m-0 whitespace-pre-wrap">{releaseNotes || "Prepare the release to see notes here."}</p>
              {!doctorReady && (
                <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>
                  Play Doctor needs a score of 80+ with no errors before this release can be promoted.
                  {doctorErrors > 0 ? ` ${doctorErrors} error${doctorErrors === 1 ? "" : "s"} still open.` : ""}
                </p>
              )}
              {checklistReady === false && (
                <div>
                  <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>
                    The Play Store checklist below must be fully checked off before this release can be promoted.
                    {checklistRemaining.length} requirement{checklistRemaining.length === 1 ? "" : "s"} still open:
                  </p>
                  <ul className="text-xs mt-1 mb-0 pl-4" style={{ color: "var(--brand-warning)" }}>
                    {checklistRemaining.map((label) => <li key={label}>{label}</li>)}
                  </ul>
                </div>
              )}
              {doctorReady && checklistReady !== false ? (
                <Button className="rounded-full w-fit font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => { setGatePreview(false); setGateOpen(true); }} disabled={pushing}>
                  Approve &amp; promote
                </Button>
              ) : (
                <Button variant="outline" className="rounded-full w-fit font-semibold" onClick={rerunDoctor} disabled={loading || pushing}>
                  Run Play Doctor again
                </Button>
              )}
            </div>
          )}

          {step === "promote" && (
            <ReleaseCopyCard
              project={project}
              releaseNotes={releaseNotes}
              onPreviewGate={() => { setGatePreview(true); setGateOpen(true); }}
            />
          )}
        </div>

        <div className="flex flex-col gap-5 order-2">
          <AppPreview project={project} />
          <ColorScaleCard palette={project.palette} />
          <VibeDial vibe={vibe} onChange={setVibe} onSave={saveVibe} saving={false} />
          <DoctorRail score={project.doctor_score || 0} issues={issues} />
          <KeyPromptCard />
          <GoogleFormsCard
            project={project}
            onSaved={(url) => setProject((p) => ({ ...p, feedback_form_url: url }))}
          />
        </div>

        <div className="flex flex-col gap-5 order-3">
          <PushStateCard state={pushState} pushing={pushing} />
          <ArtifactsPanel artifacts={artifacts} project={project} />
          <FeatureGraphicTool project={project} />
          <StoreAssetsCard project={project} />
          <PlayChecklistCard project={project} onChanged={onChecklistChanged} reloadSignal={checklistTick} />
          <PlayAnswersForm project={project} onChanged={onChecklistChanged} reloadSignal={checklistTick} />
          <PlayPublishCard project={project} prereqs={prereqs} onCertificates={(patch) => setProject((p) => ({ ...p, ...patch }))} onBundleSaved={async (patch) => { setProject((p) => ({ ...p, ...patch })); await refreshPrereqs(); }} />
        </div>
      </div>

      <DeleteProjectDialog
        project={project}
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => navigate("/")}
      />

      <ReleaseGateDialog
        open={gateOpen}
        version={`v${project.version_code || 1}.0.0`}
        notes={releaseNotes}
        previewMode={gatePreview}
        onClose={() => { setGateOpen(false); setGatePreview(false); }}
        onConfirm={confirmPromote}
      />

      <KeystorePasswordPrompt
        open={pwOpen}
        busy={signingKey}
        title="Keystore password"
        description="Pushing this release signs it with your own keystore. Enter its password to sign — it is used only for this build and never stored."
        actionLabel="Sign & push"
        error={pwError}
        onCancel={() => { setPwOpen(false); setPwError(""); }}
        onSubmit={signThenPromote}
      />
    </div>
  );
}