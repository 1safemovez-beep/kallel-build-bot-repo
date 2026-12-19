import React, { useState, useEffect, useRef } from "react";
import { Copy, Check, FlaskConical, Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export default function ShareBoxTab({ testers }) {
  const [track, setTrack] = useState("internal");
  const [tab, setTab] = useState("toml");
  const [copied, setCopied] = useState(false);
  const [imported, setImported] = useState([]); // testers parsed from an uploaded CSV
  const [tomlDraft, setTomlDraft] = useState(""); // editable box content
  const csvInputRef = useRef(null);
  const { toast } = useToast();

  const allTesters = [...testers, ...imported];

  const toml =
    `[internal_test_share]\n` +
    `track = "${track}"\n` +
    `offer_beta_version = ${track === "beta" ? "true" : "false"}\n` +
    `generated_by = "BuildBot Studio"\n\n` +
    allTesters
      .map((t) => `[[testers]]\nname = "${(t.name || t.email.split("@")[0]).replace(/"/g, "'")}"\nemail = "${t.email}"\ninvited = ${t.invited}\n`)
      .join("\n");

  // Seed the editable box whenever the generated version changes (track
  // switch, tester list update or CSV import). Anything pasted inside —
  // keys, tokens, notes — stays until one of those changes.
  useEffect(() => {
    setTomlDraft(toml);
  }, [toml]);

  // Fillable CSV: header row + current testers, so more rows can be added
  // in any spreadsheet app and imported back into the box.
  const csv =
    "name,email\n" +
    allTesters.map((t) => `"${(t.name || t.email.split("@")[0]).replace(/"/g, "'")}",${t.email}`).join("\n");

  const download = (content, filename, type) => {
    // Mobile browsers abort the download if the link isn't in the DOM and the
    // URL is released too early — append, click, then revoke on a delay.
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tomlDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_e) {
      toast({ title: "Copy failed", description: "Select the text and copy it manually." });
    }
  };

  // Fill the TOML box from a filled-in CSV (name,email rows).
  const importCsv = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const seen = new Set(allTesters.map((t) => t.email.toLowerCase()));
      const parsed = text
        .split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
        .map((line) => {
          const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
          const email = cols.find((c) => /.+@.+\..+/.test(c));
          if (!email || seen.has(email.toLowerCase())) return null;
          const name = cols.length > 1 ? cols[0] : email.split("@")[0];
          return { name, email, invited: false };
        })
        .filter(Boolean);
      if (!parsed.length) {
        toast({ title: "Nothing new to add", description: "No new tester emails were found in that CSV." });
      } else {
        setImported((prev) => [...prev, ...parsed]);
        toast({ title: `Added ${parsed.length} tester${parsed.length === 1 ? "" : "s"} to the TOML box` });
      }
    } catch (_err) {
      toast({ title: "Import failed", description: "That file could not be read as CSV." });
    }
    e.target.value = "";
  };

  return (
    <>
      <div className="rounded-xl bg-card border border-border p-5">
        <div className="flex items-center gap-2 mb-3">
          <FlaskConical className="w-4 h-4" style={{ color: "var(--brand-primary)" }} />
          <span className="text-sm font-semibold">Internal test share box</span>
          <div className="ml-auto flex items-center gap-1 rounded-full border p-1" style={{ borderColor: "var(--brand-border)" }}>
            {["internal", "beta"].map((t) => (
              <button
                key={t}
                className="text-xs font-semibold px-3 py-1 rounded-full capitalize"
                style={track === t
                  ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" }
                  : { color: "var(--brand-muted-foreground)" }}
                onClick={() => setTrack(t)}
              >
                {t === "internal" ? "Internal" : "Offer beta"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-full border p-1 w-fit mb-3" style={{ borderColor: "var(--brand-border)" }}>
          {["toml", "csv"].map((t) => (
            <button
              key={t}
              className="text-xs font-semibold px-4 py-1 rounded-full uppercase"
              style={tab === t
                ? { background: "var(--brand-primary)", color: "var(--brand-on-primary)" }
                : { color: "var(--brand-muted-foreground)" }}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "toml" ? (
          <>
            <textarea
              value={tomlDraft}
              onChange={(e) => setTomlDraft(e.target.value)}
              rows={Math.min(18, 5 + allTesters.length * 4)}
              className="w-full rounded-lg p-4 text-xs font-mono resize-none focus:outline-none bb-scrollbar"
              style={{ background: "var(--brand-muted)", color: "var(--brand-text)", border: "1px solid var(--brand-border)" }}
            />
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <Button
                variant="outline"
                className="rounded-full font-semibold"
                onClick={handleCopy}
                disabled={!tomlDraft.trim()}
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="outline"
                className="rounded-full font-semibold"
                disabled={!tomlDraft.trim()}
                onClick={() => download(tomlDraft, `internal-testers-${track}.toml`, "application/octet-stream")}
              >
                <Download className="w-4 h-4" /> TOML
              </Button>
              {tomlDraft !== toml && (
                <Button
                  variant="ghost"
                  className="rounded-full font-semibold"
                  onClick={() => setTomlDraft(toml)}
                >
                  Reset box
                </Button>
              )}
              <p className="text-xs m-0 basis-full" style={{ color: "var(--brand-muted-foreground)" }}>
                Keys and tokens can be pasted straight into the box. Copy or download it for tools, AIs and the release pipeline.
              </p>
            </div>
          </>
        ) : (
          <>
            <textarea
              readOnly
              value={csv}
              rows={Math.min(12, 3 + allTesters.length)}
              className="w-full rounded-lg p-4 text-xs font-mono resize-none focus:outline-none bb-scrollbar"
              style={{ background: "var(--brand-muted)", color: "var(--brand-text)", border: "1px solid var(--brand-border)" }}
            />
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={importCsv}
            />
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <Button
                variant="outline"
                className="rounded-full font-semibold"
                onClick={() => csvInputRef.current && csvInputRef.current.click()}
              >
                <FileSpreadsheet className="w-4 h-4" /> Import filled CSV
              </Button>
              <Button
                variant="outline"
                className="rounded-full font-semibold"
                disabled={allTesters.length === 0}
                onClick={() => download(csv, `internal-testers-${track}.csv`, "text/csv")}
              >
                <Download className="w-4 h-4" /> CSV
              </Button>
              <p className="text-xs m-0 basis-full" style={{ color: "var(--brand-muted-foreground)" }}>
                Download the CSV, fill it in a spreadsheet (name,email), then import it back here — the TOML box fills itself from it. The Play Console also takes this file as its tester email list (Internal testing → Testers → upload).
              </p>
            </div>
          </>
        )}
      </div>
      {allTesters.length === 0 && (
        <p className="text-xs mt-3" style={{ color: "var(--brand-muted-foreground)" }}>
          Add testers on the Testers tab first — the TOML box fills itself from that list.
        </p>
      )}
    </>
  );
}