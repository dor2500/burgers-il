/** "מצאו לי המבורגר": the site's main button. Pick an area and a style, get the matching places in the list and on the map. */
import { VIDEOS } from "./data/videos.js";

const AREAS = [["all", "בכל הארץ והעולם"], ["north", "חיפה והצפון"], ["center", "תל אביב והמרכז"], ["jerusalem", "ירושלים והסביבה"], ["south", "באר שבע והדרום"]];
// label, the site's category (app.js), the tags behind it
const STYLES = [
  ["הכול טוב לי", "all", null],
  ["כשר", "כשר", ["kosher"]],
  ["סמאש", "סמאש בורגר", ["smash"]],
  ["טבעוני או צמחוני", "טבעוני / צמחוני", ["vegan", "vegetarian"]],
  ["ללא גלוטן", "ללא גלוטן", ["glutenfree"]]
];
const pick = { area: "all", style: 0 };
const matches = (v, area, style) =>
  (area === "all" || v.regionId === area) &&
  (!STYLES[style][2] || v.categories.includes(STYLES[style][1]) || STYLES[style][2].some((t) => v.reel?.tags?.includes(t)));
const count = (area, style) => VIDEOS.filter((v) => matches(v, area, style)).length;

const dialog = document.createElement("dialog");
dialog.className = "finder";
dialog.setAttribute("aria-labelledby", "finder-title");
const radios = (name, items) =>
  items.map(([value, label], i) => `<label><input type="radio" name="${name}" value="${value}"${i ? "" : " checked"} /><span>${label}</span></label>`).join("");
dialog.innerHTML = `<form method="dialog">
    <button type="button" class="finder-close" aria-label="סגירה">✕</button>
    <h2 id="finder-title">מה בא לכם?</h2>
    <fieldset><legend>איפה</legend><div class="finder-opts">${radios("area", AREAS)}</div></fieldset>
    <fieldset><legend>איזה המבורגר</legend><div class="finder-opts">${radios("style", STYLES.map(([label], i) => [i, label]))}</div></fieldset>
    <button type="submit" class="finder-go"></button>
  </form>`;
document.body.appendChild(dialog);
const go = dialog.querySelector(".finder-go");

function paint() {
  dialog.querySelectorAll('input[name="style"]').forEach((el) => (el.disabled = count(pick.area, Number(el.value)) === 0 && Number(el.value) !== pick.style));
  dialog.querySelectorAll('input[name="area"]').forEach((el) => (el.disabled = count(el.value, pick.style) === 0 && el.value !== pick.area));
  const n = count(pick.area, pick.style);
  go.textContent = n === 1 ? "הציגו לי סרטון אחד" : `הציגו לי ${new Intl.NumberFormat("he-IL").format(n)} סרטונים`;
}
dialog.addEventListener("change", (e) => {
  if (e.target.name === "area") pick.area = e.target.value;
  if (e.target.name === "style") pick.style = Number(e.target.value);
  paint();
});
dialog.querySelector("form").addEventListener("submit", () => {
  // After the dialog closes, so focus and scrolling go to the list.
  setTimeout(() => dispatchEvent(new CustomEvent("burgers:find", { detail: { region: pick.area, category: STYLES[pick.style][1] } })), 0);
});
dialog.querySelector(".finder-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
dialog.addEventListener("keydown", (e) => e.key === "Escape" && dialog.close()); // the Android back button sends this

const open = () => {
  if (dialog.open) return;
  paint();
  dialog.showModal();
};
document.getElementById("find-btn")?.addEventListener("click", open);
const fromHash = () => location.hash === "#find" && open(); // links from the guide pages
addEventListener("hashchange", fromHash);
fromHash();
