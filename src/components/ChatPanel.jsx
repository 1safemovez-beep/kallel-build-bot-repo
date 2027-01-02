import React, { useState, useEffect, useRef } from "react";
import { SendHorizonal, Mic, Volume2, VolumeX, Paperclip, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import BotAvatar from "@/components/BotAvatar";
import Robot3D from "@/components/Robot3D";
import { useBotName } from "@/lib/botProfile";
import useVoiceChat from "@/hooks/useVoiceChat";
import { base44 } from "@/api/base44Client";

// The AI team that helps on every build — shown as chips under the chat header.
const AI_TEAM = [
  { name: "Caelia", role: "AI CEO" },
  { name: "Alicia", role: "Builder" },
  { name: "AJ", role: "Muse" },
  { name: "Mishquashim", role: "Head Builder" },
  { name: "Geona", role: "Builder asst." },
  { name: "Lorenzo", role: "Evaluator" },
];

export default function ChatPanel({ messages, loading, error, action, onAction, onSend, actionDisabled = false, actionDisabledReason = "" }) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const fileInputRef = useRef(null);
  const name = useBotName();
  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  // Kallel's tricks: jump on send, dance on reply, hat-flip/spin when idle.
  const [fx, setFx] = useState({ jump: false, spin: false, flip: false, dance: false, talk: false, wave: false });
  const fxTimers = useRef({});
  const pulse = (key, ms) => {
    setFx((f) => ({ ...f, [key]: true }));
    clearTimeout(fxTimers.current[key]);
    fxTimers.current[key] = setTimeout(() => setFx((f) => ({ ...f, [key]: false })), ms);
  };
  const {
    supported: micSupported,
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
  } = useVoiceChat({
    onSend: (t) => { if (!loadingRef.current) onSend(t); },
  });

  // Read the latest agent reply aloud once it lands (when voice replies are on).
  const spokenRef = useRef(0);
  const firstReplyRef = useRef(true);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (last && last.role === "agent" && messages.length > spokenRef.current && !loading) {
      spokenRef.current = messages.length;
      speak(last.content);
      pulse("dance", 1800);
      pulse("talk", 2600);
      if (firstReplyRef.current) { pulse("wave", 2400); firstReplyRef.current = false; }
    }
  }, [messages, loading, speak]);

  // Idle tricks: Kallel mixes it up — hat-flip, spin or a little dance.
  const idleMove = useRef(0);
  useEffect(() => {
    const id = setInterval(() => {
      if (loadingRef.current) return;
      const moves = ["flip", "spin", "dance"];
      const m = moves[idleMove.current++ % moves.length];
      pulse(m, m === "dance" ? 1800 : 900);
    }, 9000);
    return () => clearInterval(id);
  }, []);

  const pickFiles = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleFiles = async (files) => {
    const list = Array.from(files || []).slice(0, 4);
    if (!list.length) return;
    setUploadError(null);
    setUploading(true);
    try {
      const uploaded = [];
      for (const f of list) {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: f });
        uploaded.push({ uri: file_uri, name: f.name });
      }
      setAttachments((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (_e) {
      setUploadError("Upload failed — please try again.");
    }
    setUploading(false);
  };

  const submit = () => {
    const t = text.trim();
    if ((!t && !attachments.length) || loading || uploading) return;
    setText("");
    cancelSpeak();
    pulse("jump", 900);
    onSend(t || "Please review my attachment(s).", false, attachments);
    setAttachments([]);
  };

  const handleMicToggle = () => {
    cancelSpeak();
    toggle();
  };

  return (
    <div className="bg-card border border-border rounded-2xl flex flex-col h-[560px]">
      <div
        className="flex items-center justify-between px-5 py-3"
        style={{ background: "var(--brand-primary)", color: "var(--brand-on-primary)", borderTopLeftRadius: 16, borderTopRightRadius: 16 }}
      >
        <div className="flex items-center gap-2 font-heading font-semibold">
          <Robot3D size={44} thinking={loading} talking={loading || fx.talk} jump={fx.jump} spin={fx.spin} dance={fx.dance} />
          {name} agent
        </div>
        <div className="flex items-center gap-2">
          <button
            aria-label={speakEnabled ? "Voice replies on" : "Voice replies off"}
            title={speakEnabled ? "Voice replies on — I'll read my answers aloud" : "Voice replies off"}
            className="p-2 rounded-full hover:bg-white/15"
            style={{ color: "var(--brand-on-primary)" }}
            onClick={() => { if (speakEnabled) cancelSpeak(); setSpeakEnabled(!speakEnabled); }}
          >
            {speakEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <span
            className="text-xs px-3 py-1 rounded-full font-semibold"
            style={{ background: "rgba(255,255,255,.18)", color: "var(--brand-on-primary)" }}
          >
            super agent
          </span>
        </div>
      </div>

        {/* The AI team on every build */}
        <div className="flex items-center gap-1.5 px-4 py-1.5 overflow-x-auto bb-scrollbar border-b border-border">
          {AI_TEAM.map((m) => (
            <span
              key={m.name}
              className="text-[10px] px-2 py-0.5 rounded-full whitespace-nowrap font-semibold"
              style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}
            >
              {m.name} · {m.role}
            </span>
          ))}
        </div>

      <div className="bb-scrollbar flex-1 overflow-y-auto p-5 flex flex-col gap-4">
        {messages.length === 0 && !loading && (
          <div className="flex flex-col items-center text-center gap-2 mt-4">
            <Robot3D size={150} frame="full" autoWave jump={fx.jump} spin={fx.spin} flip={fx.flip} dance={fx.dance} thinking={loading} talking={fx.talk} />
            <p className="font-heading font-semibold text-sm m-0">Hi, I'm {name}! 👋</p>
            <p className="text-sm m-0" style={{ color: "var(--brand-muted-foreground)" }}>
              Hard hat on, tool belt ready. Tell me your idea — an app, an agent, a bot or a
              whole platform — and I'll build it in one style and push it to Google Play for you.
            </p>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div
                className="max-w-[85%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap"
                style={{ background: "var(--brand-primary)", color: "var(--brand-on-primary)", borderBottomRightRadius: 6 }}
              >
                {m.attachment_names && m.attachment_names.length > 0 && (
                  <div className="flex flex-wrap gap-1 justify-end mb-1">
                    {m.attachment_names.map((n, j) => (
                      <span key={j} className="text-[11px] px-2 py-0.5 rounded-full bg-white/20">📎 {n}</span>
                    ))}
                  </div>
                )}
                {m.content}
              </div>
            </div>
          ) : (
            <div key={i} className="flex items-start justify-start gap-2">
              <BotAvatar size={28} className="mt-0.5" />
              <div
                className="max-w-[85%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap"
                style={{ background: "rgba(91,75,255,.08)", color: "var(--brand-text)", borderBottomLeftRadius: 6, border: "1px solid rgba(91,75,255,.18)" }}
              >
                {m.content}
              </div>
            </div>
          )
        )}
        {loading && (
          <div className="flex items-start justify-start gap-2">
            <BotAvatar size={28} thinking className="mt-0.5" />
            <div className="px-4 py-3 rounded-2xl" style={{ background: "rgba(91,75,255,.08)" }}>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--brand-primary)" }} />
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--brand-muted-foreground)", animationDelay: "0.15s" }} />
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "var(--brand-muted-foreground)", animationDelay: "0.3s" }} />
                </div>
                <span className="text-xs" style={{ color: "var(--brand-muted-foreground)" }}>{name} is thinking…</span>
              </div>
            </div>
          </div>
        )}
        {error && (
          <p className="text-xs" style={{ color: "var(--brand-destructive)" }}>{error}</p>
        )}
      </div>

      <div className="p-4 border-t border-border flex flex-col gap-3">
        {action && (
          <Button
            className="w-full rounded-full font-semibold"
            style={{ background: "var(--brand-primary)" }}
            onClick={onAction}
            disabled={loading || actionDisabled}
          >
            {action.label}
          </Button>
        )}
        {actionDisabled && actionDisabledReason && (
          <p className="text-xs m-0" style={{ color: "var(--brand-warning)" }}>{actionDisabledReason}</p>
        )}
        {listening && (
          <div className="flex items-center gap-2">
            <p className="text-xs m-0 flex items-center gap-2" style={{ color: "var(--brand-primary)" }}>
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              Listening… I'll send when you stop talking
            </p>
            <button
              className="bb-chat-btn ml-auto"
              aria-label="Cancel voice message"
              title="Cancel — don't send this"
              onClick={cancelCapture}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {transcribing && (
          <p className="text-xs m-0 flex items-center gap-2" style={{ color: "var(--brand-primary)" }}>
            <Loader2 className="w-3 h-3 animate-spin" />
            Working out what you said…
          </p>
        )}
        {!listening && !transcribing && micError && (
          <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{micError}</p>
        )}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((a) => (
              <span key={a.uri} className="text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5" style={{ background: "var(--brand-muted)", color: "var(--brand-text)" }}>
                📎 {a.name}
                <button aria-label="Remove attachment" className="hover:opacity-70" onClick={() => setAttachments((prev) => prev.filter((x) => x.uri !== a.uri))}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        {uploadError && (
          <p className="text-xs m-0" style={{ color: "var(--brand-destructive)" }}>{uploadError}</p>
        )}
        <div className="flex gap-2 items-center">
          <Robot3D size={36} thinking={loading} talking={loading || fx.talk} className="shrink-0" />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.csv,.json,.md,.docx"
            className="hidden"
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />
          <button
            className="bb-chat-btn"
            onClick={pickFiles}
            disabled={loading || uploading}
            title="Attach images or files for BuildBot to look at"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
          </button>
          <textarea
            value={listening && transcript ? transcript : text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={listening ? "Listening…" : "Tell me what to build — plain text, I'll code it"}
            rows={2}
            className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm resize-none bg-transparent focus:outline-none"
            style={{ border: "1px solid var(--brand-border)" }}
          />
          <button
            className="bb-chat-btn relative"
            aria-pressed={listening}
            onClick={handleMicToggle}
            disabled={!micSupported || loading || transcribing}
            title={micSupported ? "Talk to BuildBot with your voice" : "Voice input isn't supported in this browser"}
          >
            {transcribing && <Loader2 className="w-4 h-4 animate-spin" />}
            {listening && (
              <span
                className="absolute inset-1 rounded-full border-2 border-red-500 animate-spin"
                style={{ borderTopColor: "transparent" }}
              />
            )}
            <Mic className="w-4 h-4" />
          </button>
          <button
            className="bb-chat-btn"
            aria-label="Send message"
            onClick={submit}
            disabled={loading || !text.trim()}
            title="Send"
          >
            <SendHorizonal className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}