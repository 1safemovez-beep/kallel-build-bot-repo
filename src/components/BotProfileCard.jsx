import React, { useEffect, useState } from "react";
import { ImagePlus, Loader2, Sparkles, Check, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import BotAvatar, { setBotMascot } from "@/components/BotAvatar";
import { setBotName } from "@/lib/botProfile";
import confetti from "canvas-confetti";

const MASCOT_KEY = "bot_mascot_url";
const PERSONALITY_KEY = "bot_personality";
const NAME_KEY = "bot_name";

const STYLE_PRESETS = [
  { label: "Classic builder", prompt: "friendly blue-and-white robot wearing a yellow construction hat and tool belt, holding a small wrench" },
  { label: "Retro tin robot", prompt: "retro 1950s tin toy robot with an antenna, teal and cream paint, big round eyes" },
  { label: "Friendly companion", prompt: "round soft robot companion with big glowing eyes, indigo and mint colors, warm smile" },
  { label: "Minimal badge", prompt: "minimal geometric robot head icon, flat bold shapes, indigo and white" },
];

const TRAIT_PRESETS = [
  "Warm and encouraging",
  "Concise and direct",
  "Playful with light humor",
  "Patient teacher, explains as it goes",
  "Always suggests the next step",
];

// Admin card (Skills page): customize BuildBot's name, mascot look and
// personality traits. Saved to AppConfig; the avatar, name and replies all
// update live, and setting a mascot fires a little reveal celebration.
export default function BotProfileCard() {
  const [mascot, setMascot] = useState(null); // current saved url or "" (default)
  const [botName, setBotNameState] = useState("");
  const [prompt, setPrompt] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [personality, setPersonality] = useState("");
  const [savingPersonality, setSavingPersonality] = useState(false);
  const [personalitySaved, setPersonalitySaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([
      base44.entities.AppConfig.filter({ key: MASCOT_KEY }, { limit: 1 }),
      base44.entities.AppConfig.filter({ key: PERSONALITY_KEY }, { limit: 1 }),
      base44.entities.AppConfig.filter({ key: NAME_KEY }, { limit: 1 }),
    ])
      .then(([m, p, n]) => {
        if (!alive) return;
        setMascot((m.items[0] && m.items[0].value) || "");
        setPersonality((p.items[0] && p.items[0].value) || "");
        setBotNameState((n.items[0] && n.items[0].value) || "BuildBot");
      })
      .catch(() => alive && (setMascot(""), setPersonality(""), setBotNameState("BuildBot")));
    return () => { alive = false; };
  }, []);

  const saveAppConfig = async (key, value) => {
    const existing = await base44.entities.AppConfig.filter({ key }, { limit: 1 });
    if (existing.items[0]) await base44.entities.AppConfig.update(existing.items[0].id, { value });
    else await base44.entities.AppConfig.create({ key, value });
  };

  const celebrateReveal = () => {
    confetti({ particleCount: 120, spread: 70, origin: { y: 0.4 }, colors: ["#5B4BFF", "#1FBF8F", "#1B1838"] });
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 800);
  };

  const applyMascot = async (url) => {
    await saveAppConfig(MASCOT_KEY, url);
    setMascot(url);
    setBotMascot(url); // every chat bubble updates live
    celebrateReveal();
  };

  const saveName = async () => {
    const clean = botName.trim().slice(0, 40) || "BuildBot";
    await saveAppConfig(NAME_KEY, clean);
    setBotName(clean);
    celebrateReveal();
  };

  const generate = async () => {
    const desc = prompt.trim();
    if (!desc) return;
    setGenerating(true);
    setError("");
    try {
      const res = await base44.functions.invoke("generateMascot", { prompt: desc });
      if (res.data && res.data.url) setCandidates((c) => [res.data.url, ...c].slice(0, 4));
      else setError((res.data && res.data.error) || "Generation failed. Try again.");
    } catch (e) {
      setError((e && e.message) || "Generation failed. Try again.");
    }
    setGenerating(false);
  };

  const uploadOwn = async (file) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      await applyMascot(file_url);
    } catch (e) {
      setError((e && e.message) || "Upload failed.");
    }
    setUploading(false);
  };

  const savePersonality = async () => {
    setSavingPersonality(true);
    setPersonalitySaved(false);
    try {
      await saveAppConfig(PERSONALITY_KEY, personality.trim());
      setPersonalitySaved(true);
      setTimeout(() => setPersonalitySaved(false), 4000);
    } catch (e) {
      setError((e && e.message) || "Save failed.");
    }
    setSavingPersonality(false);
  };

  const addTrait = (trait) => {
    setPersonality((p) => {
      const parts = p.split(",").map((s) => s.trim()).filter(Boolean);
      if (parts.some((s) => s.toLowerCase() === trait.toLowerCase())) return p;
      return [...parts, trait].join(", ");
    });
  };

  return (
    <div className="bb-card p-6 flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}>
          <UserRound className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-heading font-bold text-lg m-0">Bot profile</h2>
          <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Make BuildBot look, sound and speak like yours. Changes apply live.
          </p>
        </div>
      </div>

      {/* Name */}
      <div className="flex flex-col gap-2">
        <div className="text-sm font-semibold">Bot name</div>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={40}
            placeholder="BuildBot"
            value={botName}
            onChange={(e) => setBotNameState(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveName()}
            className="h-10 w-full max-w-xs rounded-full border px-4 text-sm bg-background"
            style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
          />
          <Button
            className="rounded-full font-semibold shrink-0"
            style={{ background: "var(--brand-primary)" }}
            disabled={!botName.trim()}
            onClick={saveName}
          >
            <Check className="w-4 h-4" /> Rename
          </Button>
        </div>
        <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
          Shows in the chat header and the bot introduces itself with it.
        </p>
      </div>

      <div style={{ height: 1, background: "var(--brand-border)" }} />

      {/* Appearance */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <BotAvatar size={56} celebrate={celebrate} />
          <div>
            <div className="text-sm font-semibold">Appearance</div>
            <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              {mascot === null ? "Checking…" : mascot ? "Custom mascot active" : "Default mascot (blue builder robot)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STYLE_PRESETS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="text-[11px] font-semibold px-3 py-1.5 rounded-full"
              style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}
              onClick={() => setPrompt(s.prompt)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Describe a look, e.g. a fox in a hard hat with goggles"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && generate()}
            className="h-10 w-full rounded-full border px-4 text-sm bg-background"
            style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
          />
          <Button
            className="rounded-full font-semibold shrink-0"
            style={{ background: "var(--brand-primary)" }}
            disabled={generating || !prompt.trim()}
            onClick={generate}
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Generate
          </Button>
        </div>

        {candidates.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {candidates.map((url) => (
              <div key={url} className="flex flex-col items-center gap-1.5">
                <img src={url} alt="Mascot option" className="w-16 h-16 rounded-full object-cover border" style={{ borderColor: "var(--brand-border)" }} />
                <button
                  type="button"
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
                  style={{ background: "rgba(31,191,143,.12)", color: "var(--brand-accent)" }}
                  onClick={() => applyMascot(url)}
                >
                  Use
                </button>
              </div>
            ))}
          </div>
        )}

        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer w-fit" style={{ color: "var(--brand-primary)" }}>
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
          Upload your own
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadOwn(e.target.files && e.target.files[0])} />
        </label>
      </div>

      <div style={{ height: 1, background: "var(--brand-border)" }} />

      {/* Personality */}
      <div className="flex flex-col gap-3">
        <div>
          <div className="text-sm font-semibold">Personality traits</div>
          <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            Your bot uses these in every reply, on top of your skills. Takes effect on its next message.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TRAIT_PRESETS.map((t) => (
            <button
              key={t}
              type="button"
              className="text-[11px] font-semibold px-3 py-1.5 rounded-full"
              style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}
              onClick={() => addTrait(t)}
            >
              + {t}
            </button>
          ))}
        </div>
        <textarea
          rows={3}
          placeholder="e.g. warm, concise, playful; call the user boss; always end with the next build step"
          value={personality}
          onChange={(e) => setPersonality(e.target.value)}
          className="w-full rounded-xl border p-3 text-sm bg-background resize-y"
          style={{ borderColor: "var(--brand-border)", color: "var(--brand-text)" }}
        />
        <div className="flex items-center gap-3">
          <Button
            className="rounded-full font-semibold w-fit"
            style={{ background: "var(--brand-primary)" }}
            disabled={savingPersonality || !personality.trim()}
            onClick={savePersonality}
          >
            {savingPersonality ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save traits
          </Button>
          {personalitySaved && <span className="text-xs" style={{ color: "var(--brand-accent)" }}>Saved. Your bot picks it up next message.</span>}
        </div>
      </div>

      {error && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}
    </div>
  );
}