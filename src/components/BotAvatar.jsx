import React, { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";
import { base44 } from "@/api/base44Client";

export const BOT_AVATAR_URL =
  "https://media.base44.com/images/public/6acafa3eaedee0b7dcdf78b3/89af12ba7_generated_image.png";

// Custom mascot (Bot profile on the Skills page) lives in AppConfig under
// "bot_mascot_url". Fetched once, cached module-wide, and every avatar on
// screen updates the moment the owner sets a new one.
let mascotCache = null;
let mascotPromise = null;
const listeners = new Set();

export function setBotMascot(url) {
  mascotCache = url || BOT_AVATAR_URL;
  listeners.forEach((fn) => fn(mascotCache));
}

export default function BotAvatar({ size = 32, thinking = false, celebrate = false, talking = false, jump = false, spin = false, flip = false, dance = false, className = "" }) {
  const [url, setUrl] = useState(mascotCache || BOT_AVATAR_URL);
  const anim = celebrate ? "bb-anim-pop"
    : dance ? "bb-anim-dance"
    : flip ? "bb-anim-flip"
    : spin ? "bb-anim-spin"
    : jump ? "bb-anim-jump"
    : thinking ? "bb-anim-bob"
    : "bb-anim-idle";

  useEffect(() => {
    listeners.add(setUrl);
    if (mascotCache === null && !mascotPromise) {
      mascotPromise = base44.entities.AppConfig.filter({ key: "bot_mascot_url" }, { limit: 1 })
        .then((r) => (r.items[0] && r.items[0].value) || BOT_AVATAR_URL)
        .catch(() => BOT_AVATAR_URL)
        .then((u) => setBotMascot(u));
    }
    return () => listeners.delete(setUrl);
  }, []);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden ${anim} ${className}`}
      style={{
        position: "relative",
        width: size,
        height: size,
        background: "var(--brand-muted)",
        border: "2px solid var(--brand-surface)",
        boxShadow: "var(--brand-shadow-sm)",
        outline: thinking ? "2px solid var(--brand-primary)" : "none",
        outlineOffset: 2,
        transition: "outline-color .3s ease",
      }}
    >
      <Image src={url} alt="BuildBot" fittingType="fit" className="w-full h-full" />
      <span className="bb-face" aria-hidden="true">
        <span className="bb-eye" style={{ left: "30%" }} />
        <span className="bb-eye" style={{ left: "57%" }} />
        <span className={talking ? "bb-mouth bb-mouth-talk" : "bb-mouth"} />
      </span>
    </span>
  );
}