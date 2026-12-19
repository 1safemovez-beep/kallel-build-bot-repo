import { base44 } from "@/api/base44Client";

// Google Analytics 4 loader. The Measurement ID lives in the AppConfig entity
// (key "ga_measurement_id"), editable by admins on the Settings page, so tracking
// starts the moment an ID is saved without touching index.html.

let ready = false;
let measurementId = null;
let initPromise = null;

const KEY = "ga_measurement_id";
const VALID = /^G-[A-Z0-9]{6,}$/i;

export async function initAnalytics() {
  if (ready || initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const res = await base44.entities.AppConfig.filter({ key: KEY }, { limit: 1 });
      const items = res.items || res;
      const raw = items[0] && items[0].value ? String(items[0].value).trim() : "";
      const id = VALID.test(raw) ? raw : null;
      if (!id) return null;
      if (!window.dataLayer) {
        window.dataLayer = [];
        window.gtag = function gtag() {
          window.dataLayer.push(arguments);
        };
        window.gtag("js", new Date());
        window.gtag("config", id, { send_page_view: false });
        const s = document.createElement("script");
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
        document.head.appendChild(s);
      }
      ready = true;
      measurementId = id;
      return id;
    } catch (_) {
      return null;
    }
  })();
  return initPromise;
}

export function trackPage(path) {
  if (ready && window.gtag) {
    window.gtag("event", "page_view", {
      page_path: path,
      page_location: window.location.origin + path,
    });
  }
}

export function trackEvent(name, params) {
  if (ready && window.gtag) window.gtag("event", name, params || {});
}