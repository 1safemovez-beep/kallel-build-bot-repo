import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { parseAnswer } from "@/lib/playForms";

// One real Play Console question: label, the question itself, help, and an
// answer control (Yes/No buttons or a text input) that saves on submit.
export default function PlayAnswerField({ field, value, saving, onSave }) {
  const [text, setText] = useState(value || "");
  const [error, setError] = useState("");
  useEffect(() => {
    setText(value || "");
    setError("");
  }, [value]);

  const save = async (raw) => {
    const parsed = parseAnswer(field.kind, raw);
    if (!parsed.ok) {
      setError(parsed.error || "That answer can't be used.");
      return;
    }
    setError("");
    await onSave(parsed.value);
  };

  const answered = Boolean(value);
  const placeholder = field.kind === "url" ? "https://..." : field.kind === "min_testers" ? "12" : "Your answer";

  return (
    <div className="py-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-medium" style={{ color: "var(--brand-text)" }}>{field.label}</span>
        {answered && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--brand-accent)" }} />}
      </div>
      <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>{field.question}</p>
      <p className="text-[11px] m-0 mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>{field.help}</p>

      {field.kind === "yesno" ? (
        <div className="flex gap-1.5 mt-1.5 items-center">
          {["yes", "no"].map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={saving}
              onClick={() => save(opt)}
              className="rounded-full px-3 h-7 text-xs font-semibold border"
              style={value === opt
                ? { background: "var(--brand-primary)", color: "#fff", borderColor: "var(--brand-primary)" }
                : { background: "var(--brand-surface)", color: "var(--brand-text)", borderColor: "var(--brand-border)" }}
            >
              {opt === "yes" ? "Yes" : "No"}
            </button>
          ))}
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "var(--brand-primary)" }} />}
        </div>
      ) : (
        <div className="flex gap-1.5 mt-1.5 items-center">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") save(text); }}
            placeholder={placeholder}
            className="h-8 text-xs"
          />
          <Button
            size="sm"
            className="rounded-full shrink-0 font-semibold"
            disabled={saving || !text.trim() || text.trim() === (value || "")}
            onClick={() => save(text)}
          >
            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : answered ? "Update" : "Save"}
          </Button>
        </div>
      )}
      {error && <p className="text-[11px] mt-1 mb-0" style={{ color: "var(--brand-destructive)" }}>{error}</p>}
    </div>
  );
}