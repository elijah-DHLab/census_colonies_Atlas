// Portals (v3.3): each portal is a gateway into one theme. All views of a portal look at the theme from the same
// point of view, share one selection (click a place anywhere), and are linked (hover a place or group anywhere).
import { STATE } from './state.js?v=4.5';
import { DB } from './data.js?v=4.5';
import { getLang } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import * as A from './analytics.js?v=4.5';
import * as C from './charts.js?v=4.5';
import * as W from './views.js?v=4.5';
import { QLIST } from './qlist.js?v=4.5';
import { colorBook, renderCompare } from './compare.js?v=4.5';
import * as RS from './research.js?v=4.5';
import { DIFF_PORTALS, DRAFT_PORTALS } from './diff-portals.js?v=4.5';
import { WING } from './data.js?v=4.5';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const GROUPS5 = ['type', 'book', 'area', 'size'];
const ALL_METRICS = Object.keys(A.METRICS).filter((id) => !A.METRICS[id].hoodOnly);
const COMM_IDS = ['ashk', 'seph', 'yem', 'c_pers', 'c_mag', 'c_kurd', 'c_ger', 'c_urf', 'c_geo'];
const V = (factory, id, he, en, ask, qs, cfg) => factory({ id, he, en, ask, qs, ...cfg });
const OCC = ['farmers', 'laborers', 'merchants', 'artisans', 'teachers', 'unemployed'];
const HOOD_METRICS = ['persons', 'households', 'hhsize', 'child', 'sexratio', 'ashk', 'seph', 'yem', 'kol_sep', 'kol_mag', 'kol_rus', 'kol_chabad', 'cit_ott', 'cit_aus', 'founded'];


// What we did / what you see / what it means: shown beside every research chart (and kept in docs/ as the source text)
const X_ = (did, see, concl, caveat) => ({ did, see, concl, caveat });
export const EX = {
  ageSize: X_(
    ['כל נקודה היא מושבה: ותק בעת הספירה (שנת הספירה פחות שנת ההקמה בטבלת הייסוד) מול מספר הנפשות בסולם לוגריתמי. ארבעה פאנלים בצירים זהים, וקו מקווקו שהוא ההתאמה הכללית של גודל לוותק (כ־7% גודל לכל שנת ותק).', 'Each dot is a colony: age at the census (census year minus the founding year of the founding table) against persons on a logarithmic scale. Four panels on identical axes and a dashed line, the general fit of size to age (about 7% more per year of age).'],
    ['נקודה מעל הקו היא מושבה גדולה מהצפוי לוותקה. אפשר לצבוע את הנקודות לפי כל מדד (גם בלחיצה על שורה בגרף המתאמים), ולעבור לקו של כל אזור.', 'A dot above the line is a colony larger than expected for its age. Dots can be coloured by any measure (also by clicking a row of the correlation chart), and the line can be switched to each region’s own.'],
    ['בכל האזורים המושבות עולות עם הוותק (מתאם דירוג 0.66 בכל המושבות; 0.61 ביהודה עד 0.85 בגליל העליון). מעל הקו: פתח תקווה, רחובות, ראשון לציון, יבנאל, כפר תבור ועין גנים. מתחתיו: מקווה ישראל (גיל 48, 62 נפשות, בית הספר החקלאי), עין זיתים, מחניים, בת שלמה ושפיה. הגליל העליון הוא סולם נקי, בגליל התחתון רוב המושבות צעירות, ביהודה שלוש הגדולות מרוכזות בגילים 27 עד 40.', 'In every region colonies grow with age (rank correlation 0.66 overall; 0.61 in Judea to 0.85 in Upper Galilee). Above the line: Petah Tikva, Rehovot, Rishon, Yavne’el, Kfar Tavor and Ein Ganim. Below: Mikveh Israel (age 48, 62 persons, the agricultural school), Ein Zeitim, Mahanayim, Bat Shlomo and Shfeya. Upper Galilee is a clean ladder, most Lower Galilee colonies are young, and in Judea the three largest sit at ages 27 to 40.'],
    ['הקו הכללי נמשך ליהודה (18 מ־47 נקודות ושלוש ענקיות), ולכן "מעל הקו" פירושו בעיקר גדולה מהצפוי ביחס לתמהיל הכללי. ותק לפי שנת ההקמה בטבלת הייסוד; בספר יש לעיתים תאריכים חלופיים.', 'The general line is pulled toward Judea (18 of 47 points and three giants), so “above the line” mostly means larger than expected against the overall mix. Age follows the founding table; the book sometimes gives alternative dates.']),
  partialMatrix: X_(
    ['לכל אחד מ־37 מדדים (בסיס של 20 נפשות או בתי אב לפחות) חישבנו מתאם חלקי (ספירמן, על דירוגים) עם הוותק בשליטה על הגודל (ריבוע כחול), ועם הגודל בשליטה על הוותק (עיגול כתום). שמונה מדדים נשמטו: בסיס קטן או כמעט בלי שונות.', 'For each of 37 measures (a base of at least 20 persons or households) we computed a partial rank correlation with age controlling for size (blue square) and with size controlling for age (orange circle). Eight measures were dropped: small bases or almost no variation.'],
    ['הריבוע והעיגול באותה שורה. רחוק מהאפס: קשר. האזור האפור: חלש (פחות מ־0.3). השורות מקובצות לפי הגורם המסביר. לחיצה על שורה צובעת את גרף 1 לפי המדד.', 'The square and circle share a row. Far from zero: a relation. The grey zone: weak (below 0.3). Rows are grouped by the explaining factor. Clicking a row colours chart 1 by that measure.'],
    ['11 מדדים נקבעים בעיקר לפי ותק (פועלים, ילידי הארץ, יליד רוסיה, מי שישבו במקום או בארץ עד 5 שנים, בית אב גדול, פחות עברית), 9 בעיקר לפי גודל (תימנים, בעלי מלאכה, אלמנים, אשכנזים בכיוון הפוך), 3 לפי שניהם, ו־14 כמעט לא קשורים (חלק הילדים, יחס המינים, ז׳רגון, ספרדים). מסקנה: חלק גדול מההבדלים בין אזורים הוא הבדלי ותק וגודל של המושבות.', '11 measures follow mostly age (laborers, native-born, born in Russia, in the place or the country up to 5 years, large households, less Hebrew), 9 mostly size (Yemenites, artisans, widowed, Ashkenazim in the opposite direction), 3 both, and 14 are hardly related (share of children, sex ratio, Yiddish, Sephardim). Conclusion: much of the difference between regions is a difference in the age and size of the colonies.'],
    ['כל מדד נשען על 24 עד 47 מושבות (בסוגריים). מדדי הפרנסה על 32. זה קשר בין מושבות, לא בין אנשים, ותיאורי, לא סיבתי.', 'Each measure rests on 24 to 47 colonies (in brackets), occupations on 32. It is a relation between colonies, not between persons, and descriptive, not causal.']),
  twoAxes: X_(
    ['19 המדדים שיש להם נתונים כמעט לכל המושבות הומרו לדירוגים וסוכמו בניתוח רכיבים ראשיים: כיוונים שבהם המושבות נבדלות הכי הרבה. 44 מושבות בכל 19 המדדים.', 'The 19 measures available for almost all colonies were converted to ranks and summarised by a principal components analysis: the directions in which colonies differ most. 44 colonies have all 19 measures.'],
    ['ציר אופקי (27% מהשונות): צעירה וחדשה (שמאל) מול ותיקה ומבוססת (ימין). ציר אנכי (18%): הרכב אשכנזי (למטה) מול תימנים, ספרדים וערבית (למעלה). טבעת: ממוצע האזור.', 'Horizontal axis (27% of the variance): young and new (left) against old and settled (right). Vertical axis (18%): Ashkenazi mix (bottom) against Yemenites, Sephardim and Arabic (top). Ring: region mean.'],
    ['הציר הראשון קשור בעיקר לוותק (0.67) ובמידה פחותה לגודל; השני בעיקר לגודל (+0.50). שומרון הוותיק ביותר (הממוצע הגבוה בציר 1), הגליל התחתון הצעיר, יהודה גבוהה בציר 2, הגליל העליון אשכנזי. ציר 3 (לשון, 11%) לא יציב ואינו מפורש.', 'The first axis follows mostly age (0.67) and less size; the second mostly size (+0.50). Samaria is the oldest (highest mean on axis 1), Lower Galilee the youngest, Judea is high on axis 2, Upper Galilee Ashkenazi. Axis 3 (language, 11%) is unstable and not interpreted.'],
    ['הצירים תיאוריים, לא סיבתיים. אפשר להוציא את חמש הגדולות ולראות שהתמונה נשמרת. בתוך כל אזור יש קצוות (דגניה ותל עדש צעירות, שפיה ובת שלמה אשכנזיות מאוד).', 'The axes are descriptive, not causal. Removing the five largest colonies leaves the picture. Within each region there are extremes (Degania and Tel Adashim young, Shfeya and Bat Shlomo very Ashkenazi).']),
  stability: X_(
    ['שאלנו אם הקשרים החזקים הם של רוב המושבות או של מעטות: הוצאת חמש הגדולות (פתח תקווה, ראשון לציון, רחובות, זכרון יעקב, חדרה), הוצאת מושבה אחת בכל פעם, דגימה חוזרת, והשוואת הצירים בלי הגדולות. הכול מחושב מחדש בעת הטעינה.', 'We asked whether the strong relations belong to most colonies or to a few: removing the five largest, removing one colony at a time, resampling, and comparing the axes without the large ones. Everything is recomputed on loading.'],
    ['א: עשרת הקשרים החזקים, כל המושבות (אפור) מול בלי הגדולות (כחול), עם הטווח כשמוציאים כל מושבה. ב: דמיון הצירים והמתאמים. ג: רווחי בר־סמך של 95%.', 'A: the ten strong relations, all colonies (grey) against without the largest (blue), with the range when each colony is left out. B: similarity of the axes and correlations. C: 95% intervals.'],
    ['כל עשרת הקשרים נשארים מעל 0.3 באותו סימן, והווקטורים של המתאמים כמעט זהים (0.99 לוותק, 0.89 לגודל). ציר 1 ו־2 יציבים (דמיון 0.98 ו־0.91), ציר 3 לא (0.49). הקשר היחיד שנחלש משמעותית: תימנים וגודל (+0.48 ל־+0.34), כי הוא נשען בחלקו על הגדולות. הרווחים רחבים (בית אב: מ־0.04), ולכן אלה מגמות ולא מדידה מדויקת.', 'All ten relations stay above 0.3 with the same sign, and the vectors of correlations are almost identical (0.99 for age, 0.89 for size). Axes 1 and 2 are stable (0.98, 0.91), axis 3 is not (0.49). The one relation that weakens notably: Yemenites and size (+0.48 to +0.34), because it partly rests on the large colonies. The intervals are wide (households: from 0.04), so these are trends, not exact measurements.'],
    ['יציבות כשמוציאים מושבות אינה הוכחה לסיבתיות או לכך שהקשר יחזיק במושבות שלא נכללו בספר. 47 מושבות הן מדגם קטן.', 'Stability when leaving colonies out is not proof of causation or that the relation would hold for colonies not in the book. 47 colonies is a small sample.']),
  hebrewJump: X_(
    ['לכל מושבה שבה טבלת הלשון מציגה הורים ובנים בבסיס של 20 לפחות (30 מושבות) השווינו את שיעור העברית כלשון הדיבור בבית.', 'For every colony whose language table shows parents and sons on a base of at least 20 (30 colonies) we compared the share speaking Hebrew at home.'],
    ['מעל הקו המקווקו: הבנים מדברים עברית יותר מההורים. המרחק האנכי הוא הקפיצה בין הדורות. צבע: אזור. גודל: נפשות.', 'Above the dashed line: sons speak more Hebrew than parents. The vertical distance is the jump between generations. Colour: region. Size: persons.'],
    ['חציון ההורים 34%, הבנים 79%; בנים מעל ההורים ב־27 מ־30 מושבות. הקפיצה בגליל העליון (+63) ובגליל התחתון (+39) וביהודה (+38), בשומרון רק +12 (בשפיה ובעתלית 0% אצל הבנים, ערך שכדאי לבדוק בדפוס). הקפיצה גדולה ככל שההורים דוברי עברית פחות (−0.41), וחלשה לוותק (+0.29) ולגודל (+0.24). לשון קשורה לעדה (ערבית עם תימנים, ספרדית עם ספרדים, ז׳רגון עם אשכנזים), לא עברית.', 'Median parents 34%, sons 79%; sons above parents in 27 of 30 colonies. The jump is +63 in Upper Galilee, +39 in Lower Galilee, +38 in Judea and only +12 in Samaria (in Shfeya and Atlit 0% of sons, worth checking against the print). The jump is larger the less Hebrew the parents speak (−0.41), and weakly related to age (+0.29) and size (+0.24). Language follows community (Arabic with Yemenites, Spanish with Sephardim, Yiddish with Ashkenazim), Hebrew does not.'],
    ['30 מושבות בלבד. "בנים" הם ילדי בית האב כפי שהספר מגדיר. שפת הדיבור בבית, לא בבית הספר.', 'Only 30 colonies. “Sons” are the household head’s children as the book defines them. Language spoken at home, not at school.']),
  communityRegion: X_(
    ['מטבלאות ההצלבה המודפסות של הפרקים (עדה × ממד, מושבות לפי אזור), בצירופי עדה ואזור בבסיס של 30 לפחות: אותם אנשים מאותה עדה באזורים שונים. ארבעה מדדים לשלוש העדות הגדולות.', 'From the chapters’ printed cross-tabs (community × measure, colonies by region), for community and region pairs on a base of at least 30: the same people of the same community in different regions. Four measures for the three largest communities.'],
    ['בכל בלוק מדד אחד ובכל שורה אזור; לכל עדה עיגול והקו ביניהן הוא הפער. עיגול ריק: בסיס קטן (30 עד 99).', 'Each block is one measure and each row a region; every community has a dot and the line between them is the gap. Open circle: small base (30 to 99).'],
    ['פרנסה וילידות נקבעות בעיקר לפי העדה: תימנים פועלים בכל האזורים (63% עד 69%) וכמעט בלי אכרים, ספרדים 87% עד 95% ילידי הארץ בשלושה אזורים, אשכנזים 45% עד 67%. עברית נקבעת בעיקר לפי האזור: אשכנזים בשומרון 36% מול 75% בגליל, תימנים 18% מול 72%. גם בתוך עדה האזור משנה (אשכנזים פועלים 46% בגליל התחתון, אכרים 45% בגליל העליון).', 'Livelihood and nativity follow community: Yemenites are laborers in all regions (63% to 69%) with almost no farmers, Sephardim 87% to 95% native-born in three regions, Ashkenazim 45% to 67%. Hebrew follows region: Ashkenazim 36% in Samaria against 75% in Galilee, Yemenites 18% against 72%. Within a community the region also matters (Ashkenazim laborers 46% in Lower Galilee, farmers 45% in Upper Galilee).'],
    ['זו ההצלבה היחידה בספר שמאפשרת לדבר על אנשים ולא רק על מושבות. היא אינה מפרטת מושבות בתוך האזור, ואזור מורכב ממושבות בוותק שונה, ולכן ההבדל האזורי בעברית משקף גם את גיל המושבות.', 'This is the only cross-tab in the book that allows speaking about persons and not only colonies. It does not itemise colonies within a region, and a region mixes colonies of different ages, so the regional difference in Hebrew also reflects the age of the colonies.']),
  storyFit: X_(
    ['לכל מושבה חישבנו ארבע סטיות מהדפוס הצפוי, בסטיות תקן: גודל לפי ותק (גרף 1), בשלות לפי ותק (ציר 1), הרכב עדתי לפי גודל (ציר 2), וקפיצת העברית לפי נקודת המוצא (גרף 5). מתאימה: אף סטייה מעל 1. חריגה: סטייה מעל 2, או מעל 1.5 יחד עם עוד אחת מעל 1.', 'For each colony we computed four deviations from the expected pattern, in standard deviations: size for its age (chart 1), maturity for its age (axis 1), community mix for its size (axis 2), and the Hebrew jump for its starting point (chart 5). Fits: no deviation above 1. Exception: a deviation above 2, or above 1.5 together with another above 1.'],
    ['כחול: מעל הצפוי. אדום: מתחת. ריק: פחות מ־1. אפשר לבדוק מה קורה בלי חמש הגדולות. השם מוביל לתיק המקום.', 'Blue: above expected. Red: below. Empty: under 1. You can check what happens without the five largest. The name leads to the place record.'],
    ['13 מושבות מתאימות, 22 חריגות קלות ו־12 חריגות. החריגות מפוזרות, שלוש בכל אזור: שומרון (עתלית, שפיה, בת שלמה), גליל תחתון (כפר תבור, כנרת, פוריה), גליל עליון (משמר הירדן, מחניים, עין זיתים), יהודה (פתח תקווה, רחובות, מקווה ישראל). רובן קצוות גודל: קטנות מאוד או גדולות מאוד. אלה המושבות שבהן הסיפור הטבעי לא מספיק וצריך כלים היסטוריים אחרים.', '13 colonies fit, 22 are mild deviations and 12 exceptions. The exceptions are spread, three in each region: Samaria (Atlit, Shfeya, Bat Shlomo), Lower Galilee (Kfar Tavor, Kinneret, Poria), Upper Galilee (Mishmar HaYarden, Mahanayim, Ein Zeitim), Judea (Petah Tikva, Rehovot, Mikveh Israel). Most are size extremes: very small or very large. These are the colonies where the natural story is not enough and other historical tools are needed.'],
    ['הספים הם הצעה ראשונה שלנו להחלטה משותפת. הסיווג תיאורי ולא מסביר למה מושבה חורגת.', 'The thresholds are our first proposal for a joint decision. The classification is descriptive and does not explain why a colony deviates.']),
};
const explainHTML = (v) => {
  const e = v.explain; if (!e) return '';
  const li = (a) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const para = (x) => `<p>${esc(tr(...x))}</p>`;
  return `<details class="explain" open><summary>${tr('מה עשינו, מה רואים ומה המסקנות', 'What we did, what you see, and what it means')}</summary><dl><dt>${tr('מה עשינו', 'What we did')}</dt><dd>${para(e.did)}</dd><dt>${tr('מה רואים', 'What you see')}</dt><dd>${para(e.see)}</dd><dt>${tr('מסקנות', 'Conclusions')}</dt><dd>${para(e.concl)}</dd><dt>${tr('הסתייגויות', 'Caveats')}</dt><dd>${para(e.caveat)}</dd></dl></details>`;
};

export const PORTALS = [
  {
    id: 'place', icon: 'M3 20V9l5-3 5 3v11M13 20V4l8 4v12M6 12h4M6 16h4M16 11h2M16 15h2', he: 'מקום וגודל', en: 'Place & size',
    lede: ['היכן התרכזו האנשים שנמנו, כמה בתי אב היו בכל מקום, ומי חי בכל אזור. מכאן אפשר לעבור לכל קבוצה ולכל מקום.', 'Where the counted people lived, how many households each place had, and who lived in each area. From here you can move to any group or place.'],
    views: [
      V(W.mapRank, 'where', 'היכן התרכזו האנשים', 'Where people were concentrated', ['מפה של כל המקומות וגרף דירוג מקושר. לחצו על מקום כדי לסמן אותו בכל הגרפים.', 'A map of all places and a linked ranking. Click a place to mark it in every chart.'], [1, 2, 3], { metrics: ['persons', 'households', 'hhsize'], def: 'persons', sets: ['all', 'colonies', 'cities'] }),
      V(W.groupBars, 'groups', 'צפיפות לפי קבוצות', 'Concentration by group', ['כמה נפשות ובתי אב יש בכל סוג יישוב, קבוצת ספר, מרחב וגודל.', 'How many persons and households in each type of settlement, book group, area and size.'], [1, 2, 3], { metrics: ['persons', 'households', 'hhsize'], def: 'persons', groupers: GROUPS5, defGrouper: 'book' }),
      V(W.composition, 'who', 'מי חי בכל קבוצה', 'Who lived in each group', ['הרכב העדות בכל קבוצת יישובים: אשכנזים, ספרדים, תימנים ואחרים.', 'Community composition of each group of settlements: Ashkenazim, Sephardim, Yemenites and others.'], [6], { parts: ['ashk', 'seph', 'yem'], rest: ['אחרים', 'Others'], groupers: GROUPS5, defGrouper: 'book' }),
      V(W.scatterView, 'size-vs', 'גודל היישוב ומאפיינים', 'Settlement size and its traits', ['האם יישובים גדולים שונים מקטנים? כל נקודה היא יישוב.', 'Do larger settlements differ from smaller ones? Each dot is a settlement.'], [], { xs: ['persons', 'age', 'founded'], ys: ['hhsize', 'yem', 'farmers', 'hebrew', 'native', 'sexratio', 'child'], defX: 'persons', defY: 'hebrew', sets: ['colonies', 'all'] }),
    ],
  },
  {
    id: 'family', icon: 'M12 5a2.5 2.5 0 1 0 0 .01M6 20v-5a6 6 0 0 1 12 0v5M4 11a2 2 0 1 0 0 .01M20 11a2 2 0 1 0 0 .01', he: 'בית האב והמשפחה', en: 'Household & family',
    lede: ['מה היה גודלו של בית האב, באילו מקומות ובאילו עדות, ומה ניתן ללמוד על כך מן הספר ומה לא.', 'How large households were, in which places and communities, and what the book does and does not allow us to say.'],
    views: [
      V(W.mapRank, 'map', 'גודל בית האב על המפה', 'Household size on the map', ['נפשות לבית אב, ושיעור בתי האב הגדולים, האלמנים והנשים ראשות בתי אב.', 'Persons per household, and the shares of large households, widowed heads and female heads.'], [3], { metrics: ['hhsize', 'hhs6p', 'widowed', 'femheads'], def: 'hhsize', sets: ['colonies', 'all', 'cities'] }),
      V(W.groupBars, 'groups', 'עיר ומושבה, אזורים וגילאי מושבות', 'City and colony, areas and colony ages', ['נפשות לבית אב ומצב משפחתי לפי קבוצות.', 'Persons per household and marital status by group.'], [3, 8, 10], { metrics: ['hhsize', 'hhs12', 'hhs35', 'hhs6p', 'widowed', 'femheads'], def: 'hhsize', groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'type' }),
      V(W.composition, 'sizes', 'התפלגות גדלי בתי האב', 'Distribution of household sizes', ['חלקם של בתי אב של 1–2, 3–5 ו־6 נפשות ויותר בכל קבוצה.', 'The share of households of 1–2, 3–5 and 6+ persons in each group.'], [8], { parts: ['hhs12', 'hhs35', 'hhs6p'], colors: ['#9bb7a8', '#5a8f83', '#244d47'], groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'book' }),
      V(W.commHeat, 'community', 'גודל בית האב לפי עדה', 'Household size by community', ['אותה עדה בעיר ובמושבה, בצפון ובשומרון. נקרא מטבלאות ההצלבה המודפסות.', 'The same community in city and colony, north and Samaria. Read from the printed cross-tabs.'], [3, 8], { metrics: ['hhsize', 'femheads', 'child'], def: 'hhsize' }),
      V(W.scatterView, 'what-goes-with', 'מה הולך עם גודל בית האב?', 'What goes with household size?', ['האם יש קשר בין מקום הלידה, העדה, הגיל או העיסוק לבין גודל בית האב? בין מקומות בלבד.', 'Is there a relation between place of birth, community, age or occupation and household size? Between places only.'], [3], { xs: ['native', 'yem', 'hebrew', 'farmers', 'laborers', 'age', 'child', 'recent'], ys: ['hhsize', 'hhs6p', 'widowed'], defX: 'native', defY: 'hhsize', sets: ['colonies', 'all'] }),
    ],
  },
  {
    id: 'communities', icon: 'M7 8a3 3 0 1 0 0 .01M17 8a3 3 0 1 0 0 .01M2 20c0-3 2.5-5 5-5s5 2 5 5M12 20c0-3 2.5-5 5-5s5 2 5 5', he: 'עדות ותימנים', en: 'Communities & Yemenites', lens: true,
    lede: ['בחרו עדה, וראו היכן חיה, במה עסקה, איזו שפה דיברה ומה היה מבנה הגילים שלה. אותה עדה במקומות שונים.', 'Choose a community and see where it lived, what it did, which language it spoke and its age structure. The same community in different places.'],
    views: [
      V(W.mapRank, 'lens-map', 'היכן חיה העדה', 'Where the community lived', ['שיעור העדה הנבחרת בכל מקום.', 'The share of the chosen community in each place.'], [6], { metrics: COMM_IDS, def: 'yem', sets: ['all', 'colonies', 'cities'] }),
      V(W.commProfile, 'lens-profile', 'פרופיל העדה בכל מקום', 'The community’s profile in each place', ['פרנסות, שפה ומבנה גילים של העדה, באזורי המושבות ובערים.', 'Occupations, language and age structure of the community, in colony regions and cities.'], [6, 7], {}),
      V(W.commHeat, 'compare', 'עדות זו מול זו ומקום מול מקום', 'Community against community, place against place', ['כל עדה, וכל מקום או אזור: גודל בית אב, ילדים, מגדר, פרנסות, שפה ולידה.', 'Every community and every place or region: household size, children, gender, occupations, language and birth.'], [6], { metrics: ['hhsize', 'child', 'sexratio', 'femheads', 'farmers', 'laborers', 'merchants', 'hebrew', 'yiddish', 'native', 'recent'], def: 'child' }),
      V(W.mapRank, 'yemenites', 'התימנים: פרנסה, גיל וחלקם בפועלים', 'Yemenites: livelihood, age and share of the workers', ['חלק התימנים מבין הפועלים בכל מושבה, פרנסתם, גודל בית האב שלהם ושיעור הילדים. נקרא מפרקי התימנים והפועלים.', 'The Yemenite share of the workers in each colony, their livelihood, household size and share of children. Read from the Yemenite and workers chapters.'], [7], { metrics: ['yemworkers', 'yemlabor', 'yemfarmers', 'yemhh', 'yemchild', 'yem'], def: 'yemworkers', sets: ['colonies'] }),
      V(W.scatterView, 'yem-scatter', 'שיעור התימנים מול מאפיינים אחרים', 'Yemenite share against other traits', ['האם במושבות עם שיעור גבוה של תימנים היה שיעור גבוה של פועלים? בין מקומות בלבד.', 'Did colonies with a high Yemenite share also have a high share of workers? Between places only.'], [7], { xs: ['yem', 'yemworkers', 'age'], ys: ['workersshare', 'laborers', 'farmers', 'hebrew', 'child', 'hhsize'], defX: 'yem', defY: 'workersshare', sets: ['colonies'] }),
      V(RS.communityRegionView, 'by-region', 'עדה ופרנסה בכל אזור (הצלבות מודפסות)', 'Community and livelihood in each region (printed cross-tabs)', ['אותה עדה באזורים שונים, ופער בין העדות באותו אזור.', 'The same community in different regions, and the gap between communities in one region.'], [6, 7], { explain: EX.communityRegion }),
      V(W.composition, 'compose', 'הרכב העדות בקבוצות', 'Community composition by group', ['אשכנזים, ספרדים, תימנים ואחרים בכל קבוצה.', 'Ashkenazim, Sephardim, Yemenites and others in each group.'], [6], { parts: ['ashk', 'seph', 'yem'], rest: ['אחרים', 'Others'], groupers: GROUPS5, defGrouper: 'area' }),
    ],
  },
  {
    id: 'age', icon: 'M5 20V10M10 20V6M15 20v-8M20 20V4', he: 'גיל המושבה', en: 'Colony age',
    lede: ['כיצד גיל המושבה בעת הספירה קשור לכל דבר אחר: עבודה, עדות, לשון, ילדים. גיל המושבה = שנת הספירה פחות שנת ההקמה בטבלת הייסוד.', 'How a colony’s age at its census relates to everything else: work, communities, language, children. Age = census year minus the founding year of the founding table.'],
    views: [
      V(RS.ageSizeView, 'age-size', 'ותק מול גודל בכל אזור', 'Age against size in each region', ['כל מושבה כנקודה בצירים זהים, וקו הגודל הצפוי לוותק.', 'Each colony as a dot on identical axes, with the size expected for its age.'], [4], { explain: EX.ageSize }),
      V(W.mapRank, 'map', 'גיל המושבות על המפה', 'Colony ages on the map', ['גיל המושבה וכל מדד אחר על אותה מפה.', 'The colony age and any other measure on the same map.'], [4], { metrics: ['age', 'farmers', 'laborers', 'workersshare', 'yem', 'hebrew', 'native', 'hhsize'], def: 'age', sets: ['colonies'] }),
      V(W.profileGrid, 'profile', 'פרופיל לפי גיל, בקפיצות של 5 שנים', 'Profile by age, in 5-year steps', ['עשרה מדדים לפי גיל המושבה. מעבר עכבר על קבוצה מדגיש אותה בכל הגרפים.', 'Ten measures by colony age. Hovering a group highlights it in all charts.'], [4, 17], { metrics: ['farmers', 'laborers', 'merchants', 'workersshare', 'yem', 'hebrew', 'native', 'hhsize', 'child', 'recent'], grouper: 'age', groupers: ['age', 'book'] }),
      V(W.scatterView, 'scatter', 'גיל המושבה מול כל מדד', 'Colony age against any measure', ['כל נקודה היא מושבה. אפשר לבחור כל מדד.', 'Each dot is a colony. Any measure can be chosen.'], [4, 17], { xs: ['age'], ys: ['farmers', 'laborers', 'merchants', 'artisans', 'teachers', 'unemployed', 'workersshare', 'yem', 'ashk', 'seph', 'hebrew', 'yiddish', 'native', 'hhsize', 'child', 'sexratio', 'recent'], defX: 'age', defY: 'farmers', sets: ['colonies'] }),
      V(W.composition, 'work-by-age', 'סוג התעסוקה לפי גיל המושבה', 'Type of occupation by colony age', ['הרכב הפרנסות של ראשי בתי האב בכל קבוצת גיל.', 'The occupational mix of household heads in each age group.'], [17], { parts: OCC, rest: ['אחר', 'Other'], groupers: ['age'], defGrouper: 'age' }),
      V(RS.storyFitView, 'story-fit', 'אילו מושבות עונות על הדפוס ואילו חורגות', 'Which colonies fit the pattern and which are exceptions', ['ארבע סטיות מהדפוס הצפוי לכל מושבה, וסיווג.', 'Four deviations from the expected pattern for each colony, and a class.'], [4], { explain: EX.storyFit }),
      V(W.composition, 'communities-by-age', 'העדות לפי גיל המושבה', 'Communities by colony age', ['אשכנזים, ספרדים ותימנים בכל קבוצת גיל.', 'Ashkenazim, Sephardim and Yemenites in each age group.'], [6], { parts: ['ashk', 'seph', 'yem'], rest: ['אחרים', 'Others'], groupers: ['age'], defGrouper: 'age' }),
    ],
  },
  {
    id: 'time', icon: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', he: 'זמן והתפתחות', en: 'Time & development',
    lede: ['איך נראתה ההתיישבות לאורך שנים: מתי נוסדו המושבות, מתי נספרו, כמה זמן ישבו האנשים במקום ובארץ, ומה מראה הסדרה ההיסטורית של הספר.', 'How settlement looked over the years: when colonies were founded, when counted, how long people had lived in the place and the country, and what the book’s historical series shows.'],
    views: [
      V(W.foundingPlay, 'founding', 'הקמת המושבות לאורך השנים', 'Founding of the colonies over the years', ['הפעילו את הציר וראו כיצד המפה מתמלאת. גודל העיגול הוא מספר הנפשות בספירה.', 'Play the axis and watch the map fill. Circle size is the number of persons at the census.'], [4, 5], { set: 'colonies' }),
      V(W.groupBars, 'census', 'מתי נספרו המקומות', 'When the places were counted', ['נפשות ובתי אב לפי שנת הספירה: הספירה נערכה בזמנים שונים בין 1916 ל־1919.', 'Persons and households by census year: the count was made at different times between 1916 and 1919.'], [5], { metrics: ['persons', 'households'], def: 'persons', groupers: ['census'], defGrouper: 'census' }),
      V(W.groupBars, 'residence', 'ותק במקום ובארץ', 'Residence in the place and the country', ['שיעור מי שישבו במקום, או בארץ, עד חמש שנים.', 'The share who had lived in the place, or in the country, up to five years.'], [14, 15], { metrics: ['recent', 'recentcountry', 'native'], def: 'recent', groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'book' }),
      V(W.scatterView, 'seniority', 'ותק מול דברים נוספים', 'Seniority against other things', ['שיעור הוותיקים לעומת עיסוק, לשון, ילדים וגודל בית אב. בין מקומות בלבד.', 'The share of long-term residents against occupation, language, children and household size. Between places only.'], [14, 15], { xs: ['recent', 'recentcountry', 'age'], ys: ['farmers', 'laborers', 'hebrew', 'yiddish', 'native', 'child', 'hhsize', 'sexratio'], defX: 'recent', defY: 'hebrew', sets: ['colonies', 'all'] }),
      V(W.seriesView, 'series', 'הסדרה ההיסטורית של חיפה', 'The historical series of Haifa', ['מספר היהודים בחיפה בשנים שקדמו למפקד, כפי שהספר מדפיס.', 'The number of Jews in Haifa in the years before the census, as printed.'], [25], { place: 'PL049' }),
    ],
  },
  {
    id: 'gender', icon: 'M9 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 0v7M6 18h6M15 3h6v6M21 3l-6 6', he: 'מגדר', en: 'Gender',
    lede: ['יחס המינים, מבנה הגילים, נשים ראשות בתי אב, ילדים ועבודת בנים ובנות, בעיר ובמושבה, בעדות ובאזורים.', 'Sex ratio, age structure, women heading households, children, and sons’ and daughters’ work, in cities and colonies, communities and areas.'],
    views: [
      V(W.mapRank, 'map', 'מגדר על המפה', 'Gender on the map', ['זכרים לכל 100 נקבות, שיעור נשים, שיעור ילדים ושיעור ראשות בתי אב נשים.', 'Males per 100 females, the share of women, the share of children and the share of female heads.'], [9, 10], { metrics: ['sexratio', 'femshare', 'child', 'femheads', 'widowed'], def: 'sexratio', sets: ['all', 'colonies', 'cities'] }),
      V(W.groupBars, 'groups', 'לפי קבוצות', 'By group', ['המדדים המגדריים לפי סוג יישוב, אזור, גיל מושבה וגודל.', 'The gender measures by type of settlement, area, colony age and size.'], [9, 10], { metrics: ['sexratio', 'femshare', 'child', 'femheads', 'widowed'], def: 'sexratio', groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'type' }),
      V(W.pyramidView, 'pyramids', 'פירמידות גיל ומין', 'Age and sex pyramids', ['מבנה הגילים והמין בכל קבוצה, בקנה מידה משותף.', 'Age and sex structure of each group on a shared scale.'], [9], { groupers: ['type', 'book', 'area', 'age'], defGrouper: 'type' }),
      V(W.pyramidView, 'workers', 'מבנה הגילים בפרק הפועלים', 'Age structure in the workers chapter', ['הפועלים ובני משפחותיהם לפי מין וגיל.', 'Workers and their family members by sex and age.'], [20], { pop: 'workers', groupers: ['book', 'area', 'age'], defGrouper: 'book' }),
      V(W.commHeat, 'communities', 'מגדר לפי עדה', 'Gender by community', ['יחס המינים, ילדים ונשים ראשות בתי אב בכל עדה ובכל מקום.', 'Sex ratio, children and female heads in each community and place.'], [9, 10], { metrics: ['sexratio', 'child', 'femheads'], def: 'sexratio' }),
      V(W.topCats, 'children-work', 'עבודת הבנים והבנות', 'Work of sons and daughters', ['עיסוקי הבנים והבנות במושבות, זה לצד זה.', 'The occupations of sons and daughters in the colonies, side by side.'], [19], { mode: 'sex' }),
    ],
  },
  {
    id: 'language', icon: 'M4 6h9M8.5 4v2M5.5 6c.7 3 3 5.5 6 7M11.5 6c-.7 3-3 5.5-6.5 7M12 20l4-9 4 9M13.5 17h5', he: 'לשון', en: 'Language',
    lede: ['שפת הדיבור בבית: עברית, ז׳רגון (יידיש), ערבית וספרדית. בין הורים לבנים, בין עיר ומושבה, בין עדות ואזורים.', 'The language spoken at home: Hebrew, Yiddish (jargon), Arabic and Spanish. Between parents and sons, city and colony, communities and areas.'],
    views: [
      V(W.mapRank, 'map', 'שפת הדיבור על המפה', 'Spoken language on the map', ['שיעור כל שפה בכל מקום, וגם עברית אצל ההורים ואצל הבנים.', 'The share of each language in each place, and Hebrew among parents and among sons.'], [11], { metrics: ['hebrew', 'yiddish', 'arabic', 'ladino', 'hebrew_par', 'hebrew_son'], def: 'hebrew', sets: ['all', 'colonies', 'cities'] }),
      V(W.composition, 'mix', 'הרכב השפות בקבוצות', 'Language mix in groups', ['עברית, ז׳רגון, ערבית וספרדית בכל סוג יישוב, אזור, גיל וגודל.', 'Hebrew, Yiddish, Arabic and Spanish in each type of settlement, area, age and size.'], [11], { parts: ['hebrew', 'yiddish', 'arabic', 'ladino'], rest: ['אחר', 'Other'], groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'type' }),
      V(RS.hebrewJumpView, 'jump', 'הקפיצה בין הדורות מושבה אחר מושבה', 'The jump between generations, colony by colony', ['עברית אצל ההורים מול עברית אצל הבנים, בכל מושבה.', 'Hebrew among parents against Hebrew among sons, in each colony.'], [11], { explain: EX.hebrewJump }),
      V(W.groupBars, 'generations', 'הורים מול בנים', 'Parents against sons', ['עברית כשפת דיבור אצל ההורים ואצל הבנים, בכל קבוצה.', 'Hebrew as spoken language among parents and among sons, in each group.'], [11], { metrics: ['hebrew_par', 'hebrew_son', 'hebrew'], def: 'hebrew_son', groupers: ['type', 'book', 'area', 'age'], defGrouper: 'book' }),
      V(W.commHeat, 'communities', 'שפה לפי עדה', 'Language by community', ['עברית וז׳רגון בכל עדה ובכל מקום. נקרא מטבלאות ההצלבה המודפסות.', 'Hebrew and Yiddish in each community and place. Read from the printed cross-tabs.'], [11], { metrics: ['hebrew', 'yiddish'], def: 'hebrew' }),
      V(W.scatterView, 'birth', 'לשון ומקום לידה', 'Language and birthplace', ['האם במקומות עם יותר ילידי הארץ דיברו יותר עברית? בין מקומות, כי הספר אינו מצליב שפה ומקום לידה.', 'Did places with more native-born speak more Hebrew? Between places, since the book does not cross language with birthplace.'], [11, 12], { xs: ['native', 'age', 'recent', 'hhsize', 'ashk', 'yem'], ys: ['hebrew', 'yiddish', 'arabic', 'hebrew_son'], defX: 'native', defY: 'hebrew', sets: ['colonies', 'all'] }),
    ],
  },
  {
    id: 'migration', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', he: 'הגירה ומוצא', en: 'Migration & origin',
    lede: ['מאיפה הגיעו, מתי הגיעו ואיפה נולדו: מפת עולם עם ציר זמן, ומקומות לידה לפי אזור, עיר ומושבה ועדה.', 'Where they came from, when they arrived and where they were born: a world map with a time axis, and places of birth by area, city and colony, and community.'],
    views: [
      V(W.entryWorld, 'world', 'מפת עולם: מתי הגיעו ומאיפה', 'World map: when and from where', ['הפעילו את הציר וראו את גלי העלייה. בחרו קבוצה: מושבות, ערים, יהודה או חברון.', 'Play the axis and watch the waves of arrival. Choose a group: colonies, cities, Judea or Hebron.'], [13, 15], {}),
      V(W.mapRank, 'birth-map', 'מקום הלידה על המפה', 'Place of birth on the map', ['שיעור ילידי הארץ ושיעור הנולדים ברוסיה, ברומניה, בתימן ובטורקיה.', 'The share born in the country and born in Russia, Romania, Yemen and Turkey.'], [12], { metrics: ['native', 'native_par', 'native_son', 'born_ru', 'born_ro', 'born_ye', 'born_tr', 'recentcountry'], def: 'native', sets: ['all', 'colonies', 'cities'] }),
      V(W.composition, 'birth-mix', 'הרכב מקומות הלידה בקבוצות', 'Place-of-birth mix in groups', ['ילידי הארץ, רוסיה, רומניה, תימן וטורקיה בכל קבוצה.', 'Born in the country, Russia, Romania, Yemen and Turkey in each group.'], [12, 13], { parts: ['native', 'born_ru', 'born_ro', 'born_ye', 'born_tr'], rest: ['אחר', 'Other'], groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'book' }),
      V(W.groupBars, 'generations', 'הורים מול בנים', 'Parents against sons', ['ילידי הארץ בין ההורים ובין הבנים, וותק בארץ.', 'Native-born among parents and among sons, and time in the country.'], [12, 15], { metrics: ['native_par', 'native_son', 'recentcountry'], def: 'native_son', groupers: ['type', 'book', 'area', 'age'], defGrouper: 'book' }),
      V(W.commHeat, 'communities', 'מקום לידה לפי עדה', 'Place of birth by community', ['ילידי הארץ וותק במקום בכל עדה ובכל מקום.', 'Native-born and residence in the place for each community and place.'], [12], { metrics: ['native', 'recent'], def: 'native' }),
    ],
  },
  {
    id: 'work', icon: 'M4 20h16M6 20V9l6-4 6 4v11M10 20v-6h4v6', he: 'עבודה ופרנסה', en: 'Work & livelihood',
    lede: ['ממה התפרנסו ראשי בתי האב, מה עשו הבנים והבנות, והפועלים: לפי מקום, אזור, עדה וגיל המושבה.', 'How household heads earned a living, what sons and daughters did, and the workers: by place, area, community and colony age.'],
    views: [
      V(W.mapRank, 'map', 'פרנסה על המפה', 'Livelihood on the map', ['שיעור כל קבוצת פרנסה בכל מקום, וחלק הפועלים מכלל הנפשות.', 'The share of each occupational group in each place, and the workers’ share of all persons.'], [16], { metrics: [...OCC, 'workersshare', 'yemlabor', 'yemfarmers'], def: 'farmers', sets: ['all', 'colonies', 'cities'] }),
      V(W.composition, 'mix', 'הרכב הפרנסות בקבוצות', 'Occupational mix in groups', ['אכרים, פועלים, חנונים וסוחרים, אמנים, מורים ובלי עבודה בכל קבוצה.', 'Farmers, laborers, shopkeepers and traders, artisans, teachers and without work in each group.'], [16, 17], { parts: OCC, rest: ['אחר', 'Other'], groupers: ['type', 'book', 'area', 'age', 'size'], defGrouper: 'type' }),
      V(W.commHeat, 'communities', 'פרנסה לפי עדה', 'Livelihood by community', ['אכרים, פועלים וסוחרים בכל עדה ובכל מקום.', 'Farmers, laborers and traders in each community and place.'], [16], { metrics: ['farmers', 'laborers', 'merchants'], def: 'farmers' }),
      V(W.scatterView, 'scatter', 'פרנסה ומאפיינים אחרים', 'Livelihood and other traits', ['האם במושבות ותיקות יותר היו יותר אכרים? ומה עוד הולך עם פרנסה? בין מקומות.', 'Did older colonies have more farmers? What else goes with livelihood? Between places.'], [17], { xs: ['age', 'yem', 'hebrew', 'native', 'hhsize', 'persons', 'child'], ys: [...OCC, 'workersshare'], defX: 'age', defY: 'farmers', sets: ['colonies', 'all'] }),
      V(W.topCats, 'detail', 'המקצועות המפורטים', 'Detailed occupations', ['המקצועות הנפוצים ביותר כפי שהספר מפרט אותם.', 'The most frequent occupations as the book itemises them.'], [18], { mode: 'detail' }),
      V(W.topCats, 'children', 'עבודת הבנים והבנות', 'Work of sons and daughters', ['עיסוקי הבנים והבנות במושבות.', 'The occupations of sons and daughters in the colonies.'], [19], { mode: 'sex' }),
    ],
  },
  {
    id: 'jerusalem', icon: 'M4 20V10l4-3 4 3v10M12 20V8l4-3 4 3v12M7 14h2M15 12h2', he: 'ירושלים ושכונותיה', en: 'Jerusalem & its neighborhoods',
    lede: ['74 שכונות ירושלים (ו־13 שכונות יפו): גודל, הקמה, עדות, כוללים ונתינות, על מפה, לפי ציר זמן ובהשוואה. מקורות הספר ב־1916.', '74 Jerusalem neighborhoods (and 13 in Jaffa): size, founding, communities, kollelim and citizenship, on a map, along a time axis and compared. The book’s data are from 1916.'],
    views: [
      V(W.mapRank, 'map', 'שכונות על המפה', 'Neighborhoods on the map', ['כל שכונה שיש לה מיקום מופיעה על המפה. שכונות שאין להן קואורדינטה מופיעות בדירוג בלבד.', 'Every neighborhood with a position appears on the map. Neighborhoods without coordinates appear in the ranking only.'], [21, 23, 24], { metrics: HOOD_METRICS, def: 'persons', sets: ['hoods:PL058', 'hoods:PL059'] }),
      V(W.foundingPlay, 'founding', 'הקמת השכונות לאורך השנים', 'Founding of the neighborhoods over the years', ['הפעילו את הציר וראו את ירושלים מתרחבת מחוץ לחומות.', 'Play the axis and watch Jerusalem grow beyond the walls.'], [22], { set: 'hoods:PL058' }),
      V(W.groupBars, 'era', 'לפי תקופת ההקמה', 'By founding period', ['גודל, כוללים, נתינות וילדים לפי תקופת ההקמה של השכונה.', 'Size, kollelim, citizenship and children by the founding period of the neighborhood.'], [22, 23, 24], { set: 'hoods:PL058', metrics: ['hhsize', 'child', 'sexratio', 'kol_sep', 'kol_rus', 'kol_chabad', 'cit_ott', 'cit_aus'], def: 'kol_sep', groupers: ['era'], defGrouper: 'era' }),
      V(W.composition, 'communities', 'הרכב העדות לפי תקופת הקמה', 'Community mix by founding period', ['אשכנזים, ספרדים ותימנים בשכונות לפי תקופה.', 'Ashkenazim, Sephardim and Yemenites in neighborhoods by period.'], [22], { set: 'hoods:PL058', parts: ['ashk', 'seph', 'yem'], rest: ['אחרים', 'Others'], groupers: ['era'], defGrouper: 'era' }),
      V(W.scatterView, 'scatter', 'שכונות: הקמה מול מאפיינים', 'Neighborhoods: founding against traits', ['האם שכונות חדשות היו שונות מישנות? כל נקודה היא שכונה.', 'Were newer neighborhoods different from older ones? Each dot is a neighborhood.'], [22, 23, 24], { xs: ['founded', 'persons', 'hhsize'], ys: ['seph', 'ashk', 'kol_sep', 'kol_rus', 'cit_ott', 'child', 'sexratio', 'hhsize'], defX: 'founded', defY: 'seph', sets: ['hoods:PL058', 'hoods:PL059'] }),
    ],
  },
  {
    id: 'research', hidden: true, lab: true, icon: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7', he: 'מחקר: ותק, גודל והשוואת אזורים', en: 'Research: age, size and comparing regions',
    lede: ['כל הניתוח של ותק וגודל המושבות במקום אחד, בגרפים חיים: ותק מול גודל, מתאמי כל המדדים, שני צירים מסכמים, בדיקות יציבות, קפיצת העברית בין הדורות, עדה ופרנסה באזור, ואילו מושבות עונות על הדפוס ואילו חורגות. ליד כל גרף: מה עשינו, מה רואים והמסקנות.', 'All the analysis of colony age and size in one place, as live charts: age against size, correlations of all measures, two summarising axes, stability checks, the Hebrew jump between generations, community and livelihood by region, and which colonies fit the pattern and which are exceptions. Beside each chart: what we did, what you see and the conclusions.'],
    views: [
      V(RS.ageSizeView, 'age-size', 'ותק מול גודל, בכל אזור', 'Age against size, in each region', ['מושבה אחת בכל נקודה, בצירים זהים. מעל הקו: גדולה מהצפוי לוותקה.', 'One colony per dot, on identical axes. Above the line: larger than expected for its age.'], [4], { explain: EX.ageSize }),
      V(RS.partialMatrixView, 'matrix', 'אילו מדדים קשורים לוותק ואילו לגודל', 'Which measures follow age and which follow size', ['שלושים ושבעה מדדים, מתאם חלקי עם ותק ועם גודל.', 'Thirty-seven measures, partial correlation with age and with size.'], [4, 17], { explain: EX.partialMatrix }),
      V(RS.twoAxesView, 'axes', 'שני צירים מסכמים', 'Two summarising axes', ['בשלות ההתיישבות והרכב עדתי.', 'Maturity of the settlement and community mix.'], [6], { explain: EX.twoAxes }),
      V(RS.stabilityView, 'stability', 'מבחני יציבות', 'Stability checks', ['האם התוצאות מחזיקות כשמוציאים מושבות.', 'Do the results hold when colonies are removed.'], [], { explain: EX.stability }),
      V(RS.hebrewJumpView, 'jump', 'עברית בין הדורות', 'Hebrew between generations', ['הורים מול בנים בכל מושבה.', 'Parents against sons in each colony.'], [11], { explain: EX.hebrewJump }),
      V(RS.communityRegionView, 'community', 'עדה ופרנסה בכל אזור', 'Community and livelihood in each region', ['מההצלבות המודפסות של הפרקים.', 'From the chapters’ printed cross-tabs.'], [6, 7, 16], { explain: EX.communityRegion }),
      V(RS.storyFitView, 'story-fit', 'אילו מושבות עונות על הדפוס ואילו חורגות', 'Which colonies fit the pattern and which are exceptions', ['ארבע סטיות מהדפוס הצפוי לכל מושבה, וסיווג.', 'Four deviations from the expected pattern for each colony, and a class.'], [4], { explain: EX.storyFit }),
    ],
  },
];
PORTALS.push(...DIFF_PORTALS, ...DRAFT_PORTALS);
export const visiblePortals = () => PORTALS.filter((p) => !p.hidden && (!p.wing || p.wing === WING));
export const portalById = (id) => PORTALS.find((p) => p.id === id);
export const allViews = () => PORTALS.flatMap((p) => p.views.map((v) => ({ portal: p, view: v })));
/** where each of the 25 earlier questions is answered: Map(q -> [{portal, view}]) */
export function coverage() {
  const m = new Map(QLIST.map((q) => [q.id, []]));
  allViews().forEach(({ portal, view }) => (view.qs || []).forEach((q) => m.get(q)?.push({ portal, view })));
  return m;
}
const CHAPTER_OF = (n) => (n <= 5 ? 'settlement' : n <= 10 ? 'society' : n <= 15 ? 'migration' : n <= 20 ? 'work' : 'cities');
const icon = (d) => `<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ptitle = (p) => tr(p.he, p.en);

// ------------------------------------------------------------------ page
let ctrls = [], observers = [], links = null;
export function cleanup() {
  ctrls.forEach((c) => { try { c?.dispose?.(); } catch (e) { /* ignore */ } });
  observers.forEach((o) => o.disconnect?.());
  ctrls = []; observers = []; links = null;
}
export async function render(el, arg, params = {}) {
  cleanup();
  if (!arg || !portalById(arg)) return renderIndex(el);
  const portal = portalById(arg);
  const lensId = A.COMMUNITIES.some((c) => c.id === params.lens) ? params.lens : 'yem';
  const sel = new Set(STATE.selection.filter(id=>DB.byId[id]).map(id=>'p:'+id)), colors = colorBook(); colors.sync(sel);
  const subs = new Set(), shared = { excl: false, color: '' };
  const ctx = {
    sel, params, shared,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    setShared: (patch) => { Object.assign(shared, patch); subs.forEach((fn) => { try { fn(patch); } catch (err) { console.error(err); } }); },
    lens: () => lensId,
    lensMetric: (cfg) => (portal.lens && cfg.id === 'lens-map' ? (['ashk', 'seph', 'yem'].includes(lensId) ? lensId : 'c_' + lensId) : null),
    hoverFrom: (k) => hover(k), toggle: (k) => links?.toggle(k), relink: () => links?.refresh(),
  };
  const lensBar = portal.lens ? `<div class="lensbar"><span>${tr('עדה', 'Community')}:</span><div class="chips" role="radiogroup">${A.COMMUNITIES.map((c) => `<a role="radio" aria-checked="${c.id === lensId}" href="#/portals/${portal.id}?lens=${c.id}" style="--c:${c.color}">${esc(tr(c.he, c.en))}</a>`).join('')}</div></div>` : '';
  const qchips = [...new Set(portal.views.flatMap((v) => v.qs || []))].sort((a, b) => a - b);
  el.innerHTML = `<article class="portal" data-portal="${portal.id}">
    <header class="portal-head">${portal.lab ? '' : `<a class="crumb" href="#/portals">← ${tr('כל השערים', 'All portals')}</a>`}<div class="ph-title">${icon(portal.icon)}<h2>${esc(ptitle(portal))}</h2></div><p class="lede">${esc(tr(...portal.lede))}</p>
      ${qchips.length ? `<p class="qchips small">${tr('מענה לשאלות מן הגרסה הקודמת', 'Answers questions of the earlier version')}: ${qchips.map((q) => `<a href="#/atlas/${CHAPTER_OF(q)}?q=${q}" title="${esc(tr(QLIST[q - 1].h, QLIST[q - 1].e))}">${q}</a>`).join(' · ')}</p>` : ''}${lensBar}
      <nav class="pnav" aria-label="${esc(tr('תוכן השער', 'In this portal'))}">${portal.views.map((v, i) => `<button type="button" data-target="pv-${v.id}"><b>${i + 1}</b> ${esc(tr(v.he, v.en))}</button>`).join('')}</nav></header>
    <div class="selbar" hidden></div>
    ${portal.views.map((v, i) => `<section class="pv" id="pv-${v.id}" data-view="${v.id}"><header><span class="pv-n">${i + 1}</span><div><h3>${esc(tr(v.he, v.en))}</h3><p class="ask">${esc(tr(...v.ask))}</p></div></header><div class="pv-body"><p class="loading">${tr('טוען…', 'Loading…')}</p></div>${explainHTML(v)}</section>`).join('')}
    <footer class="portal-foot small">${tr('כל המספרים מחושבים מהתאים המודפסים של הספר. אפשר לראות את הטבלאות בתיק המקום או במעבדה. הקשרים בין מקומות הם תיאור, לא סיבתיות.', 'All numbers are computed from the printed cells of the book. The tables can be seen in the place record or in the lab. Relations between places are descriptive, not causal.')}</footer></article>`;
  const root = el.querySelector('.portal');
  let last = null;
  const hover = (k) => { if (last) { links?.mark(last, false); ctrls.forEach((c) => c?.hover?.(last, false)); } last = k; if (k) { links?.mark(k, true); ctrls.forEach((c) => c?.hover?.(k, true)); } };
  if (root.addEventListener) {
    root.addEventListener('click', (e) => { const b = e.target.closest?.('.pnav button'); if (b) root.querySelector('#' + b.dataset.target)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); });
    links = typeof CSS !== 'undefined' ? C.bindLinks(root, { sel, colorOf: (k) => colors.of(k), selectable: (k) => k.startsWith('p:'), onHover: (k) => { if (k !== last) { if (last) ctrls.forEach((c) => c?.hover?.(last, false)); last = k; if (k) ctrls.forEach((c) => c?.hover?.(k, true)); } }, onSelect: (s) => { STATE.selection=[...s].map(k=>k.slice(2)); colors.sync(s); ctrls.forEach((c) => c?.setSelected?.(colors.map())); links?.refresh(); drawSel(root, s, colors); } }) : null;
  }
  const mountView = async (v) => {
    const sec = root.querySelector(`#pv-${v.id}`), body = sec?.querySelector('.pv-body');
    if (!body) return;
    try { body.innerHTML = ''; const c = await v.mount(body, ctx); ctrls.push(c); c?.setSelected?.(colors.map()); links?.refresh(); }
    catch (err) { console.error(err); body.innerHTML = `<p class="load-error" role="alert">${esc(tr('שגיאה בטעינת התצוגה', 'Could not draw this view'))}: ${esc(err.message)}</p>`; }
  };
  if(sel.size) drawSel(root,sel,colors);
  const lazy = typeof IntersectionObserver !== 'undefined';
  if (lazy) {
    await mountView(portal.views[0]);
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (!en.isIntersecting) return; io.unobserve(en.target); const v = portal.views.find((x) => x.id === en.target.dataset.view); if (v) mountView(v); }), { rootMargin: '500px 0px' });
    observers.push(io);
    portal.views.slice(1).forEach((v) => { const s = root.querySelector(`#pv-${v.id}`); if (s) io.observe(s); });
    const spy = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) root.querySelectorAll('.pnav button').forEach((b) => b.setAttribute('aria-current', b.dataset.target === en.target.id ? 'true' : 'false')); }), { rootMargin: '-35% 0px -55% 0px' });
    observers.push(spy);
    portal.views.forEach((v) => { const s = root.querySelector(`#pv-${v.id}`); if (s) spy.observe(s); });
  } else for (const v of portal.views) await mountView(v);
}

let folded = false;
async function drawSel(root, sel, colors) {
  const bar = root.querySelector('.selbar');
  const ids = [...sel].filter((k) => k.startsWith('p:')).map((k) => k.slice(2));
  if (!ids.length) { bar.hidden = true; bar.innerHTML = ''; return; }
  bar.hidden = false;
  const places = ids.map((id) => DB.byId[id]).filter(Boolean);
  const hoods = places.every((p) => p.t === 'neighborhood');
  const nm = (p) => tr(p.n, DB.i18n['place:' + p.id]?.[1] || p.n);
  bar.innerHTML = `<div class="sb-head"><b>${places.length} ${tr('מקומות מסומנים', 'places selected')}</b>${places.map((p) => `<span class="chip pc" style="--sc:${colors.of('p:' + p.id) || '#999'}"><i></i>${esc(nm(p))}</span>`).join('')}<a class="btn small" href="#/query?${hoods ? 'level=hoods&' : ''}ids=${ids.join('|')}">${tr('ניתוח במעבדה', 'Analyse in the lab')}</a><button type="button" class="btn small sb-fold" aria-expanded="${!folded}">${folded ? tr('הצגת ההשוואה', 'Show comparison') : tr('הסתרת ההשוואה', 'Hide comparison')}</button><button type="button" class="btn small sb-clear">${tr('ניקוי', 'Clear')}</button></div><div class="cmp-host"${folded ? ' hidden' : ''}></div>`;
  bar.querySelector('.sb-fold')?.addEventListener('click', () => { folded = !folded; drawSel(root, sel, colors); });
  bar.querySelector('.sb-clear')?.addEventListener('click', () => { sel.clear(); STATE.selection=[]; colors.sync(sel); links?.refresh(); ctrls.forEach((c) => c?.setSelected?.(colors.map())); drawSel(root, sel, colors); });
  await renderCompare(bar.querySelector('.cmp-host'), places, (k) => colors.of(k));
  links?.refresh();
}

function renderIndex(el) {
  const cov = coverage();
  el.innerHTML = `<section class="portals-home"><header class="ph-hero"><p class="eyebrow">${tr('שערים לנושאים', 'GATEWAYS INTO THE CENSUS')}</p><h2>${tr('בחרו שער ובדקו נושא מכל הכיוונים', 'Choose a gateway and look at a theme from every side')}</h2>
    <p class="lede">${tr('כל שער מאגד מפה, גרפים, השוואות וציר זמן סביב נושא אחד. הכול מקושר: העבירו עכבר על מקום או קבוצה וראו אותם בכל התצוגות, לחצו כדי לסמן ולהשוות, והפעילו צירי זמן. כל מספר מחושב מהתאים המודפסים של הספר.', 'Each gateway gathers a map, charts, comparisons and a time axis around one theme. Everything is linked: hover a place or group to see it in every view, click to mark and compare, and play the time axes. Every number is computed from the book’s printed cells.')}</p></header>
    <div class="portal-cards">${visiblePortals().map((p, i) => `<a class="pcard" href="#/portals/${p.id}" style="--i:${i}">${icon(p.icon)}<div><h3>${esc(ptitle(p))}</h3><p>${esc(tr(...p.lede))}</p><ul>${p.views.map((v) => `<li>${esc(tr(v.he, v.en))}</li>`).join('')}</ul></div><b class="pc-go" aria-hidden="true">${getLang() === 'he' ? '←' : '→'}</b></a>`).join('')}</div>
    <details class="coverage"><summary>${tr('איפה נענתה כל אחת מ־25 השאלות הקודמות', 'Where each of the 25 earlier questions is answered')}</summary><table class="data"><tbody>${QLIST.map((q) => `<tr><th>${q.id}</th><td>${esc(tr(q.h, q.e))}</td><td>${(cov.get(q.id) || []).map(({ portal, view }) => `<a href="${portal.lab ? '#/research' : '#/portals/' + portal.id}">${esc(ptitle(portal))} · ${esc(tr(view.he, view.en))}</a>`).join('<br>')}</td></tr>`).join('')}</tbody></table><p class="small"><a href="#/atlas">${tr('לדפי 25 השאלות המקוריים', 'The original 25 question pages')}</a></p></details></section>`;
}
