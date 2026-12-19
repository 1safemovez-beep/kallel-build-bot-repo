import React from "react";
import { Eye, ThumbsUp, Trash2, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function PreviewDecisionCard({ busy, onAgree, onDelete, onSendEdit, onMisunderstood }) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    onSendEdit(text);
    setDraft("");
  };
  return (
    <div className="bb-card p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Eye className="w-5 h-5" style={{ color: "var(--brand-accent)" }} />
        <h3 className="font-heading font-bold m-0 text-sm">Preview check</h3>
      </div>
      <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
        Happy with the preview? Agree to continue the build. Or type a change below and BuildBot will update the design. Deleting the build refunds all credits spent except 20.
      </p>
      {onSendEdit && (
        <div className="flex gap-2">
          <input
            className="flex-1 min-w-0 h-9 rounded-full border px-4 text-sm bg-background"
            style={{ borderColor: "var(--brand-border)" }}
            placeholder="Tell BuildBot what to change..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          />
          <Button variant="outline" className="rounded-full font-semibold" onClick={send} disabled={busy || !draft.trim()}>
            <Send className="w-4 h-4" /> Send
          </Button>
        </div>
      )}
      {onMisunderstood && (
        <button
          className="text-xs font-semibold self-start underline-offset-2 hover:underline"
          style={{ color: "var(--brand-muted-foreground)" }}
          onClick={onMisunderstood}
          disabled={busy}
        >
          BuildBot misunderstood my request — get the credit back
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        <Button className="rounded-full font-semibold" style={{ background: "var(--brand-primary)" }} onClick={() => setConfirmOpen(true)} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ThumbsUp className="w-4 h-4" />} Agree &amp; continue build
        </Button>
        <Button variant="outline" className="rounded-full font-semibold" style={{ color: "var(--brand-destructive)" }} onClick={() => setDeleteOpen(true)} disabled={busy}>
          <Trash2 className="w-4 h-4" /> Delete build
        </Button>
      </div>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Accept this preview and continue the build?</AlertDialogTitle>
            <AlertDialogDescription>
              Credits spent so far stay spent, and BuildBot moves on to the Play Doctor check.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => onAgree()}>Yes, accept</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this build and get your credits back?</AlertDialogTitle>
            <AlertDialogDescription>
              The build is removed and all credits spent on it are refunded, except 20 kept for the preview work. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="text-white"
              style={{ background: "var(--brand-destructive)" }}
              onClick={(e) => { e.preventDefault(); setDeleteOpen(false); onDelete(); }}
            >
              Delete build
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}