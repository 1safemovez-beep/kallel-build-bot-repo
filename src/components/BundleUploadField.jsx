import React, { useState } from "react";
import { base44 } from "@/api/base44Client";

export default function BundleUploadField({ project, onSaved, disabled }) {
  const [packageName, setPackageName] = useState(project.android_package_name || `com.buildbot.${(project.name || "app").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40) || "app"}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/\.aab$/i.test(file.name) || file.size > 25 * 1024 * 1024) return setError("Choose a signed .aab file up to 25 MB.");
    if (!/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(packageName.trim())) return setError("Enter the exact Android package name from the native build first.");
    setBusy(true);
    setError("");
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const { data } = await base44.functions.invoke("playPublish", { action: "attachBundle", projectId: project.id, fileUri: file_uri, filename: file.name, packageName: packageName.trim() });
      if (data.error) throw new Error(data.error);
      await onSaved(data.projectUpdates);
    } catch (e) {
      setError(e.response?.data?.error || e.message || "The bundle could not be attached.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-xl border border-border bg-muted p-3 flex flex-col gap-2 text-xs">
      <label className="font-semibold" htmlFor={`android-package-${project.id}`}>Android package name</label>
      <input id={`android-package-${project.id}`} className="rounded-md border border-input bg-background px-3 py-2 font-mono text-foreground" value={packageName} onChange={e => setPackageName(e.target.value)} disabled={busy || disabled} />
      <label className="font-semibold" htmlFor={`android-bundle-${project.id}`}>Attach compiled, signed AAB (stored privately)</label>
      <input id={`android-bundle-${project.id}`} type="file" accept=".aab" onChange={upload} disabled={busy || disabled} className="max-w-full text-muted-foreground" />
      <p className="m-0 text-muted-foreground">Use the output of a real Android build, not a source ZIP; the studio’s old planning archive cannot be published.</p>
      {busy && <p role="status" className="m-0 text-muted-foreground">Uploading and checking the bundle…</p>}
      {project.aab_filename && <p className="m-0 break-all text-foreground">Attached: {project.aab_filename} · Google validates the signature during upload.</p>}
      {error && <p role="alert" className="m-0 text-destructive">{error}</p>}
    </div>
  );
}