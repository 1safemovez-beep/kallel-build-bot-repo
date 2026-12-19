import React from "react";
import GithubCard from "@/components/GithubCard";
import AccountCard from "@/components/AccountCard";
import AnalyticsCard from "@/components/AnalyticsCard";
import FernetKeyCard from "@/components/FernetKeyCard";
import BotProfileCard from "@/components/BotProfileCard";

export default function Settings() {
  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto w-full">
      <h1 className="text-3xl font-bold m-0">Settings</h1>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Connect the services BuildBot uses when it ships your builds.
      </p>

      <div className="mt-6 flex flex-col gap-5">
        <BotProfileCard />
        <GithubCard />
        <AccountCard />
        <AnalyticsCard />
        <FernetKeyCard />
        <div className="bb-card p-6 flex flex-col gap-2">
          <h3 className="font-heading font-bold m-0">How the GitHub sync works</h3>
          <ul className="text-sm m-0 pl-5" style={{ color: "var(--brand-muted-foreground)" }}>
            <li>Each project gets its own private repository, created on first promotion.</li>
            <li>On every promotion, source files and documentation (README, release notes, build plan, manifest) are committed to the repo.</li>
            <li>Each release in the wizard links straight to its repository.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}