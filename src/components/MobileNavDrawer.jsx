import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import { Menu, LogOut } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import BotAvatar from "@/components/BotAvatar";
import { useBotName } from "@/lib/botProfile";

export default function MobileNavDrawer({ navItems }) {
  const [open, setOpen] = useState(false);
  const botName = useBotName();

  const logout = () => {
    base44.auth.logout();
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <button
        aria-label="Open menu"
        onClick={() => setOpen(true)}
        className="p-2 rounded-lg text-foreground hover:bg-muted shrink-0"
      >
        <Menu className="w-6 h-6" strokeWidth={1.75} />
      </button>
      <SheetContent
        side="left"
        className="w-72 bg-card border-r border-border p-0"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="h-full flex flex-col">
          <div className="flex items-center gap-3 px-5 py-5 border-b border-border">
            <BotAvatar size={40} />
            <div>
              <div className="font-heading font-bold text-foreground">{botName}</div>
              <div className="text-xs text-muted-foreground">App studio</div>
            </div>
          </div>
          <nav className="p-3 flex flex-col gap-1">
            {navItems.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-full text-sm font-semibold transition-colors ${
                    isActive ? "text-white" : "text-foreground hover:bg-muted"
                  }`
                }
                style={({ isActive }) => (isActive ? { background: "var(--brand-primary)" } : undefined)}
              >
                <Icon className="w-5 h-5" strokeWidth={1.75} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto p-4 border-t border-border">
            <Button variant="outline" className="w-full rounded-full font-semibold" onClick={logout}>
              <LogOut className="w-4 h-4" />
              Sign out
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}