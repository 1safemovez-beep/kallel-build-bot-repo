import React, { useEffect, useState } from "react";
import { LogOut, Trash2, UserRound, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { base44 } from "@/api/base44Client";

export default function AccountCard() {
  const [user, setUser] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Reload on window focus so the plan and credit balance refresh right after
    // the buyer returns from the payment flow.
    const load = () => base44.auth.me().then(setUser).catch(() => {});
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  const removeAll = async () => {
    if (!user || busy) return;
    setBusy(true);
    const scope = { created_by_id: user.id };
    await base44.entities.ChatMessage.deleteMany(scope);
    await base44.entities.Issue.deleteMany(scope);
    await base44.entities.Revision.deleteMany(scope);
    await base44.entities.Release.deleteMany(scope);
    await base44.entities.Project.deleteMany(scope);
    setBusy(false);
    setConfirmOpen(false);
    setDone(true);
  };

  return (
    <div className="bb-card p-6 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}>
          <UserRound className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-heading font-bold m-0">Account</h3>
          <p className="text-xs m-0" style={{ color: "var(--brand-muted-foreground)" }}>
            {user ? `${user.full_name || user.email}` : "Loading…"}
          </p>
        </div>
        <Button variant="outline" className="rounded-full ml-auto" onClick={() => base44.auth.logout("/")}>
          <LogOut className="w-4 h-4" /> Sign out
        </Button>
      </div>

      {user && (
        <div className="border-t border-border pt-4 flex items-center gap-4 flex-wrap text-sm">
          <span className="font-semibold">
            Plan: <span style={{ color: "var(--brand-primary)" }}>{user.plan || "Free"}</span>
          </span>
          <span className="font-semibold inline-flex items-center gap-1.5">
            <Coins className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
            {Number(user.build_credits || 0).toLocaleString()} build credits
          </span>
        </div>
      )}

      <div className="border-t border-border pt-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-sm font-semibold">Remove my data</div>
          <p className="text-xs mt-0.5" style={{ color: "var(--brand-muted-foreground)" }}>
            {done
              ? "All of your projects and related data have been deleted."
              : "Permanently deletes every project you created, with all chats, checks, revisions and releases."}
          </p>
        </div>
        <Button
          variant="outline"
          className="rounded-full shrink-0"
          style={{ borderColor: "var(--brand-destructive)", color: "var(--brand-destructive)" }}
          onClick={() => setConfirmOpen(true)}
          disabled={busy}
        >
          <Trash2 className="w-4 h-4" /> Delete my data
        </Button>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={(o) => !o && setConfirmOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all your data?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes every project you created, along with all chats, doctor checks, revisions and releases. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="text-white"
              style={{ background: "var(--brand-destructive)" }}
              onClick={(e) => { e.preventDefault(); removeAll(); }}
            >
              {busy ? "Deleting…" : "Delete everything"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}