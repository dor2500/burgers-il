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

לאחר העריכה, שמרו את הקובץ, בצעו `git commit` ו-`git push` ל-`main` — האתר יתעדכן אוטומטית ב-GitHub Pages.
