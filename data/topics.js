/**
 * What was said in the videos about kosher / vegan / gluten-free / cheese, checked by hand against each reel's
 * caption and speech. Used by scripts/build-catalog.mjs (the site's filters) and scripts/build-guides.mjs (the guide pages).
 * Key = the video's id. The value is a short note in our own words; it is shown in the guide.
 */
export const KOSHER = {
  DhK9hTUxSRy: "סניף גדול של רשת רובן, עם מגוון רחב שהוא הרבה מעבר להמבורגר.",
  Dge3Z0QRKYb: "ההמבורגר שלהם ג׳וסי כמו השם, ויש גם סמאש עם גבינה טבעונית.",
  Dgc17UmoXpE: "ההמבורגר החדש של הרשת, שמכינים בטכניקה מיוחדת.",
  DgXJApmxWEf: "דיינר בסגנון אמריקאי עם צ׳יפס בציפוי מיוחד.",
  DgHsPwzR4aM: "כשרות בד״ץ בית יוסף, לפי הסרטון.",
  DgCiouVR74G: "דיינר אמריקאי כשר בצפון, עם מנות מושחתות.",
  DfhfvB2RGB4: "הסניף ברוטשילד, עם ספיישל יוניקורן שיש רק בו.",
  DfEvgenx4YO: "טוחנים את הבשר במקום כל יום.",
  De9BN1FRpzk: "כשר, בשר חלק. אווירת דיינר אמריקאי וצ׳יפס עם בשר טחון וצ׳דר טבעוני.",
  De6cYEMxonH: "סמאשבורגר עם גבינה טבעונית שלא מרגישה טבעונית.",
  "DeynK39xUC-": "הסניף הכשר של צ׳נטרו, בערך 10 דקות נסיעה מהסניף המקורי.",
  Deq6HZqucD8: "כשרות בד״ץ בית יוסף, לפי הסרטון. המבורגר עם אסאדו וגבינה טבעונית.",
  Dd3Y12lR0SQ: "הסניף הכשר של בלאק. שימו לב: הסניף בלב המפרץ לא כשר.",
  Dcf10ZrRBFg: "כשר למהדרין, לפי הסרטון. כל המבורגר בתפריט הוא ממדינה אחרת.",
  "DbsV-UNx2Rp": "מקסיקני כשר: טאקוס עם אסאדו וגבינה טבעונית.",
  Dafz3c8oCZf: "אסייתי כשר: קריספי צ׳יקן קוריאני ועוד.",
  DaIkIaJRJJv: "ארבעה המבורגרים קטנים וארבע תוספות בארוחה אחת.",
  DaBAJ5moK9W: "קציצה מתערובת של חמישה נתחים, ומנות עם שניצל, פורטובלו וריבת פלפלים.",
  DZ4e8Axuunu: "כשר, בשר חלק. יש גם לחמנייה ללא גלוטן.",
  DZzUiapRdkJ: "הסניף הכשר של בלאק, בגרנד קניון. יש גם המבורגר ללא גלוטן.",
  "center-1": "המבורגר עם ראגו פטריות וריבת בצל, סמאש וקריספי צ׳יקן.",
  "south-6": "כריכים ענקיים, עם בריסקט ועוד.",
  "center-24": "סמאש עוף, שזה סמאשבורגר עם קציצת עוף, ורשימה ארוכה של רטבים.",
  DYg7LILRSYB: "לפי הסרטון, נחשב להמבורגר הכשר עם הטעם הכי ״לא כשר״ בארץ.",
  "center-25": "כשר למהדרין, לפי הסרטון. קריספי צ׳יקן, נאגטס וכנפיים.",
  DXrVCBFiMud: "כשרות רבנות, בשר חלק. סמאשבורגר עם צ׳דר ופרמז׳ן פרווה.",
  DTpdy9fDqA3: "סמאשבורגר עם גבינות פרווה, למי שרוצה לדעת מה הטעם של צ׳יזבורגר.",
  DM2EBkkoGFR: "כשר למהדרין, לפי הסרטון. סמאש עם ריבת בצל וגבינה טבעונית.",
  "center-17": "רשת בורגרס בר, סניף נתניה.",
  "south-3": "המבורגר כשר בבאר שבע, בהמלצה חמה.",
  "center-15": "רובן בלב תל אביב, הסקירה הראשונה של המקום.",
  "CcQe-bdlVnP": "מסעדה קטנה שמתמחה בעישון, וגם קציצות ההמבורגר מעושנות.",
  Dge3V0cxKX_: "התפריט החדש של טאגוס, עם סמאשים וצ׳יפס צ׳דר טבעוני."
};

/** The caption mentions "כשר", but the video is about a branch that is not kosher (or about no place at all). */
export const NOT_KOSHER = ["DW_E9M7N6tj", "C3YDJJwIyHB", "DIwHxmwoIJi"];

export const VEGAN = {
  DehOzPsRB61: "יש המבורגר טבעוני בתפריט, וגם לחמנייה ללא גלוטן.",
  Dge3V0cxKX_: "המבורגר פטריות טבעוני, וצ׳יפס עם צ׳דר טבעוני.",
  DbsV7vnR0u1: "יש אפשרויות לצמחונים ולטבעונים.",
  DbnMSZ5R_AE: "יש אפשרויות לצמחונים ולטבעונים.",
  DZrmJ02xrJz: "ברשת רובן יש המבורגר צמחוני וטבעוני.",
  DFKtsjiIvhw: "קריספי צ׳יקן ונאגטס טבעוניים.",
  C60jV3WIDqz: "יש המבורגר טבעוני בתפריט.",
  C5a2KqBIrKP: "יש המבורגר טבעוני, וגם לחמנייה ללא גלוטן.",
  DU8gfqhjZgR: "לא המבורגר, אבל יש כאן נקניקייה טבעונית שמיוצרת במיוחד בשבילם."
};
/** Tagged vegetarian by the caption, which actually says there is no such option. */
export const NOT_VEGETARIAN = ["DT-ENZZCDfL"];

export const GLUTEN_FREE = {
  DhPydEIRrpf: "סמאשבורגר ללא גלוטן.",
  DehOzPsRB61: "יש לחמנייה ללא גלוטן.",
  Ddqg7afRIIZ: "ההמבורגר של הבית אפשרי גם ללא גלוטן.",
  Dcf10ZrRBFg: "צ׳יזבורגר ללא גלוטן, במסעדה כשרה.",
  DbsV7vnR0u1: "יש לחמנייה ללא גלוטן.",
  DbnMSZ5R_AE: "יש לחמנייה ללא גלוטן.",
  DbNcXsqRZRS: "יש לחמנייה ללא גלוטן. הסרטון צולם בסניף רעננה.",
  DZ4e8Axuunu: "יש לחמנייה ללא גלוטן, במסעדה כשרה.",
  DZzUiapRdkJ: "המבורגר ללא גלוטן עם חמאת בוטנים, בסניף הכשר.",
  "DZrmJ02xrJz": "ברשת רובן יש לחמנייה ללא גלוטן.",
  "north-2": "יש לחמנייה ללא גלוטן.",
  DXTrQtYxfG4: "המבורגר ללא גלוטן באמבטיית צ׳דר.",
  DS9sRZmCG72: "סמאשבורגר ללא גלוטן.",
  DN2qLMyUO2_: "המבורגרים בלחמנייה ללא גלוטן, וגם צ׳יפס ללא גלוטן.",
  DRKPLUdiPe2: "המבורגר בלחמנייה ללא גלוטן.",
  "north-14": "המבורגר עטוף בחסה במקום לחמנייה.",
  "center-11": "לחמנייה ללא גלוטן שמכינים במקום.",
  C5a2KqBIrKP: "יש לחמנייה ללא גלוטן."
};

/** Cheeseburgers with real cheese (so: not kosher). */
export const CHEESE = {
  DhNv_D2xy18: "המבורגר במילוי גבינה, והוא גם המנצח של הביקור.",
  De6caS8RtlN: "צ׳יזבורגר עם צ׳דר ובצל מוחמץ.",
  DehOzPsRB61: "בייקון צ׳יזבורגר עם צ׳דר ופרובולונה.",
  Dd_do00O3Lx: "צ׳יזבורגר עם גאודה וספייסי מיונז.",
  Ddqg7afRIIZ: "צ׳יזבורגר עם צ׳דר, בצל מקורמל וגאודה.",
  DcYHdDwR0Pu: "צ׳יזבורגר עם גאודה.",
  "DcLSJ_fuNZf": "צ׳יזבורגר חרוך עם שלושה סוגי גבינה.",
  DW_E9M7N6tj: "מיקס צ׳יזבורגר עם קממבר מטוגן.",
  DMs0YioI8TK: "צ׳יזבורגר עם פורטובלו מטוגן במילוי גבינה.",
  "north-14": "צ׳יזבורגר קלאסי בסגנון סמאש.",
  "north-6": "ארבעה מיני צ׳יזבורגרים בקופסה אחת.",
  C_5eqPsI3nD: "שתי גרסאות של צ׳יזבורגר קלאסי.",
  C1w1OTHowYI: "צ׳יזבורגר, אחד משני ההמבורגרים שהוזמנו בביקור.",
  "north-9": "הצ׳יזבורגר של הרשת.",
  "south-7": "בייקון צ׳יזבורגר."
};
/** Kosher places whose video shows a burger with vegan ("parve") cheese. */
export const KOSHER_CHEESE = ["Dge3Z0QRKYb", "De9BN1FRpzk", "De6cYEMxonH", "DeynK39xUC-", "Deq6HZqucD8", "DaIkIaJRJJv", "DXrVCBFiMud", "DM2EBkkoGFR"];

/** Fix the caption-derived tags of one video. */
export function fixTags(id, code, tags) {
  const set = new Set(tags);
  const has = (o) => Object.hasOwn(o, id) || Object.hasOwn(o, code);
  const inList = (l) => l.includes(id) || l.includes(code);
  if (has(KOSHER)) set.add("kosher");
  if (inList(NOT_KOSHER)) set.delete("kosher");
  if (has(VEGAN)) set.add("vegan");
  if (inList(NOT_VEGETARIAN)) set.delete("vegetarian");
  if (has(GLUTEN_FREE)) set.add("glutenfree");
  return [...set];
}
