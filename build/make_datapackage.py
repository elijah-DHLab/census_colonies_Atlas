"""Write the data documentation from the build code: schema/tables.json (table list and columns, kept in sync
with build_data.py), datapackage.json (Frictionless Data) and docs/CODEBOOK.md (bilingual data dictionary).

Usage: python build/make_datapackage.py      (run by build/update.py after build_data.py)
Descriptions live here; the column lists come from build_data.py, so a new column without a description fails.
"""
import json, os, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, 'build'))
import build_data as B  # noqa: E402

TABLES = {  # name: (header, layer, he, en)
    'places': (B.PLACE_HEAD, 'book', 'מקומות כפי שהספר מונה אותם (מושבות, ערים, שכונות, קטגוריות מאוחדות), עם סוג, קבוצה והורה',
               'Places as the book lists them (colonies, towns, neighbourhoods, combined categories), with type, group and parent'),
    'place_enrichment': (B.ENRICH_HEAD, 'enrichment', 'Wikidata, קואורדינטות ושיטת קביעתן. לא חלק מהספר',
                         'Wikidata links, coordinates and how they were set. Not part of the book'),
    'entities': (B.ENT_HEAD, 'editorial', 'עדות, מקצועות, ארצות, שפות, מצב משפחתי, כוללים, נתינות, שנים: כתיבים ואיחודים (החלטות עריכה)',
                 'Communities, occupations, countries, languages, marital status, kollelim, nationalities, years: spellings and merges (editorial)'),
    'place_founding': (B.FOUND_HEAD, 'book', 'שנות הקמה: primary מטבלת הייסוד או מטבלת השכונות, secondary מהערת הספר (חילוץ אוטומטי, לבדיקה)',
                       'Founding years: primary from the founding / neighbourhood table, secondary extracted from the book\'s note (to review)'),
    'census_events': (B.CENSUS_HEAD, 'book', 'מועד הספירה לכל מקום מתוך "סדור הספירה"', 'Census date of each place, from the "census order" tables'),
    'observations': (B.OBS_HEAD, 'book', 'תא נתון אחד: מקום או יחידה × קטגוריה × עמודה. value_printed כפי שהודפס, value_num המספר',
                     'One data cell: place or unit × category × column. value_printed as printed, value_num the number'),
    'sources': (B.SOURCE_HEAD, 'book', 'כל טבלה מודפסת: יחידה, עמוד PDF ועמוד מודפס, כותרת וממד', 'Every printed table: unit, PDF and printed page, title, dimension'),
    'corrections': (B.CORR_HEAD, 'editorial', 'תיקונים מוצעים לערכים מודפסים, בנפרד מהמודפס', 'Proposed corrections of printed values, kept apart from the printed value'),
    'flags': (B.FLAG_HEAD, 'editorial', 'ספרות לא ברורות, טעויות דפוס ותוויות חריגות כפי שדווחו בקריאה', 'Unclear digits, printing errors and odd labels reported during reading'),
    'pages': (B.PAGE_HEAD, 'book', 'יומן עמודי המושבות: סכומים, סטטוס ובדיקות', 'Log of the colony pages: totals, status and checks'),
    'checks': (B.CHECK_HEAD, 'editorial', 'בדיקות פנימיות שנכשלו (סכומי שורות ועמודות), מכל הקבצים', 'Failed internal checks (row and column sums), from all files'),
    'age_at_census': (B.AGE_HEAD, 'computed', 'גיל בעת הספירה = שנת הספירה פחות שנת ההקמה (שתיהן כמודפסות)', 'Age at census = census year minus founding year (both as printed)'),
    'printed_vs_computed': (B.PVC_HEAD, 'computed', 'שורת הסכום המודפסת בטבלאות הפרק מול סכום השורות (המושבות / העדות), והפער',
                            'The printed total row of the chapter tables against the sum of the rows (colonies / communities), and the gap'),
    'translations': (B.TR_HEAD, 'editorial', 'תרגום לאנגלית של מחרוזות ממשק, ממדים, קבוצות, ישויות, מקומות, תוויות וכותרות',
                     'English translation of UI strings, dimensions, groups, entities, places, labels and titles'),
}

COLS = {  # column: (type, he, en)
    'place_id': ('string', 'מזהה מקום יציב (PL###) מהפייפליין', 'Stable place id (PL###) from the pipeline'),
    'name_printed': ('string', 'השם כפי שהודפס (כתיב קנוני)', 'Name as printed (canonical spelling)'),
    'variants': ('string', 'כתיבים נוספים, מופרדים ב-|', 'Other spellings, separated by |'),
    'type': ('string', 'colony / city / neighborhood / aggregate', 'colony / city / neighborhood / aggregate'),
    'group_printed': ('string', 'הקבוצה שבספר (מושבות שומרון, יהודה, עיר, שכונה בירושלים ...)', 'The book\'s group (Samaria colonies, Judea, town, Jerusalem neighbourhood ...)'),
    'parent_place_id': ('string', 'העיר של שכונה', 'The town of a neighbourhood'),
    'status_source': ('string', 'מצב ההכרעה בפייפליין (read-in-print, decided-by-claude ...)', 'Decision status in the pipeline (read-in-print, decided-by-claude ...)'),
    'source': ('string', 'מקור ההכרעה', 'Source of the decision'), 'notes': ('string', 'הערות', 'Notes'),
    'layer': ('string', 'שכבה: book / editorial / enrichment / computed', 'Layer: book / editorial / enrichment / computed'),
    'needs_review': ('integer', '1 = נקבע בהיוריסטיקה או בהחלטת מודל וממתין לאימות אדם', '1 = set by a heuristic or a model decision, awaiting human review'),
    'wikidata_qid': ('string', 'מזהה Wikidata', 'Wikidata id'), 'wikidata_label': ('string', 'התווית בוויקידאטה', 'Wikidata label'),
    'lat': ('number', 'קו רוחב', 'Latitude'), 'lon': ('number', 'קו אורך', 'Longitude'),
    'coord_method': ('string', 'wikidata = הנ"צ של הפריט; proxy = נ"צ של פריט סמוך', 'wikidata = the item\'s own P625; proxy = a related item\'s'),
    'coord_source': ('string', 'הפריט שממנו נלקחה הנ"צ', 'Item the coordinate was taken from'), 'coord_note': ('string', 'הסבר לבחירה', 'Why this item / coordinate'),
    'entity_id': ('string', 'מזהה ישות יציב (CM, PF, CT, LG, MS, KL, NT, YR)', 'Stable entity id (CM, PF, CT, LG, MS, KL, NT, YR)'),
    'entity_type': ('string', 'סוג הישות', 'Entity type'), 'canonical_he': ('string', 'השם הקנוני בעברית', 'Canonical Hebrew name'),
    'group': ('string', 'קבוצה או אזור', 'Group or region'), 'extra_json': ('string', 'שדות נוספים (JSON)', 'Extra fields (JSON)'),
    'kind': ('string', 'primary או secondary:<סוג> (בניית הבתים, קניית האדמה ...)', 'primary or secondary:<kind> (houses built, land purchased ...)'),
    'place_printed': ('string', 'שם המקום או תווית השורה כמודפסים', 'Place name or row label as printed'),
    'year_printed': ('string', 'השנה כמודפסת (כולל סימן כנ"ל)', 'Year as printed (ditto marks included)'),
    'year_hebrew': ('string', 'השנה העברית (כנ"ל מורחב)', 'Hebrew year (ditto expanded)'),
    'year_numeric': ('number', 'השנה העברית כמספר (5642)', 'Hebrew year as a number (5642)'),
    'year_gregorian': ('string', 'המקבילה הלועזית (1881/82), חישוב', 'Gregorian equivalent (1881/82), computed'),
    'note': ('string', 'הערת הספר', 'The book\'s note'), 'unit': ('string', 'יחידת הפייפליין (B-SAMARIA, A-JERUSALEM ...)', 'Pipeline unit (B-SAMARIA, A-JERUSALEM ...)'),
    'pdf_page': ('string', 'עמוד ה-PDF (1–238)', 'PDF page (1–238)'), 'printed_page': ('string', 'העמוד המודפס', 'Printed page'),
    'obs_id': ('string', 'מזהה תא יציב (גיבוב של מיקומו המודפס)', 'Stable cell id (hash of its printed position)'),
    'source_family': ('string', 'colony_page / chapter / city / entry', 'colony_page / chapter / city / entry'),
    'booklet': ('string', 'A = חוברת א\', B = חוברת ב\'', 'A = booklet A, B = booklet B'),
    'dimension': ('string', 'קוד הממד (config/dimensions.json)', 'Dimension code (config/dimensions.json)'),
    'table_title': ('string', 'כותרת הטבלה כמודפסת', 'Table title as printed'), 'section': ('string', 'חלק בטבלה (ההורים, הבנים ...)', 'Part of the table (parents, children ...)'),
    'split': ('string', 'הפילוח המודפס (לפי המושבות, לפי העדות, סך-הכל ...)', 'Printed breakdown (by colony, by community, total ...)'),
    'scope_level': ('string', 'place = התא שייך למקום; unit = ליחידה כולה', 'place = the cell belongs to a place; unit = to the whole unit'),
    'category_printed': ('string', 'הקטגוריה כמודפסת', 'Category as printed'), 'category_id': ('string', 'מזהה הישות של הקטגוריה', 'Entity id of the category'),
    'column_name': ('string', 'עמודת המשנה (בתי-אב, נפשות, הורים ...)', 'Sub-column (households, persons, parents ...)'),
    'population_scope': ('string', 'general / yemenites / workers / jaffa_exiles (גולי יפו במושבות יהודה) / jaffa_returned_exiles (שבי הגולה ביפו) / general_incl_jaffa_exiles (סקירת יהודה, עם הגולים). חופפות, אין לחבר', 'general / yemenites / workers / jaffa_exiles (Jaffa exiles living in the Judea colonies) / jaffa_returned_exiles (exiles back in Jaffa) / general_incl_jaffa_exiles (Judea overview, with the exiles). Overlapping, never add'),
    'row_entity_id': ('string', 'מזהה הישות של השורה כשהשורה אינה מקום (כולל, נתינות, ארץ, פרנסה בטבלאות שבהן השורות הן ערכי הממד)', 'Entity id of the row when the row is not a place (kollel, nationality, country, occupation in tables whose rows are the dimension values)'),
    'value_printed': ('string', 'הערך כמודפס: [-] מקף, <34> טעות דפוס, [ ] ריק, [?] לא קריא', 'Value as printed: [-] dash, <34> printing error, [ ] blank, [?] unreadable'),
    'value_num': ('number', 'הערך המספרי ([-] = 0, ריק ולא קריא = ריק)', 'Numeric value ([-] = 0, blank and unreadable = empty)'),
    'month_printed': ('string', 'חודש הספירה כמודפס', 'Census month as printed'),
    'basis': ('string', 'places = סכום שורות המושבות; communities = סכום שורות העדות', 'places = sum of the colony rows; communities = of the community rows'),
    'n_rows': ('integer', 'מספר השורות שנסכמו', 'Number of rows summed'), 'printed_total': ('string', 'הסכום כמודפס', 'Total as printed'),
    'printed_total_num': ('number', 'הסכום המודפס כמספר', 'Printed total as a number'), 'computed_sum': ('number', 'הסכום המחושב', 'Computed sum'),
    'difference': ('number', 'מחושב פחות מודפס', 'Computed minus printed'),
    'founding_kind': ('string', 'איזו שנת הקמה שימשה', 'Which founding year was used'), 'founding_year': ('number', 'שנת ההקמה (עברית)', 'Founding year (Hebrew)'),
    'census_year': ('number', 'שנת הספירה (עברית)', 'Census year (Hebrew)'), 'age_at_census': ('number', 'גיל בעת הספירה בשנים', 'Age at census in years'),
    'census_place_id': ('string', 'המקום שמועד הספירה שלו שימש (שכונה: העיר)', 'Place whose census date was used (neighbourhood: its town)'),
    'table': ('string', 'הטבלה (אות הממד בעמודי מושבות, אחרת יחידה וטבלה)', 'Table (dimension letter on colony pages, else unit and table)'),
    'row': ('string', 'השורה', 'Row'), 'col': ('string', 'העמודה (label = תיקון תווית)', 'Column (label = a label correction)'),
    'printed': ('string', 'כמודפס', 'As printed'), 'corrected': ('string', 'התיקון המוצע', 'Proposed correction'), 'reason': ('string', 'נימוק', 'Reason'),
    'households': ('integer', 'בתי-אב', 'Households'), 'persons': ('integer', 'נפשות', 'Persons'), 'family': ('string', 'תבנית העמוד', 'Page template'),
    'status': ('string', 'מצב', 'Status'), 'failed_checks': ('integer', 'בדיקות שנכשלו', 'Failed checks'),
    'failed_checks_after_corrections': ('integer', 'בדיקות שנכשלו אחרי התיקונים', 'Failed checks after the corrections'),
    'source_file': ('string', 'קובץ הבדיקות בפייפליין', 'Check file in the pipeline'), 'check': ('string', 'סוג הבדיקה', 'Check type'),
    'location': ('string', 'מיקום בטבלה', 'Location in the table'), 'detail': ('string', 'פירוט', 'Detail'),
    'key': ('string', 'מפתח המונח (ui:, dim:, group:, entity:, place:, label:, title:)', 'Term key (ui:, dim:, group:, entity:, place:, label:, title:)'),
    'he': ('string', 'עברית (כמודפס)', 'Hebrew (as printed)'), 'en': ('string', 'אנגלית', 'English'),
    'translated_by': ('string', 'מי תרגם', 'Translated by'),
}
CREDIT = 'eLijah-Lab: an Incubator for Digital Humanities, University of Haifa'


def main():
    missing = sorted({c for h, *_ in TABLES.values() for c in h} - set(COLS))
    if missing:
        sys.exit(f'columns without a description: {missing}')
    schema = {'_readme': 'נוצר על ידי build/make_datapackage.py מתוך build/build_data.py. אל תערוך ידנית.',
              'layers': ['book', 'editorial', 'enrichment', 'computed'],
              'tables': {n: {'layer': l, 'description': he, 'description_en': en, 'columns': h} for n, (h, l, he, en) in TABLES.items()},
              'planned_tables': {'place_crosswalk': 'מזהים חיצוניים של מקומות לאיחוד עתידי עם מסדי שכונות ירושלים',
                                 'review_log': 'נשמר ב-review/review_log.csv (מצטבר בלבד), לא ב-data/'}}
    with open(os.path.join(HERE, 'schema', 'tables.json'), 'w', encoding='utf-8') as fh:
        json.dump(schema, fh, ensure_ascii=False, indent=1)
    res = []
    for n, (h, l, he, en) in TABLES.items():
        res.append({'name': n, 'path': f'data/{n}.csv', 'format': 'csv', 'encoding': 'utf-8-sig', 'mediatype': 'text/csv',
                    'description': en, 'x-layer': l,
                    'schema': {'fields': [{'name': c, 'type': COLS[c][0], 'description': COLS[c][2]} for c in h]}})
    res.append({'name': 'census-sqlite', 'path': 'data/census.sqlite', 'format': 'sqlite', 'mediatype': 'application/vnd.sqlite3',
                'description': 'The same tables in one SQLite file'})
    pkg = {'name': 'census-jews-palestine-1916-1919', 'title': 'Census of the Jews of Palestine, 1916–1919: a browsable database',
           'description': 'Data transcribed from the printed census (Palestine Office, Jaffa, 1918–1919) in four separated layers: '
                          'book, editorial, enrichment, computed. Model-assisted transcription, checked arithmetically and by blind re-reading.',
           'licenses': [{'name': 'CC-BY-4.0', 'path': 'https://creativecommons.org/licenses/by/4.0/', 'title': 'Creative Commons Attribution 4.0'}],
           'contributors': [{'title': CREDIT, 'role': 'publisher'}],
           'sources': [{'title': 'ספירת יהודי ארץ ישראל (Census of the Jews of Palestine), Palestine Office, Jaffa, 1918–1919'}],
           'resources': res}
    with open(os.path.join(HERE, 'datapackage.json'), 'w', encoding='utf-8') as fh:
        json.dump(pkg, fh, ensure_ascii=False, indent=1)
    md = ['# מילון נתונים / Codebook', '', 'נוצר אוטומטית על ידי `build/make_datapackage.py`. Generated by `build/make_datapackage.py`.', '',
          'שכבות / layers: book (ספר) · editorial (עריכה) · enrichment (העשרה) · computed (חישוב).', '']
    for n, (h, l, he, en) in TABLES.items():
        md += [f'## `{n}` ({l})', '', f'{he}  ', f'*{en}*', '', '| עמודה / column | סוג / type | עברית | English |', '| --- | --- | --- | --- |']
        md += [f'| `{c}` | {COLS[c][0]} | {COLS[c][1]} | {COLS[c][2]} |' for c in h]
        md.append('')
    with open(os.path.join(HERE, 'docs', 'CODEBOOK.md'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(md))
    print(f'schema/tables.json, datapackage.json, docs/CODEBOOK.md: {len(TABLES)} tables, {len(COLS)} column definitions')


if __name__ == '__main__':
    main()
