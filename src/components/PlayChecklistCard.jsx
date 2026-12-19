import React, { useEffect, useRef, useState } from "react";
import { ClipboardCheck, CheckCircle2, Circle, Loader2, Link2, Paperclip, Plus, X, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import Robot3D from "@/components/Robot3D";
import { kallelSpeak, stopSpeaking } from "@/lib/kallelSpeak";

export const MANUAL_ITEMS = [
  { key: "privacy_policy", label: "Privacy policy URL", hint: "Required for every app — host it anywhere public." },
  { key: "data_safety", label: "Data safety form completed", hint: "Play Console → App content → Data safety." },
  { key: "content_rating", label: "Content rating questionnaire (IARC)", hint: "Play Console → App content → Content rating." },
  { key: "store_listing", label: "Store listing ready", hint: "Name (≤30), short description (≤80), 512×512 icon, 2+ screenshots, feature graphic 1024×500." },
  { key: "target_audience", label: "Target audience declared", hint: "Appeals to kids? Extra family-policy rules apply." },
  { key: "closed_test", label: "Closed test: 12 testers for 14 days", hint: "Required for new personal developer accounts before production access." },
];

export default function PlayChecklistCard({ project, onChanged, reloadSignal }) {
  const [state, setState] = useState(null); // key -> { done, value, id }
  const [savingKey, setSavingKey] = useState(null);
  const [editingKey, setEditingKey] = useState(null);
  const [draftValue, setDraftValue] = useState("");
  const [uploadingKey, setUploadingKey] = useState(null);
  const [botBusy, setBotBusy] = useState(false);
  const [botResult, setBotResult] = useState(null);
  const [botSpeaking, setBotSpeaking] = useState(false);
  const [lastSpoken, setLastSpoken] = useState("");
  const [drafts, setDrafts] = useState(null);
  const [generatingPolicy, setGeneratingPolicy] = useState(false);
  const [policyError, setPolicyError] = useState(null);

  useEffect(() => {
    let alive = true;
    base44.entities.PlayChecklistItem.filter({ project_id: project.id }, { limit: 50 })
      .then((res) => {
        if (!alive) return;
        const map = {};
        for (const it of res.items) map[it.item_key] = { done: !!it.done, value: it.value || "", id: it.id };
        setState(map);
      })
      .catch(() => alive && setState({}));
    return () => { alive = false; };
  }, [project.id, reloadSignal]);

  // Auto checks: AAB is ready as soon as a bundle exists in the vault (or the
  // project is past release), and the package name is always generated
  // uniquely from the project name.
  const aabReady = (project.revision_count || 0) > 0 || ["promoted", "shipped"].includes(project.status);
  const autoDone = aabReady ? 2 : 1;
  const total = MANUAL_ITEMS.length + 2;
  const manualDone = state ? MANUAL_ITEMS.filter((i) => {
    const e = state[i.key];
    return !!(e && e.done && (i.key !== "privacy_policy" || e.value));
  }).length : 0;
  const doneCount = autoDone + manualDone;
  const missingDocs = state
    ? MANUAL_ITEMS.filter((i) => {
        const e = state[i.key];
        return !(e && e.done && (i.key !== "privacy_policy" || e.value));
      })
    : [];
  const percent = Math.round((doneCount / total) * 100);

  const persist = async (key, next) => {
    setSavingKey(key);
    const existing = state[key];
    try {
      if (existing && existing.id) {
        await base44.entities.PlayChecklistItem.update(existing.id, { done: next.done, value: next.value });
      } else {
        const created = await base44.entities.PlayChecklistItem.create({ project_id: project.id, item_key: key, done: next.done, value: next.value });
        setState((s) => ({ ...s, [key]: { ...next, id: created.id } }));
      }
      if (onChanged) onChanged();
    } catch (_e) {
      // revert on failure
      setState((s) => ({ ...s, ...(existing ? { [key]: existing } : {}) }));
    }
    setSavingKey(null);
  };

  // A filled-in checklist value is either a URL/answer text or an uploaded
  // document stored as {"name","uri"} JSON.
  const parseDoc = (v) => {
    if (!v || v.charAt(0) !== "{") return null;
    try {
      const o = JSON.parse(v);
      return o && o.uri && o.name ? o : null;
    } catch (_e) { return null; }
  };

  const startEdit = (item, entry) => {
    setEditingKey(item.key);
    setDraftValue(entry && entry.value && entry.value.startsWith("http") ? entry.value : "");
  };

  const toggle = (key) => {
    const current = state[key] || { done: false, value: "", id: null };
    if (!current.done) {
      // Checking an item off opens the fill-in flow, so nothing counts as done
      // without its document, link or answer.
      const item = MANUAL_ITEMS.find((i) => i.key === key);
      return startEdit(item, current);
    }
    const next = { ...current, done: false };
    setState((s) => ({ ...s, [key]: next }));
    return persist(key, next);
  };

  const saveItem = async (key) => {
    const val = draftValue.trim();
    if (!val || (key === "privacy_policy" && !/^https?:\/\//.test(val))) return;
    const current = state[key] || { done: false, value: "", id: null };
    const next = { ...current, done: true, value: val };
    setState((s) => ({ ...s, [key]: next }));
    setEditingKey(null);
    return persist(key, next);
  };

  const uploadFor = async (key) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf,.png,.jpg,.jpeg,.csv,.txt,.md,.docx";
    input.onchange = async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      setUploadingKey(key);
      try {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: f });
        const next = { done: true, value: JSON.stringify({ name: f.name, uri: file_uri }) };
        setState((s) => ({ ...s, [key]: next }));
        setEditingKey(null);
        await persist(key, next);
      } catch (_e) { /* upload failed — the editor stays open */ }
      setUploadingKey(null);
    };
    input.click();
  };

  // Kallel writes the privacy policy for this build and hosts it — the
  // returned public URL is saved straight into the checklist item, so builds
  // with no website still pass the Play requirement.
  const generatePolicy = async () => {
    setGeneratingPolicy(true);
    setPolicyError(null);
    try {
      const res = await base44.functions.invoke("generatePrivacyPolicy", { projectId: project.id });
      const d = res.data || {};
      if (d.error || !d.url) throw new Error(d.error || "Could not generate the policy.");
      const current = state.privacy_policy || { done: false, value: "", id: null };
      const next = { ...current, done: true, value: d.url };
      setState((s) => ({ ...s, privacy_policy: next }));
      await persist("privacy_policy", next);
    } catch (e) {
      setPolicyError((e && e.message) || "Could not generate the privacy policy.");
    }
    setGeneratingPolicy(false);
  };

  const openDoc = async (uri) => {
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri });
      if (signed_url) window.open(signed_url, "_blank");
    } catch (_e) { /* signing failed */ }
  };

  // Kallel's spoken summary of the fill report — what it wrote, what's left.
  const summarize = (res) => {
    const f = res.filled || [];
    const h = res.needsHuman || [];
    const parts = [];
    if (f.length) parts.push(`I drafted ${f.length} item${f.length === 1 ? "" : "s"} for your review: ${f.map((x) => x.label).join(", ")}.`);
    if (h.length) parts.push(`Still needs you: ${h.map((x) => x.label).join(", ")}.`);
    if (f.length) parts.push("Review my drafts, then save the ones you approve.");
    return parts.join(" ") || "Everything on the checklist is already done. Nice work!";
  };
  const speakAgain = () => {
    if (!lastSpoken || botSpeaking) return;
    kallelSpeak(lastSpoken, { onStart: () => setBotSpeaking(true), onEnd: () => setBotSpeaking(false) });
  };

  // One tap: Kallel fills every item it can from the build chat and the
  // project, reports what still needs a human, and makes sure the tester
  // feedback Google Form exists (created in your Google account).
  const runBotFill = async () => {
    setBotBusy(true);
    setBotResult(null);
    try {
      const res = await base44.functions.invoke("botFillChecklist", { projectId: project.id, dryRun: true });
      const d = res.data || {};
      if (d.error) throw new Error(d.error);
      setDrafts((d.filled || []).map((f) => ({ ...f, keep: true, edit: f.value })));
      let formUrl = null;
      try {
        const fres = await base44.functions.invoke("projectForm", { projectId: project.id });
        const fd = fres.data || {};
        if (fd.formUrl) formUrl = fd.formUrl;
      } catch (_e) { /* form needs the Google connection — the card shows it */ }
      setBotResult({ needsHuman: d.needsHuman || [], formUrl });
      const spoken = summarize(d);
      setLastSpoken(spoken);
      kallelSpeak(spoken, { onStart: () => setBotSpeaking(true), onEnd: () => setBotSpeaking(false) });
      if (onChanged) onChanged();
    } catch (e) {
      setBotResult({ error: (e && e.message) || "Kallel couldn't fill the checklist." });
    }
    setBotBusy(false);
  };

  // Kallel drafts automatically: the moment the checklist loads with items
  // still missing, he runs the draft fill himself — the builder still
  // reviews and approves before anything saves.
  const autoRanRef = useRef("");
  useEffect(() => {
    if (!state || autoRanRef.current === project.id) return;
    autoRanRef.current = project.id;
    if (missingDocs.length === 0) return;
    runBotFill();
  }, [state, project.id]);

  // Save only the drafts the builder approved (with any edits they made).
  const applyDrafts = async () => {
    const kept = (drafts || []).filter((d) => d.keep && d.edit.trim()
      && !(d.key === "privacy_policy" && !/^https?:\/\//.test(d.edit.trim())));
    if (!kept.length) return;
    for (const d of kept) await persist(d.key, { done: true, value: d.edit.trim() });
    setDrafts(null);
    setBotResult(null);
    if (onChanged) onChanged();
  };

  const AutoRow = ({ done, label }) => (
    <div className="flex items-center gap-2 py-1.5">
      {done
        ? <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--brand-accent)" }} />
        : <Circle className="w-4 h-4 shrink-0" style={{ color: "var(--brand-border)" }} />}
      <span className="text-sm" style={{ color: done ? "var(--brand-text)" : "var(--brand-muted-foreground)" }}>{label}</span>
    </div>
  );

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
          <ClipboardCheck className="w-3.5 h-3.5" /> Play Store checklist
        </div>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto rounded-full h-7 px-3 text-xs font-semibold shrink-0"
          disabled={botBusy}
          onClick={runBotFill}
          title="Kallel drafts every item it can from your build chat — you review before anything saves"
        >
          {botBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          {botBusy ? "Kallel is drafting…" : "Let Kallel draft it"}
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--brand-muted)" }}>
          <div className="h-full rounded-full" style={{ width: `${percent}%`, background: "var(--brand-accent)" }} />
        </div>
        <span className="text-xs font-semibold shrink-0">{doneCount}/{total} · {percent}%</span>
      </div>
      {/* Which documents are still missing, at a glance */}
      {state && missingDocs.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {missingDocs.map((m) => (
            <span key={m.key} className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(232,154,30,.14)", color: "var(--brand-warning)" }}>
              Missing · {m.label}
            </span>
          ))}
        </div>
      )}
      {state && missingDocs.length === 0 && (
        <span className="text-[11px] font-semibold" style={{ color: "var(--brand-accent)" }}>All documents ready 🎉</span>
      )}

      {/* Kallel's fill report: what it wrote, and what still needs a human */}
      {botResult && !botResult.error && (
        <div className="rounded-xl p-3 flex flex-col gap-1.5" style={{ background: "var(--brand-muted)" }}>
          <div className="flex items-center gap-2">
            <Robot3D size={80} frame="full" talking={botSpeaking} thinking={botBusy} wave={botSpeaking} />
            <span className="text-[11px] font-semibold" style={{ color: "var(--brand-text)" }}>
              {botSpeaking ? "Kallel is talking…" : "Kallel"}
            </span>
            {botSpeaking ? (
              <button
                className="bb-chat-btn ml-auto"
                style={{ width: 30, height: 30 }}
                aria-label="Stop talking"
                title="Stop talking"
                onClick={() => { stopSpeaking(); setBotSpeaking(false); }}
              >
                <VolumeX className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                className="bb-chat-btn ml-auto"
                style={{ width: 30, height: 30 }}
                aria-label="Hear Kallel's summary again"
                title="Hear Kallel's summary again"
                onClick={speakAgain}
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {(botResult.filled || []).length > 0 && (
            <>
              <span className="text-[11px] font-semibold" style={{ color: "var(--brand-accent)" }}>
                Kallel filled {botResult.filled.length} item{(botResult.filled.length) === 1 ? "" : "s"} for you:
              </span>
              {botResult.filled.map((f) => (
                <p key={f.key} className="text-[11px] m-0" style={{ color: "var(--brand-text)" }}>
                  ✅ {f.label} → {String(f.value).slice(0, 80)}{String(f.value).length > 80 ? "…" : ""}
                </p>
              ))}
            </>
          )}
          {(botResult.needsHuman || []).length > 0 && (
            <>
              <span className="text-[11px] font-semibold" style={{ color: "var(--brand-warning)" }}>
                Still needs you ({botResult.needsHuman.length}):
              </span>
              {botResult.needsHuman.map((n) => (
                <p key={n.key} className="text-[11px] m-0" style={{ color: "var(--brand-muted-foreground)" }}>
                  ⚠ {n.label} · {n.reason}
                </p>
              ))}
            </>
          )}
          {botResult.formUrl && (
            <a href={botResult.formUrl} target="_blank" rel="noreferrer" className="text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: "var(--brand-primary)" }}>
              <Link2 className="w-3 h-3" /> Feedback form ready — open it
            </a>
          )}
        </div>
      )}
      {botResult && botResult.error && (
        <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{botResult.error}</p>
      )}

      {/* Kallel's drafts: nothing is saved until the builder approves here */}
      {drafts && drafts.length > 0 && (
        <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--brand-muted)" }}>
          <span className="text-[11px] font-semibold" style={{ color: "var(--brand-primary)" }}>
            Review Kallel's drafts ({drafts.length}) — edit, uncheck or save
          </span>
          {drafts.map((dr, idx) => {
            const item = MANUAL_ITEMS.find((i) => i.key === dr.key);
            return (
              <div key={dr.key} className="flex items-start gap-1.5">
                <button
                  className="mt-4 shrink-0"
                  aria-label={`Toggle ${item ? item.label : dr.key} draft`}
                  onClick={() => setDrafts((ds) => ds.map((x, i) => (i === idx ? { ...x, keep: !x.keep } : x)))}
                >
                  {dr.keep
                    ? <CheckCircle2 className="w-4 h-4" style={{ color: "var(--brand-accent)" }} />
                    : <Circle className="w-4 h-4" style={{ color: "var(--brand-muted-foreground)" }} />}
                </button>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-semibold" style={{ color: "var(--brand-text)" }}>
                    {item ? item.label : dr.key}
                  </span>
                  <Input
                    value={dr.edit}
                    onChange={(e) => setDrafts((ds) => ds.map((x, i) => (i === idx ? { ...x, edit: e.target.value } : x)))}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
              </div>
            );
          })}
          <div className="flex gap-1.5">
            <Button size="sm" className="rounded-full font-semibold shrink-0" onClick={applyDrafts}>
              Save approved
            </Button>
            <Button variant="ghost" size="sm" className="rounded-full shrink-0" onClick={() => setDrafts(null)}>
              Discard
            </Button>
          </div>
        </div>
      )}

      <AutoRow done={aabReady} label="Signed AAB bundle" />
      <AutoRow done label="Unique package name" />

      {state === null ? (
        <div className="flex justify-center py-3">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      ) : (
        MANUAL_ITEMS.map((item) => {
          const entry = state[item.key];
          // A privacy policy only counts as done once its URL is stored.
          const done = !!(entry && entry.done && (item.key !== "privacy_policy" || entry.value));
          const editing = editingKey === item.key;
          const doc = parseDoc(entry && entry.value);
          return (
            <div key={item.key}>
              <div className="flex items-start gap-2 py-1.5">
                <button
                  aria-label={`Toggle ${item.label}`}
                  className="mt-0.5 shrink-0"
                  disabled={savingKey === item.key}
                  onClick={() => toggle(item.key)}
                >
                  {savingKey === item.key
                    ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--brand-primary)" }} />
                    : done
                      ? <CheckCircle2 className="w-4 h-4" style={{ color: "var(--brand-accent)" }} />
                      : <Circle className="w-4 h-4" style={{ color: "var(--brand-muted-foreground)" }} />}
                </button>
                <div className="min-w-0">
                  <span className="text-sm" style={{ color: done ? "var(--brand-text)" : "var(--brand-muted-foreground)" }}>{item.label}</span>
                  <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>{item.hint}</p>

                  {/* Completed: show what was filled in */}
                  {done && doc && (
                    <button
                      className="text-xs mt-1 inline-flex items-center gap-1.5 p-0 bg-transparent border-0 cursor-pointer"
                      style={{ color: "var(--brand-primary)" }}
                      onClick={() => openDoc(doc.uri)}
                    >
                      <Paperclip className="w-3.5 h-3.5 shrink-0" /> {doc.name}
                    </button>
                  )}
                  {done && !doc && entry && entry.value && item.key === "privacy_policy" && (
                    <a href={entry.value} target="_blank" rel="noreferrer" className="text-xs mt-1 inline-flex items-center gap-1.5 break-all" style={{ color: "var(--brand-primary)" }}>
                      <Link2 className="w-3.5 h-3.5 shrink-0" /> {entry.value}
                    </a>
                  )}
                  {done && !doc && entry && entry.value && item.key !== "privacy_policy" && (
                    <p className="text-xs mt-1 mb-0 break-words" style={{ color: "var(--brand-text)" }}>📝 {entry.value}</p>
                  )}

                  {/* Missing: fill it in, attach it, or for the privacy policy
                      let Kallel write AND host one for this build. */}
                  {!done && !editing && (
                    <Button variant="ghost" size="sm" className="mt-1 h-7 px-3 rounded-full text-xs font-semibold" style={{ color: "var(--brand-primary)" }} onClick={() => startEdit(item, entry)}>
                      <Plus className="w-3 h-3" /> Fill in
                    </Button>
                  )}
                  {item.key === "privacy_policy" && !done && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-1 h-7 px-3 rounded-full text-xs font-semibold"
                      style={{ color: "var(--brand-accent)" }}
                      disabled={generatingPolicy}
                      onClick={generatePolicy}
                    >
                      {generatingPolicy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      {generatingPolicy ? "Kallel is writing it…" : "Kallel writes it"}
                    </Button>
                  )}
                  {policyError && item.key === "privacy_policy" && (
                    <p className="text-xs mt-1 mb-0" style={{ color: "var(--brand-destructive)" }}>{policyError}</p>
                  )}
                  {!done && editing && (
                    <div className="flex gap-1.5 mt-1.5 items-center">
                      <Input
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") saveItem(item.key); }}
                        placeholder={item.key === "privacy_policy" ? "https://your-site.com/privacy" : "Paste a link or your answer"}
                        className="h-8 text-xs"
                      />
                      <button className="bb-chat-btn" style={{ width: 30, height: 30 }} aria-label="Attach a document" title="Attach a document instead" onClick={() => uploadFor(item.key)} disabled={uploadingKey === item.key}>
                        {uploadingKey === item.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />}
                      </button>
                      <Button
                        size="sm"
                        className="rounded-full shrink-0 font-semibold"
                        disabled={savingKey === item.key || (item.key === "privacy_policy" && !/^https?:\/\//.test(draftValue.trim()))}
                        onClick={() => saveItem(item.key)}
                      >
                        {savingKey === item.key ? <Loader2 className="w-3 h-3 animate-spin" /> : "Save"}
                      </Button>
                      <button aria-label="Cancel" className="shrink-0 p-1 bg-transparent border-0 cursor-pointer" style={{ color: "var(--brand-muted-foreground)" }} onClick={() => setEditingKey(null)}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}