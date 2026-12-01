# אטלס המפקד — גרסה 3.4

חלצו את כל החבילה והפעילו `start.bat` ב-Windows (נדרש Python 3), או `python serve.py`. הסימון 3.4 מופיע בראש האתר. לפרסום יש להעלות את הקבצים המעודכנים; החבילה אינה מעדכנת אתר קיים מעצמה.

## מה חדש ב־3.4: צבעים והשוואה בין מקומות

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

`python tests/test_browser_v34.py` (דפדפן אמיתי, Playwright + Chromium; חוסם שרתי אריחים חיצוניים ובודק שהמפות נשארות שמישות). עבר בסביבת הבנייה.

`node --experimental-default-type=module tests/test_compare.mjs` (צבעים, עוגות, עמודות, צבירה: הסכומים הם סכומים)

`node --experimental-default-type=module tests/test_portals.mjs` (104 תצוגות בשתי שפות מול הנתונים, וכיסוי 25 השאלות)

`node --experimental-default-type=module tests/test_basemaps.mjs`

`node --experimental-default-type=module tests/test_atlas.mjs` · `tests/test_scopes.mjs`

`python tests/test_site.py` · `python tests/test_questions.py` · `python tests/test_build.py`

כולן עברו. **לא אומת:** טעינה חיה של אריחי OpenStreetMap ו־Palestine Open Maps (בסביבת הבנייה אין גישה לרשת). בדקו ידנית אחרי הפרסום שהמפה העכשווית נטענת, ושהמעבר לשכבות ההיסטוריות עובד.

---
# Census of the Jews of Palestine, 1916–1919: database and website
# מפקד יהודי ארץ ישראל, 1916–1919: מסד נתונים ואתר

![eLijah-Lab](assets/logo_elijah_lab.svg)

**עברית.** המאגר הזה מכיל את המסד ואת האתר של "ספירת יהודי ארץ ישראל" (המשרד הארצישראלי, יפו, תרע"ח–תרע"ט), כפי שהודפסה:
- **היקף:** 161 מקומות (מושבות, ערים ו-74 שכונות ירושלים), כ-800 טבלאות מודפסות וכ-131,000 תאי נתונים.
- **ארבע שכבות מופרדות:** ספר, עריכה, העשרה וחישוב.
- **האתר:** סטטי וקל, בעברית ובאנגלית, ובלי תמונות סריקה. כל נתון מפנה לעמוד ה-PDF, לעמוד המודפס ולטבלה.

**English.** This repository holds the database and the website of the printed *Census of the Jews of Palestine* (Palestine Office, Jaffa, 1918–1919):
- **Coverage:** 161 places (colonies, towns and 74 Jerusalem neighbourhoods), about 800 printed tables and about 131,000 data cells.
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
