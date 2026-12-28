/**
 * Visitors' ratings and reviews (Cloudflare Worker + D1, free plan). Apart from push/, so neither can break the other.
 *
 *   GET  /summary            { place: [count, average] }
 *   GET  /reviews?place=     newest written reviews of a place
 *   POST /review             {place, device, stars, name, text, tags}   one per place and device; sending again replaces it
 *   POST /remove             {place, device}                            the writer's own
 *   POST /report             {id, device}
 *   POST /chat               {turns: [{q, pins}]}   saves a conversation with the burger bot, answers { id }
 *   GET  /chat?id=           that conversation
 *   POST /tables             {here, places}      how burger places take table bookings (tabit.js); nothing is stored
 *   GET  /admin              page for the site's owner; its calls need ADMIN_KEY
 *
 * A review is public at once. rules.js refuses links, contact details and abuse, and a review reported from
 * REPORTS different networks is hidden until the owner looks at it. Ratings always count, hidden text or not.
 * Of the visitor, only hashes are kept: of the random number in their browser, and of the day plus their address.
 */
import { MAX_NAME, MAX_TEXT, TAGS, clean, problem } from "./rules.js";
import { tables } from "./tabit.js";
import ADMIN from "./admin.html";

const REPORTS = 3;
const PER_NET = 5; // new ratings of one place from one network in a day (a phone company puts many people behind one address)
const MAX_ROWS = 100000;
const LIST = 50;
const CHAT_TURNS = 20;
const CHAT_BYTES = 40000;
const CHATS_PER_NET = 60; // a day
const MAX_CHATS = 10000; // 40 KB each at most: inside the free plan's 500 MB
const CHAT_DAYS = 365;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const cors = {
      "Access-Control-Allow-Origin": env.ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin"
    };
    const reply = (status, body, extra) => Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store", ...extra } });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    if (path === "/admin" && request.method === "GET")
      return new Response(ADMIN, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
          "X-Robots-Tag": "noindex"
        }
      });

    if (path === "/summary" && request.method === "GET") {
      const cached = await caches.default.match(request);
      if (cached) return cached;
      const { results } = await env.DB.prepare("SELECT place, COUNT(*) AS n, AVG(stars) AS avg FROM reviews GROUP BY place").all();
      const res = reply(200, Object.fromEntries(results.map((r) => [r.place, [r.n, round(r.avg)]])), { "Cache-Control": "public, max-age=60" });
      ctx.waitUntil(caches.default.put(request, res.clone()));
      return res;
    }

    if (path === "/reviews" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT id, stars, name, text, tags, created FROM reviews WHERE place = ? AND hidden = 0 AND (text <> '' OR tags <> '') ORDER BY created DESC, id DESC LIMIT ?"
      )
        .bind(url.searchParams.get("place") || "", LIST)
        .all();
      return reply(200, results.map((r) => ({ ...r, tags: r.tags ? r.tags.split(",") : [] })));
    }

    if (path === "/chat" && request.method === "GET") {
      const row = await env.DB.prepare("SELECT data FROM chats WHERE id = ?").bind(url.searchParams.get("id") || "").first();
      return row ? reply(200, { turns: JSON.parse(row.data) }) : reply(404, { error: "gone" });
    }

    if (request.method !== "POST") return reply(404, { error: "not found" });
    const address = request.headers.get("CF-Connecting-IP") || "local";
    const { success } = await env.LIMIT.limit({ key: address });
    if (!success) return reply(429, { error: "slow" });
    const body = await readJson(request, path === "/chat" ? CHAT_BYTES : 4000);
    if (!body) return reply(400, { error: "body" });

    if (path.startsWith("/admin/")) {
      if (!(await isOwner(request, env))) return reply(401, { error: "key" });
      return admin(path.slice(7), body, env, reply);
    }

    if (request.headers.get("Origin") !== env.ORIGIN) return reply(403, { error: "origin" });
    if (path === "/tables") {
      const spot = (p) => p && typeof p.lat === "number" && typeof p.lng === "number" && p.lat > 29 && p.lat < 33.6 && p.lng > 34 && p.lng < 36;
      const { here, places } = body;
      if (!spot(here) || !Array.isArray(places) || places.length > 12 || !places.every((p) => spot(p) && typeof p.name === "string" && p.name.length <= 80)) return reply(400, { error: "places" });
      return reply(200, await tables(places, here));
    }
    if (path === "/chat") return saveChat(body, env, address, reply);
    if (typeof body.device !== "string" || !/^[\w-]{20,64}$/.test(body.device)) return reply(400, { error: "device" });
    const device = await hash(env, `device ${body.device}`);
    const net = await hash(env, `net ${new Date().toISOString().slice(0, 10)} ${address}`);

    if (path === "/report") {
      const id = Number(body.id);
      if (!Number.isInteger(id)) return reply(400, { error: "id" });
      await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO reports (review, device, net) SELECT id, ?, ? FROM reviews WHERE id = ? AND text <> ''").bind(device, net, id),
        // `checked`: the owner already read it and left it up.
        env.DB.prepare("UPDATE reviews SET hidden = 1 WHERE id = ?1 AND checked = 0 AND (SELECT COUNT(*) FROM reports WHERE review = ?1) >= ?2").bind(id, REPORTS)
      ]);
      return reply(200, { ok: true });
    }

    const place = clean(body.place, 120);
    if (!place) return reply(400, { error: "place" });

    if (path === "/remove") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM reports WHERE review IN (SELECT id FROM reviews WHERE place = ? AND device = ?)").bind(place, device),
        env.DB.prepare("DELETE FROM reviews WHERE place = ? AND device = ?").bind(place, device)
      ]);
      return reply(200, { ok: true, total: await total(env, place) });
    }

    if (path === "/review") {
      const stars = Number(body.stars);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) return reply(400, { error: "stars" });
      const name = clean(body.name, MAX_NAME);
      const text = clean(body.text, MAX_TEXT);
      const tags = Array.isArray(body.tags) ? TAGS.filter((t) => body.tags.includes(t)).join(",") : "";
      const bad = problem(text) || problem(name);
      if (bad) return reply(422, { error: bad });
      const mine = await env.DB.prepare("SELECT id, text, name FROM reviews WHERE place = ? AND device = ?").bind(place, device).first();
      if (!mine) {
        const { rows, near } = await env.DB.prepare(
          "SELECT (SELECT COUNT(*) FROM reviews) AS rows, (SELECT COUNT(*) FROM reviews WHERE net = ? AND place = ?) AS near"
        ).bind(net, place).first();
        if (rows >= MAX_ROWS) return reply(503, { error: "full" });
        if (near >= PER_NET) return reply(429, { error: "network" });
      }
      // Changed words need a fresh look, so an owner's earlier "fine" no longer protects them.
      await env.DB.prepare(
        `INSERT INTO reviews (place, device, net, stars, name, text, tags, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (place, device) DO UPDATE SET stars = excluded.stars, tags = excluded.tags,
           checked = CASE WHEN text = excluded.text AND name = excluded.name THEN checked ELSE 0 END,
           name = excluded.name, text = excluded.text`
      ).bind(place, device, net, stars, name, text, tags, new Date().toISOString()).run();
      return reply(200, { ok: true, total: await total(env, place) });
    }
    return reply(404, { error: "not found" });
  }
};

const round = (n) => Math.round((n || 0) * 10) / 10;

async function total(env, place) {
  const { n, avg } = await env.DB.prepare("SELECT COUNT(*) AS n, AVG(stars) AS avg FROM reviews WHERE place = ?").bind(place).first();
  return [n, round(avg)];
}

async function readJson(request, max) {
  const text = await request.text();
  if (text.length > max) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

/** The same conversation always gets the same id, so copying it twice stores it once. */
async function saveChat(body, env, address, reply) {
  const { turns } = body;
  const fine = (t) => t && typeof t.q === "string" && t.q.trim() && t.q.length <= 200 && t.pins && typeof t.pins === "object" && !Array.isArray(t.pins);
  if (!Array.isArray(turns) || !turns.length || turns.length > CHAT_TURNS || !turns.every(fine)) return reply(400, { error: "turns" });
  const data = JSON.stringify(turns.map(({ q, pins }) => ({ q, pins })));
  const id = (await hash(env, `chat ${data}`)).slice(0, 12);
  if (await env.DB.prepare("SELECT 1 FROM chats WHERE id = ?").bind(id).first()) return reply(200, { id });
  const now = Date.now();
  const net = await hash(env, `net ${new Date(now).toISOString().slice(0, 10)} ${address}`);
  const { total, near } = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM chats) AS total, (SELECT COUNT(*) FROM chats WHERE net = ?) AS near").bind(net).first();
  if (near >= CHATS_PER_NET) return reply(429, { error: "network" });
  if (total >= MAX_CHATS) return reply(503, { error: "full" });
  await env.DB.batch([
    env.DB.prepare("DELETE FROM chats WHERE created < ?").bind(new Date(now - CHAT_DAYS * 864e5).toISOString()),
    env.DB.prepare("INSERT OR IGNORE INTO chats (id, data, net, created) VALUES (?, ?, ?, ?)").bind(id, data, net, new Date(now).toISOString())
  ]);
  return reply(200, { id });
}

async function hash(env, value) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(env.SALT), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(value)));
  return [...bytes.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Both sides are hashed first, so the comparison's timing says nothing about the key. */
async function isOwner(request, env) {
  const given = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  return Boolean(env.ADMIN_KEY) && (await hash(env, `key ${given}`)) === (await hash(env, `key ${env.ADMIN_KEY}`));
}

async function admin(action, body, env, reply) {
  if (action === "list") {
    const { results } = await env.DB.prepare(
      `SELECT r.id, r.place, r.stars, r.name, r.text, r.tags, r.hidden, r.created, (SELECT COUNT(*) FROM reports WHERE review = r.id) AS reports
       FROM reviews r ORDER BY r.hidden DESC, (reports > 0 AND r.checked = 0) DESC, r.id DESC LIMIT 200`
    ).all();
    return reply(200, results);
  }
  const id = Number(body.id);
  if (!Number.isInteger(id)) return reply(400, { error: "id" });
  const run = {
    delete: ["DELETE FROM reports WHERE review = ?", "DELETE FROM reviews WHERE id = ?"],
    hide: ["UPDATE reviews SET hidden = 1 WHERE id = ?"],
    approve: ["DELETE FROM reports WHERE review = ?", "UPDATE reviews SET hidden = 0, checked = 1 WHERE id = ?"]
  }[action];
  if (!run) return reply(404, { error: "not found" });
  await env.DB.batch(run.map((sql) => env.DB.prepare(sql).bind(id)));
  return reply(200, { ok: true });
}
