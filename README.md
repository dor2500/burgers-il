# BURGERS.IL 🍔

🌐 **לאתר החי:** **https://dor2500.github.io/burgers-il/**

כל הסרטונים של **[@burgers.il](https://www.instagram.com/burgers.il/)** במקום אחד: אתר סטטי מהיר ורספונסיבי שמוכן לפריסה ב-GitHub Pages.
כל כרטיס פותח את הסרטון עם **טיזר פתיחה של כמה שניות** (נחתך בסוף משפט, לא באמצע מילה), ואת ההמשך המלא רואים באינסטגרם.

## מה יש באתר

- **כל הרילס של הערוץ**: כרטיס לכל סרטון, מהחדש לישן, עם שם המקום, עיר, תאריך, צפיות ולייקים.
- **חיפוש שבודק גם את תוכן הסרטונים**: מחפש בשם, בעיר, **בכיתוב המלא** ו**במה שנאמר בסרטון** (תמלול קולי), ומציג את הקטע שבו נמצאה ההתאמה.
- **הכי נצפים**: הטופ 10 של הערוץ לפי צפיות.
- **בורגר-בוט** 💬: צ׳אט שרץ כולו בדפדפן, בלי מודל AI ובלי מפתחות.
  - עונה על שאלות **על העמוד** (מי, כמה, הסדרה, התחרות, מפגשים) ו**על המבורגרים** (מידות עשייה, סמאש, גבינות, כשרות…).
- **2026 בהמבורגרים** — סיכום השנה בסטורי שמתקדם בהקשה (הסרטון הכי נצפה, העיר, החודש, חו״ל, והשנה שלכם באתר), ו־**היום בשנים קודמות** — מה עלה בתאריך הזה בשנים קודמות (`wrapped.js`).
  - ממליץ על מקומות מתוך הסרטונים של הערוץ, וזוכר את המקום מהשאלה הקודמת.
  - על **״מה אתה חושב על X?״** הוא מוצא את הסרטונים של המקום ומסכם מה נאמר בהם: הרושם, השורה התחתונה, מה הוזמן, המחיר וציטוטים.
  - כשאין תשובה אצל BURGERS.IL הוא מחפש ב-OpenStreetMap ובוויקיפדיה, ומסמן בבירור: **״מידע זה לא אומת על ידי חבר המושבעים של הבורגריסטים״**.
- **מצב רילס**: כל הטיזרים ברצף במסך מלא (גם מתוך כל סינון).
- **חם מהגריל**: הסרטונים החדשים ביותר בראש העמוד.
- **תחרות המבורגר השנה 2026** (`contest.js`, `contest.css`): איפה התחרות עומדת היום, קישור להצבעה בסטורי, סרטוני התחרות, וטורניר אוהדים של 16 המקומות הנצפים באתר. האזור יורד מהדף לבד ב־1.2.2027.
- **ארקייד ההמבורגרים** (`arcade.js`, `games/`): שבעה משחקים במסך מלא: כיפת בורגר (טילים), מגדל, מטבח בלחץ, גריל, גשם של תוספות, זיכרון וחידון. מדליות, דרגות, אתגר יומי וקישור ישיר לכל משחק (`#play-tower`). כל משחק הוא קובץ נפרד שנטען רק כשפותחים אותו.
- **קרב המבורגרים** (`battle.js`): משחק ניחוש בין שני סרטונים: צפיות, לייקים או תאריך.
- **מפת ההמבורגרים** (Leaflet + OpenStreetMap, בלי מפתח API) צמודה לרשימה: נעץ אדום לכל מקום בסינון הנוכחי, התמקדות אוטומטית, כרטיס בלחיצה על נעץ, הקפצת הנעץ במעבר על כרטיס, ״קרוב אליי״, מקום אקראי וניווט ב-Waze. בטלפון עוברים בין רשימה למפה. מיקומים: `data/place-coords.js` (Google Places) ו-`data/place-coords-extra.js` (ידני / משוער), **ההמבורגר של היום**, **סינון לפי שנה**, **בנו המבורגר**, **הגרלה לפי אזור** עם קישור לטיסה.
- **אודות**: עמוד שמפרט בדיוק את כל האפשרויות באתר.
- **סדרת 30 הימים** ("מחפש את ההמבורגר הכי טוב בישראל") עם תג "יום X מתוך 30" וסינון ייעודי.
- סינון לפי אזור, עיר וסגנון (סמאש, כשר, דיינר, דירוגים, "לא רק המבורגרים"…), מיון, מועדפים, הגרלה, וקישורי שיתוף לכל מקום (`#מזהה`) ולכל חיפוש (`?q=…`).

## מבנה הנתונים

| קובץ | מה יש בו |
|---|---|
| [`data/restaurants.js`](data/restaurants.js) | מקומות שנאספו ידנית (שם, עיר, אזור, קטגוריות). הם **תמיד גוברים** על הזיהוי האוטומטי. |
| [`data/overrides.js`](data/overrides.js) | תיוג ידני של שאר הרילס לפי קוד הריל: `[שם, עיר, דגלים]`. |
| `data/videos.js` | **נוצר אוטומטית**: כל הסרטונים, ממוינים מהחדש לישן. |
| `chat.js`, `chat-knowledge.js`, `chat-opinion.js` | בורגר-בוט: חיפוש, ידע על העמוד ועל המבורגרים, וסיכום סרטונים |
| `data/places-data.js` | ערים ואזורים, משותף לבנייה ולצ׳אט |
| `data/search-index.js` | **נוצר אוטומטית**: כיתוב ותמלול לכל סרטון, לחיפוש. נטען רק אחרי שהעמוד מוצג. |
| `media/teasers/*.mp4` | פתיח של כל ריל (3.5–8 שניות), **חתוך בפועל** בנקודה נקייה (סוף משפט, ביטוי או הפסקה) עם דעיכה קצרה (הסרטון המלא לא נשמר באתר). |
| `media/posters/*.jpg` | פריים פתיחה לכל ריל. |

## עדכון אוטומטי

**כל יום** משימה מתוזמנת ב-Windows (״BURGERS.IL auto-update״) מריצה את [`scripts/auto-update-local.sh`](scripts/auto-update-local.sh). אם המחשב היה כבוי, היא רצה כשהוא נדלק. תאריך הסריקה האחרונה נכתב ל-`data/scan.json` ומוצג בתחתית האתר. הלוג נשמר ב-`~/burgers-work/auto-update.log`.
הסריקה רצה מהמחשב כי אינסטגרם מציג את הפרופיל הציבורי לחיבור ביתי, אבל שולח את השרתים של GitHub לדף התחברות.

**סריקה בלחיצה:** קיצור הדרך ״סריקת BURGERS.IL״ בשולחן העבודה (נוצר על ידי `scripts/install-scan-shortcut.ps1`) פותח חלון עם כפתור ״סרוק עכשיו״ (`scripts/scan-gui.ps1`), שמריץ את אותה סריקה ומראה מה קורה. הסריקה קוראת קודם את הפרופיל ואת לשונית הרילס בחלון Edge מוסתר, כי אינסטגרם חוסם את הבקשות האחרות מדי פעם. סריקה אחת בכל פעם (`burgers-work/scan.lock`).

מה היא עושה:

1. `scripts/discover.py` קורא את הפרופיל הציבורי ומוצא סרטונים שעוד אין באתר.
2. מוריד אותם, מתמלל, מחשב נקודת חיתוך נקייה לטיזר ובונה את הקטלוג. כל מה שכבר באתר נשמר כמו שהוא.
3. ריל שהוא העלאה חוזרת של סרטון שכבר באתר (אותו דיבור) מדולג אוטומטית.
4. `scripts/refresh-stats.py` מעדכן צפיות, לייקים ותגובות של הסרטונים האחרונים, ו-`scripts/apply-stats.mjs` כותב אותם לאתר (צפיות רק עולות). **פעם בשבוע**, בריצת הערב של המשימה המתוזמנת (`--weekly`), רצה סריקה עמוקה על כל הסרטונים. היא קוראת את כל לשונית הרילס (כ-10 דקות), ולסרטונים שלא מופיעים בה מעדכנת לייקים ותגובות בלבד.
5. מריץ את הבדיקות, ואם הכול תקין, מבצע commit ו-push, והאתר מתעדכן.

שמות המקומות בסרטונים שנוספו אוטומטית מזוהים מהכיתוב. כדי לתקן שם, מוסיפים שורה ל-`data/overrides.js` (גם בלי להוריד שוב את הסרטונים).
גיבוי: ה-workflow [`.github/workflows/auto-update.yml`](.github/workflows/auto-update.yml) מריץ את אותו תהליך ב-GitHub כל 3 ימים, אבל הוא מוצא סרטונים רק אם מוסיפים secret בשם `IG_SESSIONID` (העוגייה `sessionid` של חשבון אינסטגרם). בלעדיו הוא מדלג בשקט.

## עדכון האתר עם סרטונים חדשים (ידני)

נדרשים `yt-dlp`, `ffmpeg`, Node 18 ומעלה, ו-Python עם `faster-whisper` (לתמלול).

```bash
# 0. תיקיית עבודה מחוץ לריפו
mkdir -p ~/burgers-work && cd ~/burgers-work

# 1. views.json: מפת {קוד ריל: צפיות} של כל הרילס בפרופיל (נאסף מלשונית ה-Reels)
#    ורשימת הורדה בפורמט "ig_<קוד>\thttps://www.instagram.com/reel/<קוד>/"
bash /path/to/burgers-il/scripts/fetch-reels.sh todo.tsv   # → raw/ + meta/

# 2. תמלול הדיבור (אפשר לפצל לכמה תהליכים עם --shard=i/n)
python /path/to/burgers-il/scripts/transcribe.py . --shard=0/1   # → transcripts/

# 2.5 נקודות חיתוך נקיות לטיזרים: סוף משפט או הפסקה ליד 5 שניות (חותמות זמן למילים)
python /path/to/burgers-il/scripts/cutpoints.py . --shard=0/1   # → cuts/

# 3. בניית הקטלוג, הטיזרים והאינדקס
cd /path/to/burgers-il
npm run catalog -- ~/burgers-work

# 4. בדיקות: תחביר, שלמות נתונים, קבצים חסרים, ושכל טיזר חתוך בדיוק בנקודה שנבחרה (עד 8 שניות)
npm run check
```

ריל שהמקום שלו לא זוהה אוטומטית מוצג עם שורת הפתיחה של הכיתוב. כדי לתקן, מוסיפים שורה ל-`data/overrides.js` ומריצים שוב את שלב 3.

הרצה מקומית: `npm run serve` ואז http://localhost:5180

### מזהי אזורים

| `regionId` | תווית |
|---|---|
| `north` | חיפה והצפון |
| `center` | ת״א והמרכז |
| `jerusalem` | ירושלים והסביבה |
| `south` | באר שבע והדרום |
| `international` | חו״ל |
| `usa-canada` | ארה״ב וקנדה |
| `general` | ארצי / כללי |

אחרי העדכון: `git commit` ו-`git push` ל-`main`, והאתר מתעדכן אוטומטית ב-GitHub Pages.

## Finder and guides

- `finder.js` is the "מצאו לי המבורגר" dialog (opened by `#find`, e.g. from the guide pages).
- `data/topics.js` holds the hand-checked kosher, vegan, gluten-free and cheese lists, taken from what each video or caption says. Add new places here.
- `node scripts/build-guides.mjs` writes `guides/*/index.html`, `sitemap.xml` and the guide links in `index.html`. Run it before `stamp-version.mjs`; a city needs at least three places to get a page.

## תנאי שימוש ופרטיות | Terms and Privacy

[תנאי שימוש | Terms of Use](TERMS.md) · [מדיניות פרטיות | Privacy Policy](PRIVACY.md)

## Map and notifications

- A new reel that tags a place already labelled on the site gets that place's name and city, so it joins the same pin (`knownPlace` in `build-catalog.mjs`). `geocode-places.mjs` then locates new places: OpenStreetMap by default, Google when a key is set.
- `notify.js` + `sw.js` + `push/` (a Cloudflare Worker with a D1 database, free plan): "new video" notifications, also when the site is closed. The Worker reads `data/latest.json` every five minutes and wakes the subscribed browsers. The Android app polls the same file by itself.
- `table.js` + `reviews/tabit.js`: the bot finds a burger place and links to its booking page (Tabit's undocumented search; nothing is booked by us). `scripts/find-bookable.mjs` refreshes `data/bookable.js`, weekly.
- `reviews.js` + `reviews/` (another Worker with its own D1 database): visitors' ratings and reviews, public at once, and the burger bot conversations people copy as a link (`#chat=<id>`, kept for a year). `reviews/rules.js` refuses links, contact details and abuse; three reports hide a review; `/admin` on the Worker lists them all and needs the `ADMIN_KEY` secret. Locally: `npm run reviews` next to `npm run serve`.
- Deploy the Worker from `push/`: `npx wrangler deploy`. Its `VAPID_PRIVATE` secret is not in the repo; replacing it cancels every existing subscription.
