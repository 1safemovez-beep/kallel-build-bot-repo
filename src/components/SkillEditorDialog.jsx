import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";

// Wizard steps a skill can attach to; empty selection = every step.
const SKILL_STEPS = [
  { key: "describe", label: "Describe" },
  { key: "design", label: "Design" },
  { key: "tune", label: "Preview" },
  { key: "doctor", label: "Play Doctor" },
  { key: "vault", label: "Vault" },
  { key: "promote", label: "Promote" },
  { key: "bubblewrap", label: "AAB" },
  { key: "cert", label: "Signing" },
  { key: "container", label: "Container" },
  { key: "source", label: "Source" },
];

export default function SkillEditorDialog({ open, skill, onClose, onSaved }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [steps, setSteps] = useState([]);
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(skill ? skill.name || "" : "");
    setDescription(skill ? skill.description || "" : "");
    setPrompt(skill ? skill.prompt || "" : "");
    setSteps(skill && Array.isArray(skill.steps) ? skill.steps : []);
    setEnabled(skill ? skill.enabled !== false : true);
    setErr("");
  }, [open, skill]);

  const toggleStep = (key) =>
    setSteps((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const save = async () => {
    if (!name.trim() || !prompt.trim()) {
      setErr("Give the skill a name and its instruction text.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim().slice(0, 80),
        description: description.trim().slice(0, 200),
        prompt: prompt.trim(),
        steps,
        enabled,
      };
      if (skill) await base44.entities.AgentSkill.update(skill.id, payload);
      else await base44.entities.AgentSkill.create(payload);
      onSaved();
      onClose();
    } catch (e) {
      setErr((e && e.message) || "Could not save the skill.");
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bb-scrollbar">
        <DialogHeader>
          <DialogTitle className="font-heading">{skill ? "Edit skill" : "New skill"}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="skill-name">Name</Label>
            <Input id="skill-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Play Store copy expert" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="skill-desc">What it does (for your list)</Label>
            <Input id="skill-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="One line, optional" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="skill-prompt">Prompt text — BuildBot follows this</Label>
            <Textarea
              id="skill-prompt"
              rows={6}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Write plain instructions, e.g. 'When writing release notes, always mention data safety first and keep them under 120 words.'"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Applies to these build steps</Label>
            <div className="flex flex-wrap gap-1.5">
              {SKILL_STEPS.map(({ key, label }) => {
                const on = steps.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleStep(key)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors"
                    style={{
                      background: on ? "var(--brand-primary)" : "var(--brand-surface)",
                      color: on ? "var(--brand-on-primary)" : "var(--brand-text)",
                      borderColor: on ? "var(--brand-primary)" : "var(--brand-border)",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Pick none to apply the skill on every step.
            </p>
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="skill-enabled">Enabled</Label>
            <Switch id="skill-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>
          {err && <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{err}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" className="rounded-full" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} {skill ? "Save changes" : "Create skill"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}