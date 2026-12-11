// Curated high-resolution burger, grill, and fries photography (Unsplash)
export const BURGER_IMAGES = [
  "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1572802419224-296b0aeee0d9?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1565299507177-b0ac66763828?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1551782450-a2132b4ba21d?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1607013251379-e6eecfffe234?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1561758033-d89a9ad46330?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1547584370-2cc98b8b8dc8?auto=format&fit=crop&w=900&q=80"
];

export const REGIONS = [
  { id: "all", label: "הכל" },
  { id: "north", label: "חיפה והצפון" },
  { id: "center", label: "ת״א והמרכז" },
  { id: "jerusalem", label: "ירושלים והסביבה" },
  { id: "south", label: "באר שבע והדרום" },
  { id: "international", label: "חו״ל" },
  { id: "usa-canada", label: "ארה״ב וקנדה" },
  { id: "general", label: "ארצי / כללי" }
];

/**
 * Complete curated directory of reviewed & approved burger spots.
 * To add a new restaurant, append an object to this array with:
 * - name: Display name
 * - city: City / location
 * - regionId: One of 'north' | 'center' | 'jerusalem' | 'south' | 'international' | 'usa-canada' | 'general'
 * - regionLabel: Hebrew region name
 * - subCategory (optional): e.g. 'הרשתות הגדולות' or 'מסעדות המבורגר'
 * - reelUrl: Full Instagram Reel URL
 */
export const RESTAURANTS = [
  {
    "id": "north-1",
    "name": "מסעדת ״צ׳נטרו״",
    "city": "חדרה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DJ4EW-FoX5n/?igsh=MWRxZXhnNms5bm5jMw==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-2",
    "name": "מסעדת “Fresco”",
    "city": "כפר קרע",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DZCZdpdNvgh/?igsh=MWM0bzBoZzNqNTZwdw==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-3",
    "name": "מסעדת ״קיס״",
    "city": "חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DG7h-nzIgCE/?igsh=MWV3NnF2YnA5dWYyOQ==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-4",
    "name": "״ההמבורגר של הדיקטטור״",
    "city": "חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DF-W67IocG6/?igsh=MWdjdnNyMnpiYXhvcg==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-5",
    "name": "מסעדת ״כביש 90״",
    "city": "ליד ראש פינה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DEZfMvnI2P3/?igsh=MXI2dWIyeXA1eXd4OQ==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-6",
    "name": "״נוקאאוט סמאשופ״",
    "city": "חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DC1rxURo8H-/?igsh=Z2dhdzAwcHhnMjJ5",
    "categories": [
      "סמאש בורגר"
    ]
  },
  {
    "id": "north-7",
    "name": "רשת ״לנדוור״",
    "city": "סניף חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DJHHojto6cN/?igsh=MTFqcHB1NW9rMzJibA==",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "north-8",
    "name": "״בלאק״",
    "city": "סניף חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/C4NlmPxov5y/?igsh=OWxjNXo5bjZiaDBv",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-9",
    "name": "רשת ״קפטן בורגר״",
    "city": "סניף חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/Cxal_Z3INUQ/?igsh=NWRtcHZmb29ubHhj",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "north-10",
    "name": "רשת ״אגאדיר״",
    "city": "סניף חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/CxQg8DrIetk/?igsh=dDN6Y3B3OWJyYmI3",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "north-11",
    "name": "״טקסי בורגה״",
    "city": "חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/Cu4joy2osds/?igsh=MW16eXVoOW9kcXV4OA==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-12",
    "name": "״מנהטן דיינר״",
    "city": "חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/Cq3Ab4XI_sV/?igsh=djhhNHkzcG9mazZo",
    "categories": [
      "דיינר"
    ]
  },
  {
    "id": "north-13",
    "name": "״מרכזה״",
    "city": "נוף הגליל",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DNa5cUzIpOJ/?igsh=ajBtZDhjMHMxYXlh",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "north-14",
    "name": "״סמאשבורגר״",
    "city": "חיפה",
    "regionId": "north",
    "regionLabel": "חיפה והצפון",
    "reelUrl": "https://www.instagram.com/reel/DLFFQ9kIY8T/?igsh=c3J4YnVuMGNzMzk2",
    "categories": [
      "סמאש בורגר"
    ]
  },
  {
    "id": "center-1",
    "name": "מסעדת ״ג׳טארו״",
    "city": "קרית אונו",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DZKHzgSRNI5/?igsh=cWZ1NjBuYmNhMDh1",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-2",
    "name": "מסעדת ״קלאסיק״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DJjraqco_gJ/?igsh=MTEzbWFqMWFwNndtNA==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-3",
    "name": "מסעדת ״מגזינו״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DI526xeonuo/?igsh=MTNoZHVkaW12aHEwag==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-4",
    "name": "״בנץ״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DIZFmpHIA5y/?igsh=eWFydjBlcmNmNjVh",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-5",
    "name": "״פורט 19״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DH_KmiTovjz/?igsh=MWxqMWlxdmkwMHB5aA==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-6",
    "name": "״יומנגס״",
    "city": "כפר יונה",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DH8_NSnonih/?igsh=MW5zM2NmdGp2cDEwMg==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-7",
    "name": "״הגראז׳״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DFU9cdrIUH8/?igsh=MXZwbTducHA3N2hsOQ==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-8",
    "name": "״הולשטיין בורגר״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DEzvbDKN2WO/?igsh=MThvYndoOGtwMmpicQ==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-9",
    "name": "״מטילדה בר״",
    "city": "אשדוד",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DEc_LkYMBQv/?igsh=OHVxdmxudzBscnk2",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-10",
    "name": "״שייר שאק״",
    "city": "ראשל״צ",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DEVUStzI622/?igsh=aHprcmR4d3l6YXBi",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-11",
    "name": "המבורגר ״הסמטה״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DEChJNaoli9/?igsh=emNrYjBwYjRsNGZ5",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-12",
    "name": "״ביסראבק״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DCt_-7JoNUB/?igsh=d215ajl4ZnlzNG50",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-13",
    "name": "״ויטרינה״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/C_vGUUyIhcN/?igsh=Yjl3Nm1wMXpubnZy",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-14",
    "name": "״אמריקה בורגרס״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/C74Br1EoA-r/?igsh=dDB0NGYyY2dyeTZm",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-15",
    "name": "״רובן״",
    "city": "סניף רוטשילד ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DAG11ALIMth/?igsh=Y3p0NHE1MDRwdzA5",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-16",
    "name": "״שייקשאק״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/C4Ar9GvIL5a/?igsh=MW93N3Jmc2g1aGpnbA==",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "center-17",
    "name": "רשת ״בורגרס בר״",
    "city": "סניף נתניה",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DEnMmaiIWUx/?igsh=MTM3cDhyeDRqdHc2ZA==",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "center-18",
    "name": "מסעדת ״רובן״",
    "city": "סניף ראשל״צ",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DB89BkqoTbb/?igsh=MXVydnViYmJzaWlxOQ==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-19",
    "name": "רשת ״בורגר סטיישן״",
    "city": "סניף רחובות",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DDwGi_VoKX0/?igsh=MzNsZnh6djN2NTdw",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "center-20",
    "name": "מסעדת ״טרומן אנד קו״",
    "city": "איירפורט סיטי",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/C2z4bNmIR9q/?igsh=eTVmOWV6eGZyd2ly",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-21",
    "name": "מסעדת ״ג׳אנקי״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/CxfWZpXoSAS/?igsh=MWFxdmt3ZHduOG9kaw==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-22",
    "name": "״רוסטי בורגר״",
    "city": "באקה אל ארבייה",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/CtCH-BdINim/?igsh=dHNseHFyMGVsNTEx",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-23",
    "name": "המבורגר ״המוסד״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/CsvJfE2IEH9/?igsh=dHR2eGlvb3Uxam9q",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-24",
    "name": "מסעדת ״Offmarket״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DYwX5OPxUv_/?igsh=MWoyZ2ppbnc1NG44cg==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-25",
    "name": "מסעדת ״הקריספי צ׳יקן של לאה״",
    "city": "בת ים",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DYO5hlSxtMN/?igsh=MWlpYWQ0cTcydXQzMw==",
    "categories": [
      "קריספי צ׳יקן"
    ]
  },
  {
    "id": "center-26",
    "name": "מסעדת ״Bobby from nowhere”",
    "city": "גבעתיים",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DXbZpJwxNW1/?igsh=bWo5dndtdmVkb29q",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-27",
    "name": "מסעדת ״דנוור״",
    "city": "כפר סבא",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/DX1Jj_9x2Gp/?igsh=amZ1MHlteDMxcDgx",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "center-28",
    "name": "מסעדת ״אלנבי סמאשבורגר״",
    "city": "ת״א",
    "regionId": "center",
    "regionLabel": "ת״א והמרכז",
    "reelUrl": "https://www.instagram.com/reel/Crfp1JAII6m/?igsh=MWE4cjI0bzRydzRsYg==",
    "categories": [
      "סמאש בורגר"
    ]
  },
  {
    "id": "south-1",
    "name": "מסעדת ״פינטה״",
    "city": "אשדוד",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DIMcr1lMMf2/?igsh=MWozZmxsMXI2ZWR3Mw==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "south-2",
    "name": "פודטראק ״232 בורגר״",
    "city": "קיבוץ מגן",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DWn5uCFN87m/?igsh=czB6ZjFqeTQ2eXR5",
    "categories": [
      "פודטראק"
    ]
  },
  {
    "id": "south-3",
    "name": "מסעדת ״אחשלי״",
    "city": "באר שבע",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DD3yOaPoQFL/?igsh=aXlqa3pxZXdjcnBt",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "south-4",
    "name": "מסעדת ״פטרה״",
    "city": "אשדוד",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DDFZWGesQ7Q/?igsh=cDQ3NjJnZm5ydzBr",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "south-5",
    "name": "״אל-קאפונה״",
    "city": "באר שבע",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/C6eXkuGo1gb/?igsh=MTgwOXFzNmNndHF5bQ==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "south-6",
    "name": "מסעדת ״טאגוס״",
    "city": "אשקלון",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DZE-PnCRk3F/?igsh=MWN3bnlheTdtMGJ6eg==",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "south-7",
    "name": "מסעדת ״ארצ׳י״",
    "city": "אשקלון",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/C4f60nvopi7/?igsh=YXV1YzZqcG84cml4",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "south-8",
    "name": "״מקדונלדס״",
    "city": "סניף ערד",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/DBlRkT7ITbt/?igsh=Nzl1OXF4NXQ5Y292",
    "categories": [
      "רשת"
    ]
  },
  {
    "id": "south-9",
    "name": "מסעדת ״ברביס״",
    "city": "אילת",
    "regionId": "south",
    "regionLabel": "באר שבע והדרום",
    "reelUrl": "https://www.instagram.com/reel/C17XKuUoDYt/?igsh=eW80OWF6YjBvNGFx",
    "categories": [
      "בורגר קלאסי"
    ]
  },
  {
    "id": "intl-1",
    "name": "הרשת ״Wendy’s״",
    "city": "חו״ל",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DJmKSAbIy9z/?igsh=YXExbWJrcHd4dDRo",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "intl-2",
    "name": "״Fatcat״",
    "city": "פראג",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DHnqr1jo1_B/?igsh=MXNyMnlrY2pmYjNzMw==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-3",
    "name": "״The street״",
    "city": "פראג",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DHf10CeInb7/?igsh=aHNzcWxoMWh1aHJ5",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-4",
    "name": "״Hard Rock Cafe״",
    "city": "פראג",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DHbcYslIScS/?igsh=MTgzcGJseWc3dXpwbg==",
    "categories": [
      "דיינר",
      "חו״ל"
    ]
  },
  {
    "id": "intl-5",
    "name": "מסעדת ״Vytopna״",
    "city": "פראג",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DHTkl19ozRQ/?igsh=MW1kN3VmMWFvZmh6dw==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-6",
    "name": "מסעדת ״James Dean״",
    "city": "פראג",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DHOJ1uaIbl_/?igsh=MTVjbHA1MGM4c3VsZA==",
    "categories": [
      "דיינר",
      "חו״ל"
    ]
  },
  {
    "id": "intl-7",
    "name": "סיכום המבורגרים בתאילנד",
    "city": "תאילנד",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DF5G572oXr-/?igsh=ZnpxeXkzNWxvc293",
    "categories": [
      "מדריך עיר",
      "חו״ל"
    ]
  },
  {
    "id": "intl-8",
    "name": "סיכום המבורגרים בלונדון",
    "city": "לונדון",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DFFj4lMIgCU/?igsh=bjRpYWo3Y2U3aGJu",
    "categories": [
      "מדריך עיר",
      "חו״ל"
    ]
  },
  {
    "id": "intl-9",
    "name": "מסעדת ״2guys״ באיסלנד",
    "city": "איסלנד",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DFICtMhInLn/?igsh=dDM2Y2QwcGcwNml5",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-10",
    "name": "״Wow burger”",
    "city": "אדיס אבבה",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/DBGpIluotlz/?igsh=MnVoNmpsZGdvMHRp",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-11",
    "name": "״Black Tap״",
    "city": "סינגפור",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/C_U6hbvIcpa/?igsh=MTN0OTd5dTd2M2J2cw==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-12",
    "name": "״שייק שאק״",
    "city": "סינגפור",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/C_K-gGQokMu/?igsh=MWF5ejNqaWZuM3hidQ==",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "intl-13",
    "name": "״Rebel Burger״",
    "city": "בודפשט",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/C7di-xvISo8/?igsh=MW5hb2w5c3cyNmNrMQ==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-14",
    "name": "״Bamba Marha״",
    "city": "בודפשט",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/C7YzQsUI1u9/?igsh=MWRpb3ZwN3JveXd1dw==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-15",
    "name": "רשת ״Happy״",
    "city": "בולגריה",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/C6RVOo6oJ6O/?igsh=NmJwZ3R4Z3N5d3Q=",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "intl-16",
    "name": "מסעדת ״The Magic״",
    "city": "בודפשט",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/Csp8l37IQIp/?igsh=MWdudnM5OTh5MGc5MQ==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-17",
    "name": "מסעדת ״The Roaster״",
    "city": "שאמוני (צרפת)",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/Cr0SOJXIMq3/?igsh=dHl4cDJ6bTY4ZWgz",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "intl-18",
    "name": "המבורגר ״Lucky 7״",
    "city": "בודפשט",
    "regionId": "international",
    "regionLabel": "חו״ל",
    "reelUrl": "https://www.instagram.com/reel/Crs1R7go7_l/?igsh=MTNubG5ibmR2eWM5aQ==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "usa-1",
    "name": "״וונדיז״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DQocHC8CFE9/?igsh=MXMxZ2Y2cmZpcndsMg==",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-2",
    "name": "״בורגר קינג״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DQbeKIdkVJI/?igsh=MWMxcnB2ZGk2NmY5bQ==",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-3",
    "name": "״טאקו בל״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DQWUo53kal4/?igsh=N3VuOHcxajhuOW5h",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-4",
    "name": "״אין-אן-אאוט בורגר״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DP3voTfCKgl/?igsh=MTdsOXBheDg2bm55OA==",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-5",
    "name": "״פאייב גאייז״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DP8dx8bDnjx/?igsh=dDllNWhjazh6ajJs",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-6",
    "name": "״רייזינג קיינס״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DPyfNPiErEd/?igsh=cTY2ODhndmh6NmV3",
    "categories": [
      "קריספי צ׳יקן",
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-7",
    "name": "רשת (לא פאסט פוד!) ״Cheesecake Factory״",
    "city": "ארה״ב וקנדה",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "הרשתות הגדולות",
    "reelUrl": "https://www.instagram.com/reel/DOQrmgGDlbK/?igsh=MjNxOGZ3Ynozd2Q0",
    "categories": [
      "רשת",
      "חו״ל"
    ]
  },
  {
    "id": "usa-8",
    "name": "״הדיינר של טסלה״",
    "city": "לוס אנג׳לס",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DQOVGzgDtv4/?igsh=bjQ2YmNicnc1ZW9j",
    "categories": [
      "דיינר",
      "חו״ל"
    ]
  },
  {
    "id": "usa-9",
    "name": "הולינג רייז (קריספי צ׳יקן ועוף!)",
    "city": "לוס אנג׳לס",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DQJVz_HkR_6/?igsh=MWRmZjY4bHMxNTc1YQ==",
    "categories": [
      "קריספי צ׳יקן",
      "חו״ל"
    ]
  },
  {
    "id": "usa-10",
    "name": "מסעדת ״Fuego Fries״",
    "city": "לוס אנג׳לס",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DQGw-rSkVNK/?igsh=bmpwdmdpZDZpbzgy",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "usa-11",
    "name": "מסעדת ״For the win”",
    "city": "לוס אנג׳לס",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DPq-kZzAZ6F/?igsh=a2poOTFieXN1NnJj",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "usa-12",
    "name": "מסעדת ״Easy street burger”",
    "city": "לוס אנג׳לס",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DPjwP3BEiGO/?igsh=aDNpN2xpMHFxaTdw",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "usa-13",
    "name": "מסעדת ״Oh My Burger״",
    "city": "לוס אנג׳לס",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DPeNgqwEtNA/?igsh=MXNvNGpxd2cycjV3cg==",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  },
  {
    "id": "usa-14",
    "name": "מסעדת ״Snarfburger”",
    "city": "דנבר (קולורדו)",
    "regionId": "usa-canada",
    "regionLabel": "ארה״ב וקנדה",
    "subCategory": "מסעדות המבורגר",
    "reelUrl": "https://www.instagram.com/reel/DOgKV8ADj9t/?igsh=M20zcTJrbXp6aDFt",
    "categories": [
      "בורגר קלאסי",
      "חו״ל"
    ]
  }
];
