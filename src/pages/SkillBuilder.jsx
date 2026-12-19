import React, { useEffect, useState } from "react";
import { Wand2, Plus, Loader2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import SkillEditorDialog from "@/components/SkillEditorDialog";
import BotProfileCard from "@/components/BotProfileCard";

const STEP_LABELS = {
  describe: "Describe",
  design: "Design",
  tune: "Preview",
  doctor: "Play Doctor",
  vault: "Vault",
  promote: "Promote",
  bubblewrap: "AAB",
  cert: "Signing",
  container: "Container",
  source: "Source",
};

export default function SkillBuilder() {
  const [allowed, setAllowed] = useState(null);
  const [skills, setSkills] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    base44.auth.me()
      .then((u) => setAllowed(!!u && u.role === "admin"))
      .catch(() => setAllowed(false));
  }, []);

  const load = () =>
    base44.entities.AgentSkill.filter({}, { sort: "-created_date", limit: 100 })
      .then((r) => setSkills(r.items))
      .catch(() => setSkills([]));

  useEffect(() => {
    if (allowed) load();
  }, [allowed]);

  if (allowed === null) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="p-8 max-w-md mx-auto text-center">
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="text-sm mt-2" style={{ color: "var(--brand-muted-foreground)" }}>
          You need an admin account to build agent skills.
        </p>
      </div>
    );
  }

  const toggle = async (s) => {
    await base44.entities.AgentSkill.update(s.id, { enabled: s.enabled === false });
    load();
  };

  const remove = async (s) => {
    await base44.entities.AgentSkill.delete(s.id);
    load();
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Wand2 className="w-6 h-6" style={{ color: "var(--brand-primary)" }} />
          <h1 className="text-3xl font-bold m-0">Agent skills</h1>
        </div>
        <Button
          className="rounded-full font-semibold"
          style={{ background: "var(--brand-primary)" }}
          onClick={() => { setEditing(null); setEditorOpen(true); }}
        >
          <Plus className="w-4 h-4" /> New skill
        </Button>
      </div>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Write plain text and it becomes instructions BuildBot, and future agents and AI builds, follow live. Toggle a skill on or off any time.
      </p>

      <div className="mt-6">
        <BotProfileCard />
      </div>

      {skills === null ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: "var(--brand-border)", borderTopColor: "var(--brand-primary)" }} />
        </div>
      ) : skills.length === 0 ? (
        <div className="bb-card p-10 mt-6 text-center">
          <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            No skills yet. Create the first one — every enabled skill is injected into BuildBot's prompt on its next message.
          </p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          {skills.map((s) => {
            const stepNames = (Array.isArray(s.steps) && s.steps.length
              ? s.steps.map((k) => STEP_LABELS[k] || k)
              : ["Every step"]);
            return (
              <div key={s.id} className="bb-card p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-heading font-bold text-base m-0">{s.name}</h3>
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          background: s.enabled === false ? "var(--brand-muted)" : "rgba(31,191,143,.12)",
                          color: s.enabled === false ? "var(--brand-muted-foreground)" : "var(--brand-accent)",
                        }}
                      >
                        {s.enabled === false ? "Off" : "On"}
                      </span>
                    </div>
                    {s.description && (
                      <p className="text-xs mt-1 mb-0" style={{ color: "var(--brand-muted-foreground)" }}>{s.description}</p>
                    )}
                  </div>
                  <Switch checked={s.enabled !== false} onCheckedChange={() => toggle(s)} />
                </div>
                <p className="text-sm m-0 whitespace-pre-wrap" style={{ color: "var(--brand-text)" }}>{s.prompt}</p>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-wrap gap-1.5">
                    {stepNames.map((label) => (
                      <span
                        key={label}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" className="rounded-full" onClick={() => { setEditing(s); setEditorOpen(true); }}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" className="rounded-full" style={{ color: "var(--brand-destructive)" }} onClick={() => remove(s)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SkillEditorDialog
        open={editorOpen}
        skill={editing}
        onClose={() => setEditorOpen(false)}
        onSaved={load}
      />
    </div>
  );
}