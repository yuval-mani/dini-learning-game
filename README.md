# דיני

משחק למידה בעברית לכיתה א׳: קריאת מילה ובחירת תמונה, הברות וניקוד, וחשבון. הממשק מימין לשמאל, המספרים משמאל לימין, והמשחק נבנה לאייפד בספארי — כולל הוספה למסך הבית.

דיני הוא דרקון תינוק בצבע טורקיז. שמים את הציורים השקופים ב־`public/assets/character/` בשמות האלה: `idle_1.png`, `idle_2.png` (נשימה יחד עם idle_1), `happy.png`, `encouraging.png`, `celebrating.png`, `thinking.png`, `pointing_down.png`, `head_icon_256.png`, `wings_small.png`, `wings_medium.png`, `wings_large.png`. בלי הקבצים מוצג ציור מילואים קטן.

## להריץ במחשב

```bash
npm install
npm test
npm run dev
```

ואז לפתוח [http://127.0.0.1:4317](http://127.0.0.1:4317).

המסך הראשון הוא הקשה כדי להתחיל, כדי שספארי יאפשר השמעת קול.

## להעלות לאוויר

```bash
npm run build
```

התיקייה `dist/` היא אתר סטטי. כל שרת קבצים מתאים: Netlify, Cloudflare Pages, GitHub Pages, S3 או nginx. צריך HTTPS כדי שההתקנה כאפליקציה (מסך הבית) ושירות ה־Service Worker יעבדו באייפד.

באייפד: פותחים בספארי, לוחצים על שיתוף, ובוחרים „הוסף למסך הבית”.

אם האתר יושב בנתיב משנה, משנים את `base` ב־`vite.config.ts`.

## תוכן

המילים, ההברות והמדבקות נערכות ב־JSON:

- `src/content/words.json`
- `src/content/syllables.json`
- `src/content/stickers.json`

אפשר גם לערוך את `scripts/generate-content.mjs` ולהריץ `npm run generate`.

הקלטה: `public/assets/audio/<id>.mp3`. אם אין קובץ, המשחק מקריא בעברית דרך Web Speech (`he-IL`).

ציורים:

- `public/assets/words/<id>.png` — ציורי מילים. בלי קובץ מוצג האימוג׳י
- `public/assets/icons/` — כוכבים, רמקול, בית, חזרה, מנעול, סימון, משולש התחלה, ושלושת העולמות
- `public/assets/counting/` — עצמי ספירה, כולל `soccer_ball`, `basketball`, `ten_rod`, `unit_cube`
- `public/assets/stickers/<id>.png` — מדבקות ספורט והרפתקה
- `public/assets/ui/bg_pattern.png` ופינות `corner_tl`, `corner_tr`, `corner_bl`, `corner_br`
- `public/assets/character/celebrating_soccer.png` — דיני בועט, ברגע ה־GOAL

## איך הרמה זזה

לכל עולם יש אומדן על 8 תשובות אחרונות. תשובה מהירה מ־0.7 שניות לא נספרת, ותשובה ארוכה מ־30 שניות לא משפיעה על האומדן.

- עולים רמה ב־80% ומעלה כשהזמן החציוני הוא עד 6 שניות, ועד שתי עליות בסשן.
- יורדים ב־50% או פחות, או אחרי שלוש טעויות ברצף.
- בין שינויי רמה יש 4 תשובות.
- שלושה שינויים לסירוגין נועלים את הרמה עד הסשן הבא.
- בפעם הראשונה יש 5 שאלות היכרות שמתחילות ברמה 3, ואחר כך תמהיל של 70% רמה נוכחית, 20% חזרה ו־10% אתגר.
- טעויות חוזרות אחרי הפסקה קצרה.
- הכול נשמר ב־`localStorage`.

סשן הוא כ־10 שאלות. אין עונש: רק משוב רך, כוכבים ומדבקות.

מסך המבוגרים נפתח מ„למבוגרים” אחרי תרגיל חיבור דו־ספרתי. שם אפשר לנעול רמה, לכבות קול ולאפס התקדמות.
