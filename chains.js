/**
 * "דירוג הרשתות": the challenge that tastes and scores all 13 burger chains, an episode a day from 28.12.2026.
 * Counts down to the first episode, ranks the chains as scores come in (data/chains.js), and lets the visitor
 * guess the top three. The guess stays in this browser. Below, an archive of all the chains holds the videos made
 * before the challenge, apart from the episodes so nobody takes them for one.
 */
import { CHAINS, START, TRAILER } from "./data/chains.js";
import { VIDEOS } from "./data/videos.js";
import { ratingChip } from "./reviews.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const fire = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
const sfx = (name) => window.__burgerSfx?.(name);

const KEY = "burgers_il_chains_guess";
const MEDALS = ["🥇", "🥈", "🥉"];
const startAt = Date.parse(START);
const startDay = START.slice(0, 10);

const root = document.getElementById("chains");
if (root) init();

/** The chain's episode: the one written in the data, or a new video whose title talks about a chain and names only this one. */
function findEpisode(chain) {
  if (chain.episode) return VIDEOS.find((v) => v.shortcode === chain.episode);
  return VIDEOS.find((v) => {
    const title = `${v.name} ${v.reel?.hook || ""}`;
    return (
      v.shortcode !== TRAILER &&
      (v.reel?.uploadDate || "") >= startDay &&
      /רשת/.test(title) &&
      chain.match.test(title) &&
      CHAINS.filter((c) => c.match.test(title)).length === 1
    );
  });
}

function init() {
  const $ = (s) => root.querySelector(s);
  const list = CHAINS.map((c) => {
    const video = findEpisode(c);
    const older = VIDEOS.filter((v) => v !== video && v.shortcode !== TRAILER && v.reel?.teaser && c.match.test(v.name));
    return { ...c, video, older };
  });
  const byId = new Map(list.map((c) => [c.id, c]));
  const scored = list.filter((c) => c.score != null).sort((a, b) => b.score - a.score);
  const waiting = list.filter((c) => c.score == null);
  const ranked = [...scored, ...waiting.filter((c) => c.video), ...waiting.filter((c) => !c.video)];
  // Equal scores share a place.
  const place = (c) => scored.findIndex((o) => o.score === c.score);

  let guess = [];
  try {
    guess = JSON.parse(localStorage.getItem(KEY) || "[]").filter((id) => byId.has(id)).slice(0, 3);
  } catch {
    /* private mode: this visit only */
  }

  function paintStatus() {
    const left = startAt - Date.now();
    const clock = $(".ch-clock");
    const status = $(".ch-status");
    clock.hidden = left <= 0;
    if (left > 0) {
      const secs = Math.ceil(left / 1000);
      const parts = [
        [Math.floor(secs / 86400), "ימים"],
        [Math.floor(secs / 3600) % 24, "שעות"],
        [Math.floor(secs / 60) % 60, "דקות"],
        [secs % 60, "שניות"]
      ].filter(([n], i) => i || n);
      clock.innerHTML = parts.map(([n, label]) => `<li><strong>${n}</strong><span>${label}</span></li>`).join("");
      // A live region: written once, so screen readers do not repeat it every second.
      const text = "הפרק הראשון עולה ב־28.12 בשעה 12:00";
      if (status.textContent !== text) status.textContent = text;
    } else if (scored.length === list.length) {
      const top = scored.filter((c) => c.score === scored[0].score).map((c) => c.name);
      status.textContent = `הדירוג הושלם! במקום הראשון: ${top.join(" ו־")} 🏆`;
    } else if (scored.length) {
      status.textContent = `${scored.length} מתוך ${list.length} רשתות דורגו · מובילה כרגע: ${scored[0].name}`;
    } else {
      status.textContent = "הסדרה יצאה לדרך! הציונים יופיעו כאן אחרי הפרקים";
    }
  }

  function paintBoard() {
    $(".ch-board").innerHTML = ranked
      .map((c) => {
        const at = c.score == null ? -1 : place(c);
        const pick = guess.indexOf(c.id);
        const badge = at < 0 ? "" : `<span class="ch-place">${MEDALS[at] || at + 1}</span>`;
        const state =
          c.score != null ? `<span class="ch-score">${esc(c.score)}</span>` : (c.video ? `<span class="ch-wait">הציון בפרק</span>` : "");
        const watch = c.video
          ? `<button type="button" class="ch-link" data-open="${esc(c.video.id)}">▶ לפרק</button>`
          : `<span class="ch-soon">הפרק עוד לא עלה</span>`;
        const label = pick >= 0 ? `מקום ${pick + 1} בניחוש שלכם, לחצו להסרה` : "הוסיפו לניחוש שלכם";
        return `<li class="ch-card${at === 0 ? " is-first" : ""}${pick >= 0 ? " is-picked" : ""}">
          <div class="ch-img"><img src="media/chains/${c.id}.jpg" alt="" loading="lazy" decoding="async" />${badge}</div>
          <div class="ch-row"><strong>${esc(c.name)}</strong>${state}</div>
          <div class="ch-acts">
            <button type="button" class="ch-pick" data-pick="${c.id}" aria-pressed="${pick >= 0}" aria-label="${esc(c.name)}: ${label}">${pick >= 0 ? `${MEDALS[pick]} הניחוש שלי` : "+ לניחוש"}</button>
            ${ratingChip(`chain:${c.id}`, c.name)}
            ${watch}
          </div>
        </li>`;
      })
      .join("");
  }

  /* ---------- the archive: every chain, with what the page made about it before the challenge ---------- */

  function paintArchive(id) {
    const c = byId.get(id);
    $(".ch-tabs").innerHTML = list
      .map(
        (o) =>
          `<button type="button" class="ch-tab" data-chain="${o.id}" aria-pressed="${o.id === id}"><bdi>${esc(o.name)}</bdi> <span>${o.older.length}</span></button>`
      )
      .join("");
    const n = c.older.length;
    const count = n === 0 ? "עוד לא היה באתר סרטון על הרשת הזאת. הפרק באתגר יהיה הראשון." : n === 1 ? "סרטון אחד מלפני האתגר" : `${n} סרטונים מלפני האתגר`;
    $(".ch-chain").innerHTML = `
      <img class="ch-chain-img" src="media/chains/${c.id}.jpg" alt="" loading="lazy" decoding="async" />
      <div>
        <h4>${esc(c.name)}</h4>
        <p>${count}</p>
        <p>${c.score != null ? `הציון באתגר: <strong>${esc(c.score)}</strong>` : c.video ? "הפרק באתגר כבר עלה" : "הפרק באתגר עוד לא עלה"}</p>
      </div>`;
    $(".ch-old").innerHTML = c.older
      .map(
        (v) => `<li><button type="button" class="ct-video" data-open="${esc(v.id)}">
          <img src="${esc(v.reel.poster)}" alt="" loading="lazy" decoding="async" />
          <span class="ct-video-year">${esc((v.reel.uploadDate || "").slice(0, 4))}</span>
          <span class="ct-video-name">${esc(v.name)}</span>
        </button></li>`
      )
      .join("");
    $(".ch-old").scrollLeft = 0;
  }

  $(".ch-archive").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b?.dataset.open) fire("burgers:open", b.dataset.open);
    if (b?.dataset.chain) {
      paintArchive(b.dataset.chain);
      $(`[data-chain="${b.dataset.chain}"]`).focus({ preventScroll: true });
    }
  });

  function paintGuess() {
    $(".ch-podium").innerHTML = MEDALS.map((m, i) => {
      const c = byId.get(guess[i]);
      const hit = c && scored.length === list.length && place(c) === i;
      return `<li class="${c ? "is-set" : ""}"><span aria-hidden="true">${m}</span><strong>${c ? esc(c.name) : `מקום ${i + 1}`}</strong>${hit ? "<small>פגעתם!</small>" : ""}</li>`;
    }).join("");
    $(".ch-guess-text").textContent =
      guess.length === 3 ? "הניחוש שלכם מוכן ונשמר בדפדפן הזה." : "בחרו שלוש רשתות מהטבלה, לפי הסדר, בלחיצה על ״+ לניחוש״.";
    $(".ch-share").hidden = guess.length < 3;
    $(".ch-clear").hidden = !guess.length;
  }

  function setGuess(next) {
    guess = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(guess));
    } catch {
      /* private mode: this visit only */
    }
    paintBoard();
    paintGuess();
  }

  $(".ch-watch").addEventListener("click", () => fire("burgers:open", TRAILER));

  $(".ch-board").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.open) fire("burgers:open", b.dataset.open);
    const id = b.dataset.pick;
    if (!id) return;
    if (guess.includes(id)) setGuess(guess.filter((g) => g !== id));
    else if (guess.length < 3) setGuess([...guess, id]);
    else {
      b.textContent = "כבר בחרתם 3";
      setTimeout(paintBoard, 1400);
      return;
    }
    sfx("pop");
    $(`[data-pick="${id}"]`).focus({ preventScroll: true });
  });

  $(".ch-clear").addEventListener("click", () => setGuess([]));

  $(".ch-share").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const url = `${location.origin}${location.pathname}#chains`;
    const picks = guess.map((id, i) => `${MEDALS[i]} ${byId.get(id).name}`).join(" ");
    const text = `הניחוש שלי לדירוג רשתות ההמבורגרים של BURGERS.IL: ${picks} ומה שלכם?`;
    try {
      if (navigator.share) await navigator.share({ title: "דירוג הרשתות", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        btn.textContent = "הועתק ✓";
      }
    } catch {
      /* the share sheet was closed */
    }
  });

  $(".ch-done").textContent = `${ranked.filter((c) => c.score != null || c.video).length}/${list.length}`;
  paintStatus();
  paintBoard();
  paintGuess();
  paintArchive(ranked[0].id);
  if (Date.now() < startAt) {
    const timer = setInterval(() => {
      paintStatus();
      if (Date.now() >= startAt) clearInterval(timer);
    }, 1000);
  }
}
