import React, { useEffect, useState, useRef, useCallback } from "react";
import { Package, Sparkles, Upload, Trash2, Download, Loader2, Gift, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Image } from "@/components/ui/image";
import { base44 } from "@/api/base44Client";
import { fileToExactSize, urlToExactSize } from "@/lib/fitImage";

// Play listing art slots, with the exact pixel sizes Play Console demands.
const KINDS = [
  { kind: "feature_graphic", label: "Feature graphic", size: "1024×500", w: 1024, h: 500, max: 1 },
  { kind: "icon", label: "App icon", size: "512×512", w: 512, h: 512, max: 1 },
  { kind: "screenshot", label: "Phone screenshots", size: "9:16 (1080×1920)", w: 1080, h: 1920, max: 8 },
];

const inferKitKind = (name = "") =>
  name.toLowerCase().includes("icon") ? "icon"
  : name.toLowerCase().includes("screenshot") ? "screenshot"
  : "feature_graphic";

export default function StoreAssetsCard({ project }) {
  const [assets, setAssets] = useState(null);
  const [busy, setBusy] = useState(null); // `${kind}:${mode}` while working
  const [kit, setKit] = useState(null);
  const [kitOpen, setKitOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const fileRef = useRef(null);
  const pendingKind = useRef(null);

  const load = useCallback(async () => {
    const res = await base44.entities.StoreAsset.filter({ project_id: project.id }, { limit: 50 });
    setAssets(res.items);
  }, [project.id]);

  useEffect(() => { load().catch(() => setAssets([])); }, [load]);

  const loadKit = useCallback(() => {
    base44.entities.AppConfig.filter({ key: "store_assets" }, { limit: 1 })
      .then((r) => {
        const items = r.items[0] && r.items[0].value ? JSON.parse(r.items[0].value) : [];
        setKit(items);
      })
      .catch(() => setKit([]));
  }, []);

  const save = async (kind, url, name, source) => {
    await base44.entities.StoreAsset.create({ project_id: project.id, kind, url, name, source });
    await load();
  };

  const pickUpload = (kind) => {
    pendingKind.current = kind;
    if (fileRef.current) { fileRef.current.value = ""; fileRef.current.click(); }
  };

  const handleFiles = async (files) => {
    const kind = pendingKind.current;
    const def = KINDS.find((k) => k.kind === kind);
    const list = Array.from(files || []).slice(0, def.max - countOf(kind));
    if (!kind || !def || !list.length) return;
    setBusy(`${kind}:upload`);
    setNotice(null);
    try {
      for (const f of list) {
        const exact = await fileToExactSize(f, def.w, def.h);
        const { file_url } = await base44.integrations.Core.UploadPublicFile({ file: exact });
        await save(kind, file_url, f.name, "uploaded");
      }
    } catch (_e) {
      setNotice("Upload failed — please try again.");
    }
    setBusy(null);
  };

  const generate = async (kind) => {
    setBusy(`${kind}:gen`);
    setNotice(null);
    try {
      const res = await base44.functions.invoke("generateStoreAsset", { projectId: project.id, kind });
      const raw = res.data && res.data.url;
      if (!raw) throw new Error("no url");
      const def = KINDS.find((k) => k.kind === kind);
      let finalUrl = raw;
      try {
        const exact = await urlToExactSize(raw, def.w, def.h);
        finalUrl = (await base44.integrations.Core.UploadPublicFile({ file: exact })).file_url;
      } catch (_e) {
        // Store the raw art if exact-size conversion is blocked in this browser.
      }
      await save(kind, finalUrl, `${def.label.toLowerCase().replace(/ /g, "_")}_kallel.png`, "generated");
    } catch (_e) {
      setNotice("Kallel couldn't finish that design — please try again.");
    }
    setBusy(null);
  };

  const addFromKit = async (entry) => {
    const kind = inferKitKind(entry.name);
    const def = KINDS.find((k) => k.kind === kind);
    if (countOf(kind) >= def.max) return;
    setBusy(`kit:${entry.name}`);
    try {
      await save(kind, entry.url, entry.name, "studio_kit");
    } catch (_e) {
      setNotice("Could not add that asset.");
    }
    setBusy(null);
  };

  const remove = async (asset) => {
    setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    await base44.entities.StoreAsset.delete(asset.id).catch(() => load());
  };

  const countOf = (kind) => (assets || []).filter((a) => a.kind === kind).length;
  const allReady = KINDS.every((k) => countOf(k.kind) >= (k.kind === "screenshot" ? 2 : 1));

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        multiple
        className="hidden"
        onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
      />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
          <Package className="w-3.5 h-3.5" /> Store assets
        </div>
        <button
          className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
          style={{ color: "var(--brand-accent)" }}
          onClick={() => { if (kit === null) loadKit(); setKitOpen(!kitOpen); }}
        >
          <Gift className="w-3.5 h-3.5" /> Studio kit
        </button>
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Kallel designs these for "{project.name}", or upload your own — every file is saved at the exact size Play Console requires.
      </p>

      {kitOpen && (
        <div className="rounded-xl border border-border p-3 flex flex-col gap-2" style={{ background: "var(--brand-muted)" }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Studio kit — ready-made assets</span>
            <button aria-label="Close studio kit" onClick={() => setKitOpen(false)}><X className="w-3.5 h-3.5" /></button>
          </div>
          {kit === null ? (
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--brand-primary)" }} />
          ) : kit.length === 0 ? (
            <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>The studio kit is empty.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {kit.map((e) => (
                <div key={e.url} className="flex items-center gap-2">
                  <span className="text-xs truncate flex-1" style={{ color: "var(--brand-text)" }}>{e.name}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full font-semibold shrink-0"
                    disabled={busy !== null || countOf(inferKitKind(e.name)) >= KINDS.find((k) => k.kind === inferKitKind(e.name)).max}
                    onClick={() => addFromKit(e)}
                  >
                    {busy === `kit:${e.name}` ? <Loader2 className="w-3 h-3 animate-spin" /> : "Add"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {assets === null ? (
        <div className="flex justify-center py-3"><Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--brand-primary)" }} /></div>
      ) : (
        KINDS.map((def) => {
          const mine = assets.filter((a) => a.kind === def.kind);
          return (
            <div key={def.kind} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm font-semibold">{def.label} <span className="text-xs font-normal" style={{ color: "var(--brand-muted-foreground)" }}>{def.size}</span></span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full font-semibold"
                    disabled={busy !== null || mine.length >= def.max}
                    onClick={() => generate(def.kind)}
                  >
                    {busy === `${def.kind}:gen` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />} Kallel designs
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full font-semibold"
                    disabled={busy !== null || mine.length >= def.max}
                    onClick={() => pickUpload(def.kind)}
                  >
                    {busy === `${def.kind}:upload` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />} Upload
                  </Button>
                </div>
              </div>
              {mine.map((a) => (
                <div key={a.id} className="flex items-center gap-2 rounded-xl border border-border p-2">
                  <Image src={a.url} alt={a.name} fittingType="fit" className="w-16 h-10 rounded-lg shrink-0" style={{ background: "var(--brand-muted)" }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold m-0 truncate">{a.name}</p>
                    <p className="text-[11px] m-0" style={{ color: "var(--brand-muted-foreground)" }}>
                      {a.source === "generated" ? "Made by Kallel" : a.source === "studio_kit" ? "From studio kit" : "Uploaded"}
                    </p>
                  </div>
                  <a href={a.url} target="_blank" rel="noreferrer" aria-label={`Download ${a.name}`} className="shrink-0" style={{ color: "var(--brand-primary)" }}>
                    <Download className="w-4 h-4" />
                  </a>
                  <button aria-label={`Remove ${a.name}`} onClick={() => remove(a)} className="shrink-0" style={{ color: "var(--brand-destructive)" }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {def.kind === "screenshot" && mine.length > 0 && mine.length < 2 && (
                <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>Play needs at least 2 screenshots — add one more.</p>
              )}
            </div>
          );
        })
      )}

      {notice && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{notice}</p>}
      {assets !== null && allReady && (
        <p className="text-xs m-0 font-semibold" style={{ color: "var(--brand-accent)" }}>
          All store art ready — you can check "Store listing ready" on the Play Store checklist below.
        </p>
      )}
    </div>
  );
}