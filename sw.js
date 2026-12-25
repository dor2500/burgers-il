/**
 * Service worker: "new video" notifications only. It caches no pages.
 *
 * push/worker.js sends an empty push when data/latest.json has a new video. This worker then reads that file
 * and writes the notification.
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
  const seen = (await readSeen()) || [];
  await writeSeen(recent.map((v) => v.id));
  const oldest = recent.filter((v) => seen.includes(v.id)).at(-1)?.date || recent[0].date;
  let fresh = recent.filter((v) => !seen.includes(v.id) && v.date >= oldest);
  // Browsers require a notification for every push. Already seen on a visit just now: name the newest one.
  if (!fresh.length) fresh = recent.slice(0, 1);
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

self.addEventListener("push", (e) =>
  e.waitUntil(
    announce().catch(() =>
      self.registration.showNotification("סרטון חדש ב-BURGERS.IL", { body: "לחצו לצפייה", icon: "media/icons/icon-192.png", tag: "new-video", lang: "he", dir: "rtl", data: { url: "./#fresh" } })
    )
  )
);

// The page sends this on sign-up and on each visit: everything up to now is old news.
self.addEventListener("message", (e) => {
  if (e.data === "remember") e.waitUntil(latest().then(({ recent = [] }) => writeSeen(recent.map((v) => v.id))));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.openWindow(url));
});
