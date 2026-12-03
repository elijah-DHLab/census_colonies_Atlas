// About and method: sources, the four layers, model-use statement, verification procedure, license, credit.
import { DB, WING } from './data.js?v=4.5';
import { T, getLang } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';

export async function render(el) {
  const c = DB.meta.counts;
  const he = getLang() === 'he';
  const pv = c.review_items ? (100 * c.review_verified) / c.review_items : 0;
  const wingBlock = WING === 'draft' ? (he ? `<h3>אטלס הטיוטה</h3>
    <p><b>זהו אטלס הטיוטה, ולא הספר המודפס.</b> הנתונים באים משתי מחברות הטיוטה של הספירה (ארכיון הספרייה הלאומית, V 1228): מושבות יהודה ופועלי יהודה, ויפו לפי שכונות. כל טבלה נבדקה בחשבון. תיקון נרשם תמיד בנפרד מהערך המוקלד. שמות המקומות והישויות, שנות ההקמה ומועדי הספירה נלקחו מהספר המודפס, כי שם נקבעו השמות. האתר נבנה באותו מנוע כמו אטלס הדפוס (גרסה 3.6), כדי שאפשר יהיה להשוות בין השניים.</p>
    <p><b>אוכלוסיות.</b> "כללי" הוא האוכלוסייה כפי שהטיוטה ספרה אותה. <b>במושבות היא כוללת את גולי יפו שגרו בהן</b>, ואילו בדפוס הם הוצאו. <b>גולי יפו</b> מופיעים גם כאוכלוסייה נפרדת: תושבי יפו שפונו בזמן המלחמה וגרו במושבות, ומקום מוצאם יפו. בנוסף מופיעים <b>שבי הגולה</b> (גולים שחזרו ליפו), נודדי ירושלים, וטבלאות שאינן מספירת תרע"ז: ועד המכלכלת בסיון תרע"ו, ותל-אביב בתרע"ה. גם הפועלים והתימנים הם אוכלוסיות חופפות, ואין לחבר ביניהן.</p>
    <p><b>מה אין בטיוטה:</b> שומרון והגליל, ערים חוץ מיפו, ירושלים ושכונותיה, וסדר הכניסה. לכן מפת העולם של שנות העלייה ריקה, וגרפי המחקר מציגים רק את מושבות יהודה.</p>
    ` : `<h3>The draft atlas</h3>
    <p><b>This is the draft atlas, not the printed book.</b> The data come from the two draft notebooks of the census (National Library archive, V 1228): the Judea colonies and the Judea workers, and Jaffa by neighbourhood. Every table was checked arithmetically, and corrections are always recorded apart from the typed value. Place and entity names, founding years and census dates come from the printed book, which is authoritative for names. The site uses the same engine as the printed atlas (v3.6), so the two can be compared.</p>
    <p><b>Populations.</b> "General" is the population as the draft counted it. <b>In the colonies it includes the Jaffa exiles who lived there</b>; the print excluded them. The <b>Jaffa exiles</b> also appear as a population of their own: residents of Jaffa evacuated during the war who lived in the colonies, with Jaffa as their place of origin. Also shown: <b>returned exiles</b> (back in Jaffa), Jerusalem wanderers, and tables that are not from the 1917 count (the Vaad ha-Mekhalkel registers of Sivan 5676, and Tel Aviv in 5675). Workers and Yemenites are overlapping populations too; do not add them together.</p>
    <p><b>Not in the draft:</b> Samaria and Galilee, the towns other than Jaffa, Jerusalem and its neighbourhoods, and the order of entry. The immigration world map is therefore empty, and the research charts show the Judea colonies only.</p>
    `) : WING === 'compare' ? (he ? `<h3>עולם ההבדלים</h3>
    <p><b>האגף הזה משווה בין הספר המודפס לבין מחברות הטיוטה.</b> הוא אינו מקור נוסף: כל מספר בו חושב ממסד הדפוס וממסד הטיוטה בעת בניית הנתונים (<code>build/compare_atlases.py</code>). טורקיז הוא הדפוס, וענבר הוא הטיוטה, בכל הגרפים.</p>
    <p><b>שיטה.</b> תא בטיוטה נחשב אותו תא כמו תא בדפוס כשמתאימים המקום, הממד, הקטגוריה (לפי מזהה הישות, ואם אין, לפי התווית בלי סימני פיסוק), העמודה והאוכלוסייה. \"כללי בלי גולים\" בטיוטה הוא \"כללי\" בדפוס. תאים בקטגוריה או בטווח שקיימים בצד אחד בלבד אינם נספרים כשונים, אלא כ\"אין מקביל\".</p>
    <p><b>מגבלות.</b> הטיוטה מכסה רק יהודה ויפו. ההשוואה היא על כ־32 מקומות. מספרי ההסכמה תלויים בשיטת הצימוד, ויש להשוות אותם להשוואות אחרות. הסבר מלא נמצא בכל גרף.</p>` : `<h3>The world of differences</h3>
    <p><b>This wing compares the printed book with the draft notebooks.</b> It is not another source: every number in it was computed from the printed and the draft databases when the data were built (<code>build/compare_atlases.py</code>). Teal is the print and amber is the draft, in every chart.</p>
    <p><b>Method.</b> A draft cell is the same cell as a printed one when place, dimension, category (by entity id, or by the label without punctuation), column and population agree. The draft's \"general without exiles\" is the print's \"general\". Cells in a category or range that exists on one side only are not counted as different but as \"no counterpart\".</p>
    <p><b>Limits.</b> The draft covers Judea and Jaffa only, so the comparison covers about 32 places. The agreement figures depend on the matching method and should be set against other comparisons. A full explanation accompanies each chart.</p>`) : '';
  el.innerHTML = `<h2>${esc(T('about'))}</h2>
  <div class="about">${wingBlock}${he ? `
    <h3>המקור</h3>
    <p>"ספירת יהודי ארץ ישראל" (המשרד הארצישראלי, יפו, תרע"ח–תרע"ט; בעריכת מאיר וילקנסקי), שתי חוברות: חוברת ב' (שומרון, הגליל, ערי הצפון, תימנים, פועלים, סדר הכניסה) וחוברת א' (ירושלים, יפו, חברון, ערי הדרום, יהודה, תימנים, פועלים, סדר הכניסה). האתר מציג את הנתונים כפי שהודפסו. אין בו תמונות מהסריקה: לכל נתון מצוינים עמוד ה-PDF, העמוד המודפס וכותרת הטבלה.</p>
    <h3>ארבע שכבות</h3>
    <ul><li><span class="layer layer-book">ספר</span> הערכים המודפסים, התוויות והסימונים (<code>[-]</code> מקף, <code>&lt;34&gt;</code> טעות דפוס שנשמרה כמודפסת, <code>[ ]</code> תא ריק, <code>[?]</code> לא קריא), המקומות, שנות ההקמה ומועדי הספירה.</li>
      <li><span class="layer layer-editorial">עריכה</span> תיקונים מוצעים (תמיד בנפרד מהערך המודפס), דגלים, כתיבים ושיוך לישויות, תרגומים. לכל פריט מצב אימות.</li>
      <li><span class="layer layer-enrichment">העשרה</span> קישורי Wikidata וקואורדינטות. המפה נשענת על שכבה זו.</li>
      <li><span class="layer layer-computed">חישוב</span> אחוזים, גיל בעת הספירה (שנת הספירה פחות שנת ההקמה, שתיהן כמודפסות), סכומי אזור והשוואת סכום מודפס למחושב, המרת לוח.</li></ul>
    <h3>היקף</h3>
    <p>${fmt(c.places)} מקומות, ${fmt(c.tables)} טבלאות מודפסות, ${fmt(c.observations)} תאי נתונים. ${fmt(c.corrections)} תיקונים מוצעים ו-${fmt(c.flags)} דגלים.</p>
    <h3>מגבלות</h3>
    <p>מועדי הספירה שונים (ירושלים תרע"ו/1916; יפו לפי רישום מלפני הגירוש; טבריה וצפת תרע"ט). "כללי", "תימנים" ו"פועלים" הן אוכלוסיות חופפות ואין לחבר ביניהן. הספר מצליב ממדים רק בחלק מהרמות, והממשק מציע הצלבה רק במקום שהספר מדפיס אותה. עמודים מודפסים 112–113 של חוברת א' חסרים בסריקה. בסדר הכניסה "ערך יחסי" כפי שהספר מגדירו, ושנת תרע"ט חלקית. עמודי אחוזים לא תומללו: האחוזים באתר מחושבים מהמספרים.</p>
    <h3>הצהרה על שימוש במודל שפה</h3>
    <p>התמלול מתמונות העמודים, הכרעות הישויות (כתיבים ואיחוד קטגוריות), התאמות Wikidata וטיוטות התרגום לאנגלית נעשו בעזרת Claude (Anthropic) בסביבת Claude Code. כל טבלה נבדקה בחשבון (סכומי שורות ועמודות, התאמה לעמודי הסיכום), ובדיקה עיוורת (קריאה חוזרת בלי לראות את הקריאה הראשונה) של 18,599 תאים מכל חלקי הספר לא מצאה אף הבדל מספרי. כל פריט שנקבע בהיוריסטיקה או בהחלטת מודל מסומן "דורש אימות". כרגע אומתו על ידי אדם ${fmt(c.review_verified)} מתוך ${fmt(c.review_items)} פריטים (${fmt(pv, 1)}%).</p>
    <h3>נוהל האימות</h3>
    <p>החלטות אימות נרשמות רק בקובץ <code>review/review_log.csv</code> במאגר (מצטבר בלבד). הבודקים מפיקים קובץ החלטות בעמוד אימות נפרד שאינו מקושר מהאתר, ומגישים אותו ב-Pull Request. אישור המוני מותר לפריטים בסיכון נמוך, ונרשם פריט פריט עם הקריטריון, הבודק והתאריך. פריט מאומת עובר למסכים הראשיים בבנייה הבאה.</p>
    <h3>רישיון, ציטוט וקרדיט</h3>
    <p>נתונים: CC BY 4.0 (חובת ייחוס). קוד: MIT. אריחי המפה © תורמי OpenStreetMap. ספריית המפה Leaflet (BSD-2). ${esc(T('credit'))}. לציטוט ראו CITATION.cff במאגר; לכל שאילתה בטאב התשאול יש קישור קבוע עם גרסת הנתונים (${esc(DB.meta.version)}) וניסוח לציטוט.</p>`
    : `
    <h3>The source</h3>
    <p>"Census of the Jews of Palestine" (Palestine Office, Jaffa, 1918–1919; edited by Meir Wilkansky), two booklets: booklet B (Samaria, Galilee, northern towns, Yemenites, workers, order of entry) and booklet A (Jerusalem, Jaffa, Hebron, southern towns, Judea, Yemenites, workers, order of entry). The site shows the data as printed. It contains no scan images: every value cites its PDF page, printed page and table title.</p>
    <h3>Four layers</h3>
    <ul><li><span class="layer layer-book">Book</span> printed values, labels and marks (<code>[-]</code> dash, <code>&lt;34&gt;</code> printing error kept as printed, <code>[ ]</code> blank, <code>[?]</code> unreadable), the places, founding years and census dates.</li>
      <li><span class="layer layer-editorial">Editorial</span> proposed corrections (always separate from the printed value), flags, spellings and entity links, translations. Each item has a verification status.</li>
      <li><span class="layer layer-enrichment">Enrichment</span> Wikidata links and coordinates. The map relies on this layer.</li>
      <li><span class="layer layer-computed">Computed</span> percentages, age at census (census year minus founding year, both as printed), region sums and printed-vs-computed totals, calendar conversion.</li></ul>
    <h3>Coverage</h3>
    <p>${fmt(c.places)} places, ${fmt(c.tables)} printed tables, ${fmt(c.observations)} data cells; ${fmt(c.corrections)} proposed corrections and ${fmt(c.flags)} flags.</p>
    <h3>Limitations</h3>
    <p>Census dates differ (Jerusalem 5676/1916; Jaffa from a pre-expulsion register; Tiberias and Safed 5679). "General", "Yemenites" and "Workers" overlap and must not be added. The book cross-tabulates dimensions only at some levels; the interface offers a cross-tab only where the book prints one. Printed pages 112–113 of booklet A are missing from the scan. The order of entry gives a "relative value" as the book defines it, and 5679 is partial. Percentage pages were not transcribed: percentages on the site are computed from the counts.</p>
    <h3>Statement on the use of a language model</h3>
    <p>Transcription from the page images, entity decisions (spellings, merged categories), Wikidata matching and the English translation drafts were done with Claude (Anthropic) in Claude Code. Every table was checked arithmetically (row and column sums, agreement with the summary pages), and a blind re-reading (without seeing the first reading) of 18,599 cells from all parts of the book found no numeric difference. Everything decided by a heuristic or by the model is marked "needs review". So far ${fmt(c.review_verified)} of ${fmt(c.review_items)} items (${fmt(pv, 1)}%) were verified by a person.</p>
    <h3>Verification procedure</h3>
    <p>Verification decisions are recorded only in <code>review/review_log.csv</code> in the repository (append-only). Reviewers produce a decisions file on a separate verification page that is not linked from the site and submit it by pull request. Bulk approval is allowed for low-risk items and is recorded item by item with the criterion, the reviewer and the date. A verified item reaches the main screens in the next build.</p>
    <h3>License, citation and credit</h3>
    <p>Data: CC BY 4.0 (attribution required). Code: MIT. Map tiles © OpenStreetMap contributors. Map library Leaflet (BSD-2). ${esc(T('credit'))}. To cite, see CITATION.cff in the repository; every query in the query tab has a permalink with the data version (${esc(DB.meta.version)}) and a ready citation.</p>`}
  </div>`;
}
