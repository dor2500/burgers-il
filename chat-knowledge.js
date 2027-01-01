/**
 * What בורגר-בוט knows besides the video catalog: facts about the page (from the channel's own
 * profile and captions, plus live numbers computed from data/videos.js) and general burger know-how.
 * Each entry: patterns (any match counts), a weight, and an answer (HTML string or fn(stats) → HTML).
 */

import { CHAINS } from "./data/chains.js";

const fmtDate = (iso) => {
  if (!iso) return "";
  const [y, m] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
};
const fmt = new Intl.NumberFormat("he-IL");
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });

/** Live numbers about the channel, computed once from the catalog. */
export function computeStats(videos) {
  const dated = videos.filter((v) => v.reel?.uploadDate).sort((a, b) => a.reel.uploadDate.localeCompare(b.reel.uploadDate));
  const views = videos.reduce((s, v) => s + (v.reel?.views || 0), 0);
  const cities = new Set(videos.filter((v) => v.city && v.named).map((v) => v.city));
  const abroad = new Set(
    videos.filter((v) => (v.regionId === "international" || v.regionId === "usa-canada") && v.city).map((v) => v.city)
  );
  const topViewed = [...videos].sort((a, b) => (b.reel?.views || 0) - (a.reel?.views || 0))[0];
  const series = videos.filter((v) => v.reel?.series?.kind === "day" && v.reel.series.of === 30);
  return {
    total: videos.length,
    first: dated[0],
    last: dated[dated.length - 1],
    views,
    cities: cities.size,
    abroad: abroad.size,
    topViewed,
    seriesCount: series.length,
    seriesFirst: series.sort((a, b) => a.reel.series.n - b.reel.series.n)[0],
    seriesLast: series[series.length - 1]
  };
}

export const KNOWLEDGE = [
  /* ---------- about the page ---------- */
  {
    id: "who",
    patterns: [/מי (אתה|אתם|זה|מאחורי|מנהל|עומד)/, /מי הבעלים|מי יצר|מי רועי|על העמוד|על הערוץ|ספר לי על|what is burgers|who are you|about (the )?(page|channel)/i],
    answer: (s) => `
      <p><strong>BURGERS.IL — עמוד ההמבורגרים של ישראל</strong> 🍔</p>
      <p>מאחורי העמוד עומד <strong>רועי, ״איש ההמבורגרים״</strong> (״אבל לא רק 😉״, כמו שכתוב בביו). מאז ${fmtDate(s.first?.reel.uploadDate)} הוא מצלם ביקורות כנות על המבורגריות בכל הארץ ובעולם, ועל הדרך גם דירוגים, השוואות וחוויות.</p>
      <p>באתר יש כרגע <strong>${fmt.format(s.total)} סרטונים</strong> עם יותר מ-<strong>${compact.format(s.views)} צפיות</strong> בסך הכול, מ-${fmt.format(s.cities)} ערים ומקומות שונים.</p>`
  },
  {
    id: "stats",
    patterns: [/כמה (סרטונים|ריל|רילס|ביקורות|מקומות|ערים|צפיות|מדינות)/, /סטטיסטיק|מספרים|how many/i],
    answer: (s) => `
      <p>📊 <strong>BURGERS.IL במספרים</strong></p>
      <ul>
        <li><strong>${fmt.format(s.total)}</strong> סרטונים באתר</li>
        <li><strong>${compact.format(s.views)}</strong> צפיות בסך הכול</li>
        <li><strong>${fmt.format(s.cities)}</strong> ערים ומקומות מתויגים, מתוכם <strong>${fmt.format(s.abroad)}</strong> בחו״ל</li>
        <li>הסרטון הראשון: ${fmtDate(s.first?.reel.uploadDate)} · האחרון: ${fmtDate(s.last?.reel.uploadDate)}</li>
        <li>הכי נצפה: <button type="button" class="chat-inline" data-open="${s.topViewed?.id}">${s.topViewed?.name}</button> (${compact.format(s.topViewed?.reel.views || 0)} צפיות)</li>
      </ul>`
  },
  {
    id: "series",
    patterns: [/סדר(ה|ת)|30 ימים|30 יום|מחפש את ההמבורגר|30 הימים/],
    answer: (s) => `
      <p>🏆 <strong>״מחפש את ההמבורגר הכי טוב בישראל״</strong> היא הסדרה הגדולה של העמוד: 30 ימים, 30 המבורגריות, לפי ההמלצות של העוקבים.</p>
      <p>בכל פרק רועי שואל עובד מה ההמבורגר הכי טוב במקום, מזמין ארוחה ומדרג אותה לפי איכות הבשר, מידת העשייה, המחיר, הצ׳יפס והלחמנייה. הסדרה נפתחה ב<button type="button" class="chat-inline" data-open="${s.seriesFirst?.id}">${s.seriesFirst?.name}</button> ונסגרה ב<button type="button" class="chat-inline" data-open="${s.seriesLast?.id}">${s.seriesLast?.name}</button>, ובסוף הפרק האחרון הוכרז על עונה שנייה.</p>
      <p>יש באתר ${s.seriesCount} פרקים מהסדרה. <button type="button" class="chat-link" data-category="סדרת 30 הימים">הצג את כל הפרקים לפי הסדר ←</button></p>`
  },
  {
    id: "chains",
    patterns: [/דירוג (כל )?הרשתות|אתגר|(איזו|מה|מי) (היא )?ה?רשת.*(הכי|תנצח|מוביל|ראשון)|סדרה ה?חדשה|טבלת הרשתות/],
    answer: () => {
      const scored = CHAINS.filter((c) => c.score != null).sort((a, b) => b.score - a.score);
      const board = scored.length
        ? `<p>כרגע בדירוג: ${scored.map((c, i) => `<strong>${i + 1}. ${c.name}</strong> (${c.score}/10)`).join(" · ")}.</p>`
        : "";
      return `
      <p>🍔 <strong>דירוג הרשתות</strong> הוא האתגר החדש של העמוד: רועי טועם ומדרג 13 רשתות המבורגרים בישראל, המבורגר אחד בכל פרק, עם ציון מספרי בסוף.</p>
      ${board}
      <p>את הדירוג המלא ואת הניחוש שלכם תמצאו ב<a href="#chains">דירוג הרשתות</a> בראש האתר.</p>`;
    }
  },
  {
    id: "contest",
    patterns: [/תחרות|ההמבורגר של המדינה|מנצח|זוכה|winner|הצבעה/],
    answer: () => `
      <p>🗳️ <strong>״ההמבורגר של המדינה״</strong> הוא סקר שנתי שבו העוקבים מצביעים להמבורגר האהוב עליהם.</p>
      <p>בתחרות של <strong>2025</strong> הזוכה היה <strong>D.R Burgers</strong> מדלית אל כרמל, ורועי כמובן נסע לעשות עליו סרטון סקירה.</p>
      <p><button type="button" class="chat-link" data-search="D.R Burgers">לסרטונים של D.R Burgers ←</button></p>`
  },
  {
    id: "events",
    patterns: [/מפגש|אירוע|יום ההמבורגר|meetup|event/i],
    answer: () => `
      <p>🎉 העמוד מקיים <strong>מפגשי בורגריסטים</strong>, למשל ביום ההמבורגר הבינלאומי (<strong>28 במאי</strong>) בהולשטיין בתל אביב, וכבר מ-2021 במסעדות כמו אגאדיר.</p>
      <p>הודעות על מפגשים והגרלות עולות קודם ב<a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer">אינסטגרם</a>.</p>`
  },
  {
    id: "reviews",
    patterns: [/(איך|איפה|אפשר).*(לדרג|לכתוב ביקורת|ביקורת משלי|להוסיף ביקורת)|ביקורות (של|מ)?ה?(גולשים|קהל)|ציון הקהל|בחירת הקהל/],
    answer: () => `
      <p>🍔 אכלתם במקום שנמצא באתר? פתחו אותו, לחצו על 1 עד 5 המבורגרים, ואם רוצים כתבו גם כמה מילים. בלי הרשמה, והביקורת עולה מיד.</p>
      <p>גם את 13 הרשתות אפשר לדרג, ב<a href="#chains">דירוג הרשתות</a>.</p>`
  },
  {
    id: "whatsapp",
    patterns: [/ווא?טסאפ|ווא?צאפ|ווצ|whats ?app|קבוצה של (העמוד|הערוץ)/i],
    answer: () => `
      <p>💬 יש לעמוד קבוצת וואטסאפ. <a href="https://chat.whatsapp.com/BRZ1yCrRYAfGNWYhag8kRb" target="_blank" rel="noopener noreferrer">להצטרפות לקבוצה ←</a></p>`
  },
  {
    id: "recommend",
    patterns: [/איך (ממליצים|להמליץ|שולחים)|להמליץ לך|שיתוף פעולה|לפרסם|ליצור קשר|contact|collab/i],
    answer: () => `
      <p>📩 רוצים להמליץ על מקום או לשתף פעולה? שלחו הודעה ל-<a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer" dir="ltr">@burgers.il</a> באינסטגרם. בביו כתוב ״תשלחו הודעה לשיתופי פעולה!״.</p>
      <p>חלק גדול מהפרקים, ובמיוחד בסדרת 30 הימים, נולד מהמלצות של עוקבים.</p>`
  },
  {
    id: "where-else",
    patterns: [/יוטיוב|טיקטוק|youtube|tiktok|פלטפורמ|לינקטרי|linktree|עוקבים/i],
    answer: () => `
      <p>BURGERS.IL נמצאים ב<a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer">אינסטגרם</a>, ויש להם גם ערוץ יוטיוב ו-TikTok (הקישורים ב-<a href="https://linktr.ee/burgers.il" target="_blank" rel="noopener noreferrer" dir="ltr">linktr.ee/burgers.il</a>).</p>
      <p>לפי הביו יש כבר יותר מ-75,000 חברים בכל הפלטפורמות.</p>`
  },
  {
    id: "features",
    patterns: [/מה (אפשר|יש) (לעשות )?(ב)?אתר|אפשרויות|פיצ׳רים|פיצ'רים|פיצרים|אודות|מה אתה יודע|מה את יודעת|what can (i|you) do|features|about (the )?site/i],
    answer: () => `
      <p>🧭 <strong>מה אפשר לעשות באתר</strong></p>
      <ul>
        <li>🎬 <strong>טיזר</strong> של כמה שניות לכל סרטון (נחתך בסוף משפט), וההמשך באינסטגרם</li>
        <li>🔎 <strong>חיפוש</strong> בשם, עיר, כיתוב <strong>וגם במה שנאמר בסרטון</strong> (מקש <kbd>/</kbd>)</li>
        <li>💬 <strong>אני, בורגר-בוט</strong>: שאלות על העמוד, על המבורגרים, המלצות מכל העולם, ו״מה אתה חושב על…?״ על כל מקום שהערוץ ביקר בו</li>
        <li>🍽️ <strong>הזמנת שולחן</strong>: כתבו לי למשל ״שולחן ל-4 בחיפה, סמאש, מחר ב-20:00״</li>
        <li>🔥 <strong>הכי נצפים</strong>: הטופ 10 לפי צפיות אמיתיות</li>
        <li>🏆 <strong>סדרת 30 הימים</strong> לפי הסדר</li>
        <li>🗺️ <strong>סינון</strong> לפי אזור, עיר וסגנון (סמאש, כשר, דיינר…)</li>
        <li>⇅ <strong>מיון</strong>: חדשים, מההתחלה, הכי נצפים, א-ת</li>
        <li>🎲 <strong>הגרלה</strong> לפי אזור או מכל העולם, עם קישור לטיסה כשיוצא חו״ל ✈️</li>
        <li>🧱 <strong>בנו המבורגר</strong> ומצאו סרטונים עם אותן תוספות</li>
        <li>▶ <strong>מצב רילס</strong>: כל הטיזרים ברצף במסך מלא</li>
        <li>🗺️ <strong>מפת ההמבורגרים</strong> (Google Maps, ״קרוב אליי״, ניווט ב-Waze) ו-🍔 <strong>ההמבורגר של היום</strong></li>
        <li>🍳 <strong>חם מהגריל</strong>: הסרטונים החדשים, שנוספים לאתר אוטומטית כל כמה ימים</li>
        <li>⚔️ <strong>קרב המבורגרים</strong>: נחשו איזה סרטון קיבל יותר צפיות</li>
        <li>📅 <strong>סינון לפי שנה</strong></li>
        <li>♥ <strong>מועדפים</strong> ו-🔗 <strong>קישורי שיתוף</strong> לכל מקום ולכל חיפוש</li>
      </ul>
      <p><a class="chat-link" href="#about">לעמוד האודות המלא ←</a></p>`
  },
  {
    id: "site",
    patterns: [/איך (האתר|זה עובד)|טיזר|למה רק 5|הסרטון המלא|האתר הזה|how does (this|the site)/i],
    answer: () => `
      <p>🎬 כל כרטיס באתר מציג רק את <strong>הפתיח</strong> (בערך 4–8 שניות, שנחתך בדיוק בסוף משפט או בהפסקה ולא באמצע מילה) של הריל, וההמשך המלא נמצא באינסטגרם (כפתור ״לשאר הסרטון באינסטגרם״).</p>
      <p>החיפוש בודק את שם המקום, העיר, הכיתוב, <strong>וגם את מה שנאמר בסרטון</strong>, כך שאפשר למצוא סרטון לפי מנה או רוטב שהוזכרו בו. ויש גם אותי, בורגר-בוט 🍔</p>`
  },

  /* ---------- burger know-how ---------- */
  {
    id: "doneness",
    patterns: [/מידת עשייה|מידות עשייה|מדיום|וול דאן|רייר|נא|doneness|medium|well done|rare/i],
    answer: () => `
      <p>🥩 <strong>מידות עשייה</strong> (טמפרטורה בלב הקציצה):</p>
      <ul>
        <li><strong>רייר</strong> ~52°C · אדום ורך מאוד</li>
        <li><strong>מדיום רייר</strong> ~57°C</li>
        <li><strong>מדיום</strong> ~63°C · ורוד במרכז, הבחירה של רוב הבורגריסטים (ושל רועי 😉)</li>
        <li><strong>מדיום וול</strong> ~68°C</li>
        <li><strong>וול דאן</strong> ~71°C ומעלה · עשוי לגמרי</li>
      </ul>
      <p class="chat-hint">בשר טחון בטוח לגמרי רק בעשייה מלאה (71°C). מידה ורודה מתאימה כשהבשר נטחן טרי במקום ממקור אמין.</p>`
  },
  {
    id: "smash",
    patterns: [/סמאש|smash/i],
    weight: 0.6,
    answer: () => `
      <p>🔥 <strong>סמאשבורגר</strong> הוא כדור בשר שנמעך בכוח על פלנצ׳ה לוהטת לקציצה דקה. מתקבל קרום חום ופריך (תגובת מייאר) עם המון טעם, ולרוב מגישים שתיים או שלוש קציצות אחת על השנייה עם גבינה נמסה.</p>
      <p><strong>המבורגר קלאסי</strong> הוא קציצה עבה (150–250 גרם) שאפשר להזמין במידת עשייה, עסיסי יותר בפנים.</p>
      <p>רועי אומר בעמוד ש״המבורגר תמיד ינצח סמאש״, אבל ממליץ לגוון 😉</p>`
  },
  {
    id: "cheese",
    patterns: [/גבינ(ה|ות)|צ׳דר|צ'דר|אמריקאית|cheese|cheddar/i],
    weight: 0.7,
    answer: () => `
      <p>🧀 <strong>גבינות פופולריות על המבורגר</strong></p>
      <ul>
        <li><strong>אמריקאית</strong>: נמסה הכי חלק, הקלאסיקה של הסמאש</li>
        <li><strong>צ׳דר</strong>: חדה יותר, מעולה מיושנת</li>
        <li><strong>גאודה / מעושנת</strong>: מתקתקה ועשירה</li>
        <li><strong>כחולה</strong>: חריפה ודומיננטית, לאוהבי הז׳אנר</li>
        <li><strong>טבעונית / פרווה</strong>: הפתרון בהמבורגריות כשרות</li>
      </ul>`
  },
  {
    id: "kosher",
    patterns: [/כשר|kosher/i],
    weight: 0.4,
    answer: () => `
      <p>✡️ בהמבורגריה כשרה לא מגישים בשר עם גבינה אמיתית, ולכן משתמשים ב<strong>גבינה טבעונית או פרווה</strong>, ולפעמים בבייקון טלה במקום חזיר. בעמוד יש לא מעט ביקורות על המבורגרים כשרים שלא מרגישים כשרים.</p>
      <p><button type="button" class="chat-link" data-category="כשר">הצג את כל הסרטונים הכשרים ←</button></p>`
  },
  {
    id: "bun",
    patterns: [/לחמני(ה|יה|ות)|בריוש|bun|brioche/i],
    weight: 0.7,
    answer: () => `
      <p>🍞 <strong>לחמנייה</strong> טובה מחזיקה את המיצים ולא משתלטת על הבשר. הנפוצות הן <strong>בריוש</strong> (מתקתקה ורכה), <strong>תפוחי אדמה</strong> (פוטטו בן, רכה וגמישה) ו<strong>שומשום</strong> קלאסית. טיפ חשוב: לקלות את הצד הפנימי על הפלנצ׳ה.</p>
      <p>בעמוד יש אפילו סרטונים על לחמניות אדומות ולחמניות בצבעים 🌈</p>`
  },
  {
    id: "meat",
    patterns: [/שומן|80\/20|נתח|תערובת|טחינה|קציצה|כמה גרם|patty|blend/i],
    weight: 0.8,
    answer: () => `
      <p>🥩 <strong>הקציצה</strong> היא הלב של ההמבורגר (וגם, כמו שרועי אומר, הדבר הכי חשוב לו). התערובת הקלאסית היא <strong>80% בשר / 20% שומן</strong>, לרוב מצוואר, שפונדרה או אנטריקוט. בשר שנטחן טרי במקום עושה הבדל ענק.</p>
      <p>משקל נפוץ: 150–220 גרם לקציצה קלאסית, 70–100 גרם לקציצת סמאש.</p>`
  },
  {
    id: "burger-day",
    patterns: [/יום ההמבורגר|28 במאי|burger day/i],
    answer: () => `<p>📅 <strong>יום ההמבורגר הבינלאומי</strong> חל ב-<strong>28 במאי</strong>. BURGERS.IL חוגגים אותו עם מפגש בורגריסטים, למשל בהולשטיין בתל אביב.</p>`
  },
  {
    id: "history",
    patterns: [/היסטורי|מי המציא|מאיפה (הגיע|בא)|מקור (ה)?(שם )?המבורגר|העיר המבורג|invented|history/i],
    answer: () => `
      <p>📜 השם ״המבורגר״ מגיע מהעיר <strong>המבורג</strong> שבגרמניה, שבה אכלו ״סטייק המבורג״ מבשר טחון. מהגרים הביאו אותו לארה״ב, ושם, בסביבות 1900, הוא נכנס ללחמנייה. כמה מקומות טוענים שהם הראשונים, למשל Louis׳ Lunch בקונטיקט.</p>`
  },
  {
    id: "home",
    patterns: [
      /(?:איך (?:מכינים|להכין|עושים)|מתכון|recipe).*(?:ה?מבורגר|קציצ|סמאש|בורגר|burger|patty)/i,
      /(?:ה?מבורגר|קציצ|סמאש|בורגר|burger).*(?:בבית|at home)/i
    ],
    answer: () => `
      <p>👨‍🍳 <strong>המבורגר ביתי, הטיפים החשובים:</strong></p>
      <ol>
        <li>בשר טחון טרי, 80/20, בלי לערבב יותר מדי</li>
        <li>מלח ופלפל רק מבחוץ, רגע לפני הצלייה</li>
        <li>מחבת ברזל או פלנצ׳ה לוהטת מאוד</li>
        <li>להפוך פעם אחת, להניח גבינה בדקה האחרונה ולכסות</li>
        <li>לקלות את הלחמנייה ולתת לקציצה לנוח דקה</li>
      </ol>
      <p>לסמאש: כדור בשר, נייר אפייה מעליו, ולמעוך חזק עם מרית ברגע שהוא נוגע במחבת.</p>`
  },
  {
    id: "near-me",
    patterns: [/(?:המבורגר|בורגר|אוכל|מסעד|איפה).*(?:קרוב אלי|לידי|בסביבה שלי|ליד הבית)/, /^(?:קרוב אליי?|לידי)\s*\??$/],
    answer: () => `
      <p>📍 רוצים המבורגר קרוב אליכם? פתחו את <a href="#burger-map">מפת ההמבורגרים</a> ולחצו על <strong>״קרוב אליי״</strong> כדי לראות את כל המקומות ש-BURGERS.IL ביקרו בהם לידכם.</p>
      <p class="chat-hint">רוצים להזמין שולחן באזור? כתבו לי למשל <em>״שולחן ל-2 קרוב אליי הערב ב-20:00״</em>.</p>`
  },
  {
    id: "thanks",
    patterns: [/^(תודה|תודה רבה|thanks|thank you|אחלה|מעולה|יופי)[\s!.]*$/i],
    answer: () => `<p>בתיאבון! 🍔❤️ אם יש עוד שאלה, אני כאן.</p>`
  }
];

/** Best knowledge entry for a question, or null. Short "style" entries need the question to be about them. */
export function matchKnowledge(text) {
  let best = null;
  for (const entry of KNOWLEDGE) {
    const hits = entry.patterns.filter((re) => re.test(text)).length;
    if (!hits) continue;
    const score = hits * (entry.weight ?? 1);
    if (!best || score > best.score) best = { entry, score };
  }
  return best;
}

/** A question asking for a specific chain's score/rank in the 13-chain series. */
export function matchChainScore(text) {
  if (!/ציון|קיבל|קיבלה|קיבלו|ניקוד|מקום|דירוג|פרק/.test(text)) return null;
  const chain = CHAINS.find((c) => c.match.test(text));
  if (!chain) return null;
  const scored = CHAINS.filter((c) => c.score != null).sort((a, b) => b.score - a.score);
  const rank = chain.score != null ? scored.findIndex((c) => c.id === chain.id) + 1 : 0;
  return { chain, rank, scoredCount: scored.length };
}

/** Questions that are clearly "explain something", not "find me a place". */
export const EXPLAIN_RE = /^(מה (זה|זאת|ההבדל)|מהו|מהי|למה|איך|מדוע|האם(?! יש)|הסבר|what is|why|how|explain)/i;
