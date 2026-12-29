/**
 * "דירוג הרשתות": the channel's series that tastes and scores every burger chain in Israel (chains.js shows it).
 * After an episode goes up, fill in the chain's line here:
 *   score    the number given at the end of the episode, e.g. 8.5
 *   episode  the reel's shortcode, e.g. "DhcqgnTRmsR"
 * An episode the site already has is also found by itself (see findEpisode in chains.js); the score never is.
 */
export const TRAILER = "DhcqgnTRmsR";
export const START = "2026-12-28T12:00:00+02:00";

// In the order the trailer shows them. `match` finds the chain in the titles of the site's videos.
export const CHAINS = [
  { id: "saloon", name: "בורגר סאלון", match: /בורגר סאלון/, score: null, episode: null },
  { id: "bbb", name: "BBB", match: /BBB|ביביבי|בי ?בי ?בי/i, score: 8.6, episode: "DhfPOnxRrWI" },
  { id: "moses", name: "מוזס", match: /מוזס/, score: null, episode: null },
  { id: "station", name: "בורגר סטיישן", match: /בורגר סטיישן/, score: null, episode: null },
  { id: "black", name: "בלאק", match: /בלאק(?! פריידיי)/, score: null, episode: null },
  { id: "shake", name: "שייק שאק", match: /שייק שאק/, score: null, episode: null },
  { id: "agadir", name: "אגאדיר", match: /אגאדיר/, score: null, episode: null },
  { id: "mcdonalds", name: "מקדונלדס", match: /מקדונלדס/, score: 7.8, episode: "Dhh0DRixJJ0" },
  { id: "burgerking", name: "בורגר קינג", match: /בורגר קינג/, score: null, episode: null },
  { id: "ranch", name: "בורגר ראנץ׳", match: /בורגר ?ראנץ|בורגראנץ/, score: null, episode: null },
  { id: "ruben", name: "רובן", match: /(?<!המבורגר )רובן/, score: null, episode: null },
  { id: "captain", name: "קפטן", match: /קפטן/, score: null, episode: null },
  { id: "burgerim", name: "בורגרים", match: /(?<![א-ת])בורגרים/, score: null, episode: null }
];
