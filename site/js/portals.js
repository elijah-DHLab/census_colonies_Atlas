// Portals (v3.3): each portal is a gateway into one theme. All views of a portal look at the theme from the same
// point of view, share one selection (click a place anywhere), and are linked (hover a place or group anywhere).
import { DB } from './data.js?v=3.4';
import { getLang } from './i18n.js?v=3.4';
import { esc, fmt } from './ui.js?v=3.4';
import * as A from './analytics.js?v=3.4';
import * as C from './charts.js?v=3.4';
import * as W from './views.js?v=3.4';
import { QLIST } from './qlist.js?v=3.4';
import { colorBook, renderCompare } from './compare.js?v=3.4';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const GROUPS5 = ['type', 'book', 'area', 'size'];
const ALL_METRICS = Object.keys(A.METRICS).filter((id) => !A.METRICS[id].hoodOnly);
const COMM_IDS = ['ashk', 'seph', 'yem', 'c_pers', 'c_mag', 'c_kurd', 'c_ger', 'c_urf', 'c_geo'];
const V = (factory, id, he, en, ask, qs, cfg) => factory({ id, he, en, ask, qs, ...cfg });
const OCC = ['farmers', 'laborers', 'merchants', 'artisans', 'teachers', 'unemployed'];
const HOOD_METRICS = ['persons', 'households', 'hhsize', 'child', 'sexratio', 'ashk', 'seph', 'yem', 'kol_sep', 'kol_mag', 'kol_rus', 'kol_chabad', 'cit_ott', 'cit_aus', 'founded'];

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
      V(W.composition, 'compose', 'הרכב העדות בקבוצות', 'Community composition by group', ['אשכנזים, ספרדים, תימנים ואחרים בכל קבוצה.', 'Ashkenazim, Sephardim, Yemenites and others in each group.'], [6], { parts: ['ashk', 'seph', 'yem'], rest: ['אחרים', 'Others'], groupers: GROUPS5, defGrouper: 'area' }),
    ],
  },
  {
    id: 'age', icon: 'M5 20V10M10 20V6M15 20v-8M20 20V4', he: 'גיל המושבה', en: 'Colony age',
    lede: ['כיצד גיל המושבה בעת הספירה קשור לכל דבר אחר: עבודה, עדות, לשון, ילדים. גיל המושבה = שנת הספירה פחות שנת ההקמה בטבלת הייסוד.', 'How a colony’s age at its census relates to everything else: work, communities, language, children. Age = census year minus the founding year of the founding table.'],
    views: [
      V(W.mapRank, 'map', 'גיל המושבות על המפה', 'Colony ages on the map', ['גיל המושבה וכל מדד אחר על אותה מפה.', 'The colony age and any other measure on the same map.'], [4], { metrics: ['age', 'farmers', 'laborers', 'workersshare', 'yem', 'hebrew', 'native', 'hhsize'], def: 'age', sets: ['colonies'] }),
      V(W.profileGrid, 'profile', 'פרופיל לפי גיל, בקפיצות של 5 שנים', 'Profile by age, in 5-year steps', ['עשרה מדדים לפי גיל המושבה. מעבר עכבר על קבוצה מדגיש אותה בכל הגרפים.', 'Ten measures by colony age. Hovering a group highlights it in all charts.'], [4, 17], { metrics: ['farmers', 'laborers', 'merchants', 'workersshare', 'yem', 'hebrew', 'native', 'hhsize', 'child', 'recent'], grouper: 'age', groupers: ['age', 'book'] }),
      V(W.scatterView, 'scatter', 'גיל המושבה מול כל מדד', 'Colony age against any measure', ['כל נקודה היא מושבה. אפשר לבחור כל מדד.', 'Each dot is a colony. Any measure can be chosen.'], [4, 17], { xs: ['age'], ys: ['farmers', 'laborers', 'merchants', 'artisans', 'teachers', 'unemployed', 'workersshare', 'yem', 'ashk', 'seph', 'hebrew', 'yiddish', 'native', 'hhsize', 'child', 'sexratio', 'recent'], defX: 'age', defY: 'farmers', sets: ['colonies'] }),
      V(W.composition, 'work-by-age', 'סוג התעסוקה לפי גיל המושבה', 'Type of occupation by colony age', ['הרכב הפרנסות של ראשי בתי האב בכל קבוצת גיל.', 'The occupational mix of household heads in each age group.'], [17], { parts: OCC, rest: ['אחר', 'Other'], groupers: ['age'], defGrouper: 'age' }),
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
];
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
  const sel = new Set(), colors = colorBook();
  const ctx = {
    sel, params,
    lens: () => lensId,
    lensMetric: (cfg) => (portal.lens && cfg.id === 'lens-map' ? (['ashk', 'seph', 'yem'].includes(lensId) ? lensId : 'c_' + lensId) : null),
    hoverFrom: (k) => hover(k), toggle: (k) => links?.toggle(k), relink: () => links?.refresh(),
  };
  const lensBar = portal.lens ? `<div class="lensbar"><span>${tr('עדה', 'Community')}:</span><div class="chips" role="radiogroup">${A.COMMUNITIES.map((c) => `<a role="radio" aria-checked="${c.id === lensId}" href="#/portals/${portal.id}?lens=${c.id}" style="--c:${c.color}">${esc(tr(c.he, c.en))}</a>`).join('')}</div></div>` : '';
  const qchips = [...new Set(portal.views.flatMap((v) => v.qs || []))].sort((a, b) => a - b);
  el.innerHTML = `<article class="portal" data-portal="${portal.id}">
    <header class="portal-head"><a class="crumb" href="#/portals">← ${tr('כל השערים', 'All portals')}</a><div class="ph-title">${icon(portal.icon)}<h2>${esc(ptitle(portal))}</h2></div><p class="lede">${esc(tr(...portal.lede))}</p>
      ${qchips.length ? `<p class="qchips small">${tr('מענה לשאלות מן הגרסה הקודמת', 'Answers questions of the earlier version')}: ${qchips.map((q) => `<a href="#/atlas/${CHAPTER_OF(q)}?q=${q}" title="${esc(tr(QLIST[q - 1].h, QLIST[q - 1].e))}">${q}</a>`).join(' · ')}</p>` : ''}${lensBar}
      <nav class="pnav" aria-label="${esc(tr('תוכן השער', 'In this portal'))}">${portal.views.map((v, i) => `<button type="button" data-target="pv-${v.id}"><b>${i + 1}</b> ${esc(tr(v.he, v.en))}</button>`).join('')}</nav></header>
    <div class="selbar" hidden></div>
    ${portal.views.map((v, i) => `<section class="pv" id="pv-${v.id}" data-view="${v.id}"><header><span class="pv-n">${i + 1}</span><div><h3>${esc(tr(v.he, v.en))}</h3><p class="ask">${esc(tr(...v.ask))}</p></div></header><div class="pv-body"><p class="loading">${tr('טוען…', 'Loading…')}</p></div></section>`).join('')}
    <footer class="portal-foot small">${tr('כל המספרים מחושבים מהתאים המודפסים של הספר. אפשר לראות את הטבלאות בתיק המקום או במעבדה. הקשרים בין מקומות הם תיאור, לא סיבתיות.', 'All numbers are computed from the printed cells of the book. The tables can be seen in the place record or in the lab. Relations between places are descriptive, not causal.')}</footer></article>`;
  const root = el.querySelector('.portal');
  let last = null;
  const hover = (k) => { if (last) { links?.mark(last, false); ctrls.forEach((c) => c?.hover?.(last, false)); } last = k; if (k) { links?.mark(k, true); ctrls.forEach((c) => c?.hover?.(k, true)); } };
  if (root.addEventListener) {
    root.addEventListener('click', (e) => { const b = e.target.closest?.('.pnav button'); if (b) document.getElementById(b.dataset.target)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); });
    links = typeof CSS !== 'undefined' ? C.bindLinks(root, { sel, colorOf: (k) => colors.of(k), selectable: (k) => k.startsWith('p:'), onHover: (k) => { if (k !== last) { if (last) ctrls.forEach((c) => c?.hover?.(last, false)); last = k; if (k) ctrls.forEach((c) => c?.hover?.(k, true)); } }, onSelect: (s) => { colors.sync(s); ctrls.forEach((c) => c?.setSelected?.(colors.map())); links?.refresh(); drawSel(root, s, colors); } }) : null;
  }
  const mountView = async (v) => {
    const sec = root.querySelector(`#pv-${v.id}`), body = sec?.querySelector('.pv-body');
    if (!body) return;
    try { body.innerHTML = ''; const c = await v.mount(body, ctx); ctrls.push(c); c?.setSelected?.(colors.map()); links?.refresh(); }
    catch (err) { console.error(err); body.innerHTML = `<p class="load-error" role="alert">${esc(tr('שגיאה בטעינת התצוגה', 'Could not draw this view'))}: ${esc(err.message)}</p>`; }
  };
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
  bar.querySelector('.sb-clear')?.addEventListener('click', () => { sel.clear(); colors.sync(sel); links?.refresh(); ctrls.forEach((c) => c?.setSelected?.(colors.map())); drawSel(root, sel, colors); });
  await renderCompare(bar.querySelector('.cmp-host'), places, (k) => colors.of(k));
  links?.refresh();
}

function renderIndex(el) {
  const cov = coverage();
  el.innerHTML = `<section class="portals-home"><header class="ph-hero"><p class="eyebrow">${tr('שערים לנושאים', 'GATEWAYS INTO THE CENSUS')}</p><h2>${tr('בחרו שער ובדקו נושא מכל הכיוונים', 'Choose a gateway and look at a theme from every side')}</h2>
    <p class="lede">${tr('כל שער מאגד מפה, גרפים, השוואות וציר זמן סביב נושא אחד. הכול מקושר: העבירו עכבר על מקום או קבוצה וראו אותם בכל התצוגות, לחצו כדי לסמן ולהשוות, והפעילו צירי זמן. כל מספר מחושב מהתאים המודפסים של הספר.', 'Each gateway gathers a map, charts, comparisons and a time axis around one theme. Everything is linked: hover a place or group to see it in every view, click to mark and compare, and play the time axes. Every number is computed from the book’s printed cells.')}</p></header>
    <div class="portal-cards">${PORTALS.map((p, i) => `<a class="pcard" href="#/portals/${p.id}" style="--i:${i}">${icon(p.icon)}<div><h3>${esc(ptitle(p))}</h3><p>${esc(tr(...p.lede))}</p><ul>${p.views.map((v) => `<li>${esc(tr(v.he, v.en))}</li>`).join('')}</ul></div><b class="pc-go" aria-hidden="true">${getLang() === 'he' ? '←' : '→'}</b></a>`).join('')}</div>
    <details class="coverage"><summary>${tr('איפה נענתה כל אחת מ־25 השאלות הקודמות', 'Where each of the 25 earlier questions is answered')}</summary><table class="data"><tbody>${QLIST.map((q) => `<tr><th>${q.id}</th><td>${esc(tr(q.h, q.e))}</td><td>${(cov.get(q.id) || []).map(({ portal, view }) => `<a href="#/portals/${portal.id}">${esc(ptitle(portal))} · ${esc(tr(view.he, view.en))}</a>`).join('<br>')}</td></tr>`).join('')}</tbody></table><p class="small"><a href="#/atlas">${tr('לדפי 25 השאלות המקוריים', 'The original 25 question pages')}</a></p></details></section>`;
}
