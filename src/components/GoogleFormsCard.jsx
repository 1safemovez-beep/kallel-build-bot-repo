import React, { useState, useEffect } from "react";
import { ClipboardList, ExternalLink, Loader2, Link2, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const CONNECTOR_ID = "6acd72e29592f5b9478c4deb";

export default function GoogleFormsCard({ project, onSaved }) {
  const [connected, setConnected] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [signInUrl, setSignInUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // A form that was created but could not be filled with its questions still
  // keeps its link — Google's own reason is shown here in plain words.
  const [warning, setWarning] = useState("");
  const [formUrl, setFormUrl] = useState(project.feedback_form_url || "");
  const [qaCount, setQaCount] = useState(0);
  const [copied, setCopied] = useState(false);
  // Set when Google accepts the connection but refuses form creation because
  // the stored grant predates the form-body permission — only a fresh consent
  // can fix that.
  const [needsReconnect, setNeedsReconnect] = useState(false);
  // Google Cloud rejects form creation until the Forms API is switched on for
  // the connection's project — the card links straight to that switch.
  const [enableUrl, setEnableUrl] = useState("");

  const copyFormUrl = async () => {
    try {
      await navigator.clipboard.writeText(formUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_e) {
      /* clipboard blocked — the link stays visible to copy manually */
    }
  };

  const checkStatus = async () => {
    try {
      const res = await base44.functions.invoke("projectForm", { projectId: project.id, mode: "status" });
      const d = res.data || {};
      setConnected(Boolean(d.connected));
      if (d.existingUrl) setFormUrl(d.existingUrl);
      if (d.connected) {
        setSignInUrl("");
        setError(null);
        setConnecting(false);
      }
    } catch (_e) {
      setConnected(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, [project.id]);

  // Fallback sign-in opens in a separate tab: when the user comes back to this
  // tab, re-check the connection so the card flips to "Create feedback form".
  useEffect(() => {
    if (!signInUrl) return;
    const onFocus = () => { checkStatus(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [signInUrl]);

  // Connect opens the Google OAuth consent in a popup; when it closes we
  // re-check the connection status automatically (a couple of tries, since the
  // connection can take a moment to register after consent).
  const connect = async (fresh = false) => {
    setError(null);
    setSignInUrl("");
    setConnecting(true);
    setNeedsReconnect(false);
    // Open the popup inside the click gesture itself — mobile browsers block
    // window.open calls that happen after an await, which silently killed the
    // Google sign-in. We point it at the OAuth URL once that resolves.
    const popup = window.open("about:blank", "_blank", "width=520,height=720");
    try {
      if (fresh) {
        // Drop the stale grant first so Google asks for permission again.
        try {
          await base44.connectors.disconnectAppUser(CONNECTOR_ID);
        } catch (_e) {
          /* not connected anymore — connecting again still works */
        }
      }
      const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
      if (!popup) {
        setSignInUrl(url);
        setError("Your browser blocked the sign-in popup. Use the link below to finish connecting.");
        setConnecting(false);
        return;
      }
      popup.location.replace(url);
      let tries = 0;
      const timer = setInterval(async () => {
        if (popup.closed) {
          clearInterval(timer);
          await checkStatus();
          if (tries < 2) {
            tries += 1;
            setTimeout(() => { checkStatus().finally(() => setConnecting(false)); }, 1500);
          } else {
            setConnecting(false);
          }
        } else {
          // Once consent lands back on this app, close the popup and finish.
          try {
            if (popup.location.origin === window.location.origin && !popup.location.pathname.includes("/external-auth")) {
              popup.close();
            }
          } catch (_e) { /* cross-origin while on Google */ }
        }
      }, 500);
    } catch (_e) {
      if (popup) popup.close();
      setError("Could not start the Google connection. Please try again.");
      setConnecting(false);
    }
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    setWarning("");
    setEnableUrl("");
    try {
      const res = await base44.functions.invoke("projectForm", { projectId: project.id });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      if (!d.connected) {
        setConnected(false);
        throw new Error("Connect your Google account first.");
      }
      setFormUrl(d.formUrl);
      setQaCount(d.qaCount || 0);
      if (d.warning) setWarning(d.warning);
      if (onSaved) onSaved(d.formUrl);
    } catch (e) {
      const data = e && e.response && e.response.data;
      if (data && data.code === "api_disabled") {
        setEnableUrl(data.enableUrl || "");
      }
      if ((data && data.code === "scope") || /insufficient|reconnect/i.test((e && e.message) || "")) {
        setNeedsReconnect(true);
      }
      setError((data && data.error) || (e && e.message) || "Could not create the form.");
    }
    setBusy(false);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-accent)" }}>
        <ClipboardList className="w-3.5 h-3.5" /> Google Forms
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Creates a real tester feedback form in your Google account. Kallel reviews your build chat and copies its key questions and your answers into the form.
      </p>
      {formUrl ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <a href={formUrl} target="_blank" rel="noreferrer" className="font-semibold text-sm inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
              <Link2 className="w-3.5 h-3.5" /> Open the feedback form <ExternalLink className="w-3 h-3" />
            </a>
            <Button variant="outline" size="sm" className="rounded-full font-semibold h-7 px-3" onClick={copyFormUrl}>
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
          <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Anyone with this link can fill it in — no Google account or app login needed. Send it to your testers by email or text.
          </p>
          {qaCount > 0 && (
            <p className="text-xs m-0" style={{ color: "var(--brand-accent)" }}>
              Kallel copied {qaCount} question{qaCount === 1 ? "" : "s"} with your answers from the chat.
            </p>
          )}
        </div>
      ) : connected === null ? (
        <div className="flex items-center gap-2 text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking Google connection…
        </div>
      ) : connected ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button className="rounded-full w-fit font-semibold" style={{ background: "var(--brand-primary)" }} onClick={create} disabled={busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardList className="w-4 h-4" />} Create feedback form
          </Button>
          <Button variant="ghost" size="sm" className="rounded-full text-xs font-semibold" onClick={() => connect(true)} disabled={connecting}>
            {connecting ? "Reconnecting…" : "Reconnect Google"}
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="rounded-full w-fit font-semibold" onClick={() => connect()} disabled={connecting}>
          {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
          {connecting ? "Waiting for Google…" : "Connect Google account"}
        </Button>
      )}
      {needsReconnect && (
        <Button className="rounded-full w-fit font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => connect(true)} disabled={connecting}>
          {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
          {connecting ? "Waiting for Google…" : "Reconnect Google account"}
        </Button>
      )}
      {error && (
        <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>
      )}
      {warning && (
        <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>{warning}</p>
      )}
      {enableUrl && (
        <a href={enableUrl} target="_blank" rel="noreferrer" className="font-semibold text-xs inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
          <Link2 className="w-3 h-3" /> Turn on Google Forms API <ExternalLink className="w-3 h-3" />
        </a>
      )}
      {signInUrl && (
        <a href={signInUrl} target="_blank" rel="noreferrer" className="font-semibold text-xs inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
          <Link2 className="w-3 h-3" /> Open Google sign-in <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
}