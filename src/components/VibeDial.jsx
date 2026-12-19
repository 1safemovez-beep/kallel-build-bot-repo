import React from "react";
import { Gauge } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";

export default function VibeDial({ vibe, onChange, onSave, saving }) {
  const mood = vibe < 35 ? "Clean" : vibe < 70 ? "Balanced" : "Playful";
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-heading font-semibold">
          <Gauge className="w-4 h-4" />
          Vibe
        </div>
        <span className="text-xs font-mono" style={{ color: "var(--brand-muted-foreground)" }}>
          {vibe}/100 · {mood}
        </span>
      </div>
      <Slider
        className="mt-4"
        value={[vibe]}
        min={0}
        max={100}
        step={1}
        onValueChange={(v) => onChange(v[0])}
        onValueCommit={() => onSave && onSave()}
      />
      <div className="flex justify-between text-xs mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        <span>Clean</span>
        <span>Balanced</span>
        <span>Playful</span>
      </div>
      <div className="text-center mt-3">
        <Button variant="ghost" className="rounded-full font-semibold" style={{ color: "var(--brand-primary)" }} onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : "Save vibe"}
        </Button>
      </div>
    </div>
  );
}