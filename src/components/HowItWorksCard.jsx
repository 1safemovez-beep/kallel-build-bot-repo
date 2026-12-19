import React from "react";
import { MessageSquareText, Sparkles, Rocket } from "lucide-react";

const STEPS = [
  { icon: MessageSquareText, title: "1 · Describe", text: "Tell BuildBot your idea in plain words. It asks helpful questions." },
  { icon: Sparkles, title: "2 · Build & check", text: "BuildBot designs it and runs the Play Doctor check automatically." },
  { icon: Rocket, title: "3 · Release", text: "Approve the release and ship it to the Play Store track you choose." },
];

export default function HowItWorksCard() {
  return (
    <div className="mt-6 rounded-xl bg-card border border-border p-5">
      <div className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--brand-accent)" }}>
        How BuildBot works
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        {STEPS.map((s) => (
          <div key={s.title} className="flex items-start gap-3">
            <span
              className="flex items-center justify-center w-9 h-9 rounded-lg shrink-0"
              style={{ background: "var(--brand-muted)", color: "var(--brand-primary)" }}
            >
              <s.icon className="w-4.5 h-4.5" />
            </span>
            <div>
              <div className="text-sm font-semibold m-0">{s.title}</div>
              <p className="text-xs mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
                {s.text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}