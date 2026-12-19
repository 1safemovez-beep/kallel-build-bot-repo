import React, { useEffect, useState } from "react";
import { Outlet, NavLink, Link } from "react-router-dom";
import { LayoutGrid, Archive, Sparkles, Settings as SettingsIcon, BookOpen, KeyRound, CreditCard, BarChart3, UserPlus, Activity, Wand2, Rocket, Smartphone } from "lucide-react";
import TermsGate from "@/components/TermsGate";
import MobileNavDrawer from "@/components/MobileNavDrawer";
import { base44 } from "@/api/base44Client";
import BotAvatar from "@/components/BotAvatar";
import { useBotName } from "@/lib/botProfile";

const NAV = [
  { label: "Projects", path: "/", icon: LayoutGrid },
  { label: "Library", path: "/library", icon: Archive },
  { label: "Releases", path: "/releases", icon: Sparkles },
  { label: "Pipeline", path: "/pipeline", icon: Rocket },
  { label: "Pricing", path: "/pricing", icon: CreditCard },
  { label: "Settings", path: "/settings", icon: SettingsIcon },
  { label: "README", path: "/about", icon: BookOpen },
];

const navClass = ({ isActive }) =>
  `flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-semibold transition-colors ${
    isActive ? "text-white" : "text-foreground hover:bg-muted"
  }`;

const navStyle = (isActive) => (isActive ? { background: "var(--brand-primary)" } : undefined);

export default function Layout() {
  const [isAdmin, setIsAdmin] = useState(false);
  const botName = useBotName();
  useEffect(() => {
    base44.auth.me()
      .then((u) => setIsAdmin(!!u && u.role === "admin"))
      .catch(() => {});
  }, []);
  const navItems = isAdmin ? [...NAV, { label: "Skills", path: "/skills", icon: Wand2 }, { label: "Analytics", path: "/analytics", icon: Activity }, { label: "Reports", path: "/reports", icon: BarChart3 },   { label: "Access codes", path: "/admin-codes", icon: KeyRound },    { label: "Testers", path: "/testers", icon: UserPlus }, { label: "Tester dashboard", path: "/tester-dashboard", icon: Smartphone }] : NAV;

  return (
    <div className="min-h-screen flex" style={{ background: "var(--brand-background)" }}>
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-border shrink-0">
        <Link to="/" className="flex items-center gap-3 px-5 py-5 border-b border-border">
          <BotAvatar size={40} />
          <div>
            <div className="font-heading font-bold text-foreground">{botName}</div>
            <div className="text-xs text-muted-foreground">App studio</div>
          </div>
        </Link>
        <nav className="p-3 flex flex-col gap-1">
          {navItems.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === "/"} className={navClass} style={navStyle}>
              <Icon className="w-5 h-5" strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto m-4 p-4 rounded-lg flex items-start gap-3" style={{ background: "var(--brand-muted)" }}>
          <BotAvatar size={36} className="mt-0.5" />
          <div>
            <div className="text-sm font-semibold" style={{ color: "var(--brand-text)" }}>
              {botName} is ready to build.
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
              Every revision is bubble-wrapped and hash-verified in your library vault.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-card border-b border-border">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <BotAvatar size={32} />
            <div>
              <div className="font-heading font-bold text-foreground">{botName}</div>
              <div className="text-[10px] text-muted-foreground">App studio</div>
            </div>
          </Link>
          <MobileNavDrawer navItems={navItems} />
        </header>
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
      <TermsGate />
    </div>
  );
}