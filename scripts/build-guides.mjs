#!/usr/bin/env node
/**
 * The guide pages: plain, crawlable HTML for what people search for ("המבורגר כשר", "המבורגר טבעוני",
 * "המבורגר בחיפה"…), built from the catalog. Writes guides/<slug>/index.html, sitemap.xml, and the list of
 * guides inside index.html. Runs after every data build (scripts/process-run.sh).
 * Topic facts are checked by hand in data/topics.js; nothing here is invented.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEOS } from "../data/videos.js";
import { CHEESE, GLUTEN_FREE, KOSHER, KOSHER_CHEESE, VEGAN } from "../data/topics.js";
import { ABROAD, cityKey, placeName } from "../map-core.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://dor2500.github.io/burgers-il/";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });
const byId = new Map(VIDEOS.map((v) => [v.id, v]));
const newest = VIDEOS.reduce((m, v) => ((v.reel.uploadDate || "") > m ? v.reel.uploadDate : m), "");
const date = (d) => (d ? `${Number(d.slice(5, 7))}/${d.slice(0, 4)}` : "");

/* ---------------- places ---------------- */

/** Reels that name a city but are about an event, an interview or a street poll, not a place to eat. */
const NOT_A_PLACE = /\?|סקר|ראיון|ריאיון|אירוע|פסטיבל|סיור|תחרות|טריילר|נגד| מול |הגרלה|המפגש|קוקי|ההמבורגר של הרכבל|הסמאשים|גבינות פרווה|^כביש 90|הכי צפוני/;
/** One place, several spellings in the labels. */
const SAME = {
  Sillykid: "סילי קיד", "שייקשאק": "שייק שאק", "הולשטיין בורגר": "הולשטיין", "פאט קאו": "פט קאו", "דנוור": "דנבר",
  "בלאק בר בורגר": "בלאק", "ההמבורגר של הדיקטטור": "הדיקטטור", "רובן רוטשילד": "רובן", Rubenbig: "רובן (Rubenbig)",
  Offmarket: "עוף מרקט", "שייר שאק": "שייק שאק",
  "Sinta Bar Express": "סינטה בר אקספרס (Sinta Bar Express)", "הסמטה": "המבורגר הסמטה"
};
const nameOf = (v) => {
  const n = placeName(v);
  return SAME[n] || n;
};
const isPlace = (v) => v && v.named !== false && v.reel.poster && !NOT_A_PLACE.test(v.name.split(" — ")[0]);

/** Videos → one entry per place and city; the first video given is the one shown. */
function group(videos, notes = {}) {
  const out = new Map();
  for (const v of videos) {
    if (!isPlace(v)) continue;
    const key = `${nameOf(v)}|${cityKey(v.city || "")}`;
    if (!out.has(key)) out.set(key, { v, name: nameOf(v), city: cityKey(v.city || ""), note: notes[v.id] || "", more: 0 });
    else {
      out.get(key).more++;
      if (!out.get(key).note && notes[v.id]) Object.assign(out.get(key), { v, note: notes[v.id] });
    }
  }
  return [...out.values()];
}
const fromNotes = (notes) => group(Object.keys(notes).map((id) => byId.get(id)).filter(Boolean), notes);
const tagged = (tag, notes = {}) =>
  group(VIDEOS.filter((v) => v.reel.tags?.includes(tag) && !ABROAD.has(v.regionId)), notes);

const REGION_ORDER = [["north", "חיפה והצפון"], ["center", "תל אביב והמרכז"], ["jerusalem", "ירושלים והסביבה"], ["south", "באר שבע והדרום"], ["general", "רשתות ומקומות בלי עיר בסרטון"]];
const byRegion = (places, what) =>
  REGION_ORDER.map(([id, label]) => ({ title: `${what} ב${label}`, places: places.filter((p) => p.v.regionId === id) })).filter((s) => s.places.length);

/* ---------------- the guides ---------------- */

const CERT_NOTE =
  "הכשרות כאן היא לפי מה שנאמר בסרטון או בכיתוב שלו ביום הצילום. תעודות מתחלפות, ולפעמים לאותה רשת יש סניף כשר וסניף לא כשר, אז בדקו את התעודה במקום לפני שמזמינים.";
const kosher = tagged("kosher", KOSHER).filter((p) => p.city || p.note);
/** Kosher places from the videos that are about something other than a beef burger. */
const NOT_BEEF = new Set(["DZcJXHitrvf", "DXjxS7OtUi3", "DbsV-UNx2Rp", "Dafz3c8oCZf", "center-24", "center-25"]);
const kosherOther = kosher.filter((p) => NOT_BEEF.has(p.v.id));
const kosherBurgers = kosher.filter((p) => !NOT_BEEF.has(p.v.id));
const smash = tagged("smash");
const vegan = fromNotes(VEGAN);
const gluten = fromNotes(GLUTEN_FREE);
const cheese = fromNotes(CHEESE);
const kosherCheese = fromNotes(Object.fromEntries(KOSHER_CHEESE.map((id) => [id, KOSHER[id] || ""])));
const israel = group(VIDEOS.filter((v) => v.city && !ABROAD.has(v.regionId) && !v.categories.includes("לא רק המבורגרים")));
const topViews = [...israel].filter((p) => p.v.reel.views).sort((a, b) => b.v.reel.views - a.v.reel.views).slice(0, 15);
const champion = group([byId.get("DT-ENZZCDfL")].filter(Boolean), { "DT-ENZZCDfL": "ההמבורגר שעוקבי העמוד בחרו כמנצח של 2025." });
const top = (places, n = 3) => places.slice(0, n).map((p) => p.name).join(", ");

const guides = [
  {
    slug: "kosher", nav: "המבורגר כשר", h1: "המבורגר כשר בישראל",
    title: "המבורגר כשר: כל ההמבורגריות הכשרות שנבדקו בישראל",
    desc: `${kosherBurgers.length} מקומות עם המבורגר כשר שנבדקו בסרטון של BURGERS.IL, לפי אזור: חיפה והצפון, תל אביב והמרכז, ירושלים והדרום.`,
    lead: `מחפשים המבורגר כשר? אספנו ${kosherBurgers.length} מקומות כשרים שנבדקו בסרטונים של BURGERS.IL, מסודרים לפי אזור. לכל מקום יש סרטון, אז אפשר לראות את ההמבורגר לפני שנוסעים.`,
    note: CERT_NOTE, sections: [...byRegion(kosherBurgers, "המבורגר כשר"), { title: "כשר, אבל לא המבורגר: קריספי צ׳יקן, פיצה ועוד", places: kosherOther }],
    faq: [
      ["יש המבורגר כשר עם גבינה?", `כן, עם גבינה טבעונית (פרווה). אפשר למצוא כזה למשל אצל ${top(kosherCheese, 4)}. הרשימה המלאה נמצאת ב<a href="../cheeseburger/">מדריך להמבורגר עם גבינה</a>.`],
      ["איפה יש המבורגר כשר למהדרין?", "בסרטונים נאמר ״כשר למהדרין״ על קוקו בורגר בפתח תקווה, הקריספי צ׳יקן של לאה בבת ים ובורגר סטיישן בחדרה. כשרות בד״ץ בית יוסף הוזכרה אצל ריקו בפתח תקווה ואצל ווסט בורגר באור יהודה."]
    ]
  },
  {
    slug: "vegan", nav: "המבורגר טבעוני", h1: "המבורגר טבעוני בהמבורגריות",
    title: "המבורגר טבעוני: המבורגריות עם אופציה טבעונית",
    desc: `${vegan.length} מקומות שבהם מצאנו המבורגר טבעוני או מנה טבעונית, מתוך הסרטונים של BURGERS.IL.`,
    lead: `יוצאים להמבורגר עם חברים שאוכלים בשר? ב־${vegan.length} המקומות האלה הוזכרה בסרטון או בכיתוב שלו אופציה טבעונית, מהמבורגר ועד נאגטס.`,
    note: "אלה לא מסעדות טבעוניות, והבשר נצלה באותו מטבח. התפריט משתנה, אז שווה לשאול במקום גם על הלחמנייה ועל הרטבים.",
    sections: byRegion(vegan, "המבורגר טבעוני"), faq: []
  },
  {
    slug: "cheeseburger", nav: "המבורגר עם גבינה", h1: "המבורגר עם גבינה: צ׳יזבורגרים שנבדקו",
    title: "המבורגר עם גבינה: צ׳יזבורגרים מומלצים, גם כשרים",
    desc: "צ׳יזבורגרים שנבדקו בסרטונים של BURGERS.IL, וגם המבורגר כשר עם גבינה טבעונית.",
    lead: "צ׳דר, גאודה, פרובולונה או קממבר: אלה הצ׳יזבורגרים שהוזמנו בסרטונים. שומרים כשרות? ברשימה הראשונה יש המבורגר כשר עם גבינה טבעונית.",
    note: "הכשרות היא לפי מה שנאמר בסרטון ביום הצילום. בדקו את התעודה במקום.",
    sections: [{ title: "המבורגר כשר עם גבינה טבעונית", places: kosherCheese }, { title: "צ׳יזבורגר עם גבינה אמיתית (לא כשר)", places: cheese }], faq: []
  },
  {
    slug: "smash", nav: "סמאש בורגר", h1: "סמאש בורגר בישראל",
    title: "סמאש בורגר: איפה אוכלים סמאשבורגר בישראל",
    desc: `${smash.length} מקומות עם סמאשבורגר בישראל שנבדקו בסרטון של BURGERS.IL, לפי אזור.`,
    lead: `סמאש בורגר הוא קציצה דקה שמועכים על פלטה לוהטת, כך שהשוליים נהיים קריספיים. אלה ${smash.length} המקומות בארץ שבהם הסמאש הופיע בסרטון.`,
    note: "", sections: byRegion(smash, "סמאש בורגר"), faq: []
  },
  {
    slug: "gluten-free", nav: "המבורגר ללא גלוטן", h1: "המבורגר ללא גלוטן",
    title: "המבורגר ללא גלוטן: המבורגריות עם לחמנייה ללא גלוטן",
    desc: `${gluten.length} המבורגריות שיש בהן המבורגר ללא גלוטן, לפי הסרטונים של BURGERS.IL.`,
    lead: `ב־${gluten.length} המקומות האלה הוזכר המבורגר ללא גלוטן, לרוב בלחמנייה מיוחדת.`,
    note: "חשוב לצליאקים: ״ללא גלוטן״ הוא לא ״מטבח סטרילי״. בדקו עם המקום איך מכינים את המנה ואם יש הפרדה בטיגון ובצלייה.",
    sections: byRegion(gluten, "המבורגר ללא גלוטן"), faq: []
  },
  {
    slug: "best", nav: "ההמבורגר הכי טוב", h1: "ההמבורגר הכי טוב בישראל",
    title: "ההמבורגר הכי טוב בישראל: הבחירה של העוקבים והכי נצפים",
    desc: "מי זכה בתחרות המבורגר השנה של BURGERS.IL, ואילו המבורגריות בישראל הכי נצפות בערוץ.",
    lead: "אין תשובה אחת, אז הנה שתי דרכים למדוד: מי שעוקבי העמוד בחרו בתחרות השנתית, והמקומות בישראל שהסרטון עליהם קיבל הכי הרבה צפיות.",
    note: "צפיות מודדות עניין, לא טעם. צפו בסרטונים ותחליטו בעצמכם.",
    sections: [{ title: "המנצח של 2025", places: champion }, { title: "המקומות הכי נצפים בערוץ", places: topViews, views: true }], faq: []
  }
];

/** Searched together with Haifa ("המבורגר בחיפה והקריות"), and too few places for their own page. */
const KRAYOT = ["נשר", "קריית אתא", "קריית ביאליק", "קריית מוצקין", "קריית ים", "קריית חיים"];
const CITIES = [
  ["haifa", "חיפה"], ["tel-aviv", "תל אביב"], ["rishon-lezion", "ראשון לציון"], ["kfar-saba", "כפר סבא"],
  ["petah-tikva", "פתח תקווה"], ["netanya", "נתניה"], ["hadera", "חדרה"], ["ashdod", "אשדוד"], ["beer-sheva", "באר שבע"], ["jerusalem", "ירושלים"], ["eilat", "אילת"]
];
for (const [slug, city] of CITIES) {
  const places = israel.filter((p) => p.city === city).sort((a, b) => (b.v.reel.uploadDate || "").localeCompare(a.v.reel.uploadDate || ""));
  if (places.length < 3) continue; // too thin for a page of its own
  const near = slug === "haifa" ? israel.filter((p) => KRAYOT.includes(p.city)) : [];
  // Several branches can share a name here, so "kosher" is only said about the video that is shown.
  const k = kosherBurgers.filter((p) => p.city === city);
  const inCity = `ב${city}`;
  const rest = places.filter((p) => !k.some((q) => q.name === p.name));
  guides.push({
    slug, city: true, nav: `המבורגר ${inCity}`, h1: `המבורגר ${inCity}`,
    title: `המבורגר ${inCity}: ${places.length} מקומות שנבדקו בסרטון`,
    desc: `${places.length} המבורגריות ${inCity} שנבדקו בסרטונים של BURGERS.IL${k.length ? `, כולל המבורגר כשר ${inCity}` : ""}.`,
    lead: `אלה ${places.length} מקומות ${inCity} שאפשר לאכול בהם המבורגר, עם סרטון לכל אחד. החדשים מופיעים ראשונים.${k.length ? ` ${k.length === 1 ? "אחד מהם כשר" : `${k.length} מהם כשרים`}, לפי הסרטון.` : ""}`,
    note: k.length ? CERT_NOTE : "",
    sections: k.length ? [{ title: `המבורגר כשר ${inCity}`, places: k }, { title: `עוד המבורגריות ${inCity}`, places: rest }].filter((s) => s.places.length) : [{ title: `כל ההמבורגריות ${inCity}`, places }],
    ...(near.length ? { near } : {}),
    faq: []
  });
}

for (const g of guides) if (g.near) g.sections.push({ title: "המבורגר בקריות ובנשר", places: g.near });

/* ---------------- HTML ---------------- */

const card = (p, i, views) => `          <li class="g-card">
            <a class="g-media" href="../../#${esc(p.v.id)}" tabindex="-1" aria-hidden="true"><img src="../../${esc(p.v.reel.poster)}" alt="" width="315" height="560" loading="${i < 4 ? "eager" : "lazy"}" decoding="async" /></a>
            <div class="g-body">
              <h3><a href="../../#${esc(p.v.id)}">${esc(p.name)}</a></h3>
              <p class="g-city">${esc(p.city || "כמה סניפים")}${p.v.reel.uploadDate ? ` · צולם ב־${date(p.v.reel.uploadDate)}` : ""}${views ? ` · ${compact.format(p.v.reel.views)} צפיות` : ""}</p>
              ${p.note ? `<p class="g-note">${esc(p.note)}</p>` : p.v.reel.hook ? `<p class="g-note">״${esc(p.v.reel.hook)}״</p>` : ""}
              <a class="g-ig" href="${esc(p.v.reelUrl)}" target="_blank" rel="noopener noreferrer">לסרטון המלא באינסטגרם<span class="visually-hidden"> של ${esc(p.name)}</span></a>
            </div>
          </li>`;

const strip = (h) => h.replace(/<[^>]+>/g, "");
function page(g) {
  const url = `${SITE}guides/${g.slug}/`;
  const all = g.sections.flatMap((s) => s.places);
  const first = all[0]?.v.reel.poster;
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "BURGERS.IL", item: SITE },
      { "@type": "ListItem", position: 2, name: g.h1, item: url }] },
    { "@context": "https://schema.org", "@type": "ItemList", name: g.h1, numberOfItems: all.length,
      itemListElement: all.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.city ? `${p.name}, ${p.city}` : p.name, url: `${SITE}#${p.v.id}` })) }
  ];
  if (g.faq.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: strip(a) } })) });
  const others = (city) => guides.filter((o) => Boolean(o.city) === city).map((o) => (o === g ? `<li><span aria-current="page">${esc(o.nav)}</span></li>` : `<li><a href="../${o.slug}/">${esc(o.nav)}</a></li>`)).join("");
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(g.title)} | BURGERS.IL</title>
  <meta name="description" content="${esc(g.desc)}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="he_IL" />
  <meta property="og:title" content="${esc(g.title)}" />
  <meta property="og:description" content="${esc(g.desc)}" />
  <meta property="og:url" content="${url}" />
  ${first ? `<meta property="og:image" content="${SITE}${first}" />` : ""}
  <meta name="theme-color" content="#f2bd3f" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700;800&family=Rubik:wght@800;900&display=swap" />
  <link rel="stylesheet" href="../../guides.css" />
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body>
  <header class="g-top">
    <div class="g-wrap">
      <nav aria-label="ניווט"><a class="g-home" href="../../" dir="ltr">BURGERS.IL</a></nav>
      <h1>${esc(g.h1)}</h1>
      <p class="g-lead">${esc(g.lead)}</p>
      <a class="g-cta" href="../../#find">מצאו לי המבורגר</a>
    </div>
  </header>
  <main class="g-wrap">
    ${g.note ? `<p class="g-warn">${esc(g.note)}</p>` : ""}
${g.sections.map((s) => `    <section>
      <h2>${esc(s.title)}</h2>
      <ul class="g-list">
${s.places.map((p, i) => card(p, i, s.views)).join("\n")}
      </ul>
    </section>`).join("\n")}
${g.faq.length ? `    <section class="g-faq">
      <h2>שאלות נפוצות</h2>
${g.faq.map(([q, a]) => `      <h3>${esc(q)}</h3>\n      <p>${a}</p>`).join("\n")}
    </section>` : ""}
    <section class="g-more">
      <h2>עוד מדריכים</h2>
      <h3>לפי סגנון</h3>
      <ul>${others(false)}</ul>
      <h3>לפי עיר</h3>
      <ul>${others(true)}</ul>
    </section>
  </main>
  <footer class="g-foot"><div class="g-wrap"><p>עודכן לפי הסרטונים עד ${date(newest)}. הסקירות המלאות באינסטגרם של <a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer" dir="ltr">@burgers.il</a>.</p></div></footer>
</body>
</html>
`;
}

for (const g of guides) {
  mkdirSync(join(ROOT, "guides", g.slug), { recursive: true });
  writeFileSync(join(ROOT, "guides", g.slug, "index.html"), page(g));
}
const placeDir = join(ROOT, "place");
const placeUrls = existsSync(placeDir)
  ? readdirSync(placeDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${SITE}place/${d.name}/`).sort()
  : [];
const urls = [SITE, ...guides.map((g) => `${SITE}guides/${g.slug}/`), ...placeUrls];
writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${newest}</lastmod></url>`).join("\n")}
</urlset>
`);

// The same list on the home page, as real links a search engine can follow.
const indexPath = join(ROOT, "index.html");
const html = readFileSync(indexPath, "utf8");
const list = (city) => guides.filter((g) => Boolean(g.city) === city).map((g) => `<li><a href="guides/${g.slug}/">${esc(g.nav)}</a></li>`).join("");
const block = `<!-- guides:start (generated by scripts/build-guides.mjs) -->
      <h3>לפי סגנון</h3>
      <ul class="guide-links">${list(false)}</ul>
      <h3>לפי עיר</h3>
      <ul class="guide-links">${list(true)}</ul>
      <!-- guides:end -->`;
if (!html.includes("<!-- guides:start")) throw new Error("index.html has no guides block");
writeFileSync(indexPath, html.replace(/<!-- guides:start[\s\S]*?<!-- guides:end -->/, () => (html.includes("\r\n") ? block.replace(/\n/g, "\r\n") : block)));
console.log(`guides: ${guides.map((g) => `${g.slug} ${g.sections.reduce((n, s) => n + s.places.length, 0)}`).join(", ")}`);
