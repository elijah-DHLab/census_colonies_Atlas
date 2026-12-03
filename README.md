# אטלס המפקד — גרסה 4.2: מקורות, השוואה ונתונים במערכת אחת

חלצו את החבילה והפעילו `start.bat` או `python serve.py`.

**חדש:** ממשק משותף לדפוס, לטיוטה ולהשוואה; בחירת מקומות משותפת במפה ובשערים; מדור נתונים ובקרה עם כל 28 הטבלאות המקומיות, חיפוש, מסננים, ייצוא CSV והצעות תיקון. תיקון נבדק ומוחל על עותק חדש באמצעות `build/apply_workspace_patch.py`. פירוט והוראות: [מדריך הנתונים והבקרה](docs/WORKSPACE_he.md).

---

# אטלס המפקד — גרסה 4.1: שלושה אגפים

חלצו את כל החבילה והפעילו `start.bat` ב-Windows (נדרש Python 3), או `python serve.py`. הסימון 4.1 מופיע בראש האתר. לפרסום יש להעלות את הקבצים המעודכנים; החבילה אינה מעדכנת אתר קיים מעצמה.

**לתשאול הנתונים עצמם:** `data/census.sqlite` ו-`docs/ANALYSIS_GUIDE_he.md` (מדריך לצירוף לקלוד, עם כללים ושאילתות לדוגמה).

## מה חדש ב־4.1

1. **לוגו המעבדה** עבר מהפס העליון לפס התחתון, בפרופורציות הנכונות, במקום הלוגו המעוות שהיה שם.
2. **גולי יפו** הם עכשיו חלק מאטלס הטיוטה (שער "גולי יפו": מפה, גולים ותושבים בכל מושבה, מי הם, והאוכלוסיות של הטיוטה). בעולם ההבדלים נשאר רק החלק ההשוואתי, בעמוד "הפער והגולים".
3. **השוואות עמוקות יותר:** חוקר תאים (מקום וממד, כל תא בשני האטלסים זה לצד זה עם הסטטוס שלו), פירוק הפער לפי קטגוריה (הפער, הגולים והשארית שלא מוסברת), ודיוקן המושבה (גודל בית אב, חקלאים, עברית, ילידים ויחס מינים בכל אטלס).
4. **מעבר בין האגפים בלי טעינה מחדש.** `switchWing` ב-`data.js` טוען את תיקיית הנתונים, מנקה את המטמונים הרשומים ב-`onWingReset`, והראוטר בונה מחדש את הלשוניות. כפתור Back מחזיר לאגף הקודם.
5. **עמוד הבית של עולם ההבדלים הוא מפה**, כמו באטלסים: שכבות לפי סטטוס, גודל וצבע (סטטוס או אחוז הסכמה), דירוג, וקישור לחוקר התאים.
6. **הפס העליון מציג הכול בכל רוחב:** הלשוניות והאגפים עוברים לשורה נוספת במקום להיעלם או להיגלל, וגובה הפס מחושב מחדש למפה.

## מה היה חדש ב־4.0: אטלס אחד, שלושה אגפים

כפתור הבחירה בראש האתר מעביר בין שלושה אגפים, והכתובת נושאת את הבחירה (`?d=printed`, `?d=draft`, `?d=compare`):

1. **אטלס מודפס:** הספר המודפס (גרסה 3.6 עם תיקוני הביקורת).
2. **אטלס הטיוטה:** מחברות הטיוטה V 1228 (מושבות יהודה, פועלי יהודה, יפו לפי שכונות), באותו מנוע ובעיצוב ספיה של כתב יד. בכפתור המעבר נשמר העמוד, למשל תיק המקום של אותו מקום.
3. **עולם ההבדלים:** שישה עמודים (סקירה, המצאי, הנתונים, גולי יפו, סידור הידע, עשרים שאלות) עם מפות וגרפים, בצבע לכל מקור (טורקיז לדפוס, ענבר לטיוטה). ליד כל גרף: מה עשינו, מה רואים, מסקנות והסתייגויות.

**איפה הכול:** `site/data/printed`, `site/data/draft`, `site/data/diff` (הנתונים), `datasets/draft` (המסד, הבנייה והתיעוד של הטיוטה כפי שהגיעו), `build/compare_atlases.py` (מפיק את `site/data/diff` ואת `docs/COMPARE_ATLASES_he.md`), `build/import_draft.py` (מעתיק את הטיוטה מתיקיית האטלס שלה). הקוד בשפה אחת: `site/js/data.js` בוחר את תיקיית הנתונים, ו-`diff-views.js` ו-`diff-portals.js` הם עולם ההבדלים.

**עדכון:** (1) באטלס הטיוטה: הבנייה שלו. (2) כאן: `python build/import_draft.py ../census_draft_atlas`. (3) `python build/export_site.py` לדפוס (כותב ל-`site/data/printed`). (4) `python build/compare_atlases.py`. (5) הבדיקות: `tests/test_diff.mjs`, `tests/test_portals.mjs`, `tests/test_browser_v41.py` ושאר הבדיקות.

**מגבלות:** הטיוטה מכסה רק יהודה ויפו, ולכן ההשוואה היא על 32 מקומות. אחוזי ההסכמה תלויים בשיטת הצימוד (ראו `docs/COMPARE_ATLASES_he.md`) ושונים מההשוואה התא-אחר-תא הקודמת, שאותה צריך ליישב.

## מה היה חדש ב־3.6: עמוד מפה מסודר, ומעבדת המחקר

1. **עמוד המפה בנוי משלוש שאלות.** פס בראש החלונית אומר במילים מה הגודל, הצבע והלחיצה עכשיו. (1) *מה מוצג על המפה*: ערים ומושבות כשכבות (עיר, שומרון, גליל תחתון, גליל עליון, יהודה) עם צבע, מספר מקומות וסכום המדד; לוחצים על שכבה כדי להדליק או לכבות אותה, "רק זה" מציג שכבה אחת, ואפשר גם ללחוץ על השכבה במקרא שבמפה. אפשר להסתיר מקומות בלי ערך ולהציג שמות. (2) *גודל וצבע*: גודל העיגול הוא המדד, והצבע הוא הקבוצה (ברירת מחדל) או הערך (גוון, עם סרגל). (3) *מה עושה לחיצה*: חלון פרטים, או בחירה להשוואה.
2. **בורר מפות הרקע** נפתח עכשיו בתוך המפה גם בעברית. בעמוד המפה כפתורי הזום והרקע והמקרא עברו לצד שמול החלונית (בעברית משמאל, באנגלית מימין), ולכן אינם נחבאים מתחתיה.
3. **גרפי המחקר עברו ללשונית מעבדת המחקר** (`#/research`, ברשימת המשנה של הלשונית), ויצאו מאינדקס השערים. הם נשארו גם בשערי הוותק, הלשון והעדות. הקוד: `research-page.js`, והגדרת הגרפים בשער הנסתר `research` ב-`portals.js`.

## מה היה חדש ב־3.5: גרפי המחקר (ותק, גודל והשוואת אזורים)

בגרסה 3.5 נוספו (ובגרסה 3.6 הועברו ללשונית מעבדת המחקר) **גרפי המחקר: ותק, גודל והשוואת אזורים**, המכילים בגרפים חיים את כל הניתוח של גיל וגודל המושבות. הכול מחושב בדפדפן מהתאים המודפסים ומקושר לשאר האטלס: מושבה אחת היא אותה נקודה בכל גרף (ריחוף מדגיש, לחיצה בוחרת להשוואה). לצד כל גרף חלונית **מה עשינו, מה רואים ומה המסקנות** (המקור: `docs/RESEARCH_he.md`).

1. **ותק מול גודל** בכל אזור, בצירים זהים. אפשר לצבוע את הנקודות לפי כל מדד ולעבור לקו של כל אזור.
2. **מטריצת מתאמים**: 37 מדדים מול ותק ומול גודל, כל אחד בשליטה על השני. לחיצה על שורה צובעת את גרף 1.
3. **שני צירים מסכמים** (בשלות ההתיישבות, הרכב עדתי), עם טעינות המדדים.
4. **מבחני יציבות**: בלי חמש המושבות הגדולות, בלי מושבה אחת בכל פעם, דגימה חוזרת, ודמיון הצירים.
5. **עברית בין הדורות**: הורים מול בנים בכל מושבה.
6. **עדה ופרנסה בכל אזור**, מההצלבות המודפסות של הפרקים.
7. **אילו מושבות עונות על הדפוס ואילו חורגות**: ארבע סטיות מהדפוס הצפוי לכל מושבה, וסיווג.

תיבת הסימון "בלי חמש המושבות הגדולות" משותפת לכל הגרפים ומחשבת מחדש. הגרפים מופיעים גם בשערי הוותק (1, 7), הלשון (5) והעדות (6). החישובים ב-`site/js/research-data.js` ו-`analytics.js`, והתצוגות ב-`site/js/research.js`. `tests/test_research.mjs` בודק שהמספרים זהים לאלה שבמסמך המחקר (47 מושבות, 37 מדדים, צירים של 27% ו־18%, 13 מתאימות, 22 חריגות קלות ו־12 חריגות). הסיווג תיאורי, והספים (1, 1.5 ו־2 סטיות תקן) הם הצעה ראשונה שלנו.

## מה היה חדש ב־3.4: צבעים והשוואה בין מקומות

- **צבע לפי הערך:** עיגולי המפה נצבעים בסולם צבעים לפי הערך במדד שנבחר (בהיר = נמוך, כהה = גבוה), עם מקרא של הסולם. אפשר לעבור לצבע לפי סוג יישוב (עיר, מושבה, שכונה). הדירוג צבוע באותו סולם.
- **צבע לכל מקום שנבחר:** כל מקום שמסמנים (בדירוג, בפיזור או בחלון הפרטים שבמפה) מקבל צבע משלו, והצבע הזה מלווה אותו בכל התצוגות: בעיגול על המפה, בשורת הדירוג, בנקודה בתרשים הפיזור, בתג הבחירה ובכותרת העוגה. מקומות שלא נבחרו מתעמעמים.
- **להשוות או לצבור:** כשבוחרים שני מקומות ויותר, בוחרים אם **להשוות ביניהם** (עוגה לכל מקום, עמודות לכל מדד, או טבלה) או **לצבור אותם יחד** (עוגה אחת משותפת וסכומים). בעוגות בוחרים נושא: עדות, פרנסות, שפה, לידה, גודל בית אב או מצב משפחתי. הצבירה מחברת מונים ומכנים (לא ממוצעת אחוזים), ומזהירה כשהמקומות נספרו במועדים שונים או כשנבחרו עיר ושכונותיה (ספירה כפולה).
- **צבעים עם משמעות:** אותו צבע מציין אותו דבר בכל מקום: עדות, פרנסות, שפות ומקומות לידה.
- **בתרשימי הפיזור:** צבע הנקודות לפי סוג יישוב, קבוצת ספר, מרחב או גודל (בשכונות: תקופת הקמה), עם מקרא.
- **חלון המפה:** כפתור "סימון להשוואה או לצבירה" בחלון הפרטים של כל מקום.

## מה חדש ב־3.3

- **מפות:** המפה העכשווית (OpenStreetMap) היא ברירת המחדל בכל מפה. כפתור שכבות קטן על המפה מאפשר לעבור בעדינות למפת PEF 1880 או למפות שנות ה־40 (מונחות מעל המפה העכשווית, עם סרגל שקיפות) או לרקע סכמטי בלי אריחים. הבחירה נשמרת בין המפות והביקורים. אם האריחים אינם נטענים, המפה עוברת לבדה לרקע הסכמטי.
- **שערים (במקום 25 השאלות):** עשרה שערים לנושאים: מקום וגודל; בית האב והמשפחה; עדות ותימנים; גיל המושבה; זמן והתפתחות; מגדר; לשון; הגירה ומוצא (מפת עולם עם ציר שנות עלייה); עבודה ופרנסה; ירושלים ושכונותיה. בכל שער תצוגות מקושרות: מעבר עכבר על מקום או קבוצה מדגיש אותם בכל התצוגות, לחיצה מסמנת מקומות לשורת השוואה, וצירי זמן עם הפעלה. כל 25 השאלות הקודמות נענות בשערים (`docs/PORTALS_he.md`), ודפיהן המקוריים נשארו בכתובת `#/atlas`.
- **דף האטלס:** מפה על כל המסך וחלונית אחת: מה להציג (מדדים), אילו מקומות (ערים ומושבות, שכונות ירושלים או יפו, קבוצות הספר) ודירוג מקושר. העיגולים משנים גודל בתנועה. פתיחת שער מכל מקום.
- **ממשק:** כותרת אחת דחוסה שנצמדת למעלה, כניסה רכה של מסכים, ותצוגה לטלפון.
- **הצלבות והסתייגויות:** עדה × ממד נקראת מטבלאות ההצלבה המודפסות של הפרקים והערים. קשר בין שני ממדים שהספר אינו מצליב (למשל מקום לידה מול גודל בית אב) מוצג כקשר בין מקומות בלבד, ומסומן כך. עדה על בסיס של פחות מ־20 בתי אב או נפשות מסומנת כבסיס קטן.
- **הוסר:** ציור מלבן בחירה על המפה (מרחבי המלבנים נשארו במעבדה, ופרמטר `boxes` בכתובת עדיין נקרא).

## בדיקות

`python tests/test_browser_v41.py` (דפדפן אמיתי, Playwright + Chromium; חוסם שרתי אריחים חיצוניים ובודק שהמפות נשארות שמישות). עבר בסביבת הבנייה.

`node tests/test_compare.mjs` (צבעים, עוגות, עמודות, צבירה: הסכומים הם סכומים)

`node tests/test_portals.mjs` (104 תצוגות בשתי שפות מול הנתונים, וכיסוי 25 השאלות)

`node tests/test_basemaps.mjs`

`node tests/test_atlas.mjs` · `tests/test_scopes.mjs`

`python tests/test_site.py` · `python tests/test_questions.py` · `python tests/test_build.py`

כולן עברו. **לא אומת:** טעינה חיה של אריחי OpenStreetMap ו־Palestine Open Maps (בסביבת הבנייה אין גישה לרשת). בדקו ידנית אחרי הפרסום שהמפה העכשווית נטענת, ושהמעבר לשכבות ההיסטוריות עובד.

---
# Census of the Jews of Palestine, 1916–1919: database and website
# מפקד יהודי ארץ ישראל, 1916–1919: מסד נתונים ואתר

![eLijah-Lab](assets/logo_elijah_lab.svg)

**עברית.** המאגר הזה מכיל את המסד ואת האתר של "ספירת יהודי ארץ ישראל" (המשרד הארצישראלי, יפו, תרע"ח–תרע"ט), כפי שהודפסה:
- **היקף:** 160 מקומות: 53 מושבות, 16 ערים, 87 שכונות (74 בירושלים ו-13 ביפו) ו-4 קטגוריות מצרפיות. לחלק מהמושבות אין נתונים בספר (מסומן בהערות המקום). כ-800 טבלאות מודפסות וכ-131,000 תאי נתונים.
- **ארבע שכבות מופרדות:** ספר, עריכה, העשרה וחישוב.
- **האתר:** סטטי וקל, בעברית ובאנגלית, ובלי תמונות סריקה. כל נתון מפנה לעמוד ה-PDF, לעמוד המודפס ולטבלה.

**English.** This repository holds the database and the website of the printed *Census of the Jews of Palestine* (Palestine Office, Jaffa, 1918–1919):
- **Coverage:** 160 places: 53 colonies, 16 towns, 87 neighbourhoods (74 in Jerusalem, 13 in Jaffa) and 4 aggregate categories; a few colonies have no data in the book (see the place notes). About 800 printed tables and about 131,000 data cells.
- **Four separated layers:** book, editorial, enrichment and computed.
- **The site:** a light, static site in Hebrew and English, with no scan images. Every value cites its PDF page, printed page and table.

## What is the app / מה היא האפליקציה

The folder is self-contained: the site and the database need nothing outside it.
התיקייה עצמאית: האתר והמסד לא תלויים בשום קובץ מחוץ לה.

| Path | Content | Edited by hand? |
| --- | --- | --- |
| `data/` | The database: 15 CSV tables + `census.sqlite` (same tables). Built from the pipeline. / המסד | no (generated) |
| `site/` | The website. Hand-written: `index.html`, `verify-q7m3.html`, `js/`, `css/`, `vendor/leaflet/`. Generated: `site/data/`, `site/assets/` / האתר | code: yes |
| `review/review_log.csv` | Human verification decisions, append-only / החלטות אימות | append only |
| `config/` | Pipeline path, dimensions, groups, UI strings, translations / הגדרות ועריכה | yes |
| `build/` | `update.py` (one command), `build_data.py`, `validate_db.py`, `make_datapackage.py`, `export_site.py`, `missing_translations.py` | code |
| `tests/` | build tests, the 15 questions, static site checks, browser test | code |
| `docs/` | `UPDATE_he.md` (update procedure), `METHOD.md`, `CODEBOOK.md`, `SPEC_he.md` + the full Word specification, `discoveries.md` | yes |
| `datapackage.json`, `schema/tables.json` | Frictionless Data package and schema (generated) | no |

## Run locally / הרצה מקומית

```
python serve.py            # opens http://localhost:8000
```
The site uses ES modules and `fetch()`, so it must be served over http. Opening `index.html` directly does not work.
האתר טוען נתונים ב-`fetch()`, ולכן יש להריץ אותו דרך שרת מקומי. פתיחה ישירה של הקובץ לא תעבוד.

## Update from the pipeline / עדכון מהפייפליין

```
python build/update.py     # build, validate, document, export, test
```
The full procedure (in Hebrew): [`docs/UPDATE_he.md`](docs/UPDATE_he.md). The pipeline (`../census_colonies_package/census_pipeline`, set in `config/paths.json`) is only read during an update.
הנוהל המלא נמצא ב-`docs/UPDATE_he.md`.

## Heritage atlas redesign / אטלס מורשת — גרסה 3

The map is the entry point. Five research chapters provide 25 interactive questions with charts, source citations, selectable comparisons, CSV export and access to the full research tools. See `docs/ATLAS_REDESIGN.md` for the question inventory and limitations. The original routes remain available under Research lab. The local basemap uses Natural Earth (schematic, not historical). Optional external map layers are PEF 1880 (Ramat Hanadiv service; availability depends on the service) and modern OSM. No scans are bundled.

המפה היא נקודת הכניסה. חמישה פרקי מחקר ובהם 25 שאלות עם גרפים, הפניות למקור, השוואת מקומות וייצוא. הכלים המקוריים נשמרו במעבדת המחקר. הרקע המקומי סכמטי, ולא מפה היסטורית; ניתן לבחור גם מפת PEF משנת 1880 או OSM. ראו `docs/ATLAS_REDESIGN.md`.

## Advanced screens / מסכים מתקדמים

- **Map:** colour by the book's group or by a computed variable; the size of a point shows persons; a hollow point marks an approximate coordinate; there is a "no location" list, a rectangle selection, and a table alternative to the map.
- **Place card:**
  - every printed table of the place, with its source;
  - toggles: as printed / corrected, population, parents / children;
  - flags, the book's notes, and the group average.
- **Region:** for each dimension, the sum of the places against the printed chapter total and the difference; the printed-vs-computed gaps; a warning when places were counted at different dates.
- **Timeline:** the colony's age at its census (5-year groups); timing of immigration; the historical series the book prints.
- **Query:**
  - steps: scope, population, dimension, measure, filters;
  - a second dimension only where the book prints the cross-tab;
  - conditions on places are shown separately from cross-tabs;
  - output: CSV/JSON export, a permalink with the data version, and a citation;
  - an availability matrix.
- **15 example questions**, **About and method**, and a hidden **verification page** (`verify-q7m3.html`, `noindex`, not linked from the site, read-only).

## Data, method and AI statement

See [`docs/METHOD.md`](docs/METHOD.md) and [`docs/CODEBOOK.md`](docs/CODEBOOK.md). Transcription, entity decisions, Wikidata matching and the English drafts were made with a language model (Claude) and checked:
- arithmetically, through sums of rows, columns and summary pages;
- by a blind re-reading of 18,599 cells in all parts of the book, with 0 numeric differences.

Every model or heuristic decision carries `needs_review=1`.

## License and credit / רישיון וקרדיט

Data: CC BY 4.0 · Code: MIT · Map tiles © OpenStreetMap contributors · Leaflet (BSD-2). See `LICENSE.md` and `CITATION.cff`.
**A project of eLijah-Lab: an Incubator for Digital Humanities, University of Haifa.**
**פרויקט של מעבדת אליהו – מעבדה וחממה למדעי הרוח הדיגיטליים, אוניברסיטת חיפה.**

## Quick launch / GitHub Pages

Extract the complete ZIP. On Windows double-click `start.bat` (Python 3 required).
The root `index.html` redirects to `site/index.html` when served over HTTP(S);
when opened as a local file it displays launch instructions instead.
For GitHub Pages use Settings > Pages > Source > GitHub Actions (recommended;
existing workflow deploys `site/`). Alternatively deploy from the main branch,
root folder, using the included prebuilt static files and root redirect.
Do not publish the entire repository via branch deployment if its source data
or documentation should remain private; use the Actions workflow instead.

### Atlas 4.3
Source-page reconstruction in Data & review (printed and draft), downloadable correction CSV and JSON, gradual mouse-wheel map zoom and chart expansion. Reconstructed pages are derived from local observation metadata, not original scans. See `docs/WORKSPACE_he.md`. Apply a correction CSV exactly as a JSON patch with `python build/apply_workspace_patch.py census-corrections.csv --out ../atlas_corrected`.

### Atlas 4.5

The printed, draft and comparison home maps now lease one persistent Leaflet instance, retaining the basemap and viewport when switching sources or returning from a research page. Analytical overlays and their controls are replaced, not the basemap. Group and individual settlement filters update the map and ranking without automatically changing the viewport; use the explicit fit button to frame the current selection. Individual exclusions are stored in the map URL. Groups show a tri-state checkbox and a count of visible settlements. The question index is searchable and numeric research answers now include an unweighted settlement median, range and (for recorded persons/households only) selected-scope totals. These are descriptive statistics, not national estimates. The source data and correction workflow are unchanged.

### 4.5 UI fixes
Permanent home map outside routed views; no home entrance animation or differing comparison-map layout. Hierarchical filters in all three home modes. Live fullscreen controls on all Leaflet research maps. Browser acceptance test: `python tests/test_ui_v45.py` (browser navigation blocked in the build environment; JS and site tests pass).
