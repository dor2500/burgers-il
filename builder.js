/**
 * "בנו את ההמבורגר שלכם": stack ingredients with a little drop physics, get a burger name and a
 * tongue-in-cheek calorie count, then find BURGERS.IL videos whose speech/caption mention those
 * toppings (ranked by how many of them each video has).
 */
import { VIDEOS } from "./data/videos.js";
import { hasWord, normalize } from "./search-core.js";

const INGREDIENTS = [
  { id: "patty", label: "קציצה", emoji: "🥩", kcal: 250, words: [] },
  { id: "cheddar", label: "צ׳דר", emoji: "🧀", kcal: 110, words: ["צדר", "שדר", "cheddar"], name: "צ׳דר" },
  { id: "bacon", label: "בייקון", emoji: "🥓", kcal: 90, words: ["בייקון", "bacon"], name: "בייקון" },
  { id: "egg", label: "ביצת עין", emoji: "🍳", kcal: 90, words: ["ביצת עינ", "ביצה"], name: "ביצת עין" },
  { id: "onionrings", label: "טבעות בצל", emoji: "🧅", kcal: 150, words: ["טבעות בצל"], name: "טבעות בצל" },
  { id: "jalapeno", label: "חלפיניו", emoji: "🌶️", kcal: 5, words: ["חלפיניו", "jalapeno"], name: "חלפיניו" },
  { id: "lettuce", label: "חסה", emoji: "🥬", kcal: 5, words: ["חסה"] },
  { id: "tomato", label: "עגבנייה", emoji: "🍅", kcal: 5, words: ["עגבני"] },
  { id: "pickles", label: "חמוצים", emoji: "🥒", kcal: 5, words: ["חמוצ"] },
  { id: "avocado", label: "אבוקדו", emoji: "🥑", kcal: 80, words: ["אבוקדו"], name: "אבוקדו" },
  { id: "truffle", label: "כמהין", emoji: "🍄", kcal: 60, words: ["כמהינ", "טראפל", "truffle"], name: "כמהין" },
  { id: "mushroom", label: "פטריות", emoji: "🍄‍🟫", kcal: 30, words: ["פטריות", "פטרייה"], name: "פטריות" },
  { id: "slaw", label: "קולסלאו", emoji: "🥗", kcal: 70, words: ["קולסלאו", "כרוב"], name: "קולסלאו" },
  { id: "chicken", label: "קריספי צ׳יקן", emoji: "🍗", kcal: 320, words: ["קריספי", "ציקנ", "עופ"], name: "קריספי צ׳יקן" },
  { id: "blue", label: "גבינה כחולה", emoji: "🟦", kcal: 100, words: ["גבינה כחולה", "רוקפור"], name: "גבינה כחולה" },
  { id: "sauce", label: "רוטב הבית", emoji: "🥫", kcal: 80, words: ["רוטב הבית", "איולי", "היולי"] }
];
const BY_ID = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
const BUN_KCAL = 250;
const MAX_LAYERS = 12;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const root = document.getElementById("builder");
if (root) init();

function init() {
  const stack = root.querySelector(".bb-stack");
  const layersEl = root.querySelector(".bb-layers");
  const nameEl = root.querySelector(".bb-name");
  const kcalEl = root.querySelector(".bb-kcal");
  const results = root.querySelector(".bb-results");
  const findBtn = root.querySelector(".bb-find");
  const resetBtn = root.querySelector(".bb-clear");
  const chips = root.querySelector(".bb-chips");
  const undoBtn = root.querySelector(".bb-undo");
  const layers = [];

  chips.innerHTML = INGREDIENTS.map(
    (i) => `<button type="button" class="bb-chip" data-id="${i.id}"><span aria-hidden="true">${i.emoji}</span>${i.label}</button>`
  ).join("");

  function burgerName() {
    const patties = layers.filter((l) => l === "patty").length;
    const size = ["", "", "הדאבל", "הטריפל", "הקוואד"][patties] || (patties > 4 ? "המגדל" : "");
    const toppings = [...new Set(layers.filter((l) => BY_ID[l].name).map((l) => BY_ID[l].name))].slice(0, 3);
    if (!layers.length) return "לחמנייה ריקה… תתחילו להוסיף 👇";
    if (!patties && layers.includes("chicken")) return ["צ׳יקן", toppings.filter((t) => !t.includes("צ׳יקן")).join(" "), "בורגר"].filter(Boolean).join(" ");
    if (!patties) return "המבורגר בלי קציצה?! 🤨";
    return [size || "ה", toppings.length ? toppings.join(" ") : "קלאסי", "בורגר"].join(" ").replace(/^ה /, "ה");
  }

  function update() {
    const kcal = BUN_KCAL + layers.reduce((sum, l) => sum + BY_ID[l].kcal, 0);
    nameEl.textContent = burgerName();
    kcalEl.textContent = layers.length ? `≈ ${kcal.toLocaleString("he-IL")} קלוריות (הערכה בהומור 😅)` : "";
    undoBtn.disabled = !layers.length;
    findBtn.disabled = !layers.some((l) => BY_ID[l].words.length);
    root.querySelectorAll(".bb-chip").forEach((c) => (c.disabled = layers.length >= MAX_LAYERS));
    stack.style.setProperty("--layers", String(layers.length));
  }

  function addLayer(id) {
    if (layers.length >= MAX_LAYERS) return;
    layers.push(id);
    const layer = document.createElement("div");
    layer.className = `bb-layer bb-layer--${id}`;
    layer.setAttribute("aria-hidden", "true");
    layersEl.prepend(layer); // newest on top (the list is rendered bottom-up with column-reverse)
    if (!reducedMotion) {
      stack.classList.remove("is-squish");
      void stack.offsetWidth;
      stack.classList.add("is-squish");
    }
    results.innerHTML = "";
    update();
    announce(`נוסף ${BY_ID[id].label}`);
  }
  chips.addEventListener("click", (e) => {
    const chip = e.target.closest(".bb-chip");
    if (!chip) return;
    addLayer(chip.dataset.id);
    window.__burgerSfx?.("pop");
  });

  undoBtn.addEventListener("click", () => {
    const id = layers.pop();
    if (!id) return;
    const el = layersEl.querySelector(".bb-layer:not(.is-leaving)");
    if (reducedMotion) el?.remove();
    else {
      el?.classList.add("is-leaving");
      setTimeout(() => el?.remove(), 250);
    }
    results.innerHTML = "";
    update();
    announce(`הוסר ${BY_ID[id].label}`);
  });

  // "הפתיעו אותי": a random burger drops in, layer after layer.
  let dealing = 0;
  root.querySelector(".bb-random").addEventListener("click", () => {
    resetBtn.click();
    const extras = INGREDIENTS.filter((i) => i.id !== "patty").sort(() => Math.random() - 0.5).slice(0, 3 + Math.floor(Math.random() * 3)).map((i) => i.id);
    const plan = ["patty", ...extras];
    if (Math.random() < 0.4) plan.splice(2, 0, "patty");
    const mine = ++dealing;
    plan.forEach((id, i) => setTimeout(() => mine === dealing && addLayer(id), reducedMotion ? 0 : i * 170));
  });
  root.querySelector(".bb-kitchen").addEventListener("click", () => dispatchEvent(new CustomEvent("burgers:game", { detail: "kitchen" })));

  // "ההמבורגר מוכן!": the top bun slams down, an ORDER UP! stamp lands, the bell rings.
  root.querySelector(".bb-done").addEventListener("click", () => {
    if (!layers.length) {
      announce("קודם תוסיפו משהו להמבורגר 🙂");
      return;
    }
    stack.classList.remove("is-slam");
    root.querySelector(".bb-stamp").classList.remove("is-on");
    void stack.offsetWidth;
    stack.classList.add("is-slam");
    root.querySelector(".bb-stamp").classList.add("is-on");
    dispatchEvent(new CustomEvent("burgers:order-up"));
    announce(`${burgerName()} מוכן!`);
  });

  resetBtn.addEventListener("click", () => {
    dealing++;
    root.querySelector(".bb-stamp").classList.remove("is-on");
    layers.length = 0;
    layersEl.innerHTML = "";
    results.innerHTML = "";
    update();
    announce("ההמבורגר פורק");
  });

  findBtn.addEventListener("click", async () => {
    findBtn.disabled = true;
    results.innerHTML = `<p class="bb-hint">מחפש בכל הסרטונים…</p>`;
    const matches = await findVideos(layers);
    findBtn.disabled = false;
    if (!matches.length) {
      results.innerHTML = `<p class="bb-hint">אף סרטון לא הזכיר את השילוב הזה. נסו פחות תוספות 🙂</p>`;
      return;
    }
    results.innerHTML = matches
      .map(
        ({ v, hits }) => `
        <button type="button" class="bb-result" data-open="${v.id}">
          <img src="${v.reel?.poster || ""}" alt="" loading="lazy" />
          <span><strong>${escapeHtml(v.name)}</strong><small>${hits.map((h) => BY_ID[h].emoji).join(" ")} · ${escapeHtml(v.city || v.regionLabel)}</small></span>
        </button>`
      )
      .join("");
  });

  results.addEventListener("click", (e) => {
    const r = e.target.closest("[data-open]");
    if (r) dispatchEvent(new CustomEvent("burgers:open", { detail: r.dataset.open }));
  });

  function announce(text) {
    root.querySelector(".bb-live").textContent = text;
  }

  update();
}

let index = null;
async function findVideos(layers) {
  if (!index) {
    const { SEARCH_INDEX } = await import("./data/search-index.js");
    index = Object.fromEntries(
      Object.entries(SEARCH_INDEX).map(([id, v]) => [id, normalize(`${v.caption} ${v.speech}`)])
    );
  }
  const wanted = [...new Set(layers)].filter((id) => BY_ID[id].words.length);
  return VIDEOS.filter((v) => v.named !== false && !v.categories.includes("לא רק המבורגרים"))
    .map((v) => {
      const text = `${normalize(v.name)} ${index[v.id] || ""}`;
      const hits = wanted.filter((id) => BY_ID[id].words.some((w) => hasWord(text, normalize(w))));
      return { v, hits, score: hits.length * 10 + Math.log10((v.reel?.views || 1) + 1) };
    })
    .filter((m) => m.hits.length)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
