#!/usr/bin/env node
/**
 * One static page per place (place/<video-id>/index.html), built from the catalog:
 * name, city, the teaser, navigation, WhatsApp share and links to other places in
 * the same city. Also writes data/place-pages.js (the ids that have a page, for
 * the cards) and adds every place page to sitemap.xml.
 * Run after scripts/build-guides.mjs, which rewrites the sitemap with guides only;
 * build-guides also picks up existing place/ pages, so either order keeps them.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEOS } from "../data/videos.js";
import { cityKey, placeName } from "../map-core.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://dor2500.github.io/burgers-il/";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });
const newest = VIDEOS.reduce((m, v) => ((v.reel.uploadDate || "") > m ? v.reel.uploadDate : m), "");
const date = (d) => (d ? `${Number(d.slice(5, 7))}/${d.slice(0, 4)}` : "");

/** Same filter as the guides: reels about an event or a poll are not a place to eat. */
const NOT_A_PLACE = /\?|סקר|ראיון|ריאיון|אירוע|פסטיבל|סיור|תחרות|טריילר|נגד| מול |הגרלה|המפגש|קוקי|ההמבורגר של הרכבל|הסמאשים|גבינות פרווה|^כביש 90|הכי צפוני/;
const SAME = {
  Sillykid: "סילי קיד", "שייקשאק": "שייק שאק", "הולשטיין בורגר": "הולשטיין", "פאט קאו": "פט קאו", "דנוור": "דנבר",
  "בלאק בר בורגר": "בלאק", "ההמבורגר של הדיקטטור": "הדיקטטור", "רובן רוטשילד": "רובן", Rubenbig: "רובן (Rubenbig)",
  Offmarket: "עוף מרקט", "שייר שאק": "שייק שאק",
  "Sinta Bar Express": "סינטה בר אקספרס (Sinta Bar Express)", "הסמטה": "המבורגר הסמטה"
};
const nameOf = (v) => SAME[placeName(v)] || placeName(v);

/* One entry per place+city; the most-watched video is the page, the rest are listed on it. */
const places = new Map();
for (const v of VIDEOS) {
  if (v.named === false || !v.city || !v.reel?.poster || NOT_A_PLACE.test(v.name.split(" — ")[0])) continue;
  const city = cityKey(v.city);
  if (!city || /^(?:חו״ל|ארה״ב וקנדה|הצפון)$/.test(city)) continue;
  const key = `${nameOf(v)}|${city}`;
  if (!places.has(key)) places.set(key, { name: nameOf(v), city, videos: [] });
  places.get(key).videos.push(v);
}
const list = [...places.values()].map((p) => {
  p.videos.sort((a, b) => (b.reel.views || 0) - (a.reel.views || 0));
  p.v = p.videos[0];
  return p;
});
const byCity = new Map();
for (const p of list) {
  if (!byCity.has(p.city)) byCity.set(p.city, []);
  byCity.get(p.city).push(p);
}

function page(p) {
  const v = p.v;
  const url = `${SITE}place/${v.id}/`;
  const title = `${p.name}, ${p.city} — המבורגר ב${p.city} | BURGERS.IL`;
  const desc = `${p.name} ב${p.city}: הסרטון של BURGERS.IL מהמקום${v.reel.views ? ` (${compact.format(v.reel.views)} צפיות)` : ""}, ניווט ב-Waze וב-Google Maps, ועוד המבורגריות ב${p.city}.`;
  const query = encodeURIComponent(`${p.name} ${p.city}`);
  const share = encodeURIComponent(`${p.name} (${p.city}) 🍔 ${url}`);
  const others = (byCity.get(p.city) || []).filter((o) => o !== p).slice(0, 8);
  const more = p.videos.slice(1);
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: `${p.name}, ${p.city} — BURGERS.IL`,
    description: desc,
    thumbnailUrl: `${SITE}${v.reel.poster}`,
    uploadDate: v.reel.uploadDate || undefined,
    contentUrl: v.reelUrl
  };
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="he_IL" />
  <meta property="og:title" content="${esc(`${p.name}, ${p.city} | BURGERS.IL`)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${SITE}${esc(v.reel.poster)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="theme-color" content="#f2bd3f" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700;800&family=Rubik:wght@800;900&display=swap" />
  <link rel="stylesheet" href="../../guides.css" />
  <link rel="stylesheet" href="../../place.css" />
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
  <header class="g-top">
    <div class="g-wrap">
      <nav aria-label="ניווט"><a class="g-home" href="../../" dir="ltr">BURGERS.IL</a></nav>
      <h1>${esc(p.name)}</h1>
      <p class="g-lead">${esc(p.city)} · ${esc(v.regionLabel)}${v.reel.uploadDate ? ` · צולם ב־${date(v.reel.uploadDate)}` : ""}${v.reel.views ? ` · ${compact.format(v.reel.views)} צפיות באינסטגרם` : ""}</p>
      <div class="p-actions">
        <a class="g-cta" href="${esc(v.reelUrl)}" target="_blank" rel="noopener noreferrer">לסרטון המלא באינסטגרם</a>
        <a class="p-btn" href="https://waze.com/ul?q=${query}" target="_blank" rel="noopener noreferrer">ניווט ב-Waze</a>
        <a class="p-btn" href="https://www.google.com/maps/search/?api=1&query=${query}" target="_blank" rel="noopener noreferrer">Google Maps</a>
        <a class="p-btn p-wa" href="https://wa.me/?text=${share}" target="_blank" rel="noopener noreferrer">שלחו לחבר בוואטסאפ</a>
      </div>
    </div>
  </header>
  <main class="g-wrap">
    <div class="p-media">
      ${v.reel.teaser
        ? `<video src="../../${esc(v.reel.teaser)}" poster="../../${esc(v.reel.poster)}" preload="none" muted playsinline controls aria-label="טיזר פתיחה מהסרטון של ${esc(p.name)}"></video>`
        : `<img src="../../${esc(v.reel.poster)}" alt="${esc(p.name)}, ${esc(p.city)}" width="315" height="560" loading="lazy" decoding="async" />`}
      <div>
        ${v.reel.hook ? `<p class="p-hook" dir="auto">“${esc(v.reel.hook)}”</p>` : ""}
        ${v.categories?.length ? `<p class="g-city">${esc(v.categories.join(" · "))}</p>` : ""}
        <p class="g-note">זה הפתיח בלבד. הסקירה המלאה, עם הציון והשורה התחתונה, נמצאת בסרטון באינסטגרם.</p>
        <p><a class="g-ig" href="../../#${esc(v.id)}">לראות את ${esc(p.name)} במדריך המלא ←</a></p>
      </div>
    </div>
    ${more.length ? `<section>
      <h2>עוד סרטונים מהמקום</h2>
      <ul class="g-list">
        ${more.map((m) => `<li class="g-card">
          <a class="g-media" href="${esc(m.reelUrl)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><img src="../../${esc(m.reel.poster)}" alt="" width="315" height="560" loading="lazy" decoding="async" /></a>
          <div class="g-body">
            <h3><a href="${esc(m.reelUrl)}" target="_blank" rel="noopener noreferrer">${esc(m.name)}</a></h3>
            <p class="g-city">${m.reel.uploadDate ? `צולם ב־${date(m.reel.uploadDate)}` : ""}${m.reel.views ? ` · ${compact.format(m.reel.views)} צפיות` : ""}</p>
          </div>
        </li>`).join("\n        ")}
      </ul>
    </section>` : ""}
    ${others.length ? `<section class="g-more">
      <h2>עוד המבורגריות ב${esc(p.city)}</h2>
      <ul>
        ${others.map((o) => `<li><a href="../${esc(o.v.id)}/">${esc(o.name)}</a></li>`).join("\n        ")}
      </ul>
    </section>` : ""}
  </main>
  <footer class="g-foot"><div class="g-wrap"><p>מתוך הסרטונים של <a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer" dir="ltr">@burgers.il</a> · <a href="../../">לכל המקומות במדריך</a></p></div></footer>
</body>
</html>
`;
}

for (const p of list) {
  mkdirSync(join(ROOT, "place", p.v.id), { recursive: true });
  writeFileSync(join(ROOT, "place", p.v.id, "index.html"), page(p));
}
writeFileSync(
  join(ROOT, "data", "place-pages.js"),
  `// AUTO-GENERATED by scripts/build-places.mjs — video ids that have a place/<id>/ page.\nexport const PLACE_PAGES = new Set(${JSON.stringify(list.map((p) => p.v.id))});\n`
);

/* Sitemap: keep whatever is there (home + guides), add the place pages once. */
const sitemapPath = join(ROOT, "sitemap.xml");
const current = readFileSync(sitemapPath, "utf8");
const existing = [...current.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !u.includes("/place/"));
const urls = [...existing, ...list.map((p) => `${SITE}place/${p.v.id}/`)];
writeFileSync(sitemapPath, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${newest}</lastmod></url>`).join("\n")}
</urlset>
`);
console.log(`places: ${list.length} pages, sitemap ${urls.length} urls`);
