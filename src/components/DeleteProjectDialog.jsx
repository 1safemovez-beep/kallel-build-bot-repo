import React, { useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { base44 } from "@/api/base44Client";

export default function DeleteProjectDialog({ project, open, onClose, onDeleted }) {
  const [busy, setBusy] = useState(false);

  const del = async () => {
    if (!project || busy) return;
    setBusy(true);
    try {
      await base44.entities.ChatMessage.deleteMany({ project_id: project.id });
      await base44.entities.Issue.deleteMany({ project_id: project.id });
      await base44.entities.Revision.deleteMany({ project_id: project.id });
      await base44.entities.Release.deleteMany({ project_id: project.id });
      await base44.entities.Project.delete(project.id);
    } finally {
      setBusy(false);
      onClose();
      if (onDeleted) onDeleted();
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{project ? project.name : ""}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the project along with all of its chats, doctor checks, revisions and releases. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="text-white"
            style={{ background: "var(--brand-destructive)" }}
            onClick={(e) => { e.preventDefault(); del(); }}
          >
            {busy ? "Deleting…" : "Delete project"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}