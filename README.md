# TripKit — מנהל הטיולים

אפליקציית ווב (PWA) לתכנון טיולים: מסלול יומי על מפה, רשימות ציוד, ארוחות, תקציב משותף ושיתוף בזמן אמת.

React + Vite, Firebase (Auth + Firestore), Leaflet. האתר מתפרסם ל-GitHub Pages אוטומטית בכל push ל-`main`.

## פיתוח

```bash
npm install
npm run dev:stub   # מריץ מקומית עם backend מדומה — בלי Firebase ובלי התחברות
npm run dev        # מריץ מול Firebase האמיתי
npm run build      # בונה ל-dist/
npm run test:rules # בודק את firestore.rules מול האמולטור (דורש Java)
```

במצב `dev:stub` אפשר להוסיף `?as=guest` לכתובת כדי להיכנס כמשתמש שני ולבדוק שיתוף והרשאות.

## מבנה

| נתיב | תוכן |
| --- | --- |
| `src/App.jsx` | ניווט, מאזינים ל-Firestore, הצטרפות מקישור הזמנה |
| `src/components/` | מסכים ורכיבים משותפים (טופס טיול, מסך טיול, מפה, שיתוף, הגדרות) |
| `src/tabs/` | הטאבים של מסך הטיול: מסלול, ציוד, אוכל, תקציב, אנשים, פעילויות |
| `src/lib/` | לוגיקה ללא UI: תאריכים וחישובים (`utils`), שירותים חיצוניים (`api`), קבועים ונתוני ציוד |
| `src/backend.js` | אתחול Firebase. `dev/backend-stub.js` מחליף אותו במצב stub |
| `firestore.rules` | כללי האבטחה. **יש לפרסם אותם ב-Firebase** אחרי כל שינוי |

## פריסה

- **אתר:** `.github/workflows/deploy.yml` בונה ומפרסם ל-GitHub Pages. ב-Settings → Pages צריך לבחור Source: **GitHub Actions**.
- **כללי אבטחה:** Firebase Console → Firestore Database → Rules → להדביק את `firestore.rules` → Publish (או `npx firebase-tools deploy --only firestore:rules`).

## שירותים חיצוניים

Google Identity (התחברות ויומן), Google Places + Nominatim (חיפוש מקומות), Open-Meteo (תחזית), FOSSGIS OSRM (מרחקי נסיעה), Gemini (המלצות AI — מפתח אישי של המשתמש, נשמר במכשיר בלבד).
