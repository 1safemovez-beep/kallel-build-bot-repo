import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import TestersListCard from "@/components/TestersListCard";
import ShareBoxTab from "@/components/ShareBoxTab";
import PortalLinkCard from "@/components/PortalLinkCard";

export default function Testers() {
  const [testers, setTesters] = useState(null);

  const load = () =>
    base44.entities.Tester.filter({}, { sort: "-created_date", limit: 100 }).then((res) =>
      setTesters(res.items)
    );

  useEffect(() => {
    load().catch(() => setTesters([]));
  }, []);

  if (testers === null) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--brand-primary)" }} />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto w-full">
      <h1 className="text-3xl font-bold m-0">Testers</h1>
      <p className="text-sm mt-1" style={{ color: "var(--brand-muted-foreground)" }}>
        Keep your tester list here and invite them to check builds before you release.
      </p>

      <PortalLinkCard />

      <Tabs defaultValue="list" className="mt-6">
        <TabsList className="rounded-full">
          <TabsTrigger value="list" className="rounded-full">Testers</TabsTrigger>
          <TabsTrigger value="share" className="rounded-full">Internal testing</TabsTrigger>
        </TabsList>
        <TabsContent value="list" className="mt-4">
          <TestersListCard testers={testers} onChanged={load} />
        </TabsContent>
        <TabsContent value="share" className="mt-4">
          <ShareBoxTab testers={testers} />
        </TabsContent>
      </Tabs>
    </div>
  );
}