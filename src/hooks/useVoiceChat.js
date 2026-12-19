import { useRef, useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";

/**
 * Two-way voice chat: mic in + spoken replies (TTS) out.
 *
 * Speech recognition (mic in) has two paths:
 * 1. The browser's built-in Web Speech API (fast, live transcript) when supported.
 * 2. A recording fallback for phones/tablets whose browser lacks the Web Speech
 *    API (e.g. iOS Safari): record with MediaRecorder, upload the clip, and have
 *    it transcribed server-side, then send the transcript.
 */
export default function useVoiceChat({ onSend }) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [micError, setMicError] = useState(null);
  const [speakEnabled, setSpeakEnabled] = useState(false);
  const recognitionRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const finalRef = useRef("");
  const watchdogRef = useRef(null);
  const cancelRef = useRef(false);
  const onSendRef = useRef(onSend);
  onSendRef.current = onSend;

  const SR = typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;
  // Recording fallback: any browser that can capture and record mic audio.
  const canRecord = typeof navigator !== "undefined"
    && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
    && typeof window !== "undefined"
    && typeof window.MediaRecorder === "function";
  const supported = !!SR || canRecord;

  useEffect(() => {
    if (!SR) return undefined;
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      finalRef.current = final;
      setTranscript(final || interim);
      // Any result (even partial) means the mic is picking up sound.
      armWatchdog();
    };
    rec.onend = () => {
      if (watchdogRef.current) clearTimeout(watchdogRef.current);
      setListening(false);
      const t = finalRef.current.trim();
      finalRef.current = "";
      setTranscript("");
      if (cancelRef.current) { cancelRef.current = false; return; }
      if (t && onSendRef.current) onSendRef.current(t);
    };
    rec.onerror = (e) => {
      if (watchdogRef.current) clearTimeout(watchdogRef.current);
      setListening(false);
      finalRef.current = "";
      setTranscript("");
      const code = e && e.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        setMicError("Microphone is blocked — allow mic access for this site in your browser settings.");
      } else if (code === "no-speech") {
        setMicError("I didn't hear anything — tap the mic and try again.");
      } else if (code === "network") {
        setMicError("Speech service unreachable — check your connection.");
      } else if (code === "audio-capture") {
        setMicError("No microphone found on this device.");
      } else {
        setMicError("Voice input failed — please type your message instead.");
      }
    };
    recognitionRef.current = rec;
    return () => {
      try { rec.abort(); } catch (_e) { /* already stopped */ }
    };
  }, [SR]);

  // If the mic hears nothing for 8s, stop instead of hanging on "Listening…".
  const armWatchdog = useCallback(() => {
    if (watchdogRef.current) clearTimeout(watchdogRef.current);
    watchdogRef.current = setTimeout(() => {
      try { recognitionRef.current && recognitionRef.current.stop(); } catch (_e) { /* already stopped */ }
    }, 8000);
  }, []);

  // Recording fallback for browsers without speech recognition: capture the mic
  // with MediaRecorder, then transcribe the clip server-side when stopped.
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      // Silence watcher: like the built-in speech path, stop and send on a
      // short pause (~1.6s of quiet after speech) instead of making the user
      // tap again; a hard 60s cap guards runaway recordings.
      let audioCtx = null;
      let monitorTimer = null;
      let maxTimer = null;
      let heard = false;
      let silenceSince = 0;
      const cleanupMonitor = () => {
        if (monitorTimer) clearInterval(monitorTimer);
        if (maxTimer) clearTimeout(maxTimer);
        if (audioCtx) { try { audioCtx.close(); } catch (_e) { /* already closed */ } }
        monitorTimer = null;
        maxTimer = null;
        audioCtx = null;
      };
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = async () => {
        cleanupMonitor();
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
        const cancelled = cancelRef.current;
        cancelRef.current = false;
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        chunksRef.current = [];
        if (cancelled) return;
        if (!blob.size || blob.size < 800) {
          setMicError("I didn't catch any audio — tap the mic and try again.");
          return;
        }
        setTranscribing(true);
        try {
          // Stored privately; the transcription service gets a short-lived
          // signed link that expires minutes after the clip is transcribed.
          const { file_uri } = await base44.integrations.Core.UploadPrivateFile({
            file: new File([blob], "voice-note.webm", { type: blob.type || "audio/webm" }),
          });
          const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 300 });
          const text = String(
            (await base44.integrations.Core.TranscribeAudio({ audio_url: signed_url })) || ""
          ).trim();
          if (text) {
            if (onSendRef.current) onSendRef.current(text);
          } else {
            setMicError("I couldn't make out any words — please type instead.");
          }
        } catch (_e) {
          setMicError("Voice upload failed — please type your message instead.");
        }
        setTranscribing(false);
      };
      recorderRef.current = rec;
      setMicError(null);
      rec.start();
      setListening(true);
      // Live level watch — a few checks per second, cheap on phones.
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        monitorTimer = setInterval(() => {
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          if (Math.sqrt(sum / buf.length) > 0.07) {
            heard = true;
            silenceSince = 0;
          } else if (heard) {
            if (!silenceSince) silenceSince = Date.now();
            else if (Date.now() - silenceSince > 1600 && rec.state === "recording") rec.stop();
          }
        }, 120);
        maxTimer = setTimeout(() => {
          if (rec.state === "recording") rec.stop();
        }, 60000);
      } catch (_e) { /* level watch unavailable — tap-to-stop still works */ }
    } catch (_e) {
      setMicError("Microphone is blocked — allow mic access for this site in your browser settings.");
    }
  }, []);

  const start = useCallback(() => {
    cancelRef.current = false;
    // Talking to the agent turns talk-back on, so the conversation flows
    // hands-free: you speak, BuildBot answers out loud.
    setSpeakEnabled(true);
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      setMicError(null);
      armWatchdog();
      try { rec.start(); setListening(true); } catch (_e) { /* already running */ }
    } else if (canRecord) {
      startRecording();
    }
  }, [armWatchdog, startRecording]);

  const stop = useCallback(() => {
    try { recognitionRef.current && recognitionRef.current.stop(); } catch (_e) { /* already stopped */ }
    try { recorderRef.current && recorderRef.current.state === "recording" && recorderRef.current.stop(); } catch (_e) { /* already stopped */ }
  }, []);

  const toggle = useCallback(() => {
    if (listening) stop(); else start();
  }, [listening, start, stop]);

  // Discard the current recording/speech without sending it.
  const cancelCapture = useCallback(() => {
    cancelRef.current = true;
    stop();
  }, [stop]);

  // Speak text aloud with BuildBot's own high-quality voice: a studio MP3
  // generated per reply (cached so repeats play instantly and cost nothing),
  // with the browser's built-in speech as the fallback when generation fails.
  const audioRef = useRef(null);
  const audioCacheRef = useRef({});
  const speak = useCallback((text) => {
    if (!speakEnabled || typeof window === "undefined") return;
    const t = String(text || "").trim().slice(0, 800);
    if (!t) return;
    (async () => {
      try {
        let url = audioCacheRef.current[t];
        if (!url) {
          const res = await base44.functions.invoke("agentVoice", { text: t });
          url = res && res.data && res.data.url;
          if (!url) throw new Error("No audio returned");
          audioCacheRef.current[t] = url;
        }
        if (audioRef.current) { try { audioRef.current.pause(); } catch (_e) { /* already paused */ } }
        const a = new Audio(url);
        audioRef.current = a;
        await a.play();
      } catch (_e) {
        try {
          if (!window.speechSynthesis) return;
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(t.slice(0, 600));
          u.rate = 1.05;
          window.speechSynthesis.speak(u);
        } catch (_e2) { /* speech unavailable */ }
      }
    })();
  }, [speakEnabled]);

  const cancelSpeak = useCallback(() => {
    if (audioRef.current) { try { audioRef.current.pause(); } catch (_e) { /* already paused */ } }
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (_e) { /* nothing playing */ }
  }, []);

  return {
    supported,
    listening,
    transcribing,
    transcript,
    micError,
    toggle,
    cancelCapture,
    speak,
    speakEnabled,
    setSpeakEnabled,
    cancelSpeak,
  };
}