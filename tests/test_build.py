"""Tests for build_data.py and validate_db.py on small fixtures that use the pipeline's real column names."""
import csv, json, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'build'))
import build_data as B
import validate_db as V

PLACE_H = 'id,type,canonical_he,group_or_region,variants,status,source,notes,wikidata_qid,wikidata_label,lat,lon,coord_source,coord_note'.split(',')
ENT_H = 'id,type,canonical_he,group_or_region,variants,status,source,notes'.split(',')
PROV = ['חוברת', 'עמוד_PDF', 'עמוד_מודפס', 'מושבה_כמודפס', 'מזהה_מושבה', 'קטגוריה_כמודפסת', 'מזהה_קטגוריה']
LONG_H = ['יחידה', 'חוברת', 'עמוד_PDF', 'עמוד_מודפס', 'טבלה', 'כותרת', 'ממד', 'חלק', 'פילוח', 'שורה_כמודפסת', 'מזהה_שורה',
          'קטגוריה_כמודפסת', 'מזהה_קטגוריה', 'עמודה', 'ערך', 'ערך_כפי_שהודפס']

def w(d, name, head, rows):
    with open(os.path.join(d, name + '.csv'), 'w', encoding='utf-8-sig', newline='') as fh:
        c = csv.writer(fh); c.writerow(head); c.writerows(rows)

def fixture(d):
    w(d, 'ישויות_מקומות', PLACE_H, [
        ['PL001', 'place', 'זכרון יעקב', 'מושבות שומרון', 'זכרון-יעקב', 'read-in-print', 'toc', 'מושבה', 'Q198399', 'זכרון יעקב', '32.57', '34.95', 'wikidata:Q198399', ''],
        ['PL006', 'place', 'כרכור', 'מושבות שומרון', 'קרקור', 'read-in-print', 'toc', 'מושבה', 'Q123685287', 'כרכור', '32.47', '34.96', 'proxy:Q2475182', 'מקורב'],
        ['PL003', 'place', 'עתלית', 'מושבות שומרון', 'עתליט', 'read-in-print', 'toc', 'מושבה', 'Q757398', 'עתלית', '32.69', '34.94', 'wikidata:Q757398', ''],
        ['PL011', 'place', 'כנרת', 'מושבות הגליל התחתון', '', 'read-in-print', 'toc', 'מושבה', 'Q2891213', 'כנרת', '32.72', '35.56', 'wikidata:Q2891213', ''],
        ['PL066', 'place', 'בן שמן', 'יהודה', '', 'decided-by-claude', 'p193', 'הוכרע', 'Q2895304', 'בן שמן', '31.95', '34.92', 'wikidata:Q2895304', ''],
        ['PL007', 'place', 'מרך', 'מושבות שומרון', '', 'read-in-print', 'toc', 'מושבה', '', '', '', '', '', 'לא זוהה'],
        ['PL031', 'place', 'גדרה', 'יהודה (לאימות)', '', 'seeded-from-sheet', 'sheet', 'חוברת א', 'Q921505', 'גדרה', '31.81', '34.77', 'wikidata:Q921505', ''],
        ['PL049', 'place', 'חיפה', 'עיר', '', 'read-in-print', 'toc', 'עיר', 'Q41621', 'חיפה', '32.81', '34.99', 'wikidata:Q41621', ''],
        ['PL058', 'place', 'ירושלים', 'עיר', '', 'read-in-print', 'toc', 'עיר', 'Q1218', 'ירושלים', '31.77', '35.23', 'wikidata:Q1218', ''],
        ['PL059', 'place', 'יפו', 'עיר', '', 'read-in-print', 'toc', 'עיר', 'Q180294', 'יפו', '32.05', '34.75', 'wikidata:Q180294', ''],
        ['PL088', 'place', 'אבן ישראל', 'שכונה בירושלים', '', 'decided-by-claude', 'ירושלים', 'נוצר', 'Q12016620', 'אבן ישראל', '31.78', '35.21', 'wikidata:Q12016620', ''],
        ['PL084', 'place', 'שאר המושבות', 'קטגוריה מאוחדת', '', 'decided-by-claude', 'סיכום', '', '', '', '', '', '', ''],
    ])
    w(d, 'ישויות_עדות', ENT_H, [['CM001', 'community', 'אשכנזים', 'עדה', '', 'read-in-print', 'p88', ''],
                                ['CM003', 'community', 'תימנים', 'עדה', '', 'decided-by-claude', 'p49', '']])
    w(d, 'ישויות_שנים', ENT_H + ['gregorian'], [['YR001', 'year', 'תרע"ט', 'שנה', '', 'decided-by-claude', 'x', '', '1918/19']])
    w(d, 'שנות_ייסוד', ['יחידה', 'עמוד_PDF', 'מס', 'מושבה_כמודפס', 'מזהה_מושבה', 'שנה_כמודפס', 'שנה_עברית', 'שנה_מספרית', 'שנה_לועזית', 'הערה'], [
        ['B-SAMARIA', '40', '1', 'זכרון-יעקב', 'PL001', 'תרמ"ב', 'תרמ"ב', '5642', '1881/82', 'ע"ש אביו של הברון רוטשילד.'],
        ['B-SAMARIA', '40', '5', 'עתלית', 'PL003', 'תרס"ב', 'תרס"ב', '5662', '1901/02', 'הבתים הראשונים נבנו בתרס"ח.'],
        ['B-SAMARIA', '40', '6', 'מרך', 'PL007', 'תר"ע', 'תר"ע', '5670', '1909/10', 'נבנו הבתים. האדמה נקנתה בתרע"ג.'],
        ['B-LOWER-GALILEE', '57', '7', 'כנרת', 'PL011', 'תרס"ח', 'תרס"ח', '5668', '1907/08', 'החוה; המושבה נבנתה בתר"ע'],
        ['A-JUDEA', '166', '12', 'בן-שמן', 'PL066', 'תרס"ו', 'תרס"ו', '5666', '1905/06', 'החוה נוסדה בשנת תרס"ט.'],
    ])
    hp = lambda tab, rows: w(d, tab, PROV + ['בתי_אב', 'נפשות', 'בתי_אב_כפי_שהודפס', 'נפשות_כפי_שהודפס', 'קטגוריה_מתוקנת', 'מזהה_קטגוריה_מתוקנת', 'בתי_אב_מתוקן', 'נפשות_מתוקן'], rows)
    hp('עדות', [['B', '48', '41', 'זכרון יעקב', 'PL001', 'אשכנזים', 'CM001', '179', '659', '179', '659', 'אשכנזים', 'CM001', '179', '659']])
    hp('פרנסות', [['B', '48', '41', 'זכרון יעקב', 'PL001', 'אכרים', 'PF001', '3', '6', '<3>', '6', 'אכרים', 'PF001', '3', '6'],
                  ['B', '48', '41', 'זכרון יעקב', 'PL001', 'חנונים', 'PF002', '0', '0', '[-]', '[-]', 'חנונים', 'PF002', '0', '0']])
    w(d, 'טבלאות_פרק', LONG_H, [
        ['B-SAMARIA', 'B', '41', '35', '3', 'גדל בתי-האב', 'B', 'א', 'א. לפי המושבות', 'זכרון-יעקב', 'PL001', '1', '', 'בתי-אב', '59', '59'],
        ['B-SAMARIA', 'B', '41', '35', '3', 'גדל בתי-האב', 'B', 'ב', 'ב. לפי העדות', 'אשכנזים', 'CM001', '1', '', 'בתי-אב', '145', '145'],
        ['B-YEMENITES', 'B', '100', '94', '1', 'גדל בתי-האב', 'B', '', 'לפי המושבות', 'חדרה', '', '1', '', 'בתי-אב', '19', '19'],
    ])
    w(d, 'טבלאות_ערים', LONG_H, [
        ['A-JERUSALEM', 'A', '133', '9', '6', 'הכוללים', 'P', '', 'לפי השכונות', 'אבן ישראל', 'PL088', 'ספרדי', '', 'בתי-אב', '117', '117'],
        ['A-JERUSALEM', 'A', '135', '11', '8', 'מצב משפחתי', 'C', '', 'לפי העדות', 'נשויים', '', 'ספרדים', '', 'בתי-אב', '5', '5'],
        ['B-HAIFA', 'B', '11', '5', '3', 'גדל בתי-האב', 'B', '', 'לפי העדות', '1', '', 'ספרדים', '', 'נפשות', '8', '8'],
    ])
    w(d, 'סדר_כניסה', LONG_H, [
        ['A-ENTRY', 'A', '237', '', 'order', 'סדור הספירה', '', '', '', 'ירושלים', 'PL058', '', '', 'חודש', '', 'אדר'],
        ['A-ENTRY', 'A', '237', '', 'order', 'סדור הספירה', '', '', '', 'ירושלים', 'PL058', '', '', 'שנה', '', 'תרע"ו'],
        ['B-ENTRY', 'B', '121', '', 'order', 'סדור הספירה', '', '', '', 'זכרון יעקב', 'PL001', '', '', 'חודש', '', 'טבת'],
        ['B-ENTRY', 'B', '121', '', 'order', 'סדור הספירה', '', '', '', 'זכרון יעקב', 'PL001', '', '', 'שנה', '', 'תרע"ט'],
        ['B-ENTRY', 'B', '116', '110', 't01', 'שנות עלייה', 'V', '', '', 'תרס"ו', '', '', '', 'סך', '37', '37'],
    ])
    w(d, 'תיקונים', ['עמוד_PDF', 'טבלה', 'שורה', 'עמודה', 'כפי_שהודפס', 'מתוקן', 'נימוק'], [['53', 'B', '3', '0', '<8>', '4', 'סיכום מאשר']])
    w(d, 'דגלים', ['עמוד_PDF', 'מושבה', 'טבלה', 'שורה', 'עמודה', 'סיבה'], [['67', 'כפר תבור', 'C', 'אלמנים', 'נפשות', 'ספרה מטושטשת']])
    w(d, 'עמודים', ['חוברת', 'עמוד_PDF', 'עמוד_מודפס', 'מושבה_כמודפס', 'מזהה_מושבה', 'בתי_אב_במושבה', 'נפשות_במושבה', 'משפחה', 'נקרא_על_ידי', 'סטטוס', 'בדיקות_שנכשלו', 'דגלים', 'בדיקות_שנכשלו_אחרי_תיקון'],
      [['B', '48', '41', 'זכרון יעקב', 'PL001', '248', '904', 'COLONY_PAGE_B', 'claude-code', 'read', '0', '0', '0']])
    w(d, 'בדיקות_פרק', ['יחידה', 'עמוד_PDF', 'טבלה', 'בדיקה', 'מיקום', 'פירוט'], [['B-SAMARIA', '41', '3', 'SUM', 'row 1', 'x']])

def build():
    d = tempfile.mkdtemp(); out = tempfile.mkdtemp()
    fixture(d)
    counts = B.main(d, out)
    return out, counts

def rows(out, name):
    with open(os.path.join(out, name + '.csv'), encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))

def test_hebrew_years():
    assert B.hebrew_year('תרמ"ב') == 5642 and B.hebrew_year('תרע"ט') == 5679 and B.hebrew_year('שלום') is None
    assert B.gregorian_label(5642) == '1881/82'

def test_places_and_enrichment():
    out, _ = build()
    P = {r['place_id']: r for r in rows(out, 'places')}
    assert P['PL088']['type'] == 'neighborhood' and P['PL088']['parent_place_id'] == 'PL058'
    assert P['PL049']['type'] == 'city' and P['PL084']['type'] == 'aggregate' and P['PL001']['type'] == 'colony'
    assert P['PL031']['group_printed'] == 'יהודה' and P['PL031']['needs_review'] == '1' and P['PL001']['needs_review'] == '0'
    E = {r['place_id']: r for r in rows(out, 'place_enrichment')}
    assert E['PL006']['coord_method'] == 'proxy' and E['PL001']['coord_method'] == 'wikidata' and 'PL007' not in E
    assert all(r['layer'] == 'enrichment' for r in E.values())

def test_founding_secondary_dates():
    out, _ = build()
    F = rows(out, 'place_founding')
    sec = {(r['place_id'], r['kind']): r['year_numeric'] for r in F if r['kind'] != 'primary'}
    assert sec[('PL003', 'secondary:houses_built')] == '5668'
    assert sec[('PL007', 'secondary:land_purchased')] == '5673' and ('PL007', 'secondary:houses_built') not in sec
    assert sec[('PL011', 'secondary:colony_built')] == '5670' and sec[('PL066', 'secondary:farm_founded')] == '5669'
    prim = {r['place_id']: r for r in F if r['kind'] == 'primary'}
    assert prim['PL001']['year_numeric'] == '5642' and prim['PL001']['needs_review'] == '0'

def test_observations_keep_printed_values_and_scope():
    out, _ = build()
    O = rows(out, 'observations')
    assert len({o['obs_id'] for o in O}) == len(O)
    a = [o for o in O if o['dimension'] == 'J' and o['category_printed'] == 'אכרים' and o['column_name'] == 'בתי_אב'][0]
    assert a['value_printed'] == '<3>' and a['value_num'] == '3' and a['place_id'] == 'PL001'
    d = [o for o in O if o['category_printed'] == 'חנונים' and o['column_name'] == 'בתי_אב'][0]
    assert d['value_printed'] == '[-]' and d['value_num'] == '0'
    byc = [o for o in O if o['split'] == 'ב. לפי העדות'][0]
    assert byc['place_id'] == '' and byc['scope_level'] == 'unit'
    bycol = [o for o in O if o['split'] == 'א. לפי המושבות'][0]
    assert bycol['place_id'] == 'PL001' and bycol['scope_level'] == 'place'
    assert [o for o in O if o['unit'] == 'B-YEMENITES'][0]['population_scope'] == 'yemenites'
    hood = [o for o in O if o['place_id'] == 'PL088'][0]
    assert hood['unit'] == 'A-JERUSALEM'
    unit_row = [o for o in O if o['unit'] == 'A-JERUSALEM' and o['place_id'] == 'PL058']
    assert unit_row and unit_row[0]['split'] == 'לפי העדות'     # Jerusalem by-community table -> Jerusalem (real data)
    hf = [o for o in O if o['unit'] == 'B-HAIFA'][0]
    assert hf['place_id'] == 'PL049' and hf['scope_level'] == 'place'   # a city's by-community table is about that city (verified on real data)

def test_city_unit_default_place():
    d = tempfile.mkdtemp(); out = tempfile.mkdtemp(); fixture(d)
    # a city table whose rows are dimension values (not communities-by-split): the place comes from config/unit_places.json
    w(d, 'טבלאות_ערים', B_LONG := LONG_H, [['B-HAIFA', 'B', '11', '5', '3', 'גדל', 'B', '', 'גדלים', '1', '', 'ספרדים', '', 'נפשות', '8', '8']])
    B.main(d, out)
    O = rows(out, 'observations')
    assert [o for o in O if o['unit'] == 'B-HAIFA'][0]['place_id'] == 'PL049'

def test_census_events_and_age():
    out, _ = build()
    E = {r['place_id']: r for r in rows(out, 'census_events')}
    assert E['PL058']['month_printed'] == 'אדר' and E['PL058']['year_numeric'] == '5676'
    assert E['PL001']['year_gregorian'] == '1918/19'
    A = rows(out, 'age_at_census')
    z = [a for a in A if a['place_id'] == 'PL001' and a['founding_kind'] == 'primary'][0]
    assert z['age_at_census'] == '37.0' or z['age_at_census'] == '37'

def test_entities_extra_columns_and_sqlite():
    out, counts = build()
    ent = rows(out, 'entities')
    yr = [e for e in ent if e['entity_type'] == 'year'][0]
    assert json.loads(yr['extra_json'])['gregorian'] == '1918/19' and yr['needs_review'] == '1'
    import sqlite3
    con = sqlite3.connect(os.path.join(out, 'census.sqlite'))
    assert con.execute('select count(*) from observations').fetchone()[0] == counts['observations']
    assert con.execute("select sum(value_num) from observations where dimension='J'").fetchone()[0] == 9.0

def test_validate_db_passes_and_catches_errors():
    out, _ = build()
    errors, warnings = V.validate(out)
    assert errors == [], errors
    assert any('real data should have' in w for w in warnings)          # fixtures are tiny, volumes warn
    with open(os.path.join(out, 'observations.csv'), encoding='utf-8-sig', newline='') as fh:
        r = list(csv.reader(fh))
    r[1][10] = 'PL999'
    with open(os.path.join(out, 'observations.csv'), 'w', encoding='utf-8-sig', newline='') as fh:
        csv.writer(fh).writerows(r)
    errors, _ = V.validate(out)
    assert any('place_id not in places' in e for e in errors)

if __name__ == '__main__':
    for k, f in list(globals().items()):
        if k.startswith('test_'):
            f(); print('ok', k)
