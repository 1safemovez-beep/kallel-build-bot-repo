import React, { useEffect, useState } from "react";
import { Loader2, Package, Fingerprint, Rocket } from "lucide-react";
import { base44 } from "@/api/base44Client";
import StatTile from "@/components/pipeline/StatTile";
import PendingAabList from "@/components/pipeline/PendingAabList";
import PendingSignatureList from "@/components/pipeline/PendingSignatureList";
import DeploymentProgressList from "@/components/pipeline/DeploymentProgressList";
import ReleaseStatusChart from "@/components/pipeline/ReleaseStatusChart";

// Builds that already reached the packaging half of the wizard.
const BUILD_STATUSES = ["doctor", "vaulted", "promoted", "shipped"];
const BUILD_STEPS = ["bubblewrap", "cert", "container", "promote", "source"];

export default function Pipeline() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [projects, revisions, releases] = await Promise.all([
          base44.entities.Project.filter({}, { sort: "-updated_date", limit: 100 }),
          base44.entities.Revision.filter({}, { sort: "-created_date", limit: 100 }),
          base44.entities.Release.filter({}, { sort: "-created_date", limit: 50 }),
        ]);
        if (!alive) return;
        setData({ projects: projects.items, revisions: revisions.items, releases: releases.items });
      } catch (e) {
        if (!alive) return;
        setError((e && e.message) || "Could not read the pipeline.");
        setData({ projects: [], revisions: [], releases: [] });
      }
    })();
    return () => { alive = false; };
  }, []);

  if (!data) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  const projectsById = Object.fromEntries(data.projects.map((p) => [p.id, p]));

  // Bundles hashed and stored, not yet promoted into a release.
  const pendingAabs = data.revisions.filter((r) => r.status === "verified");

  // Builds in flight whose signing key has no fingerprint yet.
  const pendingSignatures = data.projects
    .filter((p) => BUILD_STATUSES.includes(p.status) || BUILD_STEPS.includes(p.wizard_step))
    .map((p) => {
      if (p.keystore_sha256) return null;
      if (p.signing_mode === "personal") {
        return {
          project: p,
          title: "Upload key not signed yet",
          detail: "Set the keystore password so the bundle can be signed.",
        };
      }
      if (p.certificate_saved_at) return null;
      return {
        project: p,
        title: "Waiting on Play App Signing",
        detail: "Fingerprints are saved after the first AAB reaches Play Console.",
      };
    })
    .filter(Boolean);

  const deployments = data.releases.filter((r) => r.status === "staging" || r.status === "production");
  const rolledBack = data.releases.filter((r) => r.status === "rolled_back").length;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto w-full">
      <h1 className="font-heading text-3xl font-bold m-0">Release pipeline</h1>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Bundles waiting, keys still unsigned, and where each deployment stands.
      </p>

      {error && (
        <p className="text-xs mt-3" style={{ color: "var(--brand-destructive)" }}>{error}</p>
      )}

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile
          label="Pending AABs"
          value={pendingAabs.length}
          hint={pendingAabs.length ? "Verified, not yet promoted" : "All bundles promoted"}
          icon={Package}
          tone={pendingAabs.length ? "warning" : "accent"}
        />
        <StatTile
          label="Pending signatures"
          value={pendingSignatures.length}
          hint={pendingSignatures.length ? "Needs a key or a first upload" : "Every key is captured"}
          icon={Fingerprint}
          tone={pendingSignatures.length ? "warning" : "accent"}
        />
        <StatTile
          label="In deployment"
          value={deployments.length}
          hint={rolledBack ? `${rolledBack} rolled back` : "Rolling out now"}
          icon={Rocket}
          tone="primary"
        />
      </div>

      <div className="mt-5 flex flex-col gap-4">
        <ReleaseStatusChart releases={data.releases} projectsById={projectsById} />
        <PendingAabList revisions={pendingAabs} projectsById={projectsById} />
        <PendingSignatureList items={pendingSignatures} />
        <DeploymentProgressList releases={deployments} />
      </div>
    </div>
  );
}