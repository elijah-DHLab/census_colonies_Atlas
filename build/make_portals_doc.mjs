// Writes docs/PORTALS_he.md (portals, views and question coverage) and docs/RESEARCH_he.md (the explanation shown beside every
// research chart) from the code, so the documents cannot drift from the site.   Run: node --experimental-default-type=module build/make_portals_doc.mjs
import fs from 'node:fs';
globalThis.fetch=async p=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../site/'+p,import.meta.url),'utf8'))});
globalThis.document={documentElement:{}};
const {init}=await import('../site/js/data.js?v=3.6');const {setTranslations,setLang}=await import('../site/js/i18n.js?v=3.6');
const db=await init();setTranslations(db.i18n);setLang('he');
const {PORTALS,EX}=await import('../site/js/portals.js?v=3.6');
let md='# שערי האטלס (גרסה 3.6) וכיסוי השאלות\n\nכל שער מאגד תצוגות מקושרות סביב נושא אחד. המסמך נוצר מהקוד (`site/js/portals.js`, באמצעות `build/make_portals_doc.mjs`) ונבדק ב-`tests/test_portals.mjs`: כל אחת מ־25 השאלות של גרסה 3.2 נענית בלפחות תצוגה אחת. בגרסה 3.5 נוסף הניתוח של ותק וגודל המושבות, ובגרסה 3.6 עבר לעמוד משלו בלשונית מעבדת המחקר (#/research); הגרפים שלו מופיעים גם בשערי הוותק, הלשון והעדות.\n\n## השערים והתצוגות\n';
for(const p of PORTALS){
  md+=`\n### ${p.he} (${p.en})${p.lab?' — לשונית מעבדת המחקר, כתובת #/research (לא מופיע באינדקס השערים)':''}\n\n${p.lede[0]}\n\n`;
  p.views.forEach((v,i)=>{md+=`${i+1}. **${v.he}** (${v.kind}): ${v.lede?v.lede[0]:v.sub?v.sub[0]:''}${v.q&&v.q.length?' שאלות קודמות: '+v.q.join(', ')+'.':''}${v.explain?' *כולל הסבר: מה עשינו, מה רואים, מסקנות.*':''}\n`;});
}
fs.writeFileSync(new URL('../docs/PORTALS_he.md',import.meta.url),md);
const names={ageSize:'ותק מול גודל בכל אזור',partialMatrix:'אילו מדדים קשורים לוותק ואילו לגודל',twoAxes:'שני צירים מסכמים',stability:'מבחני יציבות',hebrewJump:'עברית בין הדורות',communityRegion:'עדה ופרנסה בכל אזור',storyFit:'אילו מושבות עונות על הדפוס ואילו חורגות'};
let r='# גרפי המחקר: מה עשינו, מה רואים ומה המסקנות\n\nהטקסט הזה מופיע בחלונית שליד כל גרף באטלס (גרסה 3.5), ונוצר מהקוד. המספרים מחושבים חי מהתאים המודפסים, ו-`tests/test_research.mjs` בודק שהם זהים לאלה שבמסמך המחקר.\n';
Object.entries(EX).forEach(([k,e],i)=>{r+=`\n## ${i+1}. ${names[k]}\n\n**מה עשינו.** ${e.did[0]}\n\n**מה רואים.** ${e.see[0]}\n\n**מסקנות.** ${e.concl[0]}\n\n**הסתייגויות.** ${e.caveat[0]}\n`;});
fs.writeFileSync(new URL('../docs/RESEARCH_he.md',import.meta.url),r);
console.log('wrote PORTALS_he.md and RESEARCH_he.md');
