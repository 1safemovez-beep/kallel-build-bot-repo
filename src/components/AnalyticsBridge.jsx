import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { initAnalytics, trackPage } from "@/lib/analytics";

// Mounts once inside the Router: loads GA when an ID is configured and
// records a page_view on every route change (site visits / user activity).
export default function AnalyticsBridge() {
  const location = useLocation();
  useEffect(() => {
    initAnalytics();
  }, []);
  useEffect(() => {
    trackPage(location.pathname + location.search);
  }, [location.pathname, location.search]);
  return null;
}