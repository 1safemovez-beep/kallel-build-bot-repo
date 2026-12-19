import React, { useEffect, useState } from "react";
import { Loader2, LogIn, Download, PackageCheck, AlertCircle, FileCode2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import TesterBuildLog from "@/components/portal/TesterBuildLog";

const RETURN_TO = "/portal";

// Sign-in goes through the app's own login pages, which send the tester
// straight back to the portal afterwards (returnTo is read by the auth pages).
function goToAuth(path) {
  window.location.href = `${path}?returnTo=${encodeURIComponent(RETURN_TO)}`;
}

function saveBase64(base64, filename) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function shortSha(sha) {
  if (!sha) return "";
  return sha.length > 16 ? `${sha.slice(0, 16)}…` : sha;
}

export default function TesterBuildCard() {
  const [state, setState] = useState("loading"); // loading | anonymous | outsider | none | ready
  const [data, setData] = useState(null);
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const authed = await base44.auth.isAuthenticated().catch(() => false);
      if (!alive) return;
      if (!authed) { setState("anonymous"); return; }
      let d = null;
      try {
        const res = await base44.functions.invoke("testerBuild", { action: "latest" });
        d = res.data;
      } catch (e) {
        d = (e && e.response && e.response.data) || null;
        if (!d) { if (alive) setState("outsider"); return; }
      }
      if (!alive) return;
      setData(d);
      if (d.isTester === false) setState("outsider");
      else if (d.none) setState("none");
      else if (d.pick) setState("pick");
      else setState("ready");
    })();
    return () => { alive = false; };
  }, []);

  const openProject = async (projectId) => {
    setError("");
    setState("loading");
    try {
      const res = await base44.functions.invoke("testerBuild", { action: "latest", projectId });
      const d = res.data || {};
      setData(d);
      setState(d.none ? "none" : "ready");
    } catch (e) {
      setError((e && e.response && e.response.data && e.response.data.error) || "Could not open that build.");
      setState("pick");
    }
  };

  const download = async (kind) => {
    setError("");
    setDownloading(kind);
    try {
      const projectId = (data && data.project && data.project.id) || "";
      const res = await base44.functions.invoke("testerBuild", { action: "download", kind, projectId });
      const d = res.data || {};
      if (d.signedUrl) {
        const a = document.createElement("a");
        a.href = d.signedUrl;
        a.rel = "noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else if (d.base64) {
        saveBase64(d.base64, d.filename);
      } else {
        setError("That build file is not ready yet — try again in a moment.");
      }
    } catch (e) {
      setError((e && e.response && e.response.data && e.response.data.error) || "Download failed. Please try again.");
    }
    setDownloading("");
  };

  if (state === "loading") {
    return (
      <div className="bb-card p-5 flex items-center gap-2 text-sm" style={{ color: "var(--brand-muted-foreground)" }}>
        <Loader2 className="w-4 h-4 animate-spin" /> Checking your build…
      </div>
    );
  }

  if (state === "anonymous") {
    return (
      <div className="bb-card p-5">
        <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--brand-muted-foreground)" }}>
          Latest build
        </div>
        <h2 className="font-heading font-bold text-lg m-0">Sign in to get your build</h2>
        <p className="text-sm mt-1 mb-3" style={{ color: "var(--brand-muted-foreground)" }}>
          Use the email address your invite was sent to. You'll come right back here to download.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button className="rounded-full font-semibold" onClick={() => goToAuth("/login")}>
            <LogIn className="w-4 h-4" /> Sign in
          </Button>
          <Button variant="outline" className="rounded-full font-semibold" onClick={() => goToAuth("/register")}>
            Create an account
          </Button>
        </div>
      </div>
    );
  }

  if (state === "outsider") {
    return (
      <div className="bb-card p-5">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--brand-warning)" }} />
          <div>
            <h2 className="font-heading font-bold text-base m-0">This account isn't on a tester list yet</h2>
            <p className="text-sm mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Signed in as {data && data.email ? data.email : "this account"}. Ask the builder to invite this exact
              address, or sign out and use the invited one — you can still send feedback below.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full font-semibold mt-3"
              onClick={() => base44.auth.logout(`${window.location.origin}${RETURN_TO}`)}
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "none") {
    return (
      <div className="bb-card p-5">
        <h2 className="font-heading font-bold text-base m-0">No build for you yet</h2>
        <p className="text-sm mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>
          {(data && data.reason) || "Ask the builder which build is yours."}
        </p>
      </div>
    );
  }

  if (state === "pick") {
    const list = (data && data.projects) || [];
    return (
      <div className="bb-card p-5">
        <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--brand-muted-foreground)" }}>
          Builds in testing
        </div>
        <h2 className="font-heading font-bold text-lg m-0">Pick the build you're testing</h2>
        <p className="text-sm mt-1 mb-3" style={{ color: "var(--brand-muted-foreground)" }}>
          These builds are open for testing — choose one to download it.
        </p>
        <div className="flex flex-col gap-2">
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => openProject(p.id)}
              className="rounded-xl border p-3 text-left flex items-center gap-2"
              style={{ borderColor: "var(--brand-border)" }}
            >
              <PackageCheck className="w-4 h-4 shrink-0" style={{ color: "var(--brand-primary)" }} />
              <span className="text-sm font-semibold">{p.name}</span>
              <span className="text-[11px] ml-auto" style={{ color: "var(--brand-muted-foreground)" }}>
                {p.version} · {p.track}
              </span>
            </button>
          ))}
        </div>
        {error && <p className="text-xs mt-2 mb-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}
      </div>
    );
  }

  const latest = (data && data.latest) || {};
  const project = (data && data.project) || {};

  return (
    <div className="flex flex-col gap-4">
    <div className="bb-card p-5">
      <div className="flex items-center gap-2 mb-2">
        <PackageCheck className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-muted-foreground)" }}>
          Latest build
        </span>
      </div>
      <h2 className="font-heading font-bold text-lg m-0">{project.name || "Your build"}</h2>
      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
        <span className="text-[11px] font-semibold rounded-full px-2 py-0.5" style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}>
          {latest.version} · versionCode {latest.versionCode}
        </span>
        <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 capitalize" style={{ background: "rgba(31,191,143,.14)", color: "var(--brand-accent)" }}>
          {latest.track} track
        </span>
        {latest.sizeKb ? (
          <span className="text-[11px]" style={{ color: "var(--brand-muted-foreground)" }}>{latest.sizeKb} KB</span>
        ) : null}
        {latest.sha256 ? (
          <span className="text-[11px] font-mono" style={{ color: "var(--brand-muted-foreground)" }}>{shortSha(latest.sha256)}</span>
        ) : null}
      </div>
      {latest.notes ? (
        <p className="text-sm mt-2 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>{latest.notes}</p>
      ) : null}

      {error && <p className="text-xs mt-2 mb-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}

      <div className="flex flex-wrap gap-2 mt-3">
        <Button className="rounded-full font-semibold" disabled={Boolean(downloading)} onClick={() => download("aab")}>
          {downloading === "aab" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {downloading === "aab" ? "Preparing…" : "Download latest build"}
        </Button>
        {latest.hasSource && (
          <Button variant="outline" className="rounded-full font-semibold" disabled={Boolean(downloading)} onClick={() => download("source")}>
            {downloading === "source" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCode2 className="w-4 h-4" />}
            Source ZIP
          </Button>
        )}
      </div>
    </div>
    <TesterBuildLog
      certificate={data && data.certificate}
      log={data && data.log}
      projectId={project.id}
    />
    </div>
  );
}