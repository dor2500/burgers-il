/**
 * "2026 בהמבורגרים": the channel's year as a story you tap through (like Instagram stories), computed from
 * data/videos.js, plus "your year" from what this browser remembers (watched, visited, favourites, arcade).
 * Also "היום לפני שנה": the videos uploaded on today's date in past years.
 */
import { VIDEOS } from "./data/videos.js";

const YEAR = "2026";
const GONE = "2027-03-01"; // the year-in-review leaves the page after this
const SLIDE_MS = 6500;
const ABROAD = new Set(["international", "usa-canada"]);
const COUNTRY_WIDE = /ארה״ב|קנדה|חו״ל|אמריקה/;
const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
const nf = new Intl.NumberFormat("he-IL");
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const fire = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
const readList = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/* ---------------- the numbers ---------------- */

function yearStats() {
  const year = VIDEOS.filter((v) => (v.reel?.uploadDate || "").startsWith(YEAR));
  const sum = (f) => year.reduce((n, v) => n + (f(v) || 0), 0);
  const byViews = year.filter((v) => v.reel.views && v.reel.poster).sort((a, b) => b.reel.views - a.reel.views);
  const byLikes = year.filter((v) => v.reel.likes && v.reel.poster).sort((a, b) => b.reel.likes - a.reel.likes);
  const months = Array(12).fill(0);
  year.forEach((v) => months[Number(v.reel.uploadDate.slice(5, 7)) - 1]++);
  const busiest = months.indexOf(Math.max(...months));
  const count = (list) => list.reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map());
  const home = count(year.filter((v) => v.city && !ABROAD.has(v.regionId)).map((v) => v.city));
  const away = year.filter((v) => ABROAD.has(v.regionId));
  const awayPlaces = count(away.filter((v) => v.city && !COUNTRY_WIDE.test(v.city)).map((v) => v.city));
  const tag = (t) => year.filter((v) => v.reel.tags?.includes(t)).length;
  const days = new Set(year.map((v) => v.reel.uploadDate)).size;
  return {
    total: year.length,
    days,
    minutes: Math.round(sum((v) => v.reel.fullDuration) / 60),
    views: sum((v) => v.reel.views),
    likes: sum((v) => v.reel.likes),
    comments: sum((v) => v.reel.comments),
    top: byViews[0],
    topFive: byViews.slice(0, 5),
    loved: byLikes.find((v) => v !== byViews[0]) || byLikes[0],
    months,
    busiest,
    cities: new Set(year.filter((v) => v.city).map((v) => v.city)).size,
    home: [...home].sort((a, b) => b[1] - a[1]).slice(0, 5),
    away: away.length,
    awayPlaces: [...awayPlaces].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c),
    rankings: tag("ranking"),
    kosher: tag("kosher"),
    smash: tag("smash"),
    notBurgers: year.filter((v) => v.categories.includes("לא רק המבורגרים")).length,
    ids: byViews.map((v) => v.id)
  };
}

function myStats() {
  let arcade = 0;
  try {
    const best = JSON.parse(localStorage.getItem("burgers_il_arcade_v1") || "{}").best || {};
    arcade = Object.values(best).filter((n) => n > 0).length;
  } catch {
    /* nothing saved */
  }
  return {
    watched: readList("burgers_il_watched_v1").length,
    visited: readList("burgers_il_visited_v1").length,
    favorites: readList("burgers_il_favorites_v1").length,
    arcade
  };
}

/* ---------------- slides ---------------- */

const big = (n, label) => `<p class="wr-big"><span class="wr-num" data-to="${n}">${nf.format(n)}</span><small>${label}</small></p>`;
const poster = (v, extra = "") =>
  `<button type="button" class="wr-video" data-open="${esc(v.id)}">
    <img src="${esc(v.reel.poster)}" alt="" decoding="async" />
    <span class="wr-video-play" aria-hidden="true">▶</span>
    <span class="wr-video-name">${esc(v.name)}</span>
    ${extra ? `<span class="wr-video-stat">${extra}</span>` : ""}
  </button>`;

function slides(s, me) {
  const max = Math.max(...s.months);
  const list = [
    {
      cls: "wr-s--intro",
      html: `<p class="wr-kicker">BURGERS.IL</p>
        <h2 class="wr-h1">${YEAR}<br />בהמבורגרים</h2>
        <p class="wr-p">השנה של עמוד ההמבורגרים של ישראל, במספרים. הקישו כדי להתקדם.</p>
        <span class="wr-burger" aria-hidden="true">🍔</span>`
    },
    {
      html: `<p class="wr-kicker">השנה עלו</p>${big(s.total, "סרטונים")}
        <p class="wr-p">ב־${nf.format(s.days)} ימים שונים, כלומר סרטון חדש כמעט כל יום. ביחד זה ${nf.format(s.minutes)} דקות של אוכל.</p>`
    },
    {
      cls: "wr-s--views",
      html: `<p class="wr-kicker">ראיתם אותם</p>
        <p class="wr-big"><span>${compact.format(s.views)}</span><small>צפיות</small></p>
        <ul class="wr-chips"><li>❤️ ${compact.format(s.likes)} לייקים</li><li>💬 ${compact.format(s.comments)} תגובות</li></ul>`
    }
  ];
  if (s.top)
    list.push({
      cls: "wr-s--video",
      html: `<p class="wr-kicker">הסרטון הכי נצפה של השנה</p>${poster(s.top, `👀 ${compact.format(s.top.reel.views)} צפיות`)}`
    });
  if (s.loved)
    list.push({
      cls: "wr-s--video",
      html: `<p class="wr-kicker">והסרטון שהכי אהבתם</p>${poster(s.loved, `❤️ ${compact.format(s.loved.reel.likes)} לייקים`)}`
    });
  list.push(
    {
      html: `<p class="wr-kicker">החודש הכי עמוס</p>
        <h2 class="wr-h2">${MONTHS[s.busiest]}</h2>
        <p class="wr-p">${nf.format(s.months[s.busiest])} סרטונים בחודש אחד.</p>
        <ol class="wr-bars" aria-label="סרטונים בכל חודש">${s.months
          .map(
            (n, i) =>
              `<li class="${i === s.busiest ? "is-top" : ""}" style="--h:${max ? n / max : 0}"><span>${n || ""}</span><small>${MONTHS[i].slice(0, 3)}</small></li>`
          )
          .join("")}</ol>`
    },
    {
      html: `<p class="wr-kicker">בארץ</p>
        <h2 class="wr-h2">${esc(s.home[0]?.[0] || "")}</h2>
        <p class="wr-p">העיר הכי מסוקרת השנה, עם ${nf.format(s.home[0]?.[1] || 0)} סרטונים. בסך הכול ${nf.format(s.cities)} ערים ומדינות.</p>
        <ol class="wr-rank">${s.home.map(([c, n]) => `<li><span>${esc(c)}</span><b>${n}</b></li>`).join("")}</ol>`
    },
    {
      cls: "wr-s--away",
      html: `<p class="wr-kicker">ובחו״ל</p>${big(s.away, "סרטונים מחוץ לישראל")}
        <ul class="wr-chips">${s.awayPlaces.map((c) => `<li>✈️ ${esc(c)}</li>`).join("")}</ul>`
    },
    {
      html: `<p class="wr-kicker">עוד כמה מספרים</p>
        <ul class="wr-facts">
          <li><b>${s.rankings}</b><span>דירוגים והשוואות</span></li>
          <li><b>${s.notBurgers}</b><span>סרטונים שהם לא רק המבורגרים</span></li>
          <li><b>${s.kosher}</b><span>מקומות כשרים</span></li>
          <li><b>${s.smash}</b><span>סמאש בורגרים</span></li>
        </ul>`
    },
    {
      cls: "wr-s--contest",
      html: `<p class="wr-kicker">ובסוף השנה</p>
        <h2 class="wr-h2">תחרות המבורגר השנה</h2>
        <p class="wr-p">64 המבורגריות, סבב הצבעה בכל יום בסטורי וגמר ב־17.12.</p>
        <button type="button" class="wr-btn" data-go="contest">🏆 לאזור התחרות</button>`
    }
  );
  const any = me.watched + me.visited + me.favorites + me.arcade;
  list.push({
    cls: "wr-s--me",
    html: any
      ? `<p class="wr-kicker">והשנה שלכם באתר</p>
        <ul class="wr-facts">
          <li><b>${me.watched}</b><span>סרטונים שצפיתם בהם לאחרונה</span></li>
          <li><b>${me.visited}</b><span>מקומות שסימנתם ״הייתי שם״</span></li>
          <li><b>${me.favorites}</b><span>מועדפים</span></li>
          <li><b>${me.arcade}</b><span>משחקים מהארקייד ששיחקתם</span></li>
        </ul>
        <p class="wr-p wr-small">הנתונים נשמרים רק בדפדפן הזה.</p>`
      : `<p class="wr-kicker">והשנה שלכם?</p>
        <h2 class="wr-h2">עוד לא התחלתם</h2>
        <p class="wr-p">סמנו ״הייתי שם״ על מקומות שאכלתם בהם, שמרו מועדפים ושחקו בארקייד, ובפעם הבאה יהיה פה סיכום משלכם.</p>`
  });
  list.push({
    cls: "wr-s--outro",
    html: `<p class="wr-kicker">תודה על שנה טעימה</p>
      <h2 class="wr-h2">נתראה ב־${Number(YEAR) + 1} 🍔</h2>
      <div class="wr-actions">
        <button type="button" class="wr-btn" data-act="reels">▶ הסרטונים הכי נצפים של ${YEAR} ברצף</button>
        <button type="button" class="wr-btn wr-btn--ghost" data-act="share">לשתף את הסיכום</button>
        <button type="button" class="wr-btn wr-btn--ghost" data-act="again">מההתחלה</button>
      </div>`
  });
  return list;
}

/* ---------------- the story player ---------------- */

function player(stats) {
  const root = document.createElement("div");
  root.className = "wrapped";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", `${YEAR} בהמבורגרים`);
  root.innerHTML = `<div class="wr-frame">
      <div class="wr-bars-top" aria-hidden="true"></div>
      <button type="button" class="wr-close" aria-label="סגירה">✕</button>
      <div class="wr-stage" aria-live="polite"></div>
      <button type="button" class="wr-nav wr-nav--prev" aria-label="הקודם"></button>
      <button type="button" class="wr-nav wr-nav--next" aria-label="הבא"></button>
    </div>`;
  document.body.appendChild(root);
  const stage = root.querySelector(".wr-stage");
  const bars = root.querySelector(".wr-bars-top");
  let list = [];
  let at = 0;
  let timer = 0;
  let paused = false;
  let lastFocus = null;

  function show(i) {
    at = Math.max(0, Math.min(list.length - 1, i));
    const s = list[at];
    stage.innerHTML = `<section class="wr-s ${s.cls || ""}">${s.html}</section>`;
    bars.innerHTML = list.map((_, k) => `<span class="${k < at ? "is-done" : k === at ? "is-now" : ""}"><i></i></span>`).join("");
    bars.style.setProperty("--ms", `${SLIDE_MS}ms`);
    countUp();
    clearTimeout(timer);
    if (!reduced && at < list.length - 1) timer = setTimeout(() => !paused && show(at + 1), SLIDE_MS);
  }

  function countUp() {
    if (reduced) return;
    stage.querySelectorAll(".wr-num").forEach((el) => {
      const to = Number(el.dataset.to);
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 900);
        el.textContent = nf.format(Math.round(to * (1 - (1 - k) ** 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  function open() {
    list = slides(stats, myStats());
    lastFocus = document.activeElement;
    root.hidden = false;
    document.body.style.overflow = "hidden";
    paused = false;
    show(0);
    root.querySelector(".wr-nav--next").focus();
  }
  function close() {
    clearTimeout(timer);
    root.hidden = true;
    document.body.style.overflow = "";
    lastFocus?.focus?.();
  }

  root.addEventListener("click", async (e) => {
    const t = e.target;
    if (t.closest(".wr-close")) return close();
    const vid = t.closest("[data-open]");
    if (vid) {
      close();
      return fire("burgers:open", vid.dataset.open);
    }
    if (t.closest('[data-go="contest"]')) {
      close();
      return document.getElementById("contest")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    }
    const act = t.closest("[data-act]")?.dataset.act;
    if (act === "reels") {
      close();
      return fire("burgers:reels", { ids: stats.ids.slice(0, 30) });
    }
    if (act === "again") return show(0);
    if (act === "share") {
      const btn = t.closest("button");
      const url = `${location.origin}${location.pathname}#wrapped`;
      const text = `${YEAR} של BURGERS.IL: ${nf.format(stats.total)} סרטונים ו־${compact.format(stats.views)} צפיות 🍔`;
      try {
        if (navigator.share) await navigator.share({ title: `${YEAR} בהמבורגרים`, text, url });
        else {
          await navigator.clipboard.writeText(`${text} ${url}`);
          btn.textContent = "הועתק ✓";
        }
      } catch {
        /* closed */
      }
      return;
    }
    if (t.closest(".wr-nav--prev")) return show(at - 1);
    if (t.closest(".wr-nav--next")) return show(at + 1);
  });
  // Hold to pause, like stories.
  const frame = root.querySelector(".wr-frame");
  frame.addEventListener("pointerdown", () => {
    paused = true;
    root.classList.add("is-paused");
  });
  const resume = () => {
    if (!paused) return;
    paused = false;
    root.classList.remove("is-paused");
    show(at);
  };
  frame.addEventListener("pointerup", resume);
  frame.addEventListener("pointercancel", resume);
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    // RTL: the next slide is to the left.
    if (e.key === "ArrowLeft") show(at + 1);
    if (e.key === "ArrowRight") show(at - 1);
  });
  return { open, close, root, show: (i) => show(i), slides: () => list.length };
}

/* ---------------- on the page ---------------- */

function onThisDay(host) {
  const d = today();
  const md = d.slice(5);
  // Today's date in past years; on a quiet day, the nearest date within three days.
  const shift = (k) => {
    const t = new Date(`${d}T12:00:00Z`);
    t.setUTCDate(t.getUTCDate() + k);
    return t.toISOString().slice(5, 10);
  };
  let hits = [];
  let label = "היום";
  for (const k of [0, -1, 1, -2, 2, -3, 3]) {
    const want = shift(k);
    hits = VIDEOS.filter((v) => v.reel?.poster && v.reel.uploadDate?.slice(5) === want && v.reel.uploadDate.slice(0, 4) < d.slice(0, 4));
    if (hits.length) {
      label = k === 0 ? "היום" : `ב־${Number(want.slice(3))}.${Number(want.slice(0, 2))}`;
      break;
    }
  }
  if (!hits.length) return host.remove();
  hits.sort((a, b) => b.reel.uploadDate.localeCompare(a.reel.uploadDate) || (b.reel.views || 0) - (a.reel.views || 0));
  const ago = (v) => {
    const n = Number(d.slice(0, 4)) - Number(v.reel.uploadDate.slice(0, 4));
    return n === 1 ? "לפני שנה" : n === 2 ? "לפני שנתיים" : `לפני ${n} שנים`;
  };
  host.querySelector(".otd-title").textContent = `${label} בשנים קודמות`;
  host.querySelector(".otd-row").innerHTML = hits
    .slice(0, 6)
    .map(
      (v) => `<li><button type="button" class="otd-card" data-open="${esc(v.id)}">
        <img src="${esc(v.reel.poster)}" alt="" loading="lazy" decoding="async" />
        <span class="otd-ago">${ago(v)}</span>
        <span class="otd-name">${esc(v.name)}</span>
      </button></li>`
    )
    .join("");
  host.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]");
    if (b) fire("burgers:open", b.dataset.open);
  });
}

const section = document.getElementById("wrapped");
if (section) {
  if (today() >= GONE) section.querySelector(".wr-teaser")?.remove();
  const stats = yearStats();
  const teaser = section.querySelector(".wr-teaser");
  if (teaser) {
    teaser.querySelector(".wr-t-count").textContent = nf.format(stats.total);
    teaser.querySelector(".wr-t-views").textContent = compact.format(stats.views);
    teaser.querySelector(".wr-t-cities").textContent = nf.format(stats.cities);
    const p = player(stats);
    const open = () => p.open();
    teaser.querySelector(".wr-open").addEventListener("click", open);
    document.getElementById("wrapped-cta")?.addEventListener("click", open);
    addEventListener("burgers:wrapped", open);
    if (location.hash === "#wrapped") setTimeout(open, 400);
    if (location.hostname === "localhost") window.__wrapped = { ...p, stats };
  } else {
    document.getElementById("wrapped-cta")?.remove();
  }
  const otd = section.querySelector(".otd");
  if (otd) onThisDay(otd);
}
