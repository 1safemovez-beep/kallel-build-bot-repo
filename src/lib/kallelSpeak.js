import { base44 } from "@/api/base44Client";

/**
 * Kallel's voice: speaks a summary out loud using BuildBot's studio MP3 voice
 * (agentVoice, cached so repeats play instantly), falling back to the browser's
 * built-in speech when generation fails. Standalone so any card can make
 * Kallel talk without touching the chat.
 */
const cache = {};
let currentAudio = null;

export async function kallelSpeak(text, { onStart, onEnd } = {}) {
  const t = String(text || "").trim().slice(0, 800);
  if (!t) { if (onEnd) onEnd(); return; }
  stopSpeaking();
  try {
    let url = cache[t];
    if (!url) {
      const res = await base44.functions.invoke("agentVoice", { text: t });
      url = res && res.data && res.data.url;
      if (!url) throw new Error("No audio returned");
      cache[t] = url;
    }
    const a = new Audio(url);
    currentAudio = a;
    a.onended = () => {
      if (currentAudio === a) currentAudio = null;
      if (onEnd) onEnd();
    };
    if (onStart) onStart();
    await a.play();
  } catch (_e) {
    try {
      if (!window.speechSynthesis) { if (onEnd) onEnd(); return; }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t.slice(0, 600));
      u.rate = 1.05;
      u.onend = () => { if (onEnd) onEnd(); };
      if (onStart) onStart();
      window.speechSynthesis.speak(u);
    } catch (_e2) { if (onEnd) onEnd(); }
  }
}

export function stopSpeaking() {
  if (currentAudio) {
    try { currentAudio.pause(); } catch (_e) { /* already stopped */ }
    currentAudio = null;
  }
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch (_e) { /* nothing playing */ }
}