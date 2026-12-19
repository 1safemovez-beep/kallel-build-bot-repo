import React, { useState } from "react";
import { Palette, Check } from "lucide-react";

function hexToHsl(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) throw new Error("bad hex");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let hh = 0;
  const ll = (max + min) / 2;
  const dd = max - min;
  const ss = dd === 0 ? 0 : dd / (1 - Math.abs(2 * ll - 1));
  if (dd !== 0) {
    if (max === r) hh = 60 * (((g - b) / dd) % 6);
    else if (max === g) hh = 60 * ((b - r) / dd + 2);
    else hh = 60 * ((r - g) / dd + 4);
  }
  if (hh < 0) hh += 360;
  return { h: hh, s: Math.round(ss * 100), l: Math.round(ll * 100) };
}

function hslToHex(h, s, l) {
  const S = s / 100;
  const L = l / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = L - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const to = (v) => {
    const n = Math.round((v + m) * 255);
    return Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
  };
  return `#${to(r)}${to(g)}${to(b)}`;
}

// Brighter and darker stops around each base color.
const STOPS = [30, 15, 0, -15, -30];

function shadeHex(hex, amt) {
  try {
    const { h, s, l } = hexToHsl(hex);
    return hslToHex(h, Math.min(100, s + (amt > 0 ? 4 : 0)), Math.max(0, Math.min(100, l + amt)));
  } catch (_e) {
    return hex;
  }
}

export default function ColorScaleCard({ palette }) {
  const [copied, setCopied] = useState("");
  const colors = String(palette || "").split(",").map((c) => c.trim()).filter(Boolean).slice(0, 6);
  if (!colors.length) return null;

  const copy = async (hex) => {
    try { await navigator.clipboard.writeText(hex); } catch (_e) { /* clipboard blocked */ }
    setCopied(hex);
    setTimeout(() => setCopied(""), 1200);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex items-center gap-2 font-heading font-semibold">
        <Palette className="w-4 h-4" />
        Color scale
      </div>
      <div className="mt-3 flex flex-col gap-3">
        {colors.map((hex) => (
          <div key={hex}>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-4 h-4 rounded-full border shrink-0" style={{ background: hex, borderColor: "var(--brand-border)" }} />
              <span className="font-mono text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{hex.toUpperCase()}</span>
              <span className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>base</span>
            </div>
            <div className="flex gap-1.5">
              {STOPS.map((amt) => {
                const s = shadeHex(hex, amt);
                return (
                  <button
                    key={amt}
                    title={`${s.toUpperCase()} — tap to copy`}
                    aria-label={`Copy ${s.toUpperCase()}`}
                    onClick={() => copy(s)}
                    className="flex-1 h-8 rounded-lg border transition-transform active:scale-95 flex items-center justify-center"
                    style={{ background: s, borderColor: "var(--brand-border)" }}
                  >
                    {copied === s ? <Check className="w-3.5 h-3.5 text-white" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}