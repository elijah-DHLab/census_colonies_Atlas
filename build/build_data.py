"""Build the database tables (data/*.csv + data/census.sqlite) from the pipeline's output CSVs.

Usage:
    python build/build_data.py [--pipeline PATH] [--out data] [--inspect]

--pipeline  any folder that contains (directly or in an `output/` subfolder) the pipeline CSVs
            (ישויות_מקומות.csv, עדות.csv, טבלאות_פרק.csv ...). Default: config/paths.json ("pipeline"),
            relative to the app folder. The pipeline is only read; nothing is copied into the app.
--inspect   only print which pipeline files were found, their headers and row counts.

One-way and deterministic: the pipeline folder is only read. Every output table has a `layer`
(book | editorial | enrichment | computed) and, where relevant, `needs_review` (1/0).
The pipeline column names are those written by census_pipeline/tools/build_workbook.py.
"""
import csv, hashlib, json, os, re, sqlite3, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(HERE, 'config')

# ---------------------------------------------------------------- helpers
def read_csv(path):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))

def write_csv(path, header, rows):
    with open(path, 'w', encoding='utf-8-sig', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(header)
        w.writerows(rows)

def find_output(root):
    for sub in ('', 'output', 'census_pipeline/output', 'census_colonies_package/census_pipeline/output'):
        p = os.path.join(root, sub)
        if os.path.exists(os.path.join(p, 'ישויות_מקומות.csv')):
            return p
    raise SystemExit(f'No pipeline output found under {root} (looked for ישויות_מקומות.csv).')

def num_or_blank(x):
    x = str(x).strip()
    try:
        float(x)
        return x
    except ValueError:
        return ''

def sha(*parts):
    return hashlib.sha1('|'.join(str(p) for p in parts).encode('utf-8')).hexdigest()[:12]

VAL = {'א': 1, 'ב': 2, 'ג': 3, 'ד': 4, 'ה': 5, 'ו': 6, 'ז': 7, 'ח': 8, 'ט': 9, 'י': 10, 'כ': 20, 'ך': 20, 'ל': 30,
       'מ': 40, 'ם': 40, 'נ': 50, 'ן': 50, 'ס': 60, 'ע': 70, 'פ': 80, 'ף': 80, 'צ': 90, 'ץ': 90, 'ק': 100, 'ר': 200,
       'ש': 300, 'ת': 400}

def hebrew_year(s):
    """'תרמ"ב' -> 5642 (None if not a plausible 56xx-57xx year). Only a year token (ת + letters, with or without the
    gershayim) counts: a word such as 'עתיק' (ancient) is not a year (audit V36-003, 2026-12-02: it was read as 5580)."""
    if not re.fullmatch(r"ת[א-ת]{0,2}[\"״'׳]?[א-ת]?", str(s).strip()):
        return None
    n = sum(VAL.get(c, 0) for c in str(s))
    return 5000 + n if 550 <= n <= 800 else None

def gregorian_label(y):
    return f'{y - 3761}/{str(y - 3760)[-2:]}' if y else ''

YEAR_TOKEN = re.compile(r'ת[א-ת]{0,2}["״\'׳]?[א-ת]')
SECONDARY = [  # (kind, trigger regex) - the first year token after the trigger, in the same clause
    ('houses_built', re.compile(r'(?:הבתים(?: הראשונים)?\s+נבנו|נבנו הבתים)')),
    ('first_building', re.compile(r'הבנין הראשון הוקם')),
    ('colony_built', re.compile(r'המושבה נבנתה')),
    ('land_purchased', re.compile(r'(?:האדמה נקנתה|נקנה)')),
    ('farm_founded', re.compile(r'החוה נוסדה')),
]

def secondary_dates(note):
    out = []
    for clause in re.split(r'[.;]', note or ''):
        for kind, trig in SECONDARY:
            m = trig.search(clause)
            if not m:
                continue
            tok = YEAR_TOKEN.search(clause[m.end():])
            if tok and hebrew_year(tok.group(0)):
                out.append((kind, tok.group(0), hebrew_year(tok.group(0)), clause.strip()))
    return out

# ---------------------------------------------------------------- config
def load_cfg(name):
    with open(os.path.join(CFG, name), encoding='utf-8') as fh:
        return json.load(fh)

# colony wide tabs -> (dimension code, column list)
COLONY_TABS = {
    'עדות': ('A', ['בתי_אב', 'נפשות']),
    'גודל_בתי_אב': ('B', ['בתי_אב', 'נפשות']),
    'מצב_משפחתי': ('C', ['בתי_אב', 'נפשות']),
    'מין_וגיל': ('D', ['זכרים', 'נקבות', 'סהכ']),
    'זמן_במקום': ('E', ['הורים_נולדו', 'הורים_באו', 'הורים_סהכ', 'בנים_נולדו', 'בנים_באו', 'בנים_סהכ', 'סהכ']),
    'זמן_בארץ': ('F', ['הורים_נולדו', 'הורים_באו', 'הורים_סהכ', 'בנים_נולדו', 'בנים_באו', 'בנים_סהכ', 'סהכ']),
    'שפת_דיבור': ('G', ['הורים', 'בנים', 'סהכ']),
    'ארץ_לידה': ('H', ['הורים', 'בנים', 'סהכ']),
    'ארץ_מוצא': ('I', ['הורים', 'בנים', 'סהכ']),
    'פרנסות': ('J', ['בתי_אב', 'נפשות']),
}
ENTITY_FILES = {  # pipeline file -> entity type
    'ישויות_עדות': 'community', 'ישויות_פרנסות': 'profession', 'ישויות_ארצות': 'country', 'ישויות_שפות': 'language',
    'ישויות_מצב_משפחתי': 'marital_status', 'ישויות_כוללים': 'kollel', 'ישויות_נתינות': 'nationality',
    'ישויות_שנים': 'year',
}
LONG_FILES = {'טבלאות_פרק': 'chapter', 'טבלאות_ערים': 'city', 'סדר_כניסה': 'entry'}
AI_STATUSES = ('seeded-from-sheet', 'decided-by-claude')

def scope_of(unit, title=''):
    """Population of a table. 2026-12-02 (audit of v3.6, AR003/AR004/V36-001): tables about the Jaffa exiles are not the
    general population: 'jaffa_exiles' = Jaffa residents evacuated during the war and living in the Judea colonies
    (A-JAFFA 'לפי גולי-יפו ביהודה', 3038 persons); 'jaffa_returned_exiles' = exiles back in Jaffa ('שבי-הגולה', 1606);
    the Judea overview (A-JUDEA 'סקירה כללית') counts the colonies WITH the exiles living there: 'general_incl_jaffa_exiles'
    (the Judea chapter tables are without them)."""
    u = (unit or '').upper()
    if u == 'A-JAFFA' and 'גולי-יפו' in title: return 'jaffa_exiles'
    if u == 'A-JAFFA' and 'שבי-הגולה' in title: return 'jaffa_returned_exiles'
    if u == 'A-JUDEA' and 'סקירה כללית' in title: return 'general_incl_jaffa_exiles'
    return 'yemenites' if 'YEMENITE' in u else ('workers' if 'WORKER' in u else 'general')

# ---------------------------------------------------------------- tables
def build_places(out_dir_in):
    rows = read_csv(os.path.join(out_dir_in, 'ישויות_מקומות.csv'))
    by_name = {}
    for r in rows:
        by_name.setdefault(r['canonical_he'], []).append(r['id'])
    places, enrich = [], []
    for r in rows:
        grp = (r.get('group_or_region') or '').strip()
        parent, ptype = '', 'colony'
        if grp == 'עיר':
            ptype = 'city'
        elif grp.startswith('שכונה ב'):
            ptype = 'neighborhood'
            city = grp[len('שכונה ב'):].strip()
            cands = [i for i in by_name.get(city, []) if next(x for x in rows if x['id'] == i)['group_or_region'] == 'עיר']
            parent = cands[0] if cands else ''
        elif grp in ('קטגוריה מאוחדת', 'אי מסומן'):
            ptype = 'aggregate'
        group_printed = re.sub(r'\s*\(לאימות\)\s*', '', grp)
        group_uncertain = '(לאימות)' in grp
        needs = 1 if (r.get('status') in AI_STATUSES or group_uncertain) else 0
        places.append([r['id'], r['canonical_he'], r.get('variants', ''), ptype, group_printed, parent,
                       r.get('status', ''), r.get('source', ''), r.get('notes', ''), 'book', needs])
        lat, lon = r.get('lat', ''), r.get('lon', '')
        if r.get('wikidata_qid') or lat or lon:
            method = (r.get('coord_source') or '').split(':')[0] or ('none' if not lat else 'unknown')
            enrich.append([r['id'], r.get('wikidata_qid', ''), r.get('wikidata_label', ''), num_or_blank(lat), num_or_blank(lon),
                           method, r.get('coord_source', ''), r.get('coord_note', ''), 'enrichment', 1])
    return places, enrich

PLACE_HEAD = ['place_id', 'name_printed', 'variants', 'type', 'group_printed', 'parent_place_id', 'status_source',
              'source', 'notes', 'layer', 'needs_review']
ENRICH_HEAD = ['place_id', 'wikidata_qid', 'wikidata_label', 'lat', 'lon', 'coord_method', 'coord_source', 'coord_note',
               'layer', 'needs_review']

def build_entities(out_dir_in):
    rows_out = []
    for fn, etype in ENTITY_FILES.items():
        p = os.path.join(out_dir_in, fn + '.csv')
        if not os.path.exists(p):
            continue
        for r in read_csv(p):
            base = {'id', 'type', 'canonical_he', 'group_or_region', 'variants', 'status', 'source', 'notes'}
            extra = {k: v for k, v in r.items() if k not in base and v not in (None, '')}
            rows_out.append([r['id'], etype, r['canonical_he'], r.get('group_or_region', ''), r.get('variants', ''),
                             r.get('status', ''), r.get('source', ''), r.get('notes', ''),
                             json.dumps(extra, ensure_ascii=False) if extra else '', 'editorial',
                             1 if r.get('status') in AI_STATUSES else 0])
    return rows_out

ENT_HEAD = ['entity_id', 'entity_type', 'canonical_he', 'group', 'variants', 'status_source', 'source', 'notes',
            'extra_json', 'layer', 'needs_review']

def build_founding(out_dir_in):
    p = os.path.join(out_dir_in, 'שנות_ייסוד.csv')
    out = []
    if not os.path.exists(p):
        return out
    for r in read_csv(p):
        pid = r.get('מזהה_מושבה', '')
        out.append([pid, 'primary', r['מושבה_כמודפס'], r['שנה_כמודפס'], r['שנה_עברית'], num_or_blank(r['שנה_מספרית']),
                    r['שנה_לועזית'], r['הערה'], r['יחידה'], r['עמוד_PDF'], 'book', 0])
        for kind, tok, y, clause in secondary_dates(r['הערה']):
            out.append([pid, 'secondary:' + kind, r['מושבה_כמודפס'], tok, tok, y, gregorian_label(y), clause,
                        r['יחידה'], r['עמוד_PDF'], 'book', 1])
    # Jerusalem neighbourhoods: city table 1 ('השכונות. א. זמן הוסדן'), column 'זמן הוסדה (מורחב)' = the printed
    # value with ditto marks (") expanded by the pipeline. Expanded dittos are an editorial step -> needs_review=1.
    p = os.path.join(out_dir_in, 'טבלאות_ערים.csv')
    if os.path.exists(p):
        rows = [r for r in read_csv(p) if r['יחידה'] == 'A-JERUSALEM' and r['טבלה'] == '1'
                and r['עמודה'] in ('זמן הוסדה', 'זמן הוסדה (מורחב)') and r.get('מזהה_שורה')]
        printed = {r['מזהה_שורה']: r['ערך_כפי_שהודפס'] for r in rows if r['עמודה'] == 'זמן הוסדה'}
        for r in rows:
            if r['עמודה'] != 'זמן הוסדה (מורחב)':
                continue
            pid, val = r['מזהה_שורה'], r['ערך_כפי_שהודפס']
            y = hebrew_year(val)
            ditto = printed.get(pid, '') != val
            note = 'טבלת השכונות 1א' + (f' (בדפוס: {printed.get(pid, "")}, הורחב מכנ"ל)' if ditto else '')
            if val == 'עתיק':
                note += '; "עתיק" כמודפס'
            out.append([pid, 'primary', r['שורה_כמודפסת'], printed.get(pid, val), val if y else '', y or '',
                        gregorian_label(y), note, 'A-JERUSALEM', r['עמוד_PDF'], 'book', 1 if ditto else 0])
    # the book's own errata (PDF 237) for founding years, kept in the corrections sheet (column 'שנת ייסוד'): the corrected
    # year replaces the derived numeric year; the printed year stays in year_printed (audit V36-004, 2026-12-02)
    p = os.path.join(out_dir_in, 'תיקונים.csv')
    if os.path.exists(p):
        names = {}
        for r in read_csv(os.path.join(out_dir_in, 'ישויות_מקומות.csv')):
            for n in [r['canonical_he']] + [v for v in r.get('variants', '').split('|') if v]:
                names.setdefault(_nm(n), set()).add(r['id'])
        for c in read_csv(p):
            if c['עמודה'] != 'שנת ייסוד' or not hebrew_year(c['מתוקן']):
                continue
            for f in out:
                if f[1] == 'primary' and f[0] in names.get(_nm(c['שורה']), ()) and f[3] == c['כפי_שהודפס']:
                    y = hebrew_year(c['מתוקן'])
                    f[4], f[5], f[6] = c['מתוקן'], y, gregorian_label(y)
                    f[7] = (f[7] + '; ' if f[7] else '') + f"בדפוס {c['כפי_שהודפס']}; תוקן ל-{c['מתוקן']} לפי לוח התיקונים של הספר: {c['נימוק']}"
                    f[11] = 1
    return out

FOUND_HEAD = ['place_id', 'kind', 'place_printed', 'year_printed', 'year_hebrew', 'year_numeric', 'year_gregorian',
              'note', 'unit', 'pdf_page', 'layer', 'needs_review']

def build_colony_observations(out_dir_in):
    out = []
    for tab, (dim, cols) in COLONY_TABS.items():
        p = os.path.join(out_dir_in, tab + '.csv')
        if not os.path.exists(p):
            continue
        for r in read_csv(p):
            for c in cols:
                printed = r.get(c + '_כפי_שהודפס', '')
                value = num_or_blank(r.get(c, ''))
                key = ('colony_page', r['חוברת'], r['עמוד_PDF'], dim, r['קטגוריה_כמודפסת'], c)
                out.append([sha(*key), 'colony_page', '', r['חוברת'], r['עמוד_PDF'], r.get('עמוד_מודפס', ''), dim, tab, '',
                            '', r.get('מזהה_מושבה', ''), 'place', r['מושבה_כמודפס'], r['קטגוריה_כמודפסת'],
                            r.get('מזהה_קטגוריה', ''), c, 'general', printed, value, 'book', ''])
    return out

OBS_HEAD = ['obs_id', 'source_family', 'unit', 'booklet', 'pdf_page', 'printed_page', 'dimension', 'table_title',
            'section', 'split', 'place_id', 'scope_level', 'place_printed', 'category_printed', 'category_id',
            'column_name', 'population_scope', 'value_printed', 'value_num', 'layer', 'row_entity_id']

def _nm(s):
    return re.sub(r'[\s\-־]+', ' ', str(s or '')).strip()

def build_long_observations(out_dir_in, places, unit_places):
    """Place of each long row (verified against the real pipeline output, 2026-12-01):
    1. the row id is a place (colony / city / neighbourhood) -> that place;
    2. city tables: the category id is a place (e.g. Jaffa professions by neighbourhood, Hebron 'העדות') -> that place;
    3. city tables: otherwise the unit's city (config/unit_places.json; for multi-town units the town named in the
       title/section). By-community tables of a city are about that city, so they are place level too;
    4. chapter tables: a row label equal to a colony's printed name or variant (summary 'לפי המושבות' rows without id);
    5. otherwise unit level (chapter 'לפי העדות' blocks, entry tables, totals)."""
    pinfo = {p[0]: p for p in places}
    by_name = {}
    for p in places:
        if p[3] in ('city', 'colony'):
            for n in [p[1]] + [v for v in p[2].split('|') if v]:
                by_name.setdefault(_nm(n), set()).add(p[0])
    out, seen = [], {}
    for fn, fam in LONG_FILES.items():
        p = os.path.join(out_dir_in, fn + '.csv')
        if not os.path.exists(p):
            continue
        for r in read_csv(p):
            unit = r['יחידה']
            rid = r.get('מזהה_שורה', '')
            cid = r.get('מזהה_קטגוריה', '')
            split = r.get('פילוח', '')
            section = r.get('חלק', '')
            place, level = '', 'unit'
            if rid in pinfo and pinfo[rid][3] in ('colony', 'neighborhood', 'city'):
                place, level = rid, 'place'
            elif fam == 'city' and cid in pinfo and pinfo[cid][3] in ('neighborhood', 'city'):
                place, level = cid, 'place'
            elif fam == 'city':
                up = unit_places.get(unit)
                if isinstance(up, str):
                    place, level = up, 'place'
                elif isinstance(up, list):                     # several towns in one unit: resolve from the title/section
                    txt = _nm(section + ' ' + r.get('כותרת', ''))
                    alias = unit_places.get('_aliases', {})
                    hits = [pid for pid in up if pinfo.get(pid) and any(
                        _nm(n) and _nm(n) in txt for n in [pinfo[pid][1]] + pinfo[pid][2].split('|') + alias.get(pid, []))]
                    if len(hits) == 1:
                        place, level = hits[0], 'place'
            elif fam == 'chapter' and 'עד' not in split:
                hits = by_name.get(_nm(r['שורה_כמודפסת']), set())
                if len(hits) == 1:
                    place, level = next(iter(hits)), 'place'
            key = (fam, unit, r['עמוד_PDF'], r['טבלה'], r.get('כותרת', ''), r.get('ממד', ''), section, split,
                   r['שורה_כמודפסת'], r['קטגוריה_כמודפסת'], r['עמודה'])
            n = seen.get(key, 0)                               # identical printed coordinates: keep both, ordinal suffix
            seen[key] = n + 1
            if n:
                key = key + (n,)
            out.append([sha(*key), fam, unit, r['חוברת'], r['עמוד_PDF'], r.get('עמוד_מודפס', ''), r.get('ממד', ''),
                        r.get('כותרת', ''), section, split, place, level, r['שורה_כמודפסת'], r['קטגוריה_כמודפסת'],
                        r.get('מזהה_קטגוריה', ''), r['עמודה'], scope_of(unit, r.get('כותרת', '')), r.get('ערך_כפי_שהודפס', ''),
                        num_or_blank(r.get('ערך', '')), 'book', rid if rid and rid != place else ''])
    return out

def build_census_events(out_dir_in):
    """Heuristic: the 'order' table of the entry chapter (סדור הספירה): place, month, year, notes, one long row per cell."""
    p = os.path.join(out_dir_in, 'סדר_כניסה.csv')
    if not os.path.exists(p):
        return []
    groups = defaultdict(dict)
    for r in read_csv(p):
        if str(r.get('טבלה', '')).strip().lower() != 'order':
            continue
        groups[(r['יחידה'], r['עמוד_PDF'], r['שורה_כמודפסת'], r.get('מזהה_שורה', ''))][r['עמודה']] = r.get('ערך_כפי_שהודפס', '')
    out = []
    for (unit, page, place_printed, pid), cells in groups.items():
        month = next((v for k, v in cells.items() if 'חודש' in k), '')
        year = next((v for k, v in cells.items() if 'שנה' in k), '')
        note = next((v for k, v in cells.items() if 'הערות' in k), '')
        used = {k for k in cells if 'חודש' in k or 'שנה' in k or 'הערות' in k}
        extra = {k: v for k, v in cells.items() if k not in used and v}
        out.append([pid, place_printed, month, year, hebrew_year(year) or '', gregorian_label(hebrew_year(year)),
                    note, json.dumps(extra, ensure_ascii=False) if extra else '', unit, page, 'book', 1])
    return out

CENSUS_HEAD = ['place_id', 'place_printed', 'month_printed', 'year_printed', 'year_numeric', 'year_gregorian',
               'note', 'extra_json', 'unit', 'pdf_page', 'layer', 'needs_review']

def build_age_at_census(founding, events, places=()):
    """Age at census = census year - founding year (Hebrew years, both as printed). A neighbourhood has no census
    row of its own: it takes its city's census event (census_place_id shows which), needs_review=1."""
    ev = {}
    for e in events:
        if e[0] and e[4]:
            ev.setdefault(e[0], e)
    parent = {p[0]: p[5] for p in places if p[5]}
    out = []
    for f in founding:
        pid = f[0]
        src = pid if pid in ev else parent.get(pid, '')
        if src in ev and f[5] != '':
            c, y = int(ev[src][4]), int(float(f[5]))
            out.append([pid, f[1], y, c, c - y, src, 'computed', 0 if src == pid else 1])
    return out

def build_printed_vs_computed(obs):
    """Chapter tables: the printed total row ('סך-הכל' block) against the sum of the rows of the same table,
    once over the colonies ('לפי המושבות') and once over the communities ('לפי העדות'). Values as printed
    (errors included), so a gap shows a printing inconsistency or a different grouping."""
    TOT = {'סך-הכל', 'ס"ה', 'סה"כ', 'סך הכל'}
    printed, sums = {}, defaultdict(lambda: [0.0, 0])
    for o in obs:
        if o[1] != 'chapter' or o[18] == '':
            continue
        k = (o[2], o[4], o[6], o[7], o[8], o[13], o[15])
        if o[9] == 'סך-הכל':
            printed[k] = (o[17], float(o[18]), o[5])
        elif o[9] in ('לפי המושבות', 'לפי העדות') and o[12] not in TOT:
            basis = 'places' if o[9] == 'לפי המושבות' else 'communities'
            sums[k + (basis,)][0] += float(o[18]); sums[k + (basis,)][1] += 1
    out = []
    for k, (tot, n) in sorted(sums.items()):
        if k[:7] not in printed:
            continue
        pp, pv, ppage = printed[k[:7]]
        out.append([k[0], k[1], ppage, k[2], k[3], k[4], k[5], k[6], k[7], n, pp, pv, tot, tot - pv, 'computed', 0])
    return out

PVC_HEAD = ['unit', 'pdf_page', 'printed_page', 'dimension', 'table_title', 'section', 'category_printed',
            'column_name', 'basis', 'n_rows', 'printed_total', 'printed_total_num', 'computed_sum', 'difference',
            'layer', 'needs_review']

AGE_HEAD = ['place_id', 'founding_kind', 'founding_year', 'census_year', 'age_at_census', 'census_place_id', 'layer',
            'needs_review']

def build_simple(out_dir_in):
    res = {}
    p = os.path.join(out_dir_in, 'תיקונים.csv')
    res['corrections'] = ([[r['עמוד_PDF'], r['טבלה'], r['שורה'], r['עמודה'], r['כפי_שהודפס'], r['מתוקן'], r['נימוק'],
                            'editorial', 1] for r in read_csv(p)] if os.path.exists(p) else [])
    p = os.path.join(out_dir_in, 'דגלים.csv')
    res['flags'] = ([[r['עמוד_PDF'], r['מושבה'], r['טבלה'], r['שורה'], r['עמודה'], r['סיבה'], 'editorial', 1]
                     for r in read_csv(p)] if os.path.exists(p) else [])
    p = os.path.join(out_dir_in, 'עמודים.csv')
    res['pages'] = ([[r['חוברת'], r['עמוד_PDF'], r.get('עמוד_מודפס', ''), r['מושבה_כמודפס'], r.get('מזהה_מושבה', ''),
                      r.get('בתי_אב_במושבה', ''), r.get('נפשות_במושבה', ''), r.get('משפחה', ''), r.get('סטטוס', ''),
                      r.get('בדיקות_שנכשלו', ''), r.get('בדיקות_שנכשלו_אחרי_תיקון', ''), 'book']
                     for r in read_csv(p)] if os.path.exists(p) else [])
    checks = []
    for fn in ('בדיקות', 'בדיקות_פרק', 'בדיקות_ערים', 'בדיקות_סדר_כניסה'):
        p = os.path.join(out_dir_in, fn + '.csv')
        if not os.path.exists(p):
            continue
        for r in read_csv(p):
            checks.append([fn, r.get('יחידה', ''), r.get('עמוד_PDF', ''), r.get('טבלה', ''), r.get('בדיקה', ''),
                           r.get('מיקום', ''), r.get('פירוט', '') or r.get('שורה', ''), 'editorial', 1])
    res['checks'] = checks
    return res

CORR_HEAD = ['pdf_page', 'table', 'row', 'col', 'printed', 'corrected', 'reason', 'layer', 'needs_review']
FLAG_HEAD = ['pdf_page', 'place_printed', 'table', 'row', 'col', 'reason', 'layer', 'needs_review']
PAGE_HEAD = ['booklet', 'pdf_page', 'printed_page', 'place_printed', 'place_id', 'households', 'persons', 'family',
             'status', 'failed_checks', 'failed_checks_after_corrections', 'layer']
CHECK_HEAD = ['source_file', 'unit', 'pdf_page', 'table', 'check', 'location', 'detail', 'layer', 'needs_review']
SOURCE_HEAD = ['unit', 'booklet', 'pdf_page', 'printed_page', 'dimension', 'table_title', 'source_family', 'layer']

def build_sources(obs):
    seen = {}
    for o in obs:
        k = (o[2], o[3], o[4], o[5], o[6], o[7], o[1])
        seen[k] = True
    return [list(k) + ['book'] for k in sorted(seen)]


def build_translations():
    """data/translations.csv: UI strings (config/i18n_ui.json), dimensions, groups (config/*.json) and the terms
    (entities, places, labels, table titles) from config/translations_en.csv. The printed Hebrew is kept as is."""
    seed = load_cfg('i18n_seed.json').get('ui', {})
    out = []
    for k, v in load_cfg('i18n_ui.json').items():
        if k.startswith('_'):
            continue
        provided = k in seed
        out.append(['ui:' + k, v[0], v[1], 'provided' if provided else 'machine_translated', 'editorial',
                    0 if provided else 1, 'spec' if provided else 'claude'])
    for k, v in load_cfg('dimensions.json').items():
        if not k.startswith('_'):
            out.append(['dim:' + k, v['he'], v['en'], 'machine_translated', 'editorial', 1, 'claude'])
    for k, v in load_cfg('regions.json').items():
        if not k.startswith('_'):
            out.append(['group:' + k, k, v['en'], 'machine_translated', 'editorial', 1, 'claude'])
    seen = {r[0] for r in out}
    p = os.path.join(CFG, 'translations_en.csv')
    if os.path.exists(p):
        for r in read_csv(p):
            if r['key'] not in seen:
                seen.add(r['key'])
                out.append([r['key'], r['he'], r['en'], 'machine_translated', 'editorial', 1,
                            r.get('translated_by', '') + (' (uncertain)' if r.get('uncertain') == '1' else '')])
    return out

TR_HEAD = ['key', 'he', 'en', 'status', 'layer', 'needs_review', 'translated_by']

# ---------------------------------------------------------------- sqlite
REAL_COLS = {'lat', 'lon', 'value_num', 'year_numeric', 'founding_year', 'census_year', 'age_at_census',
             'printed_total_num', 'computed_sum', 'difference'}

def build_sqlite(out_dir, tables):
    path = os.path.join(out_dir, 'census.sqlite')
    if os.path.exists(path):
        os.remove(path)
    con = sqlite3.connect(path)
    for name, (head, rows) in tables.items():
        cols = ', '.join(f'"{h}" {"REAL" if h in REAL_COLS else "TEXT"}' for h in head)
        con.execute(f'CREATE TABLE "{name}" ({cols})')
        con.executemany(f'INSERT INTO "{name}" VALUES ({",".join("?" * len(head))})',
                        [[(float(v) if h in REAL_COLS and str(v).strip() != '' else (None if h in REAL_COLS else v))
                          for h, v in zip(head, row)] for row in rows])
    con.commit()
    con.close()

# ---------------------------------------------------------------- main
def inspect(src):
    for f in sorted(os.listdir(src)):
        if f.endswith('.csv'):
            with open(os.path.join(src, f), encoding='utf-8-sig', newline='') as fh:
                rd = csv.reader(fh)
                head = next(rd, [])
                n = sum(1 for _ in rd)
            print(f'{f}: {n} rows | {", ".join(head)[:140]}')

def default_pipeline():
    p = load_cfg('paths.json')['pipeline']
    return p if os.path.isabs(p) else os.path.normpath(os.path.join(HERE, p))

def main(pipeline=None, out='data', do_inspect=False):
    src = find_output(pipeline or default_pipeline())
    if do_inspect:
        inspect(src)
        return
    os.makedirs(out, exist_ok=True)
    unit_places = load_cfg('unit_places.json')
    places, enrich = build_places(src)
    entities = build_entities(src)
    founding = build_founding(src)
    obs = build_colony_observations(src) + build_long_observations(src, places, unit_places)
    events = build_census_events(src)
    age = build_age_at_census(founding, events, places)
    simple = build_simple(src)
    tables = {
        'places': (PLACE_HEAD, places), 'place_enrichment': (ENRICH_HEAD, enrich), 'entities': (ENT_HEAD, entities),
        'place_founding': (FOUND_HEAD, founding), 'census_events': (CENSUS_HEAD, events),
        'observations': (OBS_HEAD, obs), 'sources': (SOURCE_HEAD, build_sources(obs)),
        'corrections': (CORR_HEAD, simple['corrections']), 'flags': (FLAG_HEAD, simple['flags']),
        'pages': (PAGE_HEAD, simple['pages']), 'checks': (CHECK_HEAD, simple['checks']),
        'age_at_census': (AGE_HEAD, age),
        'printed_vs_computed': (PVC_HEAD, build_printed_vs_computed(obs)),
        'translations': (TR_HEAD, build_translations()),
    }
    for name, (head, rows) in tables.items():
        write_csv(os.path.join(out, name + '.csv'), head, rows)
    build_sqlite(out, tables)
    for name, (head, rows) in tables.items():
        print(f'{name}: {len(rows)} rows')
    return {k: len(v[1]) for k, v in tables.items()}

if __name__ == '__main__':
    args = sys.argv[1:]
    kw = {'pipeline': None, 'out': os.path.join(HERE, 'data'), 'do_inspect': False}
    i = 0
    while i < len(args):
        if args[i] == '--pipeline': kw['pipeline'] = args[i + 1]; i += 2
        elif args[i] == '--out': kw['out'] = args[i + 1]; i += 2
        elif args[i] == '--inspect': kw['do_inspect'] = True; i += 1
        else: raise SystemExit(f'unknown argument {args[i]}')
    main(**kw)
