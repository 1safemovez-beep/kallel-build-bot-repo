import React, { useEffect, useState } from "react";
import { Loader2, ListChecks } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { PLAY_FORMS } from "@/lib/playForms";
import PlayAnswerField from "@/components/playanswers/PlayAnswerField";
import PlayPushChoices from "@/components/playanswers/PlayPushChoices";

// The real Google Play Console questions, answered right here. Each answer is
// saved as a PlayChecklistItem ("form.field"); a form's summary record ("form")
// checks off once every one of its questions is answered — the same records the
// chat flow and the Play Store checklist card read.
export default function PlayAnswersForm({ project, onChanged, reloadSignal }) {
  const [items, setItems] = useState(null); // item_key -> { id, done, value }
  const [savingKey, setSavingKey] = useState(null);

  useEffect(() => {
    let alive = true;
    base44.entities.PlayChecklistItem.filter({ project_id: project.id }, { limit: 100 })
      .then((res) => {
        if (!alive) return;
        const map = {};
        for (const it of res.items) map[it.item_key] = { id: it.id, done: !!it.done, value: it.value || "" };
        setItems(map);
      })
      .catch(() => alive && setItems({}));
    return () => { alive = false; };
  }, [project.id, reloadSignal]);

  const upsert = async (map, key, value, done = true) => {
    const existing = map[key];
    if (existing && existing.id) {
      await base44.entities.PlayChecklistItem.update(existing.id, { done, value });
      return { ...existing, done, value };
    }
    const created = await base44.entities.PlayChecklistItem.create({ project_id: project.id, item_key: key, done, value });
    return { id: created.id, done, value };
  };

  const saveAnswer = async (form, field, value) => {
    const recKey = `${form.key}.${field.key}`;
    setSavingKey(recKey);
    const next = { ...items };
    try {
      next[recKey] = await upsert(next, recKey, value);
      // A form checks off once every one of its questions is answered.
      const allDone = form.fields.every((f) => {
        const rec = next[`${form.key}.${f.key}`];
        return !!(rec && rec.done && rec.value);
      });
      if (allDone) {
        const summaryValue = form.key === "privacy_policy" ? next["privacy_policy.url"].value : "Completed";
        next[form.key] = await upsert(next, form.key, summaryValue);
      }
      setItems(next);
      if (onChanged) onChanged();
    } catch (_e) {
      // Saving failed — the field keeps its previous answer.
    }
    setSavingKey(null);
  };

  const total = PLAY_FORMS.reduce((n, f) => n + f.fields.length, 0);
  const answered = items
    ? PLAY_FORMS.reduce((n, f) => n + f.fields.filter((fl) => {
        const rec = items[`${f.key}.${fl.key}`];
        return !!(rec && rec.done && rec.value);
      }).length, 0)
    : 0;
  const answers = {};
  if (items) {
    for (const [k, v] of Object.entries(items)) {
      if (k.includes(".") && v.done && v.value) answers[k] = v.value;
    }
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
        <ListChecks className="w-3.5 h-3.5" /> Play Console answers
        {items && (
          <span className="ml-auto normal-case font-semibold" style={{ color: "var(--brand-muted-foreground)" }}>{answered}/{total} answered</span>
        )}
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        The real questions Google Play asks for this release. Answer them here — then let the bot push your store listing to Google, or copy the answers into Play Console yourself.
      </p>
      {items === null ? (
        <div className="flex justify-center py-3">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: "var(--brand-primary)" }} />
        </div>
      ) : (
        <>
          {PLAY_FORMS.map((form) => (
            <div key={form.key} className="border-t pt-2 first:border-t-0 first:pt-0" style={{ borderColor: "var(--brand-border)" }}>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold" style={{ color: "var(--brand-text)" }}>{form.label}</span>
                {form.botPushes && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold" style={{ background: "rgba(31,191,143,.14)", color: "var(--brand-accent)" }}>
                    bot pushes
                  </span>
                )}
              </div>
              <span className="text-[10px] block" style={{ color: "var(--brand-muted-foreground)" }}>{form.consoleHint}</span>
              {form.fields.map((field) => {
                const rec = items[`${form.key}.${field.key}`];
                return (
                  <PlayAnswerField
                    key={field.key}
                    field={field}
                    value={rec && rec.done ? rec.value : ""}
                    saving={savingKey === `${form.key}.${field.key}`}
                    onSave={(v) => saveAnswer(form, field, v)}
                  />
                );
              })}
            </div>
          ))}
          <PlayPushChoices project={project} answers={answers} />
        </>
      )}
    </div>
  );
}