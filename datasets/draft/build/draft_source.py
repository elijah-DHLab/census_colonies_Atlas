"""The draft data (census_draft/output/draft_colonies.csv + draft_cities.csv) in the shape of the atlas tables.

Read-only: the draft folder is configured in config/paths.json ("draft") and only read. Nothing is copied into the app.
Places, entities, founding years and census dates come from the pipeline (the printed book is authoritative for names),
exactly as in the printed atlas (v3.6); the cells come from the draft.

Mapping of a draft cell (one row of draft_*.csv) to an observation (OBS_HEAD of build_data.py):
  form (pre-printed form of one unit)  -> source_family 'colony_page', table_title = the colony-tab name of the dimension
                                          (עדות, גודל_בתי_אב, ...), column names as in the printed colony pages
                                          (בתי_אב, נפשות, זכרים, נקבות, סהכ, הורים, בנים, הורים_סהכ, בנים_סהכ).
                                          Forms of one community (workers by community) -> chapter table 'לפי העדות'.
  wide (summary table by colony / by neighbourhood) -> 'chapter' (colonies) or 'city' (Jaffa), split 'לפי המושבות' /
                                          'לפי השכונות', place = the row; total rows are unit level.
  crosstab (topic x community, workers) -> 'chapter', split 'לפי העדות', unit level.
Population (population_scope): the draft's own scope ids, except that the population of the place as the draft counted
it is 'general' (colonies: general_incl_exiles; Jaffa: jaffa_5677), because the site computes its measures on 'general'.
NOTE: in the colonies 'general' INCLUDES the Jaffa exiles who lived there (the print excluded them).
Values: value_printed as typed in the draft ('[-]' dash, '<v>' a typed value that the draft's arithmetic corrects, '[?]'
unreadable); value_num the typed number. Corrections -> corrections table; open draft issues -> flags table.
"""
import csv, hashlib, json, os, re
from collections import defaultdict

SCOPE = {'general_incl_exiles': 'general', 'jaffa_5677': 'general'}
TAB = {'A': 'עדות', 'B': 'גודל_בתי_אב', 'C': 'מצב_משפחתי', 'D': 'מין_וגיל', 'E': 'זמן_במקום', 'F': 'זמן_בארץ',
       'G': 'שפת_דיבור', 'H': 'ארץ_לידה', 'I': 'ארץ_מוצא', 'J': 'פרנסות', 'R': 'גולי_יפו_לפי_מושבות'}
DIM_HE = {'A': 'העדות', 'B': 'גודל בתי האב', 'C': 'המצב המשפחתי', 'D': 'המין והגיל', 'E': 'זמן הישיבה במקום',
          'F': 'זמן הישיבה בארץ', 'G': 'שפת הדבור', 'H': 'ארץ המולדת', 'I': 'ארץ בואם', 'J': 'הפרנסות',
          'R': 'גולי יפו לפי מושבת המגורים'}
EXTRA_DIM = {'jaffa_exiles_by_colony': 'R', 'work_types': 'J', 'language_by_family': 'G', 'age_grouped': 'D',
             'years_country_x_community': 'F', 'years_place_x_community': 'E', 'vaad_size': 'B'}
COL_PAGE = {'families': 'בתי_אב', 'persons': 'נפשות', 'males': 'זכרים', 'females': 'נקבות', 'total': 'סהכ',
            'parents': 'הורים', 'children': 'בנים'}
COL_EF = {'total': 'סהכ', 'parents': 'הורים_סהכ', 'children': 'בנים_סהכ'}
COL_LONG = {'families': 'בתי-אב', 'persons': 'נפשות', 'males': 'זכרים', 'females': "נקב'", 'total': 'ס"ה',
            'parents': 'הורים', 'children': 'בנים'}
TOTAL_ROWS = {'total', 'grand', 'sum16'}
BOOKLET = {'A': 'טיוטה-מושבות', 'B': 'טיוטה-מושבות', 'C': 'טיוטה-ערים'}
UNIT = {'A': 'A-JUDEA', 'B': 'A-WORKERS', 'C': 'A-JAFFA'}   # the printed units these draft parts correspond to (booklet marks the draft)


def sha(*parts):
    return hashlib.sha1('|'.join(str(p) for p in parts).encode('utf-8')).hexdigest()[:12]


def read_csv(p):
    with open(p, encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))


def dim_of(r):
    return r['atlas_dimension'] or EXTRA_DIM.get(r['dimension'], '')


def page_of(r):
    return str(r['pdf_page']).split('-')[0]


def special_title(r):
    s = r['population_scope']
    if s == 'tel_aviv_5675': return ' (תל-אביב בשנת תרע"ה)'
    if s == 'vaad_mekhalkel_5676': return ' (לפי ספרי ועד המכלכלת, סיון תרע"ו)'
    if s == 'jaffa_exiles': return ' (גולי יפו)'
    if s == 'jaffa_returned_exiles': return ' (שבי הגולה)'
    if s in ('general_excl_exiles', 'general_excl_exiles_wanderers', 'jerusalem_wanderers'): return f' ({r["population_name_he"]})'
    if r['community']: return f' ({r["community"]})'
    return ''


def build(draft_dir):
    rows = read_csv(os.path.join(draft_dir, 'draft_colonies.csv')) + read_csv(os.path.join(draft_dir, 'draft_cities.csv'))
    obs, corr, flags, pages = [], [], [], {}
    seen = defaultdict(int)
    draft_root = os.path.dirname(os.path.abspath(draft_dir))
    open_text = {}
    for r in rows:
        d = dim_of(r)
        if not d:
            continue
        part, kind, page = r['part'], r['source_kind'], page_of(r)
        pop = SCOPE.get(r['population_scope'], r['population_scope'])
        cat = 'סך-הכל' if r['category'] == 'total' else r['category']
        pid = r['place_id']
        if kind == 'form' and not r['community']:
            fam, unit, split, section = 'colony_page', '', '', ''
            title = TAB[d] + special_title(r)
            place_printed, cat_printed = r['unit_draft'], cat
            col = (COL_EF if d in 'EF' else COL_PAGE)[r['measure']]
            level = 'place' if pid else 'unit'
            if not pid: unit = UNIT[part]
        else:
            fam = 'city' if part == 'C' else 'chapter'
            unit = UNIT[part]
            col = COL_LONG[r['measure']]
            if kind == 'wide':
                split = 'לפי השכונות' if part == 'C' else 'לפי המושבות'
                rowname = r['unit_draft']
                place_printed = 'סך-הכל' if rowname in TOTAL_ROWS else ('16 המושבות' if rowname == 'sum16' else rowname)
                if rowname == 'sum16': place_printed = '16 המושבות (בלי הר טוב ומוצא)'
                cat_printed = cat
                pid = '' if rowname in TOTAL_ROWS or rowname == 'sum16' else pid
                if part == 'C' and rowname == 'בלתי-מסומן': pid = ''
            else:   # crosstab, or a form of one community: rows = communities
                split = 'לפי העדות'
                place_printed, cat_printed = (r['community'] or 'סך-הכל'), cat
                pid = ''
            section = ''
            title = ('מושבות יהודה' if part == 'A' else 'פועלי יהודה' if part == 'B' else 'יפו') + ' – ' + DIM_HE[d] + special_title(r)
            if kind == 'form': title = 'פועלי יהודה – ' + DIM_HE[d] + ' (טופס לפי עדה)'
            level = 'place' if pid else 'unit'
        key = (fam, unit, page, d, title, split, place_printed, cat_printed, col)
        n = seen[key]; seen[key] += 1
        if n: key = key + (n,)
        vp = r['value_printed']
        vp = '[?]' if vp in ('?', '<?>') else vp
        obs.append([sha(*key), fam, unit, BOOKLET[part], page, '', d, title, section, split, pid, level, place_printed,
                    cat_printed, r['entity_id'], col, pop, vp, r['value_num'], 'book'])
        if r['value_corrected'] != '':
            if fam == 'colony_page':
                corr.append([page, title, cat_printed, col, r['value_num'], r['value_corrected'], r['correction_reason'], 'editorial', 1])
            else:
                corr.append([page, title, place_printed, cat_printed + '|' + col, r['value_num'], r['value_corrected'],
                             r['correction_reason'], 'editorial', 1])
        if r['open_issue'] == '1':
            src = os.path.join(draft_root, r['source_file'])
            if src not in open_text:
                try:
                    j = json.load(open(src, encoding='utf-8')); open_text[src] = '; '.join(j.get('open_issues', []) + [n_ for n_ in j.get('notes', []) if 'OPEN' in n_ or 'open' in n_][:1])
                except (OSError, ValueError):
                    open_text[src] = ''
            k = (page, title, place_printed)
            if k not in pages.setdefault('_flags', set()):
                pages['_flags'].add(k)
                flags.append([page, place_printed, title, '*', '*', 'בעיה פתוחה בטיוטה (לא ניתנת להכרעה בחשבון): ' + (open_text[src] or r['source_file']),
                              'editorial', 1])
        # size of a place = the total row of the household-size section of its general form
        if fam == 'colony_page' and pid and pop == 'general' and d == 'B' and cat == 'סך-הכל':
            pg = pages.setdefault(('pg', page, pid), [BOOKLET[part], page, '', place_printed, pid, '', '', 'draft_form', 'read', '', ''])
            if r['measure'] == 'families': pg[5] = r['value_corrected'] or r['value_num']
            if r['measure'] == 'persons': pg[6] = r['value_corrected'] or r['value_num']
    page_rows = [v + ['book'] for k, v in pages.items() if k != '_flags']
    return obs, corr, flags, page_rows
