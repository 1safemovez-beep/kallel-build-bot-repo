import React, { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { base44 } from "@/api/base44Client";

const CATEGORIES = ["Web app", "AI app", "Offline template", "Game", "Tool"];

// Admin dialog: save a reusable template with project settings and agent
// personality. Appears in the Library's Templates tab.
export default function NewTemplateDialog({ open, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: "", blurb: "", description: "", category: "Web app",
    vibe: "50", palette: "", bot_name: "", bot_personality: "",
  });
  const [saving, setSaving] = useState(false);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const submit = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    const created = await base44.entities.Template.create({
      name: form.name.trim(),
      blurb: form.blurb.trim(),
      description: form.description.trim(),
      category: form.category,
      vibe: Math.min(100, Math.max(0, Number(form.vibe) || 50)),
      palette: form.palette.trim(),
      bot_name: form.bot_name.trim(),
      bot_personality: form.bot_personality.trim(),
      active: true,
    });
    setSaving(false);
    setForm({ name: "", blurb: "", description: "", category: "Web app", vibe: "50", palette: "", bot_name: "", bot_personality: "" });
    if (onCreated) onCreated(created);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New template</DialogTitle>
          <DialogDescription>
            Saved settings load into any new build: project basics, starting vibe and palette, and the agent's personality.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-name">Name</Label>
            <Input id="tpl-name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Clean SaaS dashboard" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-blurb">Short description</Label>
            <Input id="tpl-blurb" value={form.blurb} onChange={(e) => set("blurb", e.target.value)} placeholder="One line shown on the card" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-desc">Seed idea description</Label>
            <Textarea id="tpl-desc" value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="What the project starts describing" rows={3} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => set("category", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-vibe">Starting vibe (0-100)</Label>
            <Input id="tpl-vibe" type="number" min="0" max="100" value={form.vibe} onChange={(e) => set("vibe", e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-palette">Palette (comma-separated hex)</Label>
            <Input id="tpl-palette" value={form.palette} onChange={(e) => set("palette", e.target.value)} placeholder="#5B4BFF, #1FBF8F, #15132B" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-botname">Agent name (optional)</Label>
            <Input id="tpl-botname" value={form.bot_name} onChange={(e) => set("bot_name", e.target.value)} placeholder="e.g. Nova" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tpl-personality">Agent personality (optional)</Label>
            <Textarea id="tpl-personality" value={form.bot_personality} onChange={(e) => set("bot_personality", e.target.value)} placeholder="e.g. warm, concise, always suggests the next step" rows={2} />
          </div>
          <Button className="rounded-full" onClick={submit} disabled={!form.name.trim() || saving}>
            {saving ? "Saving…" : "Save template"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}