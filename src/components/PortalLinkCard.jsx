import React, { useState } from "react";
import { Copy, Check, Smartphone, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

// The tester portal is a public page testers sign in to for their build,
// certificate and log — but nothing in the studio linked to it, so the builder
// had no way to hand it over. This card is that handover.
export default function PortalLinkCard() {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/portal`;

  const copy = async () => {
    if (await copyText(url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4 mt-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <Smartphone className="w-3.5 h-3.5" /> Tester portal
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Send this link to your testers. They sign in, pick their build, and get the download plus the signing certificate and build log.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <code
          className="text-[11px] px-2 py-1 rounded-lg flex-1 min-w-0 truncate"
          style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}
        >
          {url}
        </code>
        <Button variant="outline" size="sm" className="rounded-full font-semibold" onClick={copy}>
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="ghost" size="sm" className="rounded-full font-semibold" asChild>
          <a href="/portal" target="_blank" rel="noreferrer">
            <ExternalLink className="w-3.5 h-3.5" /> Open
          </a>
        </Button>
      </div>
    </div>
  );
}