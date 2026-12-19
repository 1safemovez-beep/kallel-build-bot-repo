import React from "react";
import { KeyRound, Building2, Check } from "lucide-react";

// Signing choice at the Sign step: the user's own password-protected keystore,
// or Google Play App Signing (Google manages the app signing key).
export default function SigningModeCard({ project, onSaved }) {
  const mode = project.signing_mode || "google";
  const pick = (m) => {
    if (m !== mode) onSaved(m);
  };
  const Option = ({ value, icon: Icon, title, blurb }) => {
    const active = mode === value;
    return (
      <button
        type="button"
        onClick={() => pick(value)}
        className="text-left rounded-xl p-4 border transition-colors w-full"
        style={{
          borderColor: active ? "var(--brand-primary)" : "var(--brand-border)",
          background: active ? "var(--brand-muted)" : "transparent",
        }}
        aria-pressed={active}
      >
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 shrink-0" style={{ color: "var(--brand-primary)" }} />
          <span className="text-sm font-semibold">{title}</span>
          {active && <Check className="w-4 h-4 ml-auto" style={{ color: "var(--brand-accent)" }} strokeWidth={3} />}
        </div>
        <div className="text-xs mt-1" style={{ color: "var(--brand-muted-foreground)" }}>{blurb}</div>
      </button>
    );
  };
  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-accent)" }}>
        Signing key
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Choose who holds the app signing key. Either way, the release stays behind the password gate.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Option
          value="personal"
          icon={KeyRound}
          title="Personal keystore"
          blurb="You hold the key yourself, protected by your password. The certificate fingerprint is yours."
        />
        <Option
          value="google"
          icon={Building2}
          title="Google App Signing"
          blurb="Google manages the app signing key; your upload key enrolls with the first AAB you push."
        />
      </div>
    </div>
  );
}