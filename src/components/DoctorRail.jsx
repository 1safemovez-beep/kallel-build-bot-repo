import React, { useEffect, useRef, useState } from "react";

function useCountUp(target) {
  const [value, setValue] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const fromVal = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(fromVal + (target - fromVal) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

export default function DoctorRail({ score, issues }) {
  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const ready = score >= 80;
  const started = score > 0;
  const title = ready ? "Ready to wrap" : started ? "Almost ready to wrap" : "Not ready yet";
  const display = useCountUp(score);
  const ring = ready ? "var(--brand-accent)" : started ? "var(--brand-warning)" : "var(--brand-destructive)";
  const R = 27;
  const C = 2 * Math.PI * R;

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0" style={{ width: 64, height: 64 }}>
          <svg viewBox="0 0 64 64" width="64" height="64" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="32" cy="32" r={R} fill="none" stroke="var(--brand-muted)" strokeWidth="5" />
            <circle
              cx="32" cy="32" r={R} fill="none"
              stroke={ring} strokeWidth="5" strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - (display || 0) / 100)}
              style={{ transition: "stroke-dashoffset .1s linear" }}
            />
          </svg>
          <span
            className="absolute inset-0 flex items-center justify-center font-heading font-bold"
            style={{ fontSize: 20, color: "var(--brand-text)" }}
          >
            {display}
          </span>
        </div>
        <div>
          <h3 className="font-heading text-lg font-bold m-0">{title}</h3>
          <div className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>
            {errors} error{errors === 1 ? "" : "s"} · {warnings} warning{warnings === 1 ? "" : "s"}
          </div>
        </div>
      </div>
      {issues.length > 0 && (
        <ul className="list-none m-0 p-0 border-t border-border">
          {issues.slice(0, 6).map((i) => (
            <li key={i.id} className="flex items-center gap-2 py-2 border-b border-border text-sm last:border-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  background:
                    i.severity === "error" ? "var(--brand-destructive)"
                      : i.severity === "warning" ? "var(--brand-warning)"
                        : "var(--brand-accent)",
                }}
              />
              {i.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}