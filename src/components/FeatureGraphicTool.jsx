import React, { useState } from "react";
import { Palette, Loader2, Check, Download, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Image } from "@/components/ui/image";
import { base44 } from "@/api/base44Client";
import { urlToExactSize } from "@/lib/fitImage";

// Style presets Kallel can design the banner in.
const STYLES = [
  { id: "bold", label: "Bold flat" },
  { id: "gradient", label: "Gradient glow" },
  { id: "scene", label: "Playful scene" },
  { id: "geometric", label: "Clean minimal" },
];

export default function FeatureGraphicTool({ project }) {
  const [style, setStyle] = useState("bold");
  const [headline, setHeadline] = useState(project.name || "");
  const [busy, setBusy] = useState(false);
  const [savingUrl, setSavingUrl] = useState(null);
  const [variants, setVariants] = useState([]);
  const [notice, setNotice] = useState(null);
  const [savedNote, setSavedNote] = useState(null);
  const palette = (project.palette || "").split(",").filter(Boolean);

  const generate = async () => {
    setBusy(true);
    setNotice(null);
    setSavedNote(null);
    setVariants([]);
    try {
      const results = await Promise.all(
        STYLES.slice(0, 3).map(() =>
          base44.functions.invoke("generateStoreAsset", {
            projectId: project.id,
            kind: "feature_graphic",
            style,
            text: headline.trim() || undefined,
          })
        )
      );
      const urls = [];
      for (const r of results) {
        const raw = r.data && r.data.url;
        if (!raw) continue;
        try {
          const exact = await urlToExactSize(raw, 1024, 500);
          urls.push((await base44.integrations.Core.UploadPublicFile({ file: exact })).file_url);
        } catch (_e) {
          urls.push(raw); // keep the raw art if exact-size conversion is blocked here
        }
      }
      setVariants(urls);
      if (!urls.length) setNotice("Kallel couldn't finish those designs — please try again.");
    } catch (_e) {
      setNotice("Kallel couldn't finish those designs — please try again.");
    }
    setBusy(false);
  };

  const applyVariant = async (url) => {
    setSavingUrl(url);
    setNotice(null);
    try {
      const existing = (await base44.entities.StoreAsset.filter(
        { project_id: project.id, kind: "feature_graphic" },
        { limit: 1 }
      )).items[0];
      if (existing) {
        await base44.entities.StoreAsset.update(existing.id, { url, name: "feature_graphic.png", source: "generated" });
      } else {
        await base44.entities.StoreAsset.create({
          project_id: project.id, kind: "feature_graphic", url, name: "feature_graphic.png", source: "generated",
        });
      }
      setSavedNote("Saved — it's in the Store assets panel below, ready for Play Console.");
    } catch (_e) {
      setNotice("Couldn't save that design — please try again.");
    }
    setSavingUrl(null);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
          <Palette className="w-3.5 h-3.5" /> Feature graphic
        </div>
        <span className="text-xs font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>1024×500</span>
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        The big banner at the top of your Play listing, designed in "{project.name}"'s own palette and theme.
      </p>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>Palette:</span>
        {palette.length > 0 ? palette.map((c) => (
          <span key={c} title={c} className="w-4 h-4 rounded-full border border-border" style={{ background: c.trim() }} />
        )) : (
          <span className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>default — set one in Design</span>
        )}
      </div>

      <Input
        value={headline}
        onChange={(e) => setHeadline(e.target.value)}
        maxLength={60}
        placeholder="Text on the banner (e.g. the app name)"
        className="h-9"
      />

      <div className="flex gap-1.5 flex-wrap">
        {STYLES.map((s) => (
          <button
            key={s.id}
            className="text-xs px-3 py-1.5 rounded-full font-semibold border transition-colors"
            style={style === s.id
              ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)", borderColor: "var(--brand-primary)" }
              : { background: "var(--brand-surface)", color: "var(--brand-text)", borderColor: "var(--brand-border)" }}
            onClick={() => setStyle(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <Button
        className="rounded-full font-semibold self-start"
        disabled={busy}
        onClick={generate}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        {busy ? "Kallel is designing…" : "Design 3 options"}
      </Button>

      {notice && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{notice}</p>}
      {savedNote && <p className="text-xs m-0 font-semibold" style={{ color: "var(--brand-accent)" }}>{savedNote}</p>}

      {variants.length > 0 && (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
          {variants.map((url) => (
            <div key={url} className="rounded-xl border border-border p-2 flex flex-col gap-1.5">
              <Image src={url} alt="Feature graphic option" fittingType="fit" className="w-full h-20 rounded-lg" style={{ background: "var(--brand-muted)" }} />
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  className="rounded-full font-semibold flex-1"
                  disabled={savingUrl !== null}
                  onClick={() => applyVariant(url)}
                >
                  {savingUrl === url ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Use this
                </Button>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Download this option"
                  className="inline-flex items-center justify-center w-8 rounded-full border border-border shrink-0"
                  style={{ color: "var(--brand-primary)" }}
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}