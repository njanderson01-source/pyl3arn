import { lessons, projects } from "@content/index";
import { glossary } from "@content/glossary";
import { PYODIDE_VERSION } from "@/lib/runner/pyodide-version";
import { RUNNER_REV } from "@/lib/runner/rev";

// Service worker for offline use. Generated at build time so its URL list always matches the curriculum,
// and its cache name changes with every build (old caches are deleted on activate).
export const dynamic = "force-static";

const BUILD = process.env.NEXT_PUBLIC_APP_BUILD ?? "dev";

function precacheList() {
  const pages = [
    "/", "/dashboard", "/learn", "/review", "/lab", "/gym", "/projects", "/progress", "/settings",
    "/onboarding", "/diagnostic", "/terms", "/terms/practice",
    ...lessons.map((l) => `/learn/${l.id}`),
    ...projects.map((p) => `/projects/${p.id}`),
    ...glossary.map((t) => `/terms/${t.id}`),
  ];
  const py = `/pyodide/${PYODIDE_VERSION}/`;
  const runtime = [
    `/runner-worker.js?v=${PYODIDE_VERSION}&r=${RUNNER_REV}`,
    ...["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"].map((f) => py + f),
    ...["sandbox", "requests", "mock_ai"].map((n) => `/py/${n}.py?v=${PYODIDE_VERSION}&r=${RUNNER_REV}`),
  ];
  const assets = [
    "/manifest.webmanifest", "/favicon.ico", "/ai-terms.md",
    "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png",
  ];
  return { pages, runtime, assets };
}

const SW_SOURCE = String.raw`
const BUILD = __BUILD__;
const LIST = __LIST__;
const CACHE = "pyl3arn-" + BUILD;
const DONE_KEY = "/__offline_ready__";
const IMMUTABLE = (p) => p.startsWith("/_next/static/") || p.startsWith("/pyodide/");

self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("pyl3arn-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

let warming = null;
let progress = { done: 0, total: 0, failed: 0 };

async function broadcast(msg) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}

async function cacheOne(cache, url) {
  const path = new URL(url, self.location.origin).pathname;
  if (IMMUTABLE(path)) {
    const hit = await caches.match(url); // reuse a copy from an older build's cache
    if (hit) { await cache.put(url, hit.clone()); return hit; }
  }
  const res = await fetch(url, { credentials: "same-origin", cache: "no-cache" });
  if (!res.ok) throw new Error(url + " " + res.status);
  await cache.put(url, res.clone());
  return res;
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; await fn(it); } }));
}

// Download everything the app needs offline. Pages are fetched, then their /_next/static assets are cached too.
function warm() {
  if (warming) return warming;
  warming = (async () => {
    const cache = await caches.open(CACHE);
    if (await cache.match(DONE_KEY)) { await broadcast({ type: "offline-ready", build: BUILD }); return; }
    const statics = new Set();
    const all = [...LIST.runtime, ...LIST.assets, ...LIST.pages];
    progress = { done: 0, total: all.length, failed: 0 };
    await pool(all, 6, async (url) => {
      try {
        const res = await cacheOne(cache, url);
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("text/html")) {
          const html = await res.clone().text();
          for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) statics.add(m[0]);
        }
      } catch (err) { progress.failed++; }
      progress.done++;
      if (progress.done % 10 === 0) broadcast({ type: "offline-progress", ...progress });
    });
    const st = [...statics];
    progress.total += st.length;
    await pool(st, 6, async (url) => {
      try {
        const res = await cacheOne(cache, url);
        if (url.endsWith(".css")) {
          for (const m of (await res.clone().text()).matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) {
            if (!statics.has(m[0])) { statics.add(m[0]); progress.total++; try { await cacheOne(cache, m[0]); } catch { progress.failed++; } progress.done++; }
          }
        }
      } catch { progress.failed++; }
      progress.done++;
    });
    if (progress.failed === 0) {
      await cache.put(DONE_KEY, new Response(JSON.stringify({ build: BUILD, at: Date.now(), files: progress.total })));
      await broadcast({ type: "offline-ready", build: BUILD });
    } else {
      await broadcast({ type: "offline-progress", ...progress });
    }
  })().finally(() => { warming = null; });
  return warming;
}

self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "warm") e.waitUntil(warm());
  if (d.type === "status") e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const ready = !!(await cache.match(DONE_KEY));
    e.source && e.source.postMessage(ready ? { type: "offline-ready", build: BUILD } : { type: "offline-progress", ...progress, warming: !!warming });
  })());
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }

async function fromCache(req, ignoreSearch) {
  const cache = await caches.open(CACHE);
  return (await cache.match(req, { ignoreSearch, ignoreVary: true })) || (await caches.match(req, { ignoreSearch, ignoreVary: true }));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/api/") || p === "/sw.js") return; // AI tutor etc.: always network
  // Next.js client-side navigation payloads (RSC). Offline they fail, and Next falls back to a full page load,
  // which is then served from the cached HTML below.
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (IMMUTABLE(p) || p.startsWith("/icons/") || p.startsWith("/brand/")) {
    e.respondWith((async () => {
      const hit = await fromCache(req, false);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    })());
    return;
  }

  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await Promise.race([fetch(req), timeout(8000)]);
        if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname, copy));
        }
        return res;
      } catch {
        const hit = (await fromCache(url.pathname, true)) || (await fromCache("/dashboard", true));
        return hit || new Response("<h1>Offline</h1><p>This page wasn't saved for offline use yet. Go online once and open the app.</p>", { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
      }
    })());
    return;
  }

  // Everything else (runner worker, /py modules, manifest, icons): network first, cache fallback.
  e.respondWith((async () => {
    try {
      const res = await Promise.race([fetch(req), timeout(8000)]);
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    } catch {
      const hit = await fromCache(req, false) || await fromCache(req, true);
      if (hit) return hit;
      return Response.error();
    }
  })());
});
`;

export function GET() {
  const body = SW_SOURCE.replace("__BUILD__", JSON.stringify(BUILD)).replace("__LIST__", JSON.stringify(precacheList()));
  return new Response(body, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
