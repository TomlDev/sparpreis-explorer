"use client";

import * as React from "react";
import { RotateCw, WifiOff, X } from "lucide-react";

/**
 * Home-screen app helpers (in every page):
 * - registers the service worker (public/sw.js) and has it save the coming trips and open
 *   tickets ahead while online ("warm");
 * - says when a page shows a saved copy ("Offline – Stand von …") and, once the connection
 *   is back, offers "Aktualisieren";
 * - pull down at the top to reload – the home-screen app on the iPhone has no reload button.
 */
export function PwaClient() {
  const [offline, setOffline] = React.useState(false);
  // when the oldest saved copy shown on this page was saved
  const [staleAt, setStaleAt] = React.useState<number | null>(null);
  const [pull, setPull] = React.useState(0);
  // closed by hand – back when the state changes (offline again, another saved copy)
  const [hidden, setHidden] = React.useState<string | null>(null);

  React.useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw || process.env.NODE_ENV !== "production") return;
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "stale") setStaleAt((s) => Math.min(s ?? Infinity, Number(e.data.savedAt) || Date.now()));
    };
    sw.addEventListener("message", onMsg);
    sw.register("/sw.js").catch(() => {});
    const warm = () => {
      if (navigator.onLine) sw.ready.then((r) => r.active?.postMessage({ type: "warm" })).catch(() => {});
    };
    sw.ready.then((r) => r.active?.postMessage({ type: "stale?" })).catch(() => {});
    // after the page has loaded what it needs itself
    const t = setTimeout(warm, 4000);
    window.addEventListener("online", warm);
    return () => {
      clearTimeout(t);
      sw.removeEventListener("message", onMsg);
      window.removeEventListener("online", warm);
    };
  }, []);

  // A newer build on the server (the home-screen app resumed after a deploy, or a saved
  // page from before it): reload once – old code mixed with the new server shows a black page.
  React.useEffect(() => {
    const mine = process.env.NEXT_PUBLIC_BUILD_ID;
    if (!mine) return;
    const check = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      fetch("/api/version", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const now = d?.build as string | undefined;
          if (!now || now === mine) return;
          let done: string | null = null;
          try {
            done = sessionStorage.getItem("bf-build-reload");
            sessionStorage.setItem("bf-build-reload", now);
          } catch {
            /* private mode */
          }
          if (done === now) return; // already tried for this build
          dropOldPages().finally(() => window.location.reload());
        })
        .catch(() => {});
    };
    const t = setTimeout(check, 1500);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);

  React.useEffect(() => {
    const set = () => setOffline(!navigator.onLine);
    set();
    window.addEventListener("online", set);
    window.addEventListener("offline", set);
    return () => {
      window.removeEventListener("online", set);
      window.removeEventListener("offline", set);
    };
  }, []);

  // pull to refresh – only in the home-screen app (Safari has its own)
  React.useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (!standalone) return;
    let y0: number | null = null;
    let dist = 0;
    const scrolledInside = (el: Element | null) => {
      for (; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return true;
      return false;
    };
    const start = (e: TouchEvent) => {
      const el = e.target as Element;
      const typing = document.activeElement?.matches?.("input, textarea, select, [contenteditable]");
      y0 =
        window.scrollY <= 0 && e.touches.length === 1 && !typing && !el.closest?.("[role=dialog], [data-no-pull]") && !scrolledInside(el)
          ? e.touches[0].clientY
          : null;
      dist = 0;
    };
    const move = (e: TouchEvent) => {
      if (y0 == null) return;
      dist = Math.max(0, e.touches[0].clientY - y0);
      setPull(Math.min(dist, 110));
    };
    const end = () => {
      if (y0 != null && dist > 90) window.location.reload();
      y0 = null;
      dist = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, []);

  const when = staleAt ? standLabel(staleAt) : null;
  const state = `${offline}|${staleAt}`;
  const bar = (offline || staleAt != null) && hidden !== state;
  return (
    <>
      {pull > 10 && (
        <div className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[80] flex justify-center">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-primary shadow"
            style={{ opacity: Math.min(1, pull / 90), transform: `translateY(${pull / 3}px) rotate(${pull * 3}deg)` }}
          >
            <RotateCw className="h-5 w-5" />
          </span>
        </div>
      )}
      {bar && (
        <div className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[70] flex justify-center px-4">
          <div className="flex max-w-md items-center gap-3 rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground shadow-lg">
            {offline ? <WifiOff className="h-4 w-4 shrink-0 text-warning" /> : null}
            <span className="min-w-0">
              {offline ? `Offline${when ? ` · Stand ${when}` : ""}` : `Gespeicherter Stand${when ? ` von ${when}` : ""}`}
            </span>
            {!offline && (
              <button type="button" className="shrink-0 font-semibold text-primary" onClick={() => window.location.reload()}>
                Aktualisieren
              </button>
            )}
            <button type="button" aria-label="Ausblenden" className="-mr-1 shrink-0 p-1 text-muted-foreground" onClick={() => setHidden(state)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function standLabel(ms: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  const day = (x: Date) => x.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  if (day(d) === day(new Date())) return time;
  return `${d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "numeric", month: "numeric" })}, ${time}`;
}

/** At logout: nothing personal stays on the device. */
export async function clearOfflineData(): Promise<void> {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "clear" });
    if ("caches" in window) for (const k of await caches.keys()) if (!k.startsWith("static-")) await caches.delete(k);
  } catch {
    /* nothing saved */
  }
}

/** Saved pages of an older build point to app code that is gone – drop them before reloading. */
export async function dropOldPages(): Promise<void> {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "newBuild" });
    if ("caches" in window) await caches.delete("pages-v1");
  } catch {
    /* nothing saved */
  }
}
