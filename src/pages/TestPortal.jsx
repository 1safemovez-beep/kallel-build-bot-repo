import React, { useEffect, useState } from "react";
import { Bug, Lightbulb, MessageSquareHeart, Loader2, Upload, X, CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import Robot3D from "@/components/Robot3D";
import TesterBuildCard from "@/components/portal/TesterBuildCard";

const KINDS = [
  { key: "bug", label: "Bug report", icon: Bug, hint: "Something broke or behaves wrong" },
  { key: "idea", label: "Idea", icon: Lightbulb, hint: "A suggestion or improvement" },
  { key: "feedback", label: "Feedback", icon: MessageSquareHeart, hint: "General thoughts on the build" },
];
const SEVERITIES = ["low", "medium", "high", "critical"];

export default function TestPortal() {
  const [projects, setProjects] = useState(null);
  const [projectChoice, setProjectChoice] = useState("");
  const [otherProject, setOtherProject] = useState("");
  const [kind, setKind] = useState("bug");
  const [severity, setSeverity] = useState("medium");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    base44.functions.invoke("submitTesterFeedback", { action: "projects" })
      .then((res) => { if (alive) setProjects((res.data && res.data.projects) || []); })
      .catch(() => { if (alive) setProjects([]); });
    return () => { alive = false; };
  }, []);

  const pickScreenshot = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      setUploading(true);
      try {
        const { file_url } = await base44.integrations.Core.UploadPublicFile({ file: f });
        setScreenshotUrl(file_url);
      } catch (_e) {
        setError("Screenshot upload failed — you can still submit without it.");
      }
      setUploading(false);
    };
    input.click();
  };

  const projectName = projectChoice === "__other" ? otherProject.trim() : projectChoice;

  const submit = async () => {
    setError("");
    if (message.trim().length < 5) return setError("Tell us a bit more — at least 5 characters.");
    if (!projectName) return setError("Choose or type the project you tested.");
    setSubmitting(true);
    try {
      await base44.functions.invoke("submitTesterFeedback", {
        kind, severity: kind === "bug" ? severity : null,
        projectName, message: message.trim(), email: email.trim(), screenshotUrl,
      });
      setDone(true);
    } catch (e) {
      setError((e && e.response && e.response.data && e.response.data.error) || "Could not submit. Please try again.");
    }
    setSubmitting(false);
  };

  const reset = () => {
    setDone(false);
    setMessage("");
    setScreenshotUrl(null);
    setKind("bug");
    setSeverity("medium");
    setError("");
  };

  return (
    <div className="min-h-screen py-8 px-4" style={{ background: "var(--brand-background)" }}>
      <div className="max-w-lg mx-auto w-full">
        <div className="flex items-center gap-3 mb-5">
          <Robot3D size={56} autoWave />
          <div>
            <h1 className="font-heading font-bold text-2xl m-0">Tester portal</h1>
            <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Report a bug, share an idea, or leave feedback — it goes straight to the build dashboard.
            </p>
          </div>
        </div>

        <div className="mb-4">
          <TesterBuildCard />
        </div>

        {done ? (
          <div className="bb-card p-8 text-center flex flex-col items-center gap-3">
            <Robot3D size={90} frame="full" jump />
            <CheckCircle2 className="w-10 h-10" style={{ color: "var(--brand-accent)" }} />
            <h2 className="font-heading font-bold text-xl m-0">Sent to the dashboard!</h2>
            <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Thanks for testing — the builder will review it shortly.
            </p>
            <Button variant="outline" className="rounded-full font-semibold" onClick={reset}>
              Send another report
            </Button>
          </div>
        ) : (
          <div className="bb-card p-5 flex flex-col gap-4">
            {/* Project */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                Project you tested
              </label>
              {projects === null ? (
                <div className="flex justify-center py-2"><Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--brand-primary)" }} /></div>
              ) : projects.length > 0 ? (
                <select
                  value={projectChoice}
                  onChange={(e) => setProjectChoice(e.target.value)}
                  className="w-full h-9 mt-1 rounded-md border px-2 text-sm bg-transparent"
                  style={{ borderColor: "var(--brand-border)" }}
                >
                  <option value="">Select a project…</option>
                  {projects.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                  <option value="__other">Other project</option>
                </select>
              ) : null}
              {projectChoice === "__other" && (
                <Input className="mt-1.5" placeholder="Type the project name" value={otherProject} onChange={(e) => setOtherProject(e.target.value)} />
              )}
              {projects !== null && projects.length === 0 && (
                <Input className="mt-1" placeholder="Type the project name" value={projectChoice === "__other" ? otherProject : projectChoice.startsWith("__") ? "" : projectChoice}
                  onChange={(e) => setProjectChoice(e.target.value)} />
              )}
            </div>

            {/* Kind */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                What is this?
              </label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {KINDS.map((k) => (
                  <button
                    key={k.key}
                    onClick={() => setKind(k.key)}
                    className="rounded-xl border p-2.5 flex flex-col items-center gap-1 text-center transition-colors"
                    style={{
                      borderColor: kind === k.key ? "var(--brand-primary)" : "var(--brand-border)",
                      background: kind === k.key ? "rgba(91,75,255,.08)" : "transparent",
                    }}
                  >
                    <k.icon className="w-4 h-4" style={{ color: kind === k.key ? "var(--brand-primary)" : "var(--brand-muted-foreground)" }} />
                    <span className="text-[11px] font-semibold">{k.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] m-0 mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
                {KINDS.find((k) => k.key === kind).hint}
              </p>
            </div>

            {/* Severity (bugs only) */}
            {kind === "bug" && (
              <div>
                <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                  How bad is it?
                </label>
                <div className="flex gap-1.5 mt-1">
                  {SEVERITIES.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSeverity(s)}
                      className="px-3 h-7 rounded-full border text-[11px] font-semibold capitalize"
                      style={{
                        borderColor: severity === s ? "var(--brand-destructive)" : "var(--brand-border)",
                        background: severity === s ? "rgba(217,52,63,.1)" : "transparent",
                        color: severity === s ? "var(--brand-destructive)" : "var(--brand-muted-foreground)",
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Message */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                Details
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                placeholder={kind === "bug" ? "What happened? What did you expect instead?" : "What's on your mind?"}
                className="w-full mt-1 rounded-md border p-2.5 text-sm bg-transparent resize-y"
                style={{ borderColor: "var(--brand-border)" }}
              />
            </div>

            {/* Screenshot */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
                Screenshot (optional)
              </label>
              {screenshotUrl ? (
                <div className="mt-1 relative inline-block">
                  <img src={screenshotUrl} alt="Attached screenshot" className="h-20 rounded-lg" style={{ border: "1px solid var(--brand-border)" }} />
                  <button
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center bg-white border"
                    style={{ borderColor: "var(--brand-border)" }}
                    aria-label="Remove screenshot"
                    onClick={() => setScreenshotUrl(null)}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <Button variant="outline" size="sm" className="mt-1 rounded-full font-semibold" disabled={uploading} onClick={pickScreenshot}>
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploading ? "Uploading…" : "Attach a screenshot"}
                </Button>
              )}
            </div>

            {/* Email */}
            <Input
              type="email"
              placeholder="Your email (optional — so the builder can follow up)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            {error && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}

            <Button className="rounded-full font-semibold" disabled={submitting} onClick={submit}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? "Sending…" : "Send to the dashboard"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}