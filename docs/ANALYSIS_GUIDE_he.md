# מדריך לתשאול הנתונים (לצרף לקלוד או לכל עוזר ניתוח)

הקובץ הזה מסביר איפה הנתונים, איך הטבלאות קשורות, מה כל ערך אומר, ומה אסור לעשות איתם. מילון העמודות המלא: `docs/CODEBOOK.md`. השיטה: `docs/METHOD.md`.

**איך להשתמש:** מצרפים את הקובץ הזה ואת `data/census.sqlite` (או פותחים את תיקיית האפליקציה ב-Claude Code) ואומרים: "זה הדאטה והמדריך שלו. יש לי שאלות ניתוח."

## איפה הנתונים
- `data/census.sqlite`: כל הטבלאות במסד אחד (הדרך הנוחה). אותן טבלאות כקובצי CSV ב-`data/*.csv`.
- `site/data/`: עותק מפוצל ל-JSON שהאתר טוען. לא לתשאל אותו.

## הטבלאות
| טבלה | שורות | מה בה |
| --- | --- | --- |
| `observations` | 131,376 | תא מודפס אחד = שורה (הטבלה המרכזית) |
| `places` | 161 | מושבות, ערים, שכונות (`type`, `group_printed`, `parent_place_id`) |
| `place_founding` | 134 | שנת הקמה (`kind='primary'` מטבלת הייסוד; `secondary:*` מהערות הספר) |
| `census_events` | 64 | מועד הספירה של כל מקום, כפי שהודפס |
| `age_at_census` | 127 | גיל בעת הספירה (חישוב) |
| `place_enrichment` | 121 | קואורדינטות ו-Wikidata (העשרה, לא מהספר) |
| `printed_vs_computed` | 5,587 | סך כל מודפס מול סכום מחושב, והפער |
| `corrections`, `flags`, `checks` | | תיקונים מוצעים, סימונים ובדיקות שנכשלו |
| `entities`, `translations`, `sources`, `pages` | | רשימות עדות/מקצועות/ארצות, תרגומים, מקורות |

## אנטומיה של `observations`
- `source_family`: `colony_page` (עמוד מושבה, הנקי ביותר), `chapter` (טבלאות פרק לפי אזור), `city`, `entry` (סדר הכניסה: שנת עלייה × ארץ מוצא).
- `dimension`: A עדות · B גודל בית אב · C מצב משפחתי · D מין וגיל · E זמן ישיבה במקום · F זמן ישיבה בארץ · G שפה · H ארץ לידה · I ארץ מוצא · J פרנסות ראשי בתי אב · K עבודת הבנים · L מקצועות מפורטים · M בתי אב לפי נפשות ועובדים · P כוללים · Q נתינות · R שכונות · S סדרה היסטורית · T ילדים · U אחר · V שנת עלייה.
- `category_printed`: השורה או הקטגוריה כפי שהודפסה (אכרים, ספרדים, 6-10...). `column_name`: המדד (`בתי_אב`, `נפשות`, `זכרים`, `הורים`...).
- `population_scope`: `general` (כללי), `yemenites`, `workers`, ושלוש אוכלוסיות של גולי יפו (מ-2026-12-02): `jaffa_exiles` (**גולי יפו**: תושבי יפו שפונו בזמן המלחמה וגרו במושבות יהודה; טבלת "לפי גולי-יפו ביהודה", 3038 נפשות), `jaffa_returned_exiles` (**שבי הגולה**: גולים שחזרו ליפו; 1606 נפשות) ו-`general_incl_jaffa_exiles` (**הסקירה הכללית של יהודה**, עמ' 167: המושבות **עם** הגולים שגרו בהן, 10667 נפשות; שאר טבלאות פרק יהודה בלעדיהם, 7629). **חופפות: אין לחבר ביניהן.**
- `row_entity_id` (מ-2026-12-02): בטבלאות שבהן השורות הן ערכי הממד (כוללים, נתינות, ארצות, פרנסות בטבלאות הערים), מזהה הישות של השורה. `category_id` הוא מזהה העמודה.
- `scope_level`: `place` (השורה שייכת למקום) או `unit` (טבלה של אזור שלם, ללא `place_id`).
- `value_printed` הטקסט כפי שהודפס, `value_num` המספר.

## מה אומרים הערכים
- `[-]` = מקף מודפס (אין). `value_num` = 0. יש כ-61,600 תאים כאלה.
- `<8>` = טעות דפוס מסומנת: הערך נשמר כפי שהודפס (`value_num` = 8). כשהחשבון מכריע (פתרון יחיד), תיקון מוצע נמצא בנפרד ב-`corrections`; כשאינו מכריע, ההסבר נמצא ב-`flags`. הערך המודפס אינו משתנה. בטבלאות שנפרשות על שני עמודים, `pdf_page` הוא העמוד שבו התא מודפס בפועל.
- **סדר הכניסה** הוא טבולציה נפרדת של הספר, וסכומיו שונים מעט מסכומי הפרקים (למשל הגליל התחתון 1741 מול 1737; "מושבות יהודה בלי הגולים" 7445 מול 7629). אין לערבב ביניהם.
- `value_num` ריק (כ-860 תאים) = תא ריק או לא קריא.
- `needs_review = 1` (בטבלאות העריכה וההעשרה) = החלטה שנעשתה בעזרת מודל ועדיין לא אומתה על ידי אדם.

## כללים לפני כל ניתוח
1. **אחוזים של קבוצה = סכום המונים חלקי סכום המכנים**, לא ממוצע אחוזים.
2. **לא לחבר** `general` עם `yemenites` או `workers`; לא לחבר עיר עם שכונותיה (ספירה כפולה); לא לחבר טבלאות שונות של אותו מקום.
3. **הצלבות:** הספר מצליב עדה × ממד באזורי המושבות ובערים (`chapter`, `city`). הוא אינו מצליב, למשל, מקום לידה × גודל בית אב. קשר כזה אפשר לבדוק רק **בין מקומות**, ולכתוב זאת במפורש.
4. **טבלאות `chapter` ו-`city` שונות במבנה.** לפני שאילתה, לסנן לפי `table_title`, `split` ו-`section` ולהסתכל בכמה שורות.
5. **בסיס קטן:** עדה או מקום עם פחות מ-20 בתי אב או נפשות נותנים ערכים קיצוניים; לסמן.
6. **מועדי ספירה שונים** (בערך 1916 עד 1919): להשוות גיל מושבה בעת הספירה, לא שנה קבועה.
7. **קבוצות הגיל שונות** בין הטבלאות (14 קבוצות במושבות ובעיקר הערים, 7 בשכונות ירושלים ויפו).
8. קואורדינטות ו-Wikidata (`place_enrichment`) הן העשרה ולא נתוני ספר.

## שאילתות לדוגמה (נבדקו על המסד)
אחוז האכרים בין ראשי בתי האב בכל מושבה:
```sql
SELECT p.name_printed,
       SUM(CASE WHEN o.category_printed='אכרים' THEN o.value_num END) AS farmers,
       SUM(o.value_num) AS heads,
       ROUND(100.0*SUM(CASE WHEN o.category_printed='אכרים' THEN o.value_num END)/SUM(o.value_num),1) AS pct
FROM observations o JOIN places p ON p.place_id=o.place_id
WHERE o.source_family='colony_page' AND o.dimension='J' AND o.column_name='בתי_אב'
GROUP BY o.place_id ORDER BY pct DESC;
```
הרכב העדות בחדרה (נפשות):
```sql
SELECT o.category_printed, o.value_num
FROM observations o JOIN places p USING(place_id)
WHERE p.name_printed='חדרה' AND o.source_family='colony_page' AND o.dimension='A' AND o.column_name='נפשות';
```
גיל המושבות בעת הספירה (`founding_year` ו-`census_year` הן שנים עבריות מספריות, למשל 5629 = 1868/69):
```sql
SELECT p.name_printed, a.founding_year, a.census_year, a.age_at_census
FROM age_at_census a JOIN places p USING(place_id)
WHERE a.founding_kind='primary' AND p.type='colony' ORDER BY a.age_at_census DESC;
```
כל התאים עם טעות דפוס מסומנת:
```sql
SELECT place_printed, category_printed, column_name, value_printed, value_num
FROM observations WHERE value_printed LIKE '<%';
```
איפה סך ההכל המודפס אינו מסכים עם סכום הטבלה:
```sql
SELECT unit, table_title, category_printed, column_name, printed_total_num, computed_sum, difference
FROM printed_vs_computed WHERE difference<>0 ORDER BY ABS(difference) DESC;
```

## הנחיה להדבקה לקלוד
> זה הדאטה של "ספירת יהודי ארץ ישראל" (1916–1919) ומדריך התשאול שלו. עבוד לפי הכללים שבמדריך. כל מספר שאתה מדווח צריך להיות מחושב מהטבלאות, עם השאילתה. אל תחבר אוכלוסיות חופפות, אל תסיק מקשר בין מקומות על אנשים, וציין כשהבסיס קטן. אם משהו לא קיים בספר, אמור זאת.
