// agentVoice — BuildBot2's spoken voice. Converts one agent reply into a
// high-quality MP3 via the built-in speech integration. The caller (the app's
// own chat panel) passes only the reply text to speak; the voice and the
// length cap are fixed server-side so the cost stays bounded.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.52";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const text = String(body.text ?? "").trim().slice(0, 800);
    if (!text) return Response.json({ error: "No text to speak" }, { status: 400 });

    const res = await base44.asServiceRole.integrations.Core.GenerateSpeech({
      text,
      voice: "spark", // energetic, quick — BuildBot's builder voice
    });
    const url = res && res.url ? String(res.url) : "";
    if (!url) throw new Error("Speech generation returned no audio");
    return Response.json({ url });
  } catch (err) {
    console.error("agentVoice: error", err);
    return Response.json({ error: (err && err.message) || "Speech error" }, { status: 500 });
  }
}