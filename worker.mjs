// Platform-owned unified visitor sign-in (lib/shipsite-auth.mjs) and Stripe
// relay receiver (lib/shipsite-relay.mjs). Both are rewritten from the
// template bundle on every build; never edit them. handleShipsiteAuth owns
// /api/auth/config, /api/auth/google/start, /api/auth/google/callback and
// /api/auth/me + /api/auth/logout when the broker is bound; it returns null
// for all of them when unbound, so this file's fallbacks serve them.
// handleShipsiteRelay owns POST /api/pay/relay (signature verified) and
// calls this site's fulfillStripeEvent for the business effect.
import { handleShipsiteAuth } from "./lib/shipsite-auth.mjs";
import { handleShipsiteRelay } from "./lib/shipsite-relay.mjs";

// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Keep only public content-addressed styles at the edge. Never substitute a
// different version for a replay, or cache the HTML of a missing asset.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const canonical = publicHostRedirect(request, env);
    if (canonical) return Response.redirect(canonical, 308);
    // Unified broker sign-in and the Stripe relay run before every other
    // handler. Each returns null when the route is not theirs (auth: broker
    // unbound; relay: not /api/pay/relay), and the site's fallbacks answer.
    const authResponse = await handleShipsiteAuth(request, env, { projectId: env.SHIPSITE_PROJECT_ID });
    if (authResponse) return authResponse;
    const relayResponse = await handleShipsiteRelay(request, env, {
      projectId: env.SHIPSITE_PROJECT_ID,
      fulfill: (event, e) => fulfillStripeEvent(event, e),
    });
    if (relayResponse) return relayResponse;
    // Fallbacks for the routes the unbound broker left unhandled. When the
    // broker is bound it never returns null for them, so these never answer
    // on top of it — and never fall back on a broker error path.
    const fallbackResponse = await handleAuthAndPayFallbacks(request, env);
    if (fallbackResponse) return fallbackResponse;
    const apiUrl = new URL(request.url);
    if (apiUrl.pathname === "/api/_site/contact" || apiUrl.pathname === "/api/contact") {
      const reply = await handleContact(request, env);
      if (reply) return reply;
    }
    if (apiUrl.pathname === "/api/_site/events") {
      const reply = await handleEvents(request, env);
      if (reply) return reply;
    }
    if (apiUrl.pathname === "/api/_site/reviews") {
      const reply = await handleReviews(request, env);
      if (reply) return reply;
    }
    const response = await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};

// First-party measurement events (owner-accounts.md, "Events"): POST
// /api/_site/events keeps one row per reported event in the D1 bound as DB,
// table shipsite_events (migrations/0002_shipsite_events.sql). No delete
// triggers: the 90-day purge is a separate owner consent. GET and HEAD on
// this address answer the site, never raw JSON; any other method is a 405.
async function handleEvents(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" || request.method === "HEAD") return null;
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Allow": "POST" },
    });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  const name = typeof body?.name === "string" ? body.name : "";
  const path = typeof body?.path === "string" ? body.path.slice(0, 512) : "";
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) {
    return new Response(JSON.stringify({ error: "invalid_input" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  // Server-only steps (owner-accounts.md, Events): purchase, refund, paid_task
  // and the checkout steps are written by the Worker itself with evs_ ids after
  // verified provider facts. A page POST of these names is refused, stores nothing.
  const serverOnly = ["purchase", "refund", "paid_task", "checkout_started", "checkout_completed", "checkout_expired", "payment_failed"];
  if (serverOnly.includes(name)) {
    return new Response(JSON.stringify({ error: "server_only_event" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  let props = null;
  if (body?.props != null) {
    if (typeof body.props !== "object") {
      return new Response(JSON.stringify({ error: "invalid_input" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }
    try { props = JSON.stringify(body.props).slice(0, 2000); } catch { props = null; }
  }
  const sid = typeof body?.sid === "string" ? body.sid.slice(0, 128) : null;
  const id = "evt_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, name, path, props, new Date().toISOString(), sid).run();
  } catch (err) {
    console.error("events_store_failed", err);
    return new Response(JSON.stringify({ error: "store_failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
  return new Response(JSON.stringify({ stored: true, id }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// First-party ratings (owner-accounts.md, "Ratings and reviews"): POST
// /api/_site/reviews stores one rating in the D1 bound as DB, table
// shipsite_reviews (migrations/0004_shipsite_reviews.sql), status 'pending'
// until the owner publishes. GET returns the public aggregate of approved
// reviews only. No delete triggers: the 90-day purge is a separate consent.
const reviewRate = new Map();

async function handleReviews(request, env) {
  if (request.method === "GET" || request.method === "HEAD") {
    let rows = [];
    try {
      const result = await env.DB.prepare(
        "SELECT rating, comment, public, created_at FROM shipsite_reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 500"
      ).all();
      rows = result?.results ?? [];
    } catch (err) {
      console.error("reviews_read_failed", err);
      return new Response(JSON.stringify({ count: 0, average: 0, distribution: [0, 0, 0, 0, 0], recent: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }
    const distribution = [0, 0, 0, 0, 0];
    let sum = 0;
    for (const row of rows) {
      const value = Number(row.rating);
      if (value >= 1 && value <= 5) {
        distribution[value - 1] += 1;
        sum += value;
      }
    }
    const count = rows.length;
    const recent = rows
      .filter((row) => Number(row.public) === 1 && typeof row.comment === "string" && row.comment.trim())
      .slice(0, 10)
      .map((row) => ({ rating: Number(row.rating), comment: row.comment, createdAt: row.created_at }));
    return new Response(
      JSON.stringify({ count, average: count ? Math.round((sum / count) * 10) / 10 : 0, distribution, recent }),
      { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
    );
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Allow": "GET, POST" },
    });
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const recent = (reviewRate.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) {
    return new Response(JSON.stringify({ error: "rate_limited" }), { status: 429, headers: { "Content-Type": "application/json" } });
  }
  recent.push(now);
  reviewRate.set(ip, recent);
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  const rating = Number(body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return new Response(JSON.stringify({ error: "invalid_input" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  const comment = typeof body?.comment === "string" ? body.comment.slice(0, 2000) : "";
  const isPublic = body?.public === true ? 1 : 0;
  const path = typeof body?.path === "string" ? body.path.slice(0, 512) : "";
  const version = env.CF_VERSION_METADATA?.id ?? "";
  const id = "rev_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_reviews (id, rating, comment, public, path, version, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)"
    ).bind(id, rating, comment, isPublic, path, version, new Date().toISOString()).run();
  } catch (err) {
    console.error("reviews_store_failed", err);
    return new Response(JSON.stringify({ error: "store_failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
  return new Response(JSON.stringify({ stored: true, id }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// Contact form storage (owner-accounts.md): POST /api/_site/contact keeps the
// message in the D1 bound as DB, table shipsite_contact_messages. A GET on
// either contact address answers the contact page, never raw JSON.
const contactRate = new Map();

async function handleContact(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" || request.method === "HEAD") {
    return Response.redirect(new URL("/contact/", url.origin), 302);
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Allow": "GET, POST" },
    });
  }
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const now = Date.now();
  const recent = (contactRate.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= 10) {
    return new Response(JSON.stringify({ error: "rate_limited" }), { status: 429, headers: { "Content-Type": "application/json" } });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 2 || message.length > 5000 || email.length > 320) {
    return new Response(JSON.stringify({ error: "invalid_input" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  recent.push(now);
  contactRate.set(ip, recent);
  const id = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)"
    ).bind(id, url.pathname, JSON.stringify({ email, message }), new Date().toISOString()).run();
  } catch (err) {
    console.error("contact_store_failed", err);
    return new Response(JSON.stringify({ error: "store_failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
  return new Response(JSON.stringify({ stored: true, id }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// ---------------------------------------------------------------------------
// Fallbacks for when the unified broker (lib/shipsite-auth.mjs) is unbound.
// /api/auth/me and /api/auth/logout read the same shipsite_sessions table the
// broker writes (id, token_hash = SHA-256 hex of the shipsite_session cookie
// token, user_sub, user_email, expires_at ISO), so sessions created while the
// bridge was bound stay valid after it is removed, and vice versa. The Google
// routes have no direct credentials on this site and never gain a new direct
// OAuth flow: without the broker they answer "sign-in unavailable" (browser
// redirect, JSON 409), never a dead link or an error fallback.
// ---------------------------------------------------------------------------

const SESSION_COOKIE = "shipsite_session";
const HINT_COOKIE = "shipsite_session_hint";

function readCookieValue(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(/;\s*/)) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return "";
}

function wantsJson(request) {
  const accept = request.headers.get("Accept") || "";
  return accept.includes("application/json") ||
    (request.headers.get("x-requested-with") || "").toLowerCase() === "fetch";
}

function jsonReply(value, status) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function signInUnavailable(request) {
  if (wantsJson(request)) return jsonReply({ sign_in_ready: false, error: "google_auth_not_configured" }, 409);
  return Response.redirect(new URL(request.url).origin + "/?sign_in=unavailable", 302);
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// Plan for a signed-in account. Sales are closed on this site (requiresBilling
// false, no approved pricing), so in practice this stays "free"; the read
// still honours a paid, unrefunded order left by an earlier lifecycle.
async function accountPlanFromOrders(db, userSub) {
  const row = await db.prepare(
    "SELECT tier FROM shipsite_orders " +
    "WHERE user_sub=?1 AND status='paid' AND (refunded_at IS NULL OR refunded_at='') " +
    "ORDER BY paid_at DESC LIMIT 1",
  ).bind(userSub).first().catch(() => null);
  return typeof row?.tier === "string" && row.tier && row.tier !== "free" ? row.tier : "free";
}

async function handleSessionMe(request, env) {
  const token = readCookieValue(request, SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{16,128}$/.test(token) || !env.DB) return jsonReply({ signedIn: false }, 401);
  try {
    const tokenHash = await sha256Hex(token);
    const row = await env.DB.prepare(
      "SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=? LIMIT 1",
    ).bind(tokenHash).first();
    if (!row) return jsonReply({ signedIn: false }, 401);
    const expiresMs = Date.parse(String(row.expires_at || ""));
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) return jsonReply({ signedIn: false }, 401);
    let name = null, picture = null;
    try {
      const identity = await env.DB.prepare(
        "SELECT name, picture FROM shipsite_identities WHERE user_sub=? LIMIT 1",
      ).bind(row.user_sub).first();
      if (identity) { name = identity.name || null; picture = identity.picture || null; }
    } catch { /* identity table optional */ }
    if (!name && row.user_email) name = String(row.user_email).split("@")[0] || null;
    let plan = "free", subscription = false;
    try {
      const tier = await accountPlanFromOrders(env.DB, row.user_sub);
      if (tier !== "free") { plan = tier; subscription = true; }
    } catch { /* orders table optional */ }
    return jsonReply({ signedIn: true, user: { email: row.user_email, name, picture }, plan, subscription }, 200);
  } catch {
    return jsonReply({ signedIn: false }, 401);
  }
}

async function handleSessionLogout(request, env) {
  const token = readCookieValue(request, SESSION_COOKIE);
  if (token && env.DB) {
    try {
      const tokenHash = await sha256Hex(token);
      await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash=?").bind(tokenHash).run();
    } catch { /* best-effort session cleanup */ }
  }
  const headers = new Headers({ "Cache-Control": "no-store", Pragma: "no-cache" });
  const origin = new URL(request.url).origin;
  for (const name of [SESSION_COOKIE, HINT_COOKIE]) {
    headers.append("Set-Cookie", `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
  }
  if (wantsJson(request)) return jsonReply({ ok: true }, 200);
  headers.set("Location", origin + "/");
  return new Response(null, { status: 303, headers });
}

// ---------------------------------------------------------------------------
// Payments. Sales are closed on this site: /api/pay/status reports the closed
// state, no checkout or buy button exists, and /api/pay/webhook + the relay
// only record or refuse what they receive, never invent a plan. Both entry
// points share fulfillStripeEvent, which takes an ALREADY VERIFIED event and
// performs every DB write for it.
// ---------------------------------------------------------------------------

function handlePayStatus(_request, env) {
  return jsonReply({
    ready: false,
    keysBound: false,
    mode: "setup",
    project: env.SHIPSITE_PROJECT_ID || null,
    products: [],
  }, 200);
}

async function handlePayPlan(request, env) {
  const me = await handleSessionMe(request, env);
  if (me.status !== 200) return jsonReply({ signedIn: false }, 401);
  const body = JSON.parse(await me.text());
  return jsonReply({ signedIn: true, plan: body.plan, subscription: body.subscription }, 200);
}

async function verifyStripeSignature(request, env, rawBody) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  const header = request.headers.get("Stripe-Signature") || "";
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(",").map(p => {
    const eq = p.indexOf("=");
    return eq > 0 ? [p.slice(0, eq).trim(), p.slice(eq + 1).trim()] : ["", ""];
  }));
  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1 || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const payload = `${timestamp}.${rawBody}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const expected = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, "0")).join("");
  if (expected.length !== v1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ v1.charCodeAt(i);
  return diff === 0;
}

async function handlePayWebhook(request, env) {
  if (request.method !== "POST") return jsonReply({ error: "method_not_allowed" }, 405);
  const rawBody = await request.text();
  if (!(await verifyStripeSignature(request, env, rawBody))) {
    return jsonReply({ error: "invalid_signature" }, 400);
  }
  let event;
  try { event = JSON.parse(rawBody); } catch { return jsonReply({ error: "invalid_payload" }, 400); }
  if (!event || typeof event.id !== "string" || typeof event.type !== "string") {
    return jsonReply({ error: "invalid_payload" }, 400);
  }
  try {
    const outcome = await fulfillStripeEvent(event, env);
    // A refused event (unknown plan, wrong period, conflicting metadata) must
    // not be acknowledged: 500 makes the provider retry and keeps the audit
    // trail honest, while unrelated notifications still answer 200 above.
    if (outcome === false) return jsonReply({ error: "fulfillment_refused" }, 500);
    return jsonReply({ received: true }, 200);
  } catch {
    // Never acknowledge an event whose business writes did not commit.
    return jsonReply({ error: "fulfillment_failed" }, 500);
  }
}

// Approved pricing for this project. Sales are closed (no approved tiers in
// the pricing contract), so every fulfillment attempt is refused here until
// the contract adds a tier — a grant can never come from an unknown plan.
const APPROVED_TIERS = Object.create(null);

async function markPayEventProcessed(db, event) {
  await db.prepare(
    "INSERT INTO shipsite_pay_events (event_id, event_type, processed_at_ms) VALUES (?1, ?2, ?3)",
  ).bind(String(event.id), String(event.type), Date.now()).run();
}

async function payEventAlreadyProcessed(db, eventId) {
  try {
    const local = await db.prepare(
      "SELECT event_id FROM shipsite_pay_events WHERE event_id=? LIMIT 1",
    ).bind(String(eventId)).first();
    if (local) return true;
    // Dedupe across the relay's own receipt table and this one, in both
    // directions, so the same Stripe event can never grant twice.
    const relay = await db.prepare(
      "SELECT event_id FROM shipsite_relay_events WHERE event_id=? LIMIT 1",
    ).bind(String(eventId)).first().catch(() => null);
    return Boolean(relay);
  } catch {
    return false;
  }
}

function sessionIsSettledPaid(object) {
  if (!object || object.status !== "complete") return false;
  if (object.payment_status === "paid") return true;
  // A subscription checkout can settle with nothing left due on the session.
  return object.payment_status === "no_payment_required" && Boolean(object.subscription);
}

/**
 * Shared Stripe fulfillment. `event` must already be verified by the caller
 * (/api/pay/webhook checks STRIPE_WEBHOOK_SECRET; handleShipsiteRelay checks
 * its Shipsite signature before calling this). Returns true once every DB
 * write has committed, { received: true, pending: true } for an unpaid
 * session that stays pending, or false when the event must not be granted
 * (unknown plan, wrong period, missing price, conflicting project metadata).
 * Throws only on DB failure so callers answer 5xx and the provider retries.
 */
// Server-only conversion events (owner-accounts.md, Events): the Worker writes
// these itself once the provider confirms money — a page never posts them.
// The evs_ prefix marks a server row; the order_id is the unpadded base64url
// SHA-256 of the provider's opaque checkout id, the same digest on every event
// of one order. Deduped by name + order so a webhook retry never doubles it.
async function orderDigest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value)));
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function recordServerEvent(env, name, props) {
  try {
    if (!env.DB) return;
    if (typeof props.order_id === "string" && props.order_id) {
      const seen = await env.DB
        .prepare("SELECT id FROM shipsite_events WHERE name=? AND json_extract(props,'$.order_id')=? LIMIT 1")
        .bind(name, props.order_id).first();
      if (seen) return;
    }
    const id = "evs_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    const stamped = typeof env.SHIPSITE_EVENT_VERSION === "string" && env.SHIPSITE_EVENT_VERSION
      ? { ...props, site_version_id: env.SHIPSITE_EVENT_VERSION }
      : props;
    await env.DB
      .prepare("INSERT INTO shipsite_events (id,name,path,props,occurred_at,sid) VALUES (?,?,?,?,?,NULL)")
      .bind(id, name, "/api/pay/webhook", JSON.stringify(stamped), new Date().toISOString()).run();
  } catch (err) {
    // Measurement never blocks fulfillment or its acknowledgement.
    console.error("server event write failed", name, err);
  }
}

export async function fulfillStripeEvent(event, env) {
  if (!env?.DB || !event || typeof event.id !== "string" || typeof event.type !== "string") return false;
  if (await payEventAlreadyProcessed(env.DB, event.id)) return true; // idempotent by Stripe event id
  const object = event?.data?.object || {};

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    if (!sessionIsSettledPaid(object)) return { received: true, pending: true };
    // Only this project's own checkouts may grant anything.
    const projectId = object?.metadata?.shipsite_project_id || "";
    if (!projectId || projectId !== env.SHIPSITE_PROJECT_ID) return false;
    const tier = object?.metadata?.shipsite_tier_id || "";
    const period = object?.metadata?.billing_period || "";
    const orderId = object?.metadata?.order_id || "";
    const approved = APPROVED_TIERS[tier];
    if (!approved) return false; // unknown plan / missing price
    if (period && approved.period && period !== approved.period) return false; // wrong period
    const now = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO shipsite_orders (id, order_id, session_id, stripe_event_id, stripe_subscription_id, stripe_invoice_id, " +
      "user_sub, user_email, tier, billing_period, price_id, amount_cents, currency, livemode, status, paid_at, created_at) " +
      "VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,'paid',?15,?15) " +
      "ON CONFLICT(id) DO UPDATE SET status='paid', paid_at=excluded.paid_at",
    ).bind(
      orderId || `stripe:${object.id}`,
      orderId || null,
      object.id,
      String(event.id),
      object.subscription || null,
      object.invoice || null,
      object.metadata?.user_sub || object.client_reference_id || null,
      object.customer_details?.email || object.customer_email || null,
      tier,
      period || approved.period || null,
      Array.isArray(object.display_items) ? object.display_items[0]?.price?.id || null : null,
      typeof object.amount_total === "number" ? object.amount_total : null,
      object.currency || null,
      object.livemode ? 1 : 0,
      now,
    ).run();
    if (object.metadata?.user_sub) {
      await env.DB.prepare(
        "INSERT INTO shipsite_entitlements (user_sub, tier, order_id, granted_at) VALUES (?1,?2,?3,?4) " +
        "ON CONFLICT(user_sub) DO UPDATE SET tier=excluded.tier, order_id=excluded.order_id, granted_at=excluded.granted_at, revoked_at=NULL",
      ).bind(object.metadata.user_sub, tier, orderId || null, now).run();
    }
    // Verified paid checkout: checkout_completed once per checkout, purchase
    // when the plan is granted (owner-accounts.md, Events). Both carry the
    // provider and the same order digest; a sandbox row says test: true.
    const amountUsd = Math.round(Number(object.amount_total || 0)) / 100;
    const digest = await orderDigest(object.id);
    await recordServerEvent(env, "checkout_completed", {
      plan: tier, amount_usd: amountUsd, test: object.livemode !== true, provider: "stripe", order_id: digest,
    });
    await recordServerEvent(env, "purchase", {
      plan: tier, amount_usd: amountUsd, provider: "stripe", order_id: digest,
    });
    await markPayEventProcessed(env.DB, event);
    return true;
  }

  if (event.type === "charge.refunded") {
    const refundId = object.id || null;
    if (refundId) {
      const seen = await env.DB.prepare(
        "SELECT refund_id FROM shipsite_orders WHERE refund_id=? LIMIT 1",
      ).bind(refundId).first().catch(() => null);
      if (seen) return true; // refund dedupe by refund id
    }
    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE shipsite_orders SET status='refunded', refunded_at=?1, refund_id=?2 " +
      "WHERE (order_id=?3 OR session_id=?4) AND status='paid'",
    ).bind(now, refundId, object.metadata?.order_id || "-", object.metadata?.session_id || "-").run();
    if (object.metadata?.user_sub) {
      await env.DB.prepare(
        "UPDATE shipsite_entitlements SET revoked_at=?1 WHERE user_sub=?2",
      ).bind(now, object.metadata.user_sub).run();
    }
    // Verified refund: the same order digest as the checkout events, the
    // amount actually refunded, and the plan when the order is known.
    const refundedOrder = await env.DB
      .prepare("SELECT session_id, tier FROM shipsite_orders WHERE order_id=? OR session_id=?")
      .bind(object.metadata?.order_id || "-", object.metadata?.session_id || "-").first().catch(() => null);
    await recordServerEvent(env, "refund", {
      ...(refundedOrder?.tier ? { plan: refundedOrder.tier } : {}),
      amount_usd: Math.round(Number(object.amount_refunded || 0)) / 100,
      provider: "stripe",
      order_id: await orderDigest(refundedOrder?.session_id || object.payment_intent || object.id),
    });
    await markPayEventProcessed(env.DB, event);
    return true;
  }

  if (event.type === "customer.subscription.deleted") {
    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE shipsite_orders SET status='canceled' WHERE stripe_subscription_id=?1 AND status='paid'",
    ).bind(object.id || "-").run();
    if (object.metadata?.user_sub) {
      await env.DB.prepare(
        "UPDATE shipsite_entitlements SET revoked_at=?1 WHERE user_sub=?2",
      ).bind(now, object.metadata.user_sub).run();
    }
    await markPayEventProcessed(env.DB, event);
    return true;
  }

  // Unrelated notifications are acknowledged without side effects.
  return true;
}

// ---------------------------------------------------------------------------
// Fallback dispatch. Runs only for routes handleShipsiteAuth left unhandled
// (broker unbound) — the module's answers always win when it is bound, and a
// failed broker callback never falls back to a site handler.
// ---------------------------------------------------------------------------

export async function handleAuthAndPayFallbacks(request, env) {
  let pathname = "/";
  try { pathname = new URL(request.url).pathname.replace(/\/+$/, "") || "/"; } catch { return null; }
  if (pathname === "/api/auth/config" && request.method === "GET") return signInUnavailable(request);
  if (pathname === "/api/auth/google/start" && request.method === "GET") return signInUnavailable(request);
  if (pathname === "/api/auth/google/callback" && request.method === "GET") return signInUnavailable(request);
  if (pathname === "/api/auth/me" && request.method === "GET") return handleSessionMe(request, env);
  if (pathname === "/api/auth/logout" && (request.method === "GET" || request.method === "POST")) {
    try { return await handleSessionLogout(request, env); } catch { return jsonReply({ ok: false }, 500); }
  }
  if (pathname === "/api/pay/status" && request.method === "GET") return handlePayStatus(request, env);
  if (pathname === "/api/pay/plan" && request.method === "GET") return handlePayPlan(request, env);
  if (pathname === "/api/pay/webhook") return handlePayWebhook(request, env);
  return null;
}
