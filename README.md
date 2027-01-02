# Core-Pages

אוסף **כלים ומערכות** סטטיים המתארחים ב-GitHub Pages — ללא שרת משלנו, ללא DB, ללא תשתית בתשלום.

- **כלים סטטיים (חסרי-מצב):** מחשבון עסק · בונה צבעים/טוקנים · הצעת מחיר/חשבונית
- **THE VAULT:** מערכת תוכן וקהילה — ספריית מאמרים, פורום, ו**בונה עמודים (בלוקים)** שכל אחד מפרסם דרך חשבון ה-GitHub שלו. **100% GitHub-native, בלי backend.**

## אתר חי (GitHub Pages)

| יעד | כתובת |
|-----|--------|
| רשימת הכלים | https://bengueta.github.io/Core-Pages/ |
| מחשבון עסק | https://bengueta.github.io/Core-Pages/business/ |
| צבעים וטוקנים | https://bengueta.github.io/Core-Pages/brand-colors/ |
| הצעת מחיר / חשבונית | https://bengueta.github.io/Core-Pages/quote/ |
| תקציב שבועי (נשמר על המכשיר, עובד בלי אינטרנט) | https://bengueta.github.io/Core-Pages/budget/ |
| **אפליקציית תקציב לאנדרואיד** (דף הורדה) | https://bengueta.github.io/Core-Pages/takziv/ |
| מילה לתמונה (BG-photo-select) | https://bengueta.github.io/Core-Pages/photo-select/ |
| **THE VAULT** | https://bengueta.github.io/Core-Pages/vault/ |
| · פורום | https://bengueta.github.io/Core-Pages/vault/forum/ |
| · בונה עמודים (סטודיו) | https://bengueta.github.io/Core-Pages/vault/build/ |
| · עמוד שנבנה | `https://bengueta.github.io/Core-Pages/vault/p/<slug>/` |

---

## THE VAULT

מערכת תוכן וקהילה עצמאית תחת `vault/` — אפליקציית **Astro** סטטית, **מבודדת לחלוטין** מאפליקציית ה-Next של Core-Pages: אין Convex, אין DB, אין secrets בבאנדל. הקישור היחיד מדף הבית הוא `<a>` רגיל.

### מה יש בה
- **ספרייה** (`/vault/`) — מאמרי MDX (`vault/src/content/vault/*.mdx`).
- **פורום** (`/vault/forum/`) — מבוסס GitHub Discussions; מתחברים עם חשבון GitHub וכותבים.
- **בונה עמודים / סטודיו** (`/vault/build/`) — עורך גרירה עם **23 בלוקים** (טקסט, וידאו, קוד, תמחור, סטטיסטיקות, ציר-זמן…), פלטות צבעים, אנימציות, ותצוגה חיה לכל מכשיר. **פתוח לכולם.**
- **עמודי בלוקים** (`/vault/p/<slug>/`) — נבנים מקובצי JSON (`vault/src/content/pages/*.json`).
- **תגובות** (אופציונלי) — Giscus מתחת לכל מאמר.

### איך פרסום עובד (GitHub-native, בלי שרת)
1. משתמש בונה עמוד בסטודיו ולוחץ **"פרסם"**.
2. נפתח **GitHub Discussion ממולא** בקטגוריית **`Pages`** — המשתמש מאשר תוך התחברות GitHub שלו. *(משתמש אף פעם לא מקבל הרשאת כתיבה ל-repo.)*
3. ה-Action [`.github/workflows/process-pages.yml`](.github/workflows/process-pages.yml) (`on: discussion`) מריץ את [`vault/scripts/discussion-to-page.mjs`](vault/scripts/discussion-to-page.mjs) — **מאמת ומנקה** את ה-JSON (זורק בלוקים לא חוקיים, חוסם `javascript:`/`data:`, מגביל גודל), כותב `vault/src/content/pages/<slug>.json` ודוחף.
4. הדחיפה מפעילה את ה-deploy → העמוד עולה ב-`/vault/p/<slug>/`.

### הקמה (חד-פעמי, למתחזק)
1. **Discussions** מופעל, עם קטגוריה בשם **`Pages`** (פורמט *Open-ended*) — שם נוצרים עמודים שמשתמשים מפרסמים.
2. ה-Action [`process-pages.yml`](.github/workflows/process-pages.yml) מותקן (תבנית מקור: [`vault/process-pages.workflow.example.yml`](vault/process-pages.workflow.example.yml)).
3. *(אופציונלי)* פורום/תגובות Giscus: ראו [`vault/DISCUSSIONS_AND_GISCUS.md`](vault/DISCUSSIONS_AND_GISCUS.md).

### קוד
- `vault/` — אפליקציית Astro עצמאית (`package.json`, `astro.config.mjs`, lockfile משלה).
- `vault/src/vault-engine/` — מנוע הבלוקים והסטודיו (`BlockRenderer`, `StudioApp`, `BlockEditor`, `PaletteEditor`, `blocks.tsx`, …).
- `vault/scripts/discussion-to-page.mjs` — ממיר Discussion → עמוד (ולידציה + סניטציה).
- נבנה לתוך `out/vault/` ע"י [`scripts/build-pages.mjs`](scripts/build-pages.mjs) (אחרי בניית Next).

---

## אפליקציית תקציב לאנדרואיד (`public/takziv/`)

דף נחיתה עצמאי עם קובץ ההתקנה, ומקור העדכונים של האפליקציה. הכול קבצים מוכנים שנוצרים מפרויקט האפליקציה (לא במאגר הזה). לא לערוך ידנית.

- `takziv.apk`: קובץ ההתקנה, חתום.
- `latest.json`: הגרסה העדכנית, חתומה דיגיטלית. האפליקציה מתעלמת מקובץ בלי חתימה נכונה, ולכן כל שינוי ידני בו חוסם עדכונים.
- `updates/takziv-<גרסה>.zip`: התוכן של כל גרסה. לא למחוק את הגרסה ש-`latest.json` מצביע עליה.
- **מפתחות החתימה לא נמצאים כאן, ואסור להעלות אותם:** המאגר ציבורי.

---

## תקציב שבועי (`public/budget/`)

כלי עצמאי ומבודד: קבצים סטטיים מוכנים ש-Next מעתיק כמו שהם ל-`out/budget/`. אין לו קשר לקוד של שאר הכלים ואין לו כרטיס בדף הבית; נכנסים בקישור ישיר.

- **נתונים:** נשמרים רק בדפדפן של המשתמש (`localStorage`, מפתחות שמתחילים ב-`budget:`). שום דבר לא נשלח לשרת.
- **בלי אינטרנט:** `sw.js` שומר את הדף על המכשיר אחרי הפתיחה הראשונה. אפשר להוסיף למסך הבית (`manifest.webmanifest`).
- **עדכון גרסה:** מחליפים את הקבצים בתיקייה ומשנים את שם ה-`CACHE` בראש `sw.js`, כדי שמכשירים שכבר התקינו יקבלו את הגרסה החדשה.

---

## מילה לתמונה (`public/photo-select/`)

כלי עצמאי: קבצים סטטיים בלי חבילות ובלי build. כותבים מילה ומקבלים תמונה אחת גדולה: זו שהכי הרבה אנשים זיהו לבד כמילה הזאת, בלי שום טקסט לידה, עם האחוז ומי נבדק. ביטוי נותן תמונה ראשית ולידה תוספת. מתחת יש חלופות, וחיפוש חופשי במאגרים רק אם פותחים אותו.

- `data/read.json` — הטבלה: 1,455 משמעויות, כל אחת עם הצורות שלה בעברית, השם באנגלית והתמונות. ל-995 יש תמונה שלפחות חצי מהנבדקים קראו לה ככה, ל-445 ציור שנבחר בעין (ומסומן "לא נבדק"), ול-28 רק סימן מסך. הציון הוא לפי מה שאנשים **כתבו**, לא לפי השם שהמאייר נתן. בנייה מחדש: `scripts/build_read.py` בסקיל `bg-photo-select`.
- `read.js` — מוצא את המילה בטבלה: זמן הווה, רבים, ה' הידיעה וכתיב. מה שלא בטוח רק מוצע ("אולי התכוונת ל").
- `engine.js`, `sources.js` — החיפוש החופשי במאגרים, רק כשהמילה לא בטבלה או כשמבקשים עוד. הציורים נקראים בזמן אמת מהאתרים של המקורות ואינם שמורים ב-repo; הרשימות נשמרות בדפדפן.
- `pack.js` — מנוע ההורדות, רץ כולו על המכשיר: מנקה רקע אחיד ומכין PNG, SVG, WebP, JPG, ICO, ICNS, PDF, ערכת אתר ו-ZIP עם `CREDITS.txt`.
- `app.js`, `style.css`, `index.html` — הדף. ההגדרות והמילים נשמרות ב-`localStorage` (מפתחות שמתחילים ב-`photo-select:`).
- המחקרים: MultiPic בעברית ([Duñabeitia ועמיתים](https://doi.org/10.6084/m9.figshare.19328939.v9)), ARASAAC ([Díez ועמיתים](https://pmc.ncbi.nlm.nih.gov/articles/PMC11533329/), [Paolieri ו-Marful](https://doi.org/10.3389/fpsyg.2018.02538)) ואמוג'י ([Częstochowska ועמיתים](https://github.com/epfl-dlab/emoji-ambiguity)). אמוג'י מוצג ב-Twemoji (CC BY 4.0), ציור דומה למה שנבדק. צילומים: [Moreno-Martínez ו-Montoro](https://doi.org/10.1371/journal.pone.0037527) ו-[Navarrete ועמיתים](https://doi.org/10.1371/journal.pone.0209524).
- `photos/` — 152 צילומים (CC BY 4.0, Moreno-Martínez ו-Montoro 2012; נחתכו והוקטנו) שלפחות 67% זיהו גם בספרד וגם באיטליה. צילום מוביל רק כשאין ציור שעבר 67%.
- `data/signs.json` — שמות של Lucide (ISC), Phosphor (MIT), Tabler (MIT) ו-Material Design Icons (Apache 2.0). הציורים של ARASAAC הם CC BY-NC-SA (© ממשלת אראגון, צייר: Sergio Palao), ולכן הכלי מראה אותם ללימוד ולא למכירה, ויש סינון "רק מה שמותר במוצר שנמכר".

---

## פיתוח מקומי

```bash
pnpm install
pnpm run dev
```

http://localhost:3020 — בלי `basePath` (נתיבים בשורש).

הסטודיו של ה-Vault (Astro) רץ בנפרד:

```bash
pnpm -C vault install
pnpm -C vault run dev    # http://localhost:4322
```

## Build כמו ב-GitHub Pages

```bash
pnpm run build:pages
```

פלט: `out/` עם `basePath` של `/Core-Pages`. הסקריפט בונה גם את ה-Vault (Astro) לתוך `out/vault/`.

## פריסה

- Push ל-`main` → [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) בונה ודוחף לענף `gh-pages`.
- יצירת/עריכת Discussion בקטגוריית `Pages` → [`.github/workflows/process-pages.yml`](.github/workflows/process-pages.yml) מייצר עמוד ודוחף (מה שמפעיל את ה-deploy).

### דרישות

1. הריפו **Public** (חינם) — כבר בוצע.
2. Push ל-`main` מעדכן את ענף **`gh-pages`** (האתר הסטטי).
3. **חובה פעם אחת:** [הפעלת Pages](docs/ENABLE_GITHUB_PAGES.md) — Settings → **Deploy from a branch** → `gh-pages` / `(root)` → Save.

> אזהרת Node.js ב-Actions לא גורמת ל-404.
