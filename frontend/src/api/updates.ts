import { useEffect } from "react";

export function useVisibilityPolling(callback: () => void, intervalMs = 20_000) {
  useEffect(() => {
    let active = true;
    const tick = () => {
      if (active && document.visibilityState === "visible") {
        callback();
      }
    };
    const timer = window.setInterval(tick, intervalMs);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [callback, intervalMs]);
}
