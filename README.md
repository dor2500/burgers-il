# BURGERS.IL 🍔

🌐 **לאתר החי:** **https://dor2500.github.io/burgers-il/**

מדריך ההמבורגרים שעברו סקירה ואישור מאת **BURGERS.IL** — אתר סטטי מהיר, רספונסיבי ומוכן לפריסה מיידית ב-GitHub Pages.

## איך מוסיפים מסעדה חדשה?

כל המסעדות מנוהלות בקובץ אחד: [`data/restaurants.js`](data/restaurants.js).

כדי להוסיף מסעדה חדשה, פתחו את `data/restaurants.js` והוסיפו אובייקט חדש למערך `RESTAURANTS`:

```js
{
  id: "center-29",
  name: "שם המסעדה",
  city: "עיר / מיקום",
  regionId: "center", // north | center | jerusalem | south | international | usa-canada
  regionLabel: "ת״א והמרכז",
  // אופציונלי (בעיקר עבור ארה״ב וקנדה):
  // subCategory: "מסעדות המבורגר", // או "הרשתות הגדולות"
  reelUrl: "https://www.instagram.com/reel/..."
}
```

### מזהי אזורים (`regionId` ו-`regionLabel`)

| `regionId` | `regionLabel` |
|---|---|
| `north` | `חיפה והצפון` |
| `center` | `ת״א והמרכז` |
| `jerusalem` | `ירושלים והסביבה` |
| `south` | `באר שבע והדרום` |
| `international` | `חו״ל` |
| `usa-canada` | `ארה״ב וקנדה` |

## 🎬 טיזרים מאינסטגרם (@burgers.il)

כל כרטיס מציג **רק את הפתיח** של הריל (5 שניות ראשונות) עם הכפתור "לשאר הסרטון באינסטגרם", והסקירה המלאה נשארת באינסטגרם.
הקבצים ב-`media/teasers` חתוכים בפועל לשניות הפתיחה, כך שהסרטון המלא לא נשמר באתר.

הנתונים (תאריך העלאה, לייקים, משפט פתיחה מהכיתוב, @תיוגים, תגיות כמו סמאש או כשר, מספר פרק/"יום X מתוך Y") נגזרים אוטומטית מהפוסטים עצמם, אחרי שמוסיפים מסעדה עם `reelUrl`:

```bash
# 1. מורידים את הרילס ואת המטא-דאטה לתיקייה מחוץ לריפו (נדרשים yt-dlp ו-ffmpeg)
node -e "import('./data/restaurants.js').then(m=>console.log(m.RESTAURANTS.map(r=>r.id+'	'+r.reelUrl.split('?')[0]).join('
')))" > /tmp/reels.tsv
(cd /tmp/ig && bash /path/to/burgers-il/scripts/fetch-reels.sh /tmp/reels.tsv)

# 2. חותכים לטיזרים ומייצרים את data/reels.js
npm run teasers -- /tmp/ig

# 3. בודקים שהכול תקין (תחביר, נתונים, קבצים חסרים, אורך הטיזרים)
npm run check
```

הרצה מקומית: `npm run serve` ואז http://localhost:5180

לאחר העריכה, שמרו את הקובץ, בצעו `git commit` ו-`git push` ל-`main` — האתר יתעדכן אוטומטית ב-GitHub Pages.
