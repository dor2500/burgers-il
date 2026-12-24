/**
 * Service worker: "new video" notifications only. It caches no pages.
 *
 * There is no push server. notify.js asks for a check every few minutes while the site is open, and an
 * installed copy in Chrome / Edge also gets a "periodicsync" from the browser now and then.
 */
const STATE = "burgers-il-notify";
const SEEN = new URL("__seen", self.registration.scope).href;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const readSeen = async () => (await (await caches.open(STATE)).match(SEEN))?.json();
const writeSeen = async (ids) => (await caches.open(STATE)).put(SEEN, new Response(JSON.stringify(ids)));
const latest = async () => (await fetch(`data/latest.json?t=${Date.now()}`, { cache: "no-store" })).json();

async function announce() {
  const { recent = [] } = await latest();
  const seen = await readSeen();
  await writeSeen(recent.map((v) => v.id));
  if (!seen) return;
  const oldest = recent.filter((v) => seen.includes(v.id)).at(-1)?.date || "";
  const fresh = recent.filter((v) => !seen.includes(v.id) && v.date >= oldest);
  if (!fresh.length) return;
  const [v] = fresh;
  await self.registration.showNotification(fresh.length > 1 ? `${fresh.length} סרטונים חדשים ב-BURGERS.IL` : "סרטון חדש ב-BURGERS.IL", {
    body: fresh.length > 1 ? fresh.map((x) => x.name).join("\n") : [v.name, v.city].filter(Boolean).join(" · "),
    icon: "media/icons/icon-192.png",
    image: v.poster || undefined,
    tag: "new-video",
    renotify: true,
    lang: "he",
    dir: "rtl",
    data: { url: fresh.length > 1 ? "./#fresh" : `./#${v.id}` }
  });
}

addEventListener("periodicsync", (e) => e.tag === "new-video" && e.waitUntil(announce()));

// "check": look for new videos. "remember": everything up to now is old news (on sign-up and on each visit).
self.addEventListener("message", (e) => {
  if (e.data === "check") e.waitUntil(announce());
  if (e.data === "remember") e.waitUntil(latest().then(({ recent = [] }) => writeSeen(recent.map((v) => v.id))));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.openWindow(url));
});
