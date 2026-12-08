/**
 * Google Maps JavaScript API settings for the burger map (map.js).
 * No API key is stored in the repository; falls back to the keyless Google embed
 * unless a runtime key is provided via window.__GOOGLE_MAPS_KEY__ or localStorage.
 */
export const GOOGLE_MAPS_KEY =
  (typeof window !== "undefined" && (window.__GOOGLE_MAPS_KEY__ || window.localStorage?.getItem("burgers_gmaps_key"))) || "";
export const GOOGLE_MAP_ID = "DEMO_MAP_ID"; // needed for custom (burger) markers
