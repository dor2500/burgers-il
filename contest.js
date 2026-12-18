/**
 * "תחרות המבורגר השנה 2026": the channel's yearly vote (64 burger places, a round a day in the Instagram
 * stories, the final on 17.12). The section shows where the contest stands today, links to the vote and to
 * the contest videos, and has a fan tournament of its own: the 16 most watched places on the site, head to
 * head, until one is left. Fan picks stay in this browser; the real vote happens only on Instagram.
 */
import { VIDEOS } from "./data/videos.js";
import { mapPlaces } from "./map-core.js";
import { normalize } from "./search-core.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const fire = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
const sfx = (name) => window.__burgerSfx?.(name);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const STORIES = "https://www.instagram.com/stories/burgers.il/";
const PROFILE = "https://www.instagram.com/burgers.il/";
const KEY = "burgers_il_contest_2026";
// Contest days, in Israel time.
const OPEN = "2026-12-13";
const FINAL = "2026-12-17";
const GONE = "2027-02-01"; // the section quietly leaves the page after this
// The first place of the 2026 vote, as announced in the stories. Fill it in and the section shows it:
// { name: "<place>", city: "<city>", match: "<optional word that finds its video on the site>" }
const WINNER = null;
const winner = () => {
  const test = location.hostname === "localhost" && localStorage.getItem("burgers_il_contest_winner");
  return test ? JSON.parse(test) : WINNER;
};
const VIDEO_CODES = ["Dg2CiZrRgR-", "DgrvTvOx8iq", "DSmhGMkiOV7", "DSffa3iiDyh", "DDvBpTrIe3l", "DDjWN7RIzD8"];
const ROUNDS = ["שמינית גמר", "רבע גמר", "חצי גמר", "הגמר"];

const root = document.getElementById("contest");

/** Today as YYYY-MM-DD in Israel. On localhost, localStorage "burgers_il_contest_day" pretends it is another day. */
function today() {
  const test = location.hostname === "localhost" && localStorage.getItem("burgers_il_contest_day");
  if (test) return test;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
}
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

if (root) {
  if (today() >= GONE) root.remove();
  else init();
}

function init() {
  const $ = (s) => root.querySelector(s);
  const day = today();
  paintStatus(day);
  paintWinner();
  paintSteps(day);
  paintVideos();
  initTournament();

  $(".ct-watch").addEventListener("click", () => fire("burgers:open", VIDEO_CODES[0]));
  $(".ct-vote").href = STORIES;
  $(".ct-follow").href = PROFILE;

  function paintStatus(d) {
    const status = $(".ct-status");
    const count = $(".ct-count");
    const left = daysBetween(d, FINAL);
    let text;
    let phase;
    if (d < OPEN) {
      phase = "soon";
      text = `ההצבעה נפתחת ב־13.12, בעוד ${daysBetween(d, OPEN)} ימים`;
    } else if (left > 1) {
      phase = "live";
      text = `ההצבעה פתוחה עכשיו בסטורי · הגמר בעוד ${left} ימים`;
    } else if (left === 1) {
      phase = "live";
      text = "ההצבעה פתוחה עכשיו בסטורי · מחר הגמר הגדול";
    } else if (left === 0) {
      phase = "final";
      text = "היום הגמר הגדול! הצביעו בסטורי";
    } else {
      phase = "over";
      text = winner() ? "התחרות הסתיימה, ויש לנו זוכה!" : "התחרות הסתיימה. המנצח הוכרז באינסטגרם";
    }
    root.dataset.phase = phase;
    status.textContent = text;
    // Five contest days, from the opening vote to the final.
    const total = daysBetween(OPEN, FINAL);
    const done = Math.max(0, Math.min(total, daysBetween(OPEN, d)));
    count.innerHTML = Array.from({ length: total + 1 }, (_, i) => {
      const date = new Date(Date.parse(OPEN) + i * 864e5);
      const label = `${date.getUTCDate()}.${date.getUTCMonth() + 1}`;
      const state = d < OPEN || i > done ? "" : i === done && phase !== "over" ? "is-now" : "is-done";
      return `<li class="${state}"><span>${label}</span><small>${i === total ? "גמר" : `יום ${i + 1}`}</small></li>`;
    }).join("");
    $(".ct-vote").hidden = phase === "over";
    if (phase === "over") {
      $(".ct-kicker").lastChild.textContent = " התחרות הסתיימה";
      $(".ct-sub").textContent =
        "תחרות המבורגר השנה 2026 של BURGERS.IL: ‏64 המבורגריות שאתם בחרתם, סבב הצבעה בכל יום בסטורי, ובגמר ב־17.12 נקבע ההמבורגר הכי טוב בישראל.";
      $(".ct-note").hidden = true;
      $(".ct-fan-head p").textContent =
        "16 המקומות הכי נצפים באתר, ראש בראש עד שנשאר אחד. התחרות האמיתית נגמרה, אבל אצלכם אפשר לשחק שוב ושוב.";
    }
  }

  /** After the final: the first place, with its video on the site when there is one. */
  function paintWinner() {
    if (root.dataset.phase !== "over") return;
    const box = document.createElement("div");
    box.className = "ct-winner";
    const WIN = winner();
    if (!WIN) {
      box.innerHTML = `<span class="ct-winner-cup" aria-hidden="true">🏆</span>
        <div><p class="ct-winner-label">הזוכה הוכרז</p>
        <strong>ההמבורגר הכי טוב בישראל לשנת 2026 הוכרז בסטורי של burgers.il</strong>
        <a class="ct-btn ct-btn--hot" href="${PROFILE}" target="_blank" rel="noopener noreferrer">לגלות מי זכה</a></div>`;
    } else {
      const words = normalize(WIN.match || WIN.name);
      const video = VIDEOS.filter((v) => v.named !== false && v.reel?.poster && normalize(v.name).includes(words))
        .sort((a, b) => (b.reel.views || 0) - (a.reel.views || 0))[0];
      box.classList.add("has-winner");
      box.innerHTML = `${video ? `<img src="${esc(video.reel.poster)}" alt="" />` : `<span class="ct-winner-cup" aria-hidden="true">🏆</span>`}
        <div><p class="ct-winner-label">🏆 מקום ראשון · ההמבורגר הכי טוב בישראל 2026</p>
        <strong class="ct-winner-name">${esc(WIN.name)}</strong>
        ${WIN.city ? `<small>📍 ${esc(WIN.city)}</small>` : ""}
        <p class="ct-winner-text">זכה במירב הקולות של עוקבי העמוד מבין 64 ההמבורגריות, וקיבל את התעודה הנחשקת.</p>
        ${video ? `<button type="button" class="ct-btn ct-btn--hot ct-winner-watch">▶ לסרטון שלו באתר</button>` : ""}</div>`;
      box.querySelector(".ct-winner-watch")?.addEventListener("click", () => fire("burgers:open", video.id));
    }
    $(".ct-status").after(box);
  }

  function paintSteps(d) {
    const steps = [
      { when: "2026-11-30", title: "שולחים שמות", text: "בתגובות לסרטון כתבתם מה ההמבורגר הכי טוב בישראל. מהתגובות נבחרו 64 המבורגריות." },
      { when: OPEN, title: "הקלפיות נפתחות", text: "ב־13.12 התחילו ההצבעות בסטורי של העמוד, במתכונת של ליגת האלופות." },
      { when: "2026-12-14", title: "סבב בכל יום", text: "כל יום עולה בסטורי סבב חדש, ומי שמקבל הכי הרבה קולות עולה שלב." },
      { when: FINAL, title: "הגמר הגדול", text: "ביום חמישי 17.12 נקבע ההמבורגר הכי טוב בישראל לשנת 2026, והזוכה מקבל את התעודה." }
    ];
    $(".ct-steps").innerHTML = steps
      .map((s, i) => {
        const next = steps[i + 1]?.when;
        const state = d < s.when ? "" : (next ? d < next : d <= FINAL) ? "is-now" : "is-done";
        return `<li class="${state}"><b>${i + 1}</b><div><strong>${esc(s.title)}</strong><p>${esc(s.text)}</p></div></li>`;
      })
      .join("");
  }

  function paintVideos() {
    const list = VIDEO_CODES.map((c) => VIDEOS.find((v) => v.shortcode === c)).filter((v) => v?.reel?.poster);
    $(".ct-videos").innerHTML = list
      .map(
        (v) => `<li><button type="button" class="ct-video" data-id="${esc(v.id)}">
          <img src="${esc(v.reel.poster)}" alt="" loading="lazy" decoding="async" />
          <span class="ct-video-year">${esc((v.reel.uploadDate || "").slice(0, 4))}</span>
          <span class="ct-video-name">${esc(v.name.replace(/^תחרות (ה)?המבורגר (של )?(השנה|המדינה)( \d{4})?( — )?/, "") || v.name)}</span>
        </button></li>`
      )
      .join("");
    $(".ct-videos").addEventListener("click", (e) => {
      const b = e.target.closest(".ct-video");
      if (b) fire("burgers:open", b.dataset.id);
    });
  }

  /* ---------------- the fan tournament ---------------- */

  function initTournament() {
    const box = $(".ct-game");
    const tree = $(".ct-tree");
    // One entry per place in Israel, most watched first. Titles that are questions are not places.
    const POOL = mapPlaces(VIDEOS)
      .filter((p) => !p.abroad && !/[?״"]|הכי /.test(p.name))
      .map((p) => {
        const lead = [...p.videos].filter((v) => v.reel?.poster).sort((a, b) => (b.reel.views || 0) - (a.reel.views || 0))[0];
        return lead && { key: p.query, name: p.name, city: p.city, id: lead.id, poster: lead.reel.poster, views: lead.reel.views || 0 };
      })
      .filter(Boolean)
      .sort((a, b) => b.views - a.views)
      .filter((p, i, all) => all.findIndex((o) => o.name === p.name) === i)
      .slice(0, 32);
    const byKey = new Map(POOL.map((p) => [p.key, p]));

    // Classic seeding: 1 v 16, 8 v 9, 5 v 12, 4 v 13, 3 v 14, 6 v 11, 7 v 10, 2 v 15.
    const ORDER = [0, 15, 7, 8, 4, 11, 3, 12, 2, 13, 5, 10, 6, 9, 1, 14];
    const fresh = (random) => {
      let field = POOL.slice(0, 16);
      if (random) {
        const pool = [...POOL];
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        field = pool.slice(0, 16).sort((a, b) => b.views - a.views);
      }
      return { rounds: [ORDER.map((i) => field[i].key)], champions: load().champions || {} };
    };

    function load() {
      try {
        return JSON.parse(localStorage.getItem(KEY) || "{}");
      } catch {
        return {};
      }
    }
    const save = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {
        /* private mode: this visit only */
      }
    };

    let state = load();
    const valid = state.rounds?.[0]?.length === 16 && state.rounds.flat().every((k) => byKey.has(k));
    if (!valid) state = fresh(false);
    let locked = false;

    /** The match being played: [round, index] or null when there is a champion. */
    const current = () => {
      for (let r = 0; r < 4; r++) {
        const field = state.rounds[r];
        const winners = state.rounds[r + 1] || [];
        if (winners.length < field.length / 2) return [r, winners.length];
      }
      return null;
    };

    function card(p, side) {
      return `<button type="button" class="ct-pick" data-key="${esc(p.key)}" data-side="${side}">
        <span class="ct-pick-img"><img src="${esc(p.poster)}" alt="" decoding="async" /></span>
        <strong>${esc(p.name)}</strong>
        <small>📍 ${esc(p.city)}</small>
      </button>`;
    }

    function paint() {
      const at = current();
      const played = state.rounds.slice(1).reduce((n, r) => n + r.length, 0);
      $(".ct-progress").style.setProperty("--done", played / 15);
      if (at) {
        const [r, i] = at;
        const a = byKey.get(state.rounds[r][i * 2]);
        const b = byKey.get(state.rounds[r][i * 2 + 1]);
        box.innerHTML = `
          <p class="ct-round">${ROUNDS[r]} <span>· קרב ${i + 1} מתוך ${state.rounds[r].length / 2}</span></p>
          <div class="ct-arena">${card(a, "a")}<span class="ct-vs" aria-hidden="true">VS</span>${card(b, "b")}</div>
          <p class="ct-hint">איזה מהם הייתם מעבירים לשלב הבא?</p>`;
      } else {
        const champ = byKey.get(state.rounds[4][0]);
        const wins = state.champions?.[champ.key] || 1;
        box.innerHTML = `
          <div class="ct-champ">
            <span class="ct-champ-cup" aria-hidden="true">🏆</span>
            <img src="${esc(champ.poster)}" alt="" />
            <p class="ct-round">האלוף שלכם</p>
            <strong>${esc(champ.name)}</strong>
            <small>📍 ${esc(champ.city)}${wins > 1 ? ` · זכה אצלכם ${wins} פעמים` : ""}</small>
            <div class="ct-champ-actions">
              <button type="button" class="ct-btn ct-btn--hot" data-act="watch">▶ לסרטון שלו</button>
              <button type="button" class="ct-btn" data-act="share">לשתף</button>
              <button type="button" class="ct-btn" data-act="again">טורניר חדש</button>
            </div>
            <p class="ct-hint">עכשיו תורכם להצביע באמת: <a href="${STORIES}" target="_blank" rel="noopener noreferrer">לסטורי של burgers.il</a></p>
          </div>`;
      }
      paintTree();
    }

    function paintTree() {
      const cols = [0, 1, 2, 3, 4].map((r) => {
        const keys = state.rounds[r] || [];
        const size = 16 >> r;
        const cells = Array.from({ length: size }, (_, i) => {
          const p = byKey.get(keys[i]);
          if (!p) return `<li class="is-empty"><span>?</span></li>`;
          const winner = state.rounds[r + 1]?.[Math.floor(i / 2)];
          const cls = r === 4 || winner === p.key ? "is-in" : winner ? "is-out" : "";
          return `<li class="${cls}"><span>${esc(p.name)}</span></li>`;
        });
        return `<ol class="ct-col" aria-label="${r === 4 ? "האלוף" : ROUNDS[r]}">${cells.join("")}</ol>`;
      });
      tree.innerHTML = cols.join("");
    }

    box.addEventListener("click", async (e) => {
      const pick = e.target.closest(".ct-pick");
      if (pick && !locked) {
        const at = current();
        if (!at) return;
        locked = true;
        const [r] = at;
        pick.classList.add("is-win");
        box.querySelector(`.ct-pick:not([data-key="${CSS.escape(pick.dataset.key)}"])`)?.classList.add("is-lose");
        sfx(r === 3 ? "ding" : "pop");
        (state.rounds[r + 1] ||= []).push(pick.dataset.key);
        if (r === 3) {
          state.champions = state.champions || {};
          state.champions[pick.dataset.key] = (state.champions[pick.dataset.key] || 0) + 1;
        }
        save();
        await new Promise((ok) => setTimeout(ok, reduced ? 120 : 520));
        locked = false;
        paint();
        if (r === 3) celebrate();
        return;
      }
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (!act) return;
      const champ = byKey.get(state.rounds[4]?.[0]);
      if (act === "watch" && champ) fire("burgers:open", champ.id);
      if (act === "again") {
        state = fresh(true);
        save();
        paint();
        box.querySelector(".ct-pick")?.focus();
      }
      if (act === "share" && champ) share(champ, e.target.closest("button"));
    });

    $(".ct-reset").addEventListener("click", () => {
      state = fresh(true);
      save();
      paint();
    });

    function celebrate() {
      if (reduced) return;
      const layer = document.createElement("div");
      layer.className = "ct-confetti";
      layer.setAttribute("aria-hidden", "true");
      const bits = ["🍔", "🏆", "🧀", "🥬", "🍅", "✨"];
      for (let i = 0; i < 26; i++) {
        const s = document.createElement("span");
        s.textContent = bits[i % bits.length];
        s.style.setProperty("--x", `${Math.random() * 100}%`);
        s.style.setProperty("--d", `${0.9 + Math.random() * 0.9}s`);
        s.style.setProperty("--r", `${Math.random() * 720 - 360}deg`);
        s.style.animationDelay = `${Math.random() * 0.25}s`;
        layer.appendChild(s);
      }
      box.appendChild(layer);
      setTimeout(() => layer.remove(), 2200);
    }

    async function share(champ, btn) {
      const url = `${location.origin}${location.pathname}#contest`;
      const text = `האלוף שלי בטורניר ההמבורגרים של BURGERS.IL: ${champ.name} (${champ.city}) 🏆🍔 ומה שלכם?`;
      try {
        if (navigator.share) await navigator.share({ title: "תחרות המבורגר השנה", text, url });
        else {
          await navigator.clipboard.writeText(`${text} ${url}`);
          btn.textContent = "הועתק ✓";
        }
      } catch {
        /* the share sheet was closed */
      }
    }

    paint();
    if (location.hostname === "localhost") window.__contest = { state: () => state, pick: (side) => box.querySelector(`.ct-pick[data-side="${side}"]`)?.click() };
  }
}
