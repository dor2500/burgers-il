/**
 * "הייתי שם" — the places a visitor has eaten at, kept in this browser only (localStorage).
 * A place is "<name> <city>" (map-core placeQuery), so every video of the same place shares the mark.
 * Changes are announced with the window event "burgers:visited" { key, on, count }.
 */
import { placeQuery } from "./map-core.js";

const KEY = "burgers_il_visited_v1";

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

const visited = load();

/** The place key of a video, or null for videos without a named place and city. */
export function placeKey(video) {
  if (!video || video.named === false || !video.city) return null;
  return placeQuery(video);
}

export const isVisited = (key) => Boolean(key) && visited.has(key);
export const visitedCount = () => visited.size;

export function toggleVisited(key) {
  if (!key) return false;
  const on = !visited.has(key);
  if (on) visited.add(key);
  else visited.delete(key);
  try {
    localStorage.setItem(KEY, JSON.stringify([...visited]));
  } catch {
    /* private mode: keep it for this visit */
  }
  dispatchEvent(new CustomEvent("burgers:visited", { detail: { key, on, count: visited.size } }));
  return on;
}
