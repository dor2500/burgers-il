/**
 * Quick jump (Ctrl/⌘+K, or the ⌘K button in the search bar): one box for places, cities, styles and
 * actions. Arrow keys move, Enter opens, Esc closes. Talks to the rest of the site through events:
 *   burgers:open (a video) · burgers:city · burgers:category · burgers:fresh · burgers:locate
 */
import { VIDEOS } from "./data/videos.js";
import { mapPlaces } from "./map-core.js";
import { normalize } from "./search-core.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const fire = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/* ---------- the index ---------- */

const places = mapPlaces(VIDEOS).map((p) => {
  const lead = [...p.videos].sort((a, b) => (b.reel?.views || 0) - (a.reel?.views || 0))[0];
  return {
    kind: "place",
    icon: "🍔",
    label: p.name,
    hint: `${p.city}${p.videos.length > 1 ? ` · ${p.videos.length} סרטונים` : ""}`,
    weight: p.videos.length,
    run: () => fire("burgers:open", lead.id),
    alt: () => fire("burgers:locate", { id: lead.id }),
    text: normalize(`${p.name} ${p.city}`)
  };
});

const cityCounts = new Map();
for (const v of VIDEOS) if (v.city && v.named !== false) cityCounts.set(v.city, (cityCounts.get(v.city) || 0) + 1);
const cities = [...cityCounts.entries()].map(([city, n]) => ({
  kind: "city",
  icon: "📍",
  label: city,
  hint: `${n} סרטונים`,
  weight: n,
  run: () => fire("burgers:city", city),
  text: normalize(city)
}));

const catCounts = new Map();
for (const v of VIDEOS) for (const c of v.categories || []) catCounts.set(c, (catCounts.get(c) || 0) + 1);
const styles = [...catCounts.entries()].map(([cat, n]) => ({
  kind: "style",
  icon: "🏷️",
  label: cat,
  hint: `${n} סרטונים`,
  weight: n,
  run: () => fire("burgers:category", cat),
  text: normalize(cat)
}));

const click = (sel) => () => document.querySelector(sel)?.click();
const actions = [
  { icon: "🎉", label: "2026 בהמבורגרים", hint: "סיכום השנה", run: () => fire("burgers:wrapped") },
  { icon: "🏆", label: "תחרות המבורגר השנה", hint: "ההצבעה והטורניר שלכם", run: () => document.getElementById("contest")?.scrollIntoView({ behavior: "smooth" }) },
  { icon: "🔥", label: "הסרטונים החדשים", hint: "השבועיים האחרונים", run: () => fire("burgers:fresh") },
  { icon: "🎲", label: "הגרל לי המבורגר", hint: "בחירה אקראית", run: click("#random-picker-btn") },
  { icon: "▶", label: "מצב רילס", hint: "כל הטיזרים ברצף", run: click("#reels-btn") },
  { icon: "💬", label: "שאלו את בורגר-בוט", hint: "צ׳אט", run: click("#ask-bot-btn") },
  { icon: "🗺️", label: "למפה", hint: "המפה ליד הרשימה", run: () => document.getElementById("burger-map")?.scrollIntoView({ behavior: "smooth" }) },
  { icon: "📍", label: "קרוב אליי", hint: "המקומות הקרובים", run: click(".xmap-near") },
  { icon: "🚀", label: "כיפת בורגר", hint: "משחק טילים", run: () => fire("burgers:game", "missiles") },
  { icon: "🗼", label: "מגדל ההמבורגר", hint: "משחק", run: () => fire("burgers:game", "tower") },
  { icon: "👨‍🍳", label: "מטבח בלחץ", hint: "משחק", run: () => fire("burgers:game", "kitchen") },
  { icon: "♨️", label: "אש על הגריל", hint: "משחק", run: () => fire("burgers:game", "grill") },
  { icon: "🌧️", label: "גשם של תוספות", hint: "משחק", run: () => fire("burgers:game", "catch") },
  { icon: "🃏", label: "זיכרון בורגר", hint: "משחק", run: () => fire("burgers:game", "memory") },
  { icon: "❓", label: "חידון הבורגריסטים", hint: "משחק", run: () => fire("burgers:game", "quiz") },
  { icon: "⚔️", label: "קרב המבורגרים", hint: "משחק", run: () => document.getElementById("battle")?.scrollIntoView({ behavior: "smooth" }) },
  { icon: "🧱", label: "בנו המבורגר", hint: "משחק", run: () => document.getElementById("builder")?.scrollIntoView({ behavior: "smooth" }) },
  { icon: "♥", label: "המועדפים שלי", hint: "סינון", run: click("#favorites-filter-btn") }
].map((a) => ({ ...a, kind: "action", weight: 0, text: normalize(`${a.label} ${a.hint}`) }));

const GROUPS = [
  ["action", "פעולות"],
  ["city", "ערים"],
  ["place", "מקומות"],
  ["style", "סגנונות"]
];

function search(q) {
  const words = normalize(q).split(" ").filter(Boolean);
  const pool = [...actions, ...places, ...cities, ...styles];
  if (!words.length) {
    return [
      ...actions.slice(0, 5),
      ...[...places].sort((a, b) => b.weight - a.weight).slice(0, 5),
      ...[...cities].sort((a, b) => b.weight - a.weight).slice(0, 4)
    ];
  }
  const scored = [];
  for (const item of pool) {
    if (!words.every((w) => item.text.includes(w))) continue;
    const starts = item.text.startsWith(words[0]) ? 50 : 0;
    scored.push([item, starts + Math.log10(item.weight + 1) * 10]);
  }
  scored.sort((a, b) => b[1] - a[1]);
  const per = {};
  return scored
    .map(([item]) => item)
    .filter((item) => (per[item.kind] = (per[item.kind] || 0) + 1) <= 6);
}

/* ---------- the dialog ---------- */

const dlg = document.createElement("div");
dlg.className = "kpal";
dlg.hidden = true;
dlg.innerHTML = `
  <div class="kpal-backdrop" data-close></div>
  <div class="kpal-box" role="dialog" aria-modal="true" aria-label="קפיצה מהירה">
    <div class="kpal-input-row">
      <span aria-hidden="true">🔎</span>
      <input class="kpal-input" type="text" placeholder="קפיצה מהירה: מקום, עיר, סגנון או פעולה…" autocomplete="off"
        role="combobox" aria-expanded="true" aria-controls="kpal-list" />
      <kbd>Esc</kbd>
    </div>
    <ul class="kpal-list" id="kpal-list" role="listbox"></ul>
    <p class="kpal-foot"><kbd>↑</kbd><kbd>↓</kbd> ניווט · <kbd>Enter</kbd> פתיחה · <kbd>Shift</kbd>+<kbd>Enter</kbd> מקום על המפה</p>
  </div>`;
document.body.appendChild(dlg);
const input = dlg.querySelector(".kpal-input");
const list = dlg.querySelector(".kpal-list");
let results = [];
let active = 0;
let lastFocus = null;

function draw() {
  results = search(input.value);
  active = Math.min(active, Math.max(0, results.length - 1));
  if (!results.length) {
    list.innerHTML = `<li class="kpal-empty">לא נמצא כלום עבור ״${esc(input.value)}״</li>`;
    return;
  }
  let html = "";
  let i = 0;
  for (const [kind, title] of GROUPS) {
    const group = results.filter((r) => r.kind === kind);
    if (!group.length) continue;
    html += `<li class="kpal-group" role="presentation">${title}</li>`;
    for (const r of group) {
      const idx = results.indexOf(r);
      html += `<li class="kpal-item${idx === active ? " is-active" : ""}" role="option" id="kpal-${idx}" data-i="${idx}" aria-selected="${idx === active}" style="--i:${i++}">
        <span class="kpal-icon" aria-hidden="true">${r.icon}</span>
        <span class="kpal-label">${esc(r.label)}</span>
        <span class="kpal-hint">${esc(r.hint)}</span>
      </li>`;
    }
  }
  list.innerHTML = html;
  input.setAttribute("aria-activedescendant", `kpal-${active}`);
}

function move(delta) {
  if (!results.length) return;
  active = (active + delta + results.length) % results.length;
  list.querySelectorAll(".kpal-item").forEach((el) => {
    const on = Number(el.dataset.i) === active;
    el.classList.toggle("is-active", on);
    el.setAttribute("aria-selected", String(on));
    if (on) el.scrollIntoView({ block: "nearest" });
  });
  input.setAttribute("aria-activedescendant", `kpal-${active}`);
}

function choose(i, alt = false) {
  const r = results[i];
  if (!r) return;
  close();
  (alt && r.alt ? r.alt : r.run)();
}

export function openPalette() {
  if (!dlg.hidden) return;
  lastFocus = document.activeElement;
  dlg.hidden = false;
  input.value = "";
  active = 0;
  draw();
  requestAnimationFrame(() => dlg.classList.add("is-open"));
  input.focus();
}

function close() {
  dlg.classList.remove("is-open");
  dlg.hidden = true;
  lastFocus?.focus?.();
}

input.addEventListener("input", () => {
  active = 0;
  draw();
});
input.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") (e.preventDefault(), move(1));
  else if (e.key === "ArrowUp") (e.preventDefault(), move(-1));
  else if (e.key === "Enter") (e.preventDefault(), choose(active, e.shiftKey));
  else if (e.key === "Escape") (e.preventDefault(), close());
});
dlg.addEventListener("click", (e) => {
  if (e.target.closest("[data-close]")) return close();
  const item = e.target.closest(".kpal-item");
  if (item) choose(Number(item.dataset.i));
});
list.addEventListener("pointermove", (e) => {
  const item = e.target.closest(".kpal-item");
  if (item && Number(item.dataset.i) !== active) move(Number(item.dataset.i) - active);
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K" || e.code === "KeyK")) {
    e.preventDefault();
    if (dlg.hidden) openPalette();
    else close();
  }
});

// The ⌘K / Ctrl K button in the search bar.
const btn = document.createElement("button");
btn.type = "button";
btn.className = "kpal-trigger";
btn.title = "קפיצה מהירה";
btn.innerHTML = `<kbd>${isMac ? "⌘" : "Ctrl"}</kbd><kbd>K</kbd>`;
btn.setAttribute("aria-label", "קפיצה מהירה");
btn.addEventListener("click", openPalette);
document.querySelector(".search-wrapper")?.appendChild(btn);
