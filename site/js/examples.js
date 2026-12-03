// The 15 example questions. Each opens the matching screen with the query set, and shows dimensions,
// scope and caveats. The same questions run as automated tests (tests/test_questions.py).
import { DB } from './data.js?v=4.5';
import { T, getLang, termHTML, placeKey } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';

const enc = encodeURIComponent;
export const QUESTIONS = [
  { n: 1, he: 'מה חלקם של האכרים בקרב ראשי בתי-האב בכל מושבה, ואיך זה קשור לגיל המושבה בעת הספירה?', en: 'What share of household heads were farmers in each colony, and how does it relate to the colony\'s age at the census?',
    dims: ['פרנסות × גיל מושבה', 'Occupations × colony age'], screen: 'timeline', cav: ['נדרשות שנת הקמה ומועד ספירה; מושבות בלעדיהן ברשימה נפרדת', 'Needs a founding year and a census date; colonies without them are listed separately'],
    links: ['#/timeline?ax=age&y=farmers'] },
  { n: 2, he: 'מהן המושבות הצעירות ביותר בעת הספירה, וכמה נפשות יש בבית-אב אצלן?', en: 'Which colonies were youngest at the census, and how many persons per household did they have?',
    dims: ['גודל בית-אב × גיל מושבה', 'Household size × colony age'], screen: 'timeline', cav: ['נפשות לבית-אב הוא חישוב', 'Persons per household is computed'],
    links: ['#/timeline?ax=age&y=hhsize'] },
  { n: 3, he: 'מה ההרכב העדתי של כל אזור מושבות?', en: 'What was the communal composition of each colony region?',
    dims: ['עדות, לפי קבוצה', 'Communities, by group'], screen: 'region', cav: ['הגדרות העדות כפי שבספר', 'Community definitions as in the book'],
    links: ['#/region?g=' + enc('מושבות שומרון'), '#/region?g=' + enc('מושבות הגליל התחתון'), '#/region?g=' + enc('מושבות הגליל העליון'), '#/region?g=' + enc('יהודה')] },
  { n: 4, he: 'באילו מושבות ישבו הכי הרבה תימנים, והאם התגוררו בשכונה נפרדת (נחליאל בחדרה)?', en: 'Which colonies had the most Yemenites, and did they live in a separate quarter (Nahliel in Hadera)?',
    dims: ['פרק התימנים, הערת הספר', 'Yemenite chapter, the book\'s note'], screen: 'map', cav: ['אוכלוסייה חופפת ל"כללי", בלי חיבור', 'Overlaps with "General"; never added together'],
    links: ['#/map?color=yemenites', '#/query?sc=group&g=' + enc('מושבות שומרון') + '&d=A&m=persons&cats=' + enc('תימנים'), '#/place/PL002?pop=yemenites'] },
  { n: 5, he: 'איזה חלק מהבנים נולד בארץ ישראל, לעומת ההורים, בכל מושבה?', en: 'What share of the children, compared with the parents, was born in Palestine in each colony?',
    dims: ['ארץ לידה, הורים או בנים', 'Country of birth, parents or children'], screen: 'place', cav: ['', ''],
    links: ['#/place/PL001?sub=children&focus=H', '#/query?sc=group&g=' + enc('מושבות שומרון') + '&d=H&m=pct&k=' + enc('בנים')] },
  { n: 6, he: 'היכן העברית הייתה שפת הדיבור הרווחת לעומת ז\'רגון, אצל הורים ואצל בנים?', en: 'Where was Hebrew the prevalent spoken language rather than Yiddish ("Jargon"), among parents and among children?',
    dims: ['שפה × הורים או בנים', 'Language × parents or children'], screen: 'query', cav: ['', ''],
    links: ['#/query?sc=group&g=' + enc('יהודה') + '&d=G&m=pct&cats=' + enc('עברית|ז\'רגונית|ז\'רגון') + '&k=' + enc('בנים'), '#/map?color=hebrew'] },
  { n: 7, he: 'אילו מושבות קלטו הכי הרבה בתי-אב שישבו במקום פחות מחמש שנים?', en: 'Which colonies absorbed the most residents who had lived there under five years?',
    dims: ['זמן ישיבה במקום', 'Time of residence in the place'], screen: 'query', cav: ['זמן ישיבה במקום שונה משנת ההקמה; הספר מונה נפשות לפי מדרגות, והשיעור נאסף ממדרגות עד 5 שנים', 'Residence time differs from the founding year; the book counts persons by brackets, the share sums the brackets up to 5 years'],
    links: ['#/timeline?ax=age&y=recent', '#/query?sc=group&g=' + enc('יהודה') + '&d=E&m=persons'] },
  { n: 8, he: 'כמה פועלים היו בכל אזור, מה גילם ומינם?', en: 'How many workers were there in each region, and what were their ages and sex?',
    dims: ['פרק הפועלים, גיל × מין', 'Workers chapter, age × sex'], screen: 'query', cav: ['"פועלים" בספר כולל גם חברי קבוצות', '"Workers" in the book includes members of collective groups'],
    links: ['#/query?sc=group&g=' + enc('יהודה') + '&pop=workers&d=D&m=persons', '#/query?sc=group&g=' + enc('מושבות הגליל התחתון') + '&pop=workers&d=D&m=persons'] },
  { n: 9, he: 'איך שונה ההרכב העדתי בין חיפה, טבריה, צפת וירושלים?', en: 'How did the communal composition differ between Haifa, Tiberias, Safed and Jerusalem?',
    dims: ['עדות × עיר', 'Communities × town'], screen: 'query', cav: ['מועדי ספירה שונים בין הערים', 'The towns were counted at different dates'],
    links: ['#/query?sc=places&p=PL049,PL050,PL051,PL058&d=A&m=pct'] },
  { n: 10, he: 'אילו מקצועות נפוצים בכל עדה בטבריה ובירושלים?', en: 'Which occupations were common in each community in Tiberias and Jerusalem?',
    dims: ['עדה × מקצוע (הצלבה מודפסת)', 'Community × occupation (printed cross-tab)'], screen: 'query', cav: ['קיימת רק בערים', 'Exists for the towns only'],
    links: ['#/query?sc=places&p=PL050,PL058&d=J&m=households&x=0', '#/place/PL058?focus=J'] },
  { n: 11, he: 'אילו שכונות בירושלים הוקמו אחרי 1900, ומה ההרכב העדתי והכוללי שלהן?', en: 'Which Jerusalem neighbourhoods were founded after 1900, and what were their communal and kollel compositions?',
    dims: ['שנת הקמה × שכונה × עדה וכוללים', 'Founding year × neighbourhood × community and kollel'], screen: 'region', cav: ['נתוני ירושלים מ-1916', 'Jerusalem data are from 1916'],
    links: ['#/region?g=' + enc('שכונה בירושלים') + '&cols=founded,households,persons', '#/query?sc=group&g=' + enc('שכונה בירושלים') + '&d=A&m=pct', '#/query?sc=group&g=' + enc('שכונה בירושלים') + '&d=P&m=households'] },
  { n: 12, he: 'אילו גלי עלייה נראים בסדר הכניסה של המושבות והערים, ומאילו ארצות?', en: 'Which waves of immigration appear in the order of entry of the colonies and towns, and from which countries?',
    dims: ['שנת עלייה × ארץ מוצא', 'Year of arrival × origin'], screen: 'timeline', cav: ['"ערך יחסי" בלבד לפי הספר, ושנת תרע"ט חלקית', '"Relative value" only, as the book says; 5679 is partial'],
    links: ['#/timeline?ax=mig'] },
  { n: 13, he: 'כמה אלמנות וגרושות לעומת אלמנים וגרושים יש בכל מקום?', en: 'How many widows and divorcees, compared with widowers and divorced men, were there in each place?',
    dims: ['מצב משפחתי של ראשי בתי-אב', 'Marital status of household heads'], screen: 'query', cav: ['', ''],
    links: ['#/query?sc=group&g=' + enc('יהודה') + '&d=C&m=households&cats=' + enc('אלמנות|אלמנים|גרושות|גרושים'), '#/query?sc=places&p=PL049,PL050,PL051,PL058,PL059&d=C&m=households&cats=' + enc('אלמנות|אלמנים|גרושות|גרושים')] },
  { n: 14, he: 'באילו תאריכים נספר כל מקום, ומה הפער בין הספירה המוקדמת למאוחרת?', en: 'When was each place counted, and how far apart were the earliest and the latest counts?',
    dims: ['census_events', 'census_events'], screen: 'examples', cav: ['סדור הספירה ופרוזה, ויפו חריגה', 'From the census order and prose; Jaffa is exceptional'],
    links: ['#/examples?focus=cd'] },
  { n: 15, he: 'היכן הספר עצמו אינו עקבי: אילו טבלאות ופרקים כוללים טעויות דפוס והפרשי סכום?', en: 'Where is the book itself inconsistent: which tables and chapters contain printing errors and sum differences?',
    dims: ['דגלים, בדיקות סכום', 'Flags, sum checks'], screen: 'region', cav: ['שאלת איכות המקור; התור המלא באזור האימות', 'A question about the source\'s quality; the full queue is in the verification area'],
    links: ['#/region?g=' + enc('יהודה'), '#/region?g=' + enc('מושבות שומרון'), '#/region?g=' + enc('מושבות הגליל התחתון'), '#/region?g=' + enc('מושבות הגליל העליון')] },
];

export async function render(el, arg, params = {}) {
  const he = getLang() === 'he';
  const screenName = { timeline: 'timeline', region: 'region', map: 'map', place: 'place', query: 'query', examples: 'examples' };
  el.innerHTML = `<h2>${esc(T('examples'))}</h2><p>${esc(T('ex_intro'))}</p>
    <ol class="examples">${QUESTIONS.map((q) => `<li value="${q.n}"><p class="q">${esc(he ? q.he : q.en)}</p>
      <p class="small"><b>${esc(T('ex_dims'))}:</b> ${esc(he ? q.dims[0] : q.dims[1])} · <b>${esc(T('ex_screen'))}:</b> ${esc(T(screenName[q.screen]))}
      ${q.cav[0] ? ` · <b>${esc(T('ex_caveat'))}:</b> ${esc(he ? q.cav[0] : q.cav[1])}` : ''}</p>
      <p>${q.links.map((l, i) => `<a class="btn small" href="${l}">${esc(T('ex_open'))}${q.links.length > 1 ? ' ' + (i + 1) : ''}</a>`).join(' ')}</p></li>`).join('')}</ol>
    <section id="census-dates"><h3>14. ${esc(T('census_date'))}</h3><div id="cd"></div></section>`;
  // Question 14 answered in place: the census date of every place that has one (book layer)
  const rows = DB.places.filter((p) => p.ce && p.ce[6] === p.id).sort((a, b) => (a.ce[2] || 0) - (b.ce[2] || 0));
  const ys = rows.map((p) => p.ce[2]).filter(Boolean);
  el.querySelector('#cd').innerHTML = `<p>${ys.length ? `${Math.min(...ys)}–${Math.max(...ys)} (${Math.min(...ys) - 3761}–${Math.max(...ys) - 3760}) · ${esc(T('difference'))}: ${Math.max(...ys) - Math.min(...ys)} ${esc(T('years'))} <span class="layer layer-computed">${esc(T('layer_computed'))}</span>` : ''}</p>
    <div class="scroll"><table class="data"><thead><tr><th>${esc(T('place'))}</th><th>${esc(T('census_date'))}</th><th></th><th>${esc(T('rv_note'))}</th><th>${esc(T('pdf_page'))}</th></tr></thead><tbody>
    ${rows.map((p) => `<tr><th><a href="#/place/${p.id}">${termHTML(placeKey(p.id), p.n)}</a></th><td>${esc(p.ce[0])} ${esc(p.ce[1])}</td><td>${esc(p.ce[3])}</td><td class="small">${esc(p.ce[4])}</td><td>${esc(p.ce[5])}</td></tr>`).join('')}</tbody></table></div>`;
  if (params.focus === 'cd') el.querySelector('#census-dates').scrollIntoView();
}
