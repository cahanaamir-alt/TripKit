export const VER = "5.0.0";
export const CLOG = [
  { v: "5.0.0", d: "28.11.2026", c: ["עריכת טיול קיים — שם, יעד, תאריכים ומשתתפים", "רענון תחזית אוטומטי כשהטיול נכנס לטווח התחזית", "שעות ומשך לכל מקום + שעת הגעה משוערת", "גרירה לשינוי סדר המקומות ביום", "מרחקי וזמני נסיעה אמיתיים (רכב / הליכה) ומסלול על המפה", "מי מביא מה — שיוך ציוד למשתתף", "תבניות ציוד אישיות", "טאב תקציב: הוצאות, חלוקה בין משתתפים והתחשבנות", "שיתוף בקישור, הרשאת צפייה בלבד ועזיבת טיול", "עבודה ללא חיבור — האפליקציה נפתחת גם בלי קליטה", "ערכת נושא בהירה / כהה", "עיצוב מחודש: כותרת דביקה, טאבים, גיליונות תחתונים", "טעינה מהירה יותר — קוד מקומפל מראש"] },
  { v: "4.4.0", d: "28.11.2026", c: ["כפתור 'חזרה' של הטלפון/דפדפן עובד בתוך האפליקציה", "סנכרון יומן: חידוש הרשאה אוטומטי וללא אירועים כפולים", "שמירה לפי שדה — פחות דריסות בעריכה משותפת", "תיקון אבטחה: שמות מקומות במפה (XSS)", "תיקוני מפה, תחזית, ארוחות ושיתוף"] },
  { v: "4.3.0", d: "15.05.2026", c: ["חיפוש Google Places — מאגר ענק של מקומות", "Nominatim כגיבוי ראשון", "Gemini AI כגיבוי שני"] },
  { v: "4.0.0", d: "15.05.2026", c: ["טאב מסלול חדש", "מפה אינטראקטיבית עם נקודות וקווי מסלול", "אופטימיזציית מסלול אוטומטית", "לינה ותחבורה לכל יום", "סנכרון ליומן גוגל"] },
  { v: "3.4.0", d: "15.05.2026", c: ["ביגוד מפורט לכל משתתף", "טאב אוכל עם presets + מסעדות"] },
  { v: "3.0.0", d: "14.05.2026", c: ["CSP — Content Security Policy", "Toast notifications", "Error Boundary", "ולידציית תאריכים"] },
  { v: "2.0.0", d: "14.05.2026", c: ["התחברות Google", "שיתוף בזמן אמת", "סנכרון ענן", "תחזית מזג אוויר", "המלצות AI"] },
  { v: "1.0.0", d: "13.05.2026", c: ["גרסה ראשונה", "ניהול טיולים וציוד", "קבוצות משתתפים"] },
];

export const TT = [{ id: "hiking", label: "הייקינג / שטח", icon: "⛰️" }, { id: "abroad", label: 'חו"ל / עירוני', icon: "✈️" }, { id: "camping", label: "קמפינג / לינת שטח", icon: "🏕️" }, { id: "daytrip", label: "טיול יום", icon: "☀️" }];
export const GL = [{ id: "optimal", label: "אופטימלי", icon: "✅", d: "כל מה שצריך" }, { id: "light", label: "קליל", icon: "🪶", d: "רק ההכרחי" }, { id: "spare", label: "ספיירים", icon: "🛡️", d: "ציוד מורחב + גיבויים" }];
export const WMO = { 0: "☀️ בהיר", 1: "🌤️ בהיר ברובו", 2: "⛅ מעונן חלקית", 3: "☁️ מעונן", 45: "🌫️ ערפל", 48: "🌫️ ערפל קפוא", 51: "🌦️ טפטוף קל", 53: "🌦️ טפטוף", 55: "🌦️ טפטוף כבד", 61: "🌧️ גשם קל", 63: "🌧️ גשם", 65: "🌧️ גשם כבד", 71: "🌨️ שלג קל", 73: "🌨️ שלג", 75: "🌨️ שלג כבד", 80: "🌧️ ממטר קל", 81: "🌧️ ממטר", 82: "🌧️ ממטר כבד", 95: "⛈️ סופת רעמים" };

export const MEALS = ["breakfast", "lunch", "dinner"];
export const MEAL_NAMES = { breakfast: "🌅 בוקר", lunch: "☀️ צהריים", dinner: "🌙 ערב" };
export const MEAL_PRESETS = [{ id: "hotel", icon: "🏨", label: "מלון" }, { id: "restaurant", icon: "🍽️", label: "מסעדה" }, { id: "cook", icon: "🔥", label: "בישול עצמי" }, { id: "sandwich", icon: "🥪", label: "סנדוויצ'ים" }, { id: "market", icon: "🛒", label: "סופר/שוק" }, { id: "takeaway", icon: "🥡", label: "טייקאווי" }, { id: "skip", icon: "⏭️", label: "דילוג" }];
export const ACCOM_PRESETS = [{ id: "hotel", icon: "🏨", label: "מלון" }, { id: "airbnb", icon: "🏠", label: "צימר/Airbnb" }, { id: "camping", icon: "🏕️", label: "קמפינג" }, { id: "friends", icon: "👥", label: "חברים/משפחה" }, { id: "hostel", icon: "🛏️", label: "הוסטל" }, { id: "none", icon: "🚗", label: "ללא לינה" }];
export const TRANSPORT_MODES = [{ id: "car", icon: "🚗", label: "רכב" }, { id: "walking", icon: "🚶", label: "הליכה" }, { id: "transit", icon: "🚌", label: 'תח"צ' }, { id: "flight", icon: "✈️", label: "טיסה" }];
export const DURATIONS = [30, 60, 90, 120, 180, 240];
export const DAY_COLORS = ["#4f8cff", "#ef4444", "#22c55e", "#f59e0b", "#a78bfa", "#fb923c", "#38bdf8", "#ec4899"];

export const EXP_CATS = [{ id: "food", icon: "🍽️", label: "אוכל" }, { id: "stay", icon: "🛏️", label: "לינה" }, { id: "transport", icon: "🚗", label: "תחבורה" }, { id: "fun", icon: "🎟️", label: "אטרקציות" }, { id: "shop", icon: "🛍️", label: "קניות" }, { id: "other", icon: "📦", label: "אחר" }];
export const CURRENCIES = ["₪", "$", "€", "£"];

/* Colour tokens resolve to CSS variables, so the same inline styles follow the light/dark theme */
export const C = { bg: "var(--bg)", s: "var(--s)", s2: "var(--s2)", bd: "var(--bd)", t: "var(--t)", tm: "var(--tm)", a: "var(--a)", as: "var(--as)", ag: "var(--ag)", g: "var(--g)", gs: "var(--gs)", am: "var(--am)", r: "var(--r)", rs: "var(--rs)", p: "var(--p)", ps: "var(--ps)", o: "var(--o)", os: "var(--os)", sk: "var(--sk)", ss: "var(--ss)" };
