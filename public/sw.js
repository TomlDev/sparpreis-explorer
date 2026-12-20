/*
 * Offline for the home-screen app: what you need in the train works without a connection.
 *
 * - App code (/_next/static, hashed): from the cache first.
 * - Pages and the trip data (/api/trips…, account, vouchers, ticket codes): from the network
 *   first; with no answer in a few seconds (dead spot, flight mode) the last saved copy –
 *   the page is told so ("stale") and shows "Offline – Stand von …".
 * - Trip lists for any range are put together from everything saved, so "Nächste Fahrt"
 *   or another month still shows what is known.
 * - "warm" (sent by the page when online, at most every 10 min): saves the coming trips and
 *   all open tickets ahead – trip page, ticket page, ticket code, ticket PDF, BahnCard code.
 *   Only our own server is asked; nothing here reaches bahn.de.
 * - Searches, live data, logins and everything that changes something: network only.
 * - Logout clears everything saved (personal data).
 */
const STATIC = "static-v1";
const PAGES = "pages-v1";
const DATA = "data-v1";
const KEEP = [STATIC, PAGES, DATA];
const SAVED = "x-sw-saved"; // when the copy was saved (ms)
const NAV_WAIT = 3500;
const API_WAIT = 4000;
const STATIC_MAX = 400;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (!KEEP.includes(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

/** Data worth keeping for offline (GET, own server, no live calls to DB). */
function isData(p) {
  return (
    p === "/api/trips" ||
    p === "/api/trips/today" ||
    /^\/api\/trips\/[\w-]+$/.test(p) ||
    p === "/api/account" ||
    p === "/api/account/bahncard-code" ||
    p === "/api/vouchers" ||
    p === "/api/prefs" ||
    p === "/api/favorites" ||
    p === "/api/profiles" ||
    /^\/api\/attachments\/[\w-]+(\/barcode)?$/.test(p)
  );
}
const NO_PAGE = ["/login", "/sso"];

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/_next/static/")) return e.respondWith(staticFirst(req));
  // Next's in-app navigation data: network only – when it fails, Next loads the page itself (below)
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return;
  if (req.mode === "navigate") {
    if (NO_PAGE.some((x) => p === x || p.startsWith(x + "/"))) return;
    return e.respondWith(networkFirst(e, PAGES, pageKey(url), NAV_WAIT, true));
  }
  if (isData(p)) e.respondWith(networkFirst(e, DATA, dataKey(url), API_WAIT, false));
});

/** "v" only busts the browser cache (BahnCard code after an upload) – one saved copy. */
function dataKey(url) {
  const u = new URL(url);
  u.searchParams.delete("v");
  return u.pathname + u.search;
}

const pageKey = (url) => url.pathname + url.search;

async function staticFirst(req) {
  const c = await caches.open(STATIC);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await c.put(req, res.clone());
    trim(c);
  }
  return res;
}

async function trim(c) {
  const keys = await c.keys();
  for (let i = 0; i < keys.length - STATIC_MAX; i++) await c.delete(keys[i]);
}

async function save(cacheName, key, res) {
  if (!res.ok || res.redirected || res.type === "opaqueredirect") return;
  const h = new Headers(res.headers);
  h.set(SAVED, String(Date.now()));
  const body = await res.clone().blob();
  await (await caches.open(cacheName)).put(key, new Response(body, { status: res.status, statusText: res.statusText, headers: h }));
}

async function tell(e, savedAt) {
  const id = e.resultingClientId || e.clientId;
  const c = id ? await self.clients.get(id) : null;
  if (c) c.postMessage({ type: "stale", savedAt });
  else
    // a navigation's page isn't there yet – the page asks on start (below)
    pendingStale = Math.min(pendingStale ?? savedAt, savedAt);
}
let pendingStale = null;

/** Network, else (no answer in time or no connection) the saved copy; the network answer still updates it. */
function networkFirst(e, cacheName, key, wait, page) {
  const net = fetch(e.request);
  // saved alongside (the page gets the answer as it streams in); a lapsed login (login page, 401) never is
  e.waitUntil(net.then((res) => save(cacheName, key, res.clone())).catch(() => {}));
  return new Promise((resolve) => {
    let done = false;
    const fallback = async () => {
      if (done) return;
      const hit = await fromCache(cacheName, key, page, e.request);
      if (done) return;
      if (hit) {
        done = true;
        tell(e, Number(hit.headers.get(SAVED)) || 0);
        resolve(hit);
      }
      return !!hit;
    };
    const timer = setTimeout(fallback, wait);
    // a page never hangs on a dead connection: after 20 s without answer or copy, say so
    if (page)
      setTimeout(() => {
        if (!done) {
          done = true;
          resolve(offlinePage());
        }
      }, 20_000);
    net.then(
      (res) => {
        clearTimeout(timer);
        if (!done) {
          done = true;
          resolve(res);
        }
      },
      async () => {
        clearTimeout(timer);
        if (await fallback()) return;
        if (!done) {
          done = true;
          resolve(page ? offlinePage() : Response.json({ error: "offline" }, { status: 503 }));
        }
      },
    );
  });
}

async function fromCache(cacheName, key, page, req) {
  const c = await caches.open(cacheName);
  const hit = await c.match(key, { ignoreVary: true });
  if (hit) return hit;
  // pages read their query in the browser (/reisen?m=2026-12) – the plain page will do
  if (page) return (await c.match(new URL(req.url).pathname, { ignoreVary: true })) ?? null;
  // a trip list for another range: from all saved trips
  const url = new URL(req.url);
  if (url.pathname === "/api/trips" && url.searchParams.get("from") && url.searchParams.get("to")) return tripsFromCache(url);
  return null;
}

async function tripsFromCache(url) {
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const c = await caches.open(DATA);
  const byId = new Map();
  let oldest = Infinity;
  let known = false;
  for (const k of await c.keys()) {
    const u = new URL(k.url);
    if (!u.pathname.startsWith("/api/trips")) continue;
    const res = await c.match(k);
    const d = await res.json().catch(() => null);
    const list = Array.isArray(d?.trips) ? d.trips : d?.trip ? [d.trip] : [];
    known = true;
    if (!list.length) continue;
    oldest = Math.min(oldest, Number(res.headers.get(SAVED)) || 0);
    for (const t of list) {
      const trip = t.trip && t.trip.id ? t.trip : t; // /api/trips/today wraps them
      if (trip?.id && trip.date >= from && trip.date <= to) byId.set(trip.id, { claim: null, ...byId.get(trip.id), ...trip });
    }
  }
  if (!known) return null;
  const trips = [...byId.values()].sort((a, b) => (a.date + (a.plannedDeparture ?? "")).localeCompare(b.date + (b.plannedDeparture ?? "")));
  return Response.json({ trips }, { headers: { [SAVED]: String(oldest === Infinity ? Date.now() : oldest) } });
}

function offlinePage() {
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline</title><style>body{font:16px system-ui,sans-serif;margin:0;padding:2rem 1rem;background:#0b1220;color:#e5e7eb;text-align:center}
a,button{display:inline-block;margin:.5rem;padding:.7rem 1.1rem;border-radius:.75rem;border:1px solid #334155;background:#111827;color:#e5e7eb;font:inherit;text-decoration:none}</style></head>
<body><h1 style="font-size:1.2rem">Offline</h1><p>Diese Seite ist nicht auf dem Gerät gespeichert.</p>
<a href="/reisen">Reisen &amp; Tickets</a><button onclick="location.reload()">Erneut versuchen</button></body></html>`;
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

/* ---------- messages from the page ---------- */

let lastWarm = 0;
self.addEventListener("message", (e) => {
  const m = e.data || {};
  if (m.type === "clear") e.waitUntil(clearAll());
  // the server runs a newer build: saved pages point to app code that is gone – drop them
  // (warmed again with the new build right after)
  else if (m.type === "newBuild") {
    lastWarm = 0;
    e.waitUntil(caches.delete(PAGES));
  }
  else if (m.type === "warm" && Date.now() - lastWarm > 10 * 60_000) {
    lastWarm = Date.now();
    e.waitUntil(warm().catch(() => {}));
  } else if (m.type === "stale?" && e.source) {
    if (pendingStale != null) e.source.postMessage({ type: "stale", savedAt: pendingStale });
    pendingStale = null;
  }
});

async function clearAll() {
  for (const k of await caches.keys()) if (k !== STATIC) await caches.delete(k);
  lastWarm = 0;
}

const day = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

async function get(path, cacheName) {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok || res.redirected) throw new Error(`${path}: ${res.status}`);
  await save(cacheName, cacheName === DATA ? dataKey(new URL(path, self.location.origin)) : path, res.clone());
  return res;
}

/** The app code a page needs (its script and style files) – so it also opens offline the first time. */
async function assetsOf(html, seen) {
  const c = await caches.open(STATIC);
  for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
    const u = m[1].replace(/&amp;/g, "&");
    if (seen.has(u)) continue;
    seen.add(u);
    if (await c.match(u)) continue;
    const res = await fetch(u).catch(() => null);
    if (res?.ok) await c.put(u, res);
  }
}

async function warm() {
  const now = Date.now();
  const seen = new Set();
  const page = async (p) => {
    const res = await get(p, PAGES).catch(() => null);
    if (res) await assetsOf(await res.text(), seen);
  };
  const data = (p) => get(p, DATA).then((r) => r.json()).catch(() => null);

  await Promise.all([page("/"), page("/reisen")]);
  const [upcoming, open, account] = await Promise.all([
    data(`/api/trips?from=${day(now - 62 * 86_400_000)}&to=${day(now + 365 * 86_400_000)}`),
    data("/api/trips?status=lifted"),
    data("/api/account"),
    data("/api/trips/today"),
    data("/api/vouchers"),
  ]);
  const card = account?.activeBahnCard;
  if (card?.hasCode) await get(`/api/account/bahncard-code?id=${card.id}`, DATA).catch(() => {});

  // in full: the next two months and all open tickets
  const soon = day(now + 62 * 86_400_000);
  const yesterday = day(now - 86_400_000);
  const ids = new Set([
    ...(upcoming?.trips ?? []).filter((t) => t.date >= yesterday && t.date <= soon).map((t) => t.id),
    ...(open?.trips ?? []).map((t) => t.id),
  ]);
  for (const id of ids) {
    const d = await data(`/api/trips/${id}`);
    await page(`/reisen/${id}`);
    await page(`/reisen/${id}/ticket`);
    for (const a of d?.trip?.attachments ?? []) {
      if (a.kind !== "ticket") continue;
      await get(`/api/attachments/${a.id}`, DATA).catch(() => {});
      if (a.mime === "application/pdf") await get(`/api/attachments/${a.id}/barcode`, DATA).catch(() => {});
    }
  }
}
