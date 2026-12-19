import React, { useEffect, useState } from "react";
import { AlertTriangle, Send, CheckCircle2, Bot, Boxes, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

export default function About() {
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const accept = async () => {
    await base44.auth.updateMe({ accepted_terms: true });
    const u = await base44.auth.me();
    setUser(u);
  };

  const report = async () => {
    if (!message.trim() || sending) return;
    setSending(true);
    await base44.entities.Feedback.create({
      message: message.trim(),
      page: "about",
      email: email.trim() || (user ? user.email : ""),
    });
    setSending(false);
    setSent(true);
    setMessage("");
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto w-full">
      <h1 className="text-3xl font-bold m-0">README</h1>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Everything you should know before using BuildBot Studio.
      </p>

      <div className="bb-card p-6 mt-6 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Boxes className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
          <h3 className="font-heading font-bold m-0">What is BuildBot Studio?</h3>
        </div>
        <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          BuildBot Studio is a self-hosted app development studio. You describe an idea to the BuildBot agent, it turns it into a concrete build, a Play Doctor pre-flight check verifies it, and approving a release pushes your source files and documentation to your own GitHub repository.
        </p>
        <ul className="text-sm m-0 pl-5 flex flex-col gap-1.5" style={{ color: "var(--brand-muted-foreground)" }}>
          <li><strong>Projects</strong> — start from an idea; the agent walks it through describe, design, tune, doctor, vault and promote steps.</li>
          <li><strong>Library</strong> — every snapshot is hash-verified in your vault; nothing is ever lost.</li>
          <li><strong>Releases</strong> — staged rollouts, gates and rollback history, with a link to each GitHub repo.</li>
          <li><strong>Settings</strong> — connect GitHub, manage your account, or delete all your data.</li>
        </ul>
      </div>

      <div className="rounded-xl p-5 mt-5 flex gap-3 border" style={{ background: "var(--brand-muted)", borderColor: "var(--brand-border)" }}>
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--brand-warning)" }} />
        <div>
          <h4 className="font-heading font-bold m-0 text-sm">AI can make mistakes</h4>
          <p className="text-sm m-0 mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
            BuildBot's AI does its best to be accurate, but it cannot guarantee that generated plans, designs, checks or release artifacts are error-free. Always review what it produces before you promote or publish.
          </p>
        </div>
      </div>

      <div className="bb-card p-6 mt-5 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5" style={{ color: "var(--brand-accent)" }} />
          <h3 className="font-heading font-bold m-0">Terms of use</h3>
        </div>
        <ul className="text-sm m-0 pl-5 flex flex-col gap-1.5" style={{ color: "var(--brand-muted-foreground)" }}>
          <li>Your data belongs to you: you can delete any project, or everything you have created, at any time.</li>
          <li>Release promotion pushes files to your own connected GitHub account, under your control.</li>
          <li>The AI may make mistakes; you are responsible for reviewing outputs before publishing.</li>
          <li>Do not use the app to build or distribute anything unlawful or harmful.</li>
        </ul>
        {user && user.accepted_terms ? (
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--brand-accent)" }}>
            <CheckCircle2 className="w-4 h-4" /> You have accepted the terms.
          </div>
        ) : (
          <Button className="rounded-full w-fit font-semibold" style={{ background: "var(--brand-primary)" }} onClick={accept}>
            I accept the terms
          </Button>
        )}
      </div>

      <div className="bb-card p-6 mt-5 mb-2 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5" style={{ color: "var(--brand-primary)" }} />
          <h3 className="font-heading font-bold m-0">Report an issue</h3>
        </div>
        <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          Spotted a bug, a wrong AI output or a bad check? Tell us and we will look into it.
        </p>
        <Textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What went wrong?"
        />
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email (optional)"
        />
        <div className="flex items-center gap-3">
          <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={report} disabled={!message.trim() || sending}>
            <Send className="w-4 h-4" /> {sending ? "Sending…" : "Send report"}
          </Button>
          {sent && (
            <span className="text-sm font-semibold" style={{ color: "var(--brand-accent)" }}>
              Thanks — we got your report.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}