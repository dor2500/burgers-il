/**
 * "New video" push notifications for the site (Cloudflare Worker + D1, free plan).
 *
 *   POST /subscribe    {endpoint}  from notify.js
 *   POST /unsubscribe  {endpoint}
 *   cron, every minute: reads the site's data/latest.json (every 5th minute) and, when a video is new,
 *   wakes every subscribed browser, BATCH at a time.
 *
 * A push carries no content: sw.js reads data/latest.json itself and writes the notification. So the only
 * thing stored about a visitor is the random address their browser made.
 */
const BATCH = 40; // the free plan allows 50 outgoing requests per run
const MAX_SUBS = 50000;
/** Only the browsers' real push services: the Worker must not be usable to send requests elsewhere. */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)+notify\.windows\.com|([\w-]+\.)*push\.apple\.com)$/;

export default {
  async fetch(request, env) {
    const origin = new URL(env.SITE).origin;
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin"
    };
    const reply = (status, body) => Response.json(body, { status, headers: cors });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const { pathname } = new URL(request.url);
    if (request.method !== "POST" || !["/subscribe", "/unsubscribe"].includes(pathname)) return reply(404, { error: "not found" });
    if (request.headers.get("Origin") !== origin) return reply(403, { error: "origin" });
    const { success } = await env.LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") || "local" });
    if (!success) return reply(429, { error: "slow down" });

    const endpoint = await readEndpoint(request);
    if (!endpoint) return reply(400, { error: "endpoint" });
    if (pathname === "/unsubscribe") {
      await env.DB.prepare("DELETE FROM subs WHERE endpoint = ?").bind(endpoint).run();
      return reply(200, { ok: true });
    }
    const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM subs").first();
    if (n >= MAX_SUBS) return reply(503, { error: "full" });
    await env.DB.prepare("INSERT OR IGNORE INTO subs (endpoint) VALUES (?)").bind(endpoint).run();
    return reply(200, { ok: true });
  },

  async scheduled(event, env) {
    let job = await getState(env, "job");
    if (!job && new Date(event.scheduledTime).getUTCMinutes() % 5 === 0) job = await findNew(env);
    if (job) await sendBatch(env, job);
  }
};

async function readEndpoint(request) {
  const text = await request.text();
  if (text.length > 2000) return null;
  try {
    const { endpoint } = JSON.parse(text);
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && PUSH_HOSTS.test(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

const getState = async (env, key) => {
  const row = await env.DB.prepare("SELECT value FROM state WHERE key = ?").bind(key).first();
  return row ? JSON.parse(row.value) : null;
};
const setState = (env, key, value) =>
  env.DB.prepare("INSERT OR REPLACE INTO state (key, value) VALUES (?, ?)").bind(key, JSON.stringify(value));

/** Compares the site's newest videos with the ones already announced. The first run only remembers them. */
async function findNew(env) {
  const res = await fetch(`${env.SITE}data/latest.json?t=${Date.now()}`);
  if (!res.ok) throw new Error(`latest.json: ${res.status}`);
  const { recent } = await res.json();
  if (!recent?.length) return null;
  const seen = await getState(env, "seen");
  const oldest = seen && recent.filter((v) => seen.includes(v.id)).at(-1)?.date;
  const fresh = seen ? recent.filter((v) => !seen.includes(v.id) && v.date >= (oldest || "")) : [];
  const job = fresh.length ? { after: 0, sent: 0, failed: 0 } : null;
  const ids = recent.map((v) => v.id);
  if (!seen || ids.some((id) => !seen.includes(id))) {
    // Together, so a crash can neither lose the announcement nor send it twice.
    await env.DB.batch([setState(env, "seen", ids), ...(job ? [setState(env, "job", job)] : [])]);
  }
  if (job) console.log("new:", fresh.map((v) => v.id).join(", "));
  return job;
}

async function sendBatch(env, job) {
  const { results } = await env.DB.prepare("SELECT id, endpoint FROM subs WHERE id > ? ORDER BY id LIMIT ?").bind(job.after, BATCH).all();
  const auth = new Map(); // one signature per push service
  const gone = [];
  await Promise.all(
    results.map(async ({ id, endpoint }) => {
      const { origin } = new URL(endpoint);
      if (!auth.has(origin)) auth.set(origin, vapid(env, origin));
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: await auth.get(origin), TTL: "86400", Urgency: "normal" }
        });
        await res.body?.cancel();
        if (res.ok) job.sent++;
        else if (res.status === 404 || res.status === 410) gone.push(id); // turned off in the browser
        else {
          job.failed++;
          console.warn(origin, res.status);
        }
      } catch (err) {
        job.failed++;
        console.warn(origin, err.message);
      }
    })
  );
  const done = results.length < BATCH;
  if (results.length) job.after = results.at(-1).id;
  await env.DB.batch([
    ...gone.map((id) => env.DB.prepare("DELETE FROM subs WHERE id = ?").bind(id)),
    done ? env.DB.prepare("DELETE FROM state WHERE key = 'job'") : setState(env, "job", job)
  ]);
  if (done) console.log(`sent ${job.sent}, failed ${job.failed}`);
}

/* ---------- VAPID (RFC 8292): proves to the push service that the message comes from this site ---------- */

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function vapid(env, aud) {
  const pub = unb64url(env.VAPID_PUBLIC); // 0x04 | x | y
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33, 65)), d: env.VAPID_PRIVATE },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const part = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const body = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.SITE })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body));
  return `vapid t=${body}.${b64url(sig)}, k=${env.VAPID_PUBLIC}`;
}
