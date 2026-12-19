import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Bot profile (name) shared across the app: fetched once, cached module-wide,
// every listener updates the moment the owner renames the bot.
let nameCache = null;
const nameListeners = new Set();

export function setBotName(name) {
  nameCache = name || "BuildBot";
  nameListeners.forEach((fn) => fn(nameCache));
}

export async function loadBotName() {
  if (nameCache !== null) return nameCache;
  try {
    const r = await base44.entities.AppConfig.filter({ key: "bot_name" }, { limit: 1 });
    nameCache = (r.items[0] && r.items[0].value) || "BuildBot";
  } catch (_e) {
    nameCache = "BuildBot";
  }
  nameListeners.forEach((fn) => fn(nameCache));
  return nameCache;
}

export function useBotName() {
  const [name, setName] = useState(nameCache);
  useEffect(() => {
    nameListeners.add(setName);
    if (nameCache === null) loadBotName();
    return () => nameListeners.delete(setName);
  }, []);
  return name || "BuildBot";
}