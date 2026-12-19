import React from "react";
import { Check } from "lucide-react";
import { WIZARD_STEPS } from "@/lib/steps";

export default function WizardSteps({ current, onSelect }) {
  const idx = WIZARD_STEPS.findIndex((s) => s.key === current);
  const currentLabel = (WIZARD_STEPS[idx] || {}).label || current;
  const pct = Math.round(((idx + 1) / WIZARD_STEPS.length) * 100);
  return (
    <div className="bb-scrollbar overflow-x-auto">
      <div className="flex items-center gap-1 min-w-max pb-1">
        {WIZARD_STEPS.map((s, i) => {
          const done = i < idx;
          const active = i === idx;
          return (
            <div key={s.key} className="flex items-center shrink-0">
              {i > 0 && <div className="h-px w-4 shrink-0" style={{ background: "var(--brand-border)" }} />}
              <div
                role={done ? "button" : undefined}
                tabIndex={done ? 0 : undefined}
                aria-label={done ? `Go back to ${s.label}` : undefined}
                onClick={done && onSelect ? () => onSelect(s.key) : undefined}
                onKeyDown={(e) => { if (done && onSelect && e.key === "Enter") onSelect(s.key); }}
                className={"flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap shrink-0" + (done && onSelect ? " cursor-pointer hover:opacity-80" : "")}
                style={
                  active
                    ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" }
                    : { background: done ? "var(--brand-muted)" : "transparent", color: done ? "var(--brand-text)" : "var(--brand-muted-foreground)" }
                }
              >
                <span
                  className="flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold"
                  style={done
                    ? { background: "var(--brand-accent)", color: "var(--brand-text)" }
                    : active
                      ? { background: "rgba(255,255,255,.25)", color: "var(--brand-on-primary)" }
                      : { background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}
                >
                  {done ? <Check className="w-3 h-3" strokeWidth={3} /> : i + 1}
                </span>
                {s.label}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 mt-2">
        <div
          className="flex-1 h-2 rounded-full overflow-hidden"
          style={{ background: "var(--brand-muted)" }}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={`Build progress: step ${idx + 1} of ${WIZARD_STEPS.length}`}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${pct}%`,
              background: "var(--brand-primary)",
              transition: "width .35s ease",
            }}
          />
        </div>
        <span
          className="text-xs font-semibold whitespace-nowrap"
          style={{ color: "var(--brand-muted-foreground)" }}
        >
          Step {idx + 1} of {WIZARD_STEPS.length} · {currentLabel}
        </span>
      </div>
    </div>
  );
}