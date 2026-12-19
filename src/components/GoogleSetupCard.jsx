import React, { useState } from "react";
import { ExternalLink, KeyRound, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

// Google developer setup hub: the values Kallel can read from the app +
// one-tap buttons that open the exact Google section for each manual step.
// The fingerprints themselves live in the Signing fingerprints card.
export default function GoogleSetupCard({ project }) {
  const [copied, setCopied] = useState("");

  const slug = (project.name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
  const packageName = `com.buildbot.${slug.replace(/-/g, "")}`;

  const copy = async (label, value) => {
    if (await copyText(value)) {
      setCopied(label);
      setTimeout(() => setCopied(""), 1500);
    }
  };

  const ValueRow = ({ label, value }) => (
    <div className="flex items-center gap-2 py-1.5">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>{label}</div>
        <div className="text-xs break-all font-mono" style={{ color: "var(--brand-text)" }}>{value}</div>
      </div>
      <button className="bb-chat-btn" style={{ width: 30, height: 30 }} aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={() => copy(label, value)}>
        {copied === label ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );

  const openLink = (url) => window.open(url, "_blank", "noopener");

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <KeyRound className="w-3.5 h-3.5" /> Google developer setup
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Copy these values into Google's forms, then the buttons take you straight to each section.
      </p>

      <ValueRow label="App name" value={project.name} />
      <ValueRow label="Package name" value={packageName} />

      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant="outline" className="rounded-full text-xs font-semibold" onClick={() => openLink("https://console.cloud.google.com/apis/credentials/consent")}>
          <ExternalLink className="w-3 h-3" /> Consent screen
        </Button>
        <Button size="sm" variant="outline" className="rounded-full text-xs font-semibold" onClick={() => openLink("https://console.cloud.google.com/apis/credentials/oauthclient")}>
          <ExternalLink className="w-3 h-3" /> Create Android client
        </Button>
        <Button size="sm" variant="outline" className="rounded-full text-xs font-semibold" onClick={() => openLink("https://play.google.com/console")}>
          <ExternalLink className="w-3 h-3" /> Play Console
        </Button>
      </div>
    </div>
  );
}