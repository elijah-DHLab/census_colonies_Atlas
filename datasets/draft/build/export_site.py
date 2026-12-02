"""Export the database tables (data/*.csv) to the static site's data files (site/data/).

Usage: python build/export_site.py [--data data] [--site site]

site/data/ and site/assets/ are generated (not edited, not committed); the hand-written site is
site/index.html, site/verify-q7m3.html, site/css/, site/js/ and site/vendor/ (Leaflet 1.9.4).

Output (all JSON, UTF-8):
  meta.json            data version, counts, dimensions, groups, units, census-date warnings
  i18n.json            translations (UI strings + terms), from data/translations.csv
  places.json          one compact record per place (first-load file)
  place/<id>.json      every table cell that belongs to the place, grouped by printed table
  unit/<unit>.json     the unit-level tables of a chapter / city unit / entry unit + printed_vs_computed
  dim/<code>.json      for each content dimension: one preferred table per place and population (query, region)
  xtabs.json           availability matrix and the list of printed cross-tabulations, built from the cells
  review.json          the verification queue (flags, corrections, sum checks, model decisions, enrichment, ...)

Shards are string-table encoded: {"S": [strings], "T": [tables]}; a cell is [section, row, category, column,
printed, value, category_id, flag?] where section/row/category/column/category_id are indices into S and flag is
'p' (printed error), 'q' (unreadable), 'c<i>' (correction i) or 'f<i>' (flag i). The script checks the weight budget and exits 1 if
it is exceeded (first load 500 KB gzip, one shard 150 KB gzip, whole site 40 MB).
"""
import csv, gzip, hashlib, json, os, re, shutil, sys
from collections import defaultdict, OrderedDict

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOT = {'סך-הכל', 'ס"ה', 'סה"כ', 'סך הכל', 'סהכ'}
HH_COLS = {'בתי-אב', 'בתי_אב'}
P_COLS = {'נפשות'}
SCOPES = ('general', 'yemenites', 'workers')
REFERENCED_UNITS = ('A-ENTRY', 'A-JAFFA', 'A-JERUSALEM', 'A-JUDEA', 'A-WORKERS', 'A-YEMENITES', 'B-ENTRY', 'B-LOWER-GALILEE',
                    'B-SAMARIA', 'B-UPPER-GALILEE', 'B-WORKERS', 'B-YEMENITES')   # unit names used in site/js


def clean_dir(path):
    """Remove old exported files (files only: Dropbox/OneDrive may hold a lock on the folders themselves)."""
    import time
    os.makedirs(path, exist_ok=True)
    for root, _, files in os.walk(path):
        for f in files:
            for attempt in range(5):
                try:
                    os.remove(os.path.join(root, f))
                    break
                except PermissionError:
                    time.sleep(0.5)


def read(data, name):
    p = os.path.join(data, name + '.csv')
    if not os.path.exists(p):
        return []
    with open(p, encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(',', ':'), sort_keys=False)


def gz_size(path):
    with open(path, 'rb') as fh:
        return len(gzip.compress(fh.read(), 9))


def num(v):
    try:
        f = float(v)
        return int(f) if f == int(f) else f
    except (TypeError, ValueError):
        return None


# ------------------------------------------------------------------ content dimension
TITLE_DIM = [('עדות', 'A'), ('העדה', 'A'), ('כולל', 'P'), ('נתינ', 'Q'), ('גודל', 'B'), ('גדל', 'B'), ('מצב', 'C'),
             ('מין', 'D'), ('גיל', 'D'), ('שפ', 'G'), ('פרנס', 'J')]


def content_dim(o):
    """The dimension the cell is about. Jerusalem/Jaffa neighbourhood tables are coded R (rows = neighbourhoods);
    their content is read from the title (העדות -> A, הכוללים -> P ...)."""
    d = o['dimension']
    if d != 'R':
        return d
    for kw, code in TITLE_DIM:
        if kw in o['table_title']:
            return code
    return 'R'


YEAR_IN_TITLE = re.compile(r'בשנת\s+(ת[א-ת]{0,2}["״]?[א-ת])')


def hyear(tok):
    v = {'א': 1, 'ב': 2, 'ג': 3, 'ד': 4, 'ה': 5, 'ו': 6, 'ז': 7, 'ח': 8, 'ט': 9, 'י': 10, 'כ': 20, 'ך': 20, 'ל': 30,
         'מ': 40, 'ם': 40, 'נ': 50, 'ן': 50, 'ס': 60, 'ע': 70, 'פ': 80, 'ף': 80, 'צ': 90, 'ץ': 90, 'ק': 100, 'ר': 200,
         'ש': 300, 'ת': 400}
    return 5000 + sum(v.get(c, 0) for c in tok)


def is_historical(o, census_year=5676):
    """A table about an earlier year than the census (e.g. 'עכו, א. בשנת תר"ך', 'בשנים קודמות', 'לפני המלחמה').
    Such tables stay in the place card, but never stand for the place's census-time figures."""
    t = o['table_title']
    if o['dimension'] == 'S' or 'שנים קודמות' in t or 'בשנים הקודמות' in t or 'לפני המלחמה' in t or 'לפני ה' in t:
        return True
    m = YEAR_IN_TITLE.search(t)
    if m and hyear(m.group(1)) < (census_year or 5676) - 1:
        return True
    return False


def table_key(o):
    return (o['source_family'], o['unit'], o['pdf_page'], o['dimension'], o['table_title'], o['split'])


class Shard:
    """String-table encoded shard."""

    def __init__(self):
        self.S, self.ix, self.T = [], {}, []

    def s(self, x):
        x = x or ''
        if x not in self.ix:
            self.ix[x] = len(self.S)
            self.S.append(x)
        return self.ix[x]

    def add_table(self, meta, cells):
        enc = [[self.s(o['section']), self.s(o['place_printed']), self.s(o['category_printed']), self.s(o['column_name']),
                o['value_printed'], num(o['value_num']), self.s(o['category_id'])] + ([o['_flag']] if o.get('_flag') else [])
               for o in cells]
        self.T.append(dict(meta, c=enc))
        return len(self.T) - 1

    def obj(self, **extra):
        return dict(extra, S=self.S, T=self.T)


def table_meta(o, place_level):
    return {'id': hashlib.sha1('|'.join(table_key(o)).encode('utf-8')).hexdigest()[:10],
            'f': o['source_family'], 'u': o['unit'], 'b': o['booklet'], 'pdf': o['pdf_page'], 'pp': o['printed_page'],
            'd': o['dimension'], 'cd': content_dim(o), 't': o['table_title'], 'sp': o['split'],
            'pop': o['population_scope'], 'lvl': place_level, 'hist': int(is_historical(o))}


# ------------------------------------------------------------------ flags / corrections -> cells
def issue_index(corr, flags):
    """pdf_page -> list of (row label, col text, kind, idx). Best-effort cell matching for the flag icon."""
    idx = defaultdict(list)
    for i, c in enumerate(corr):
        idx[c['pdf_page']].append((c['row'], c['col'], 'c', i))
    for i, f in enumerate(flags):
        idx[f['pdf_page']].append((f['row'], f['col'], 'f', i))
    return idx


def mark_cell(o, idx):
    for row, col, kind, i in idx.get(o['pdf_page'], ()):
        labels = {o['place_printed'], o['category_printed']}
        if row in labels or (row == 'total' and (labels & TOT)):
            cols = [x for x in re.split(r'[/|]', col) if x]
            if col in ('*', 'label', '') or any(x in (o['column_name'], o['category_printed']) or
                                                x.replace(' ', '_') == o['column_name'] for x in cols):
                return f'{kind}{i}'
    if o['value_printed'].startswith('<'):
        return 'p'                                                   # printed error, kept as printed
    if o['value_printed'] == '[?]':
        return 'q'
    return ''


# ------------------------------------------------------------------ main
def main(data='data', site='site'):
    data, site = os.path.join(HERE, data) if not os.path.isabs(data) else data, \
        os.path.join(HERE, site) if not os.path.isabs(site) else site
    out = os.path.join(site, 'data')
    clean_dir(out)
    # the logo has one source (assets/); site/assets/ is generated like site/data/
    os.makedirs(os.path.join(site, 'assets'), exist_ok=True)
    shutil.copyfile(os.path.join(HERE, 'assets', 'logo_elijah_lab.svg'), os.path.join(site, 'assets', 'logo_elijah_lab.svg'))
    # the coastline is hand-made: its source is assets/coast.geojson (in v3.6 it lived only in site/data/ and clean_dir deleted it)
    shutil.copyfile(os.path.join(HERE, 'assets', 'coast.geojson'), os.path.join(out, 'coast.geojson'))

    places = read(data, 'places')
    enrich = {r['place_id']: r for r in read(data, 'place_enrichment')}
    founding = read(data, 'place_founding')
    events = read(data, 'census_events')
    ages = read(data, 'age_at_census')
    obs = read(data, 'observations')
    corr = read(data, 'corrections')
    flags = read(data, 'flags')
    checks = read(data, 'checks')
    pvc = read(data, 'printed_vs_computed')
    pages = read(data, 'pages')
    entities = read(data, 'entities')
    trans = read(data, 'translations')
    review_log = []
    rl_path = os.path.join(HERE, 'review', 'review_log.csv')
    if os.path.exists(rl_path):
        with open(rl_path, encoding='utf-8-sig', newline='') as fh:
            review_log = list(csv.DictReader(fh))

    status = {}
    for r in review_log:                                      # append-only log: the last decision per item wins
        status[(r.get('item_type', ''), r.get('item_id', ''))] = r

    def rstatus(typ, iid):
        st = status.get((typ, iid))
        return st['decision'] if st else 'pending'

    issues = issue_index(corr, flags)
    for o in obs:
        o['_flag'] = mark_cell(o, issues)

    # ---------------------------------------------------------- place sizes (households / persons)
    PINFO = {p['place_id']: p for p in places}
    size = {}
    for pg in pages:
        if pg['place_id'] and num(pg['households']) is not None:
            size[pg['place_id']] = (num(pg['households']), num(pg['persons']), 'colony_page', pg['pdf_page'])
    # other places: a total row of a table about the place; dimension A first, then R (neighbourhood tables),
    # then any other dimension except historical series / entry / misc. Within the rank the largest persons
    # value wins (a sub-total such as 'owners abroad' is always smaller than the place total).
    cyear = {}
    for e in events:
        if num(e['year_numeric']):
            cyear[e['place_id']] = num(e['year_numeric'])
    for p in places:
        if p['parent_place_id'] in cyear:
            cyear.setdefault(p['place_id'], cyear[p['parent_place_id']])
    pref = {'A': 0, 'R': 1}
    cand = defaultdict(lambda: defaultdict(dict))
    for o in obs:
        pid = o['place_id']
        if not pid or o['population_scope'] != 'general' or num(o['value_num']) is None:
            continue
        if o['dimension'] in ('S', 'U', 'V') or is_historical(o, cyear.get(pid)):
            continue
        if not ({o['category_printed'], o['place_printed']} & TOT) and o['split'] != 'סך-הכל' and o['category_id'] != pid:
            continue
        col = 'h' if o['column_name'] in HH_COLS else ('p' if o['column_name'] in P_COLS else None)
        if not col:
            continue
        rank = pref.get(o['dimension'], 2)
        cand[pid][(rank, table_key(o), o['place_printed'], o['category_printed'])][col] = num(o['value_num'])
    for pid, d in cand.items():
        if pid in size:
            continue
        opts = [(k[0], -v['p'], k) for k, v in d.items() if v.get('p') is not None]
        if opts:
            r, negp, k = min(opts)
            size[pid] = (d[k].get('h'), -negp, k[1][0], k[1][2])

    # ---------------------------------------------------------- places.json
    fnd = defaultdict(list)
    for f in founding:
        fnd[f['place_id']].append(f)
    ev = {}
    for e in events:
        ev.setdefault(e['place_id'], e)
    agemap = defaultdict(dict)
    for a in ages:
        agemap[a['place_id']][a['founding_kind']] = a
    children = defaultdict(list)
    for p in places:
        if p['parent_place_id']:
            children[p['parent_place_id']].append(p['place_id'])
    P = []
    for p in places:
        pid = p['place_id']
        e = enrich.get(pid, {})
        ce = ev.get(pid) or (ev.get(p['parent_place_id']) if p['parent_place_id'] else None)
        sz = size.get(pid)
        rec = OrderedDict(id=pid, n=p['name_printed'], v=p['variants'], t=p['type'], g=p['group_printed'],
                          par=p['parent_place_id'], nr=int(p['needs_review'] or 0))
        if e.get('lat') and e.get('lon'):
            rec['ll'] = [round(float(e['lat']), 5), round(float(e['lon']), 5)]
        rec['cm'] = e.get('coord_method') or 'none'
        if e.get('wikidata_qid'):
            rec['q'] = e['wikidata_qid']
        if e.get('wikidata_label'):
            rec['ql'] = e['wikidata_label']
        if e.get('coord_note'):
            rec['cn'] = e['coord_note']
        # f: [kind, year (Hebrew; a printed ditto mark is shown expanded), numeric, Gregorian, note, pdf page,
        #     needs_review, as printed]
        rec['f'] = [[f['kind'], f['year_hebrew'] or f['year_printed'], num(f['year_numeric']), f['year_gregorian'], f['note'],
                     f['pdf_page'], int(f['needs_review'] or 0), f['year_printed']] for f in fnd.get(pid, [])]
        if ce:
            rec['ce'] = [ce['month_printed'], ce['year_printed'], num(ce['year_numeric']), ce['year_gregorian'],
                         ce['note'], ce['pdf_page'], ce['place_id']]
        if agemap.get(pid):
            rec['age'] = {k: [num(a['age_at_census']), a['census_place_id']] for k, a in agemap[pid].items()}
        if sz:
            rec['hh'], rec['ps'], rec['szs'] = sz[0], sz[1], [sz[2], sz[3]]
        if children.get(pid):
            rec['ch'] = children[pid]
        P.append(rec)
    dump(os.path.join(out, 'places.json'), P)

    # ---------------------------------------------------------- place shards
    by_place = defaultdict(lambda: defaultdict(list))
    unit_tables = defaultdict(lambda: defaultdict(list))
    for o in obs:
        if o['place_id']:
            by_place[o['place_id']][table_key(o)].append(o)
        else:
            unit_tables[o['unit'] or o['source_family']][table_key(o)].append(o)
    notes_by_place = defaultdict(list)
    for f in founding:
        if f['note'] and f['kind'] == 'primary':
            notes_by_place[f['place_id']].append(['founding', f['note'], f['pdf_page']])
    for e in events:
        if e['note']:
            notes_by_place[e['place_id']].append(['census', e['note'], e['pdf_page']])
    for pid in PINFO:
        sh = Shard()
        for k, cells in sorted(by_place.get(pid, {}).items(), key=lambda kv: (kv[0][3], int(kv[0][2]), kv[0][0])):
            sh.add_table(table_meta(cells[0], 'place'), cells)
        pg = {o['pdf_page'] for cells in by_place.get(pid, {}).values() for o in cells}
        iss = [['c', i, c['pdf_page'], c['table'], c['row'], c['col'], c['printed'], c['corrected'], c['reason'],
                rstatus('correction', f'corr:{i}')] for i, c in enumerate(corr) if c['pdf_page'] in pg]
        iss += [['f', i, f['pdf_page'], f['table'], f['row'], f['col'], '', '', f['reason'], rstatus('flag', f'flag:{i}')]
                for i, f in enumerate(flags) if f['pdf_page'] in pg]
        dump(os.path.join(out, 'place', pid + '.json'), sh.obj(id=pid, notes=notes_by_place.get(pid, []), issues=iss))

    # ---------------------------------------------------------- unit shards
    pvc_by_unit = defaultdict(list)
    for r in pvc:
        pvc_by_unit[r['unit']].append([r['pdf_page'], r['dimension'], r['table_title'], r['section'], r['category_printed'],
                                       r['column_name'], r['basis'], num(r['n_rows']), r['printed_total'],
                                       num(r['printed_total_num']), num(r['computed_sum']), num(r['difference'])])
    unit_places = defaultdict(set)
    for o in obs:
        if o['place_id']:
            unit_places[o['unit'] or 'colony_page'].add(o['place_id'])
    units = sorted(set(unit_tables) | set(pvc_by_unit))
    for u in units:
        sh = Shard()
        for k, cells in sorted(unit_tables.get(u, {}).items(), key=lambda kv: (int(kv[0][2]), kv[0][3])):
            sh.add_table(table_meta(cells[0], 'unit'), cells)
        dump(os.path.join(out, 'unit', u + '.json'), sh.obj(unit=u, pvc=pvc_by_unit.get(u, []),
                                                              places=sorted(unit_places.get(u, ()))))

    # draft atlas: the site refers to the printed units by name; a unit the draft does not have gets an empty shard
    # with a note, so the views show 'no data' instead of a loading error
    for u in REFERENCED_UNITS:
        if u not in units:
            dump(os.path.join(out, 'unit', u + '.json'), {'unit': u, 'S': [], 'T': [], 'pvc': [], 'places': [],
                                                          'note': 'not in the draft notebooks (V 1228)'})
    # ---------------------------------------------------------- dim shards (one preferred table per place/pop/dim)
    best = {}
    fam_rank = {'colony_page': 0, 'chapter': 1, 'city': 2, 'entry': 3}
    for pid, tabs in by_place.items():
        for k, cells in tabs.items():
            o = cells[0]
            cd = content_dim(o)
            if cd in ('R', 'S', 'U', 'V') or is_historical(o, cyear.get(pid)):
                continue
            # a place-level table is a distribution of this place only when the place is the row or the category;
            # 2-D tables of a city (community x occupation ...) are cross-tabs, listed in xtabs.json instead
            if o['source_family'] == 'city' and not any(c['place_printed'] in TOT or c['category_id'] == pid or
                                                        PINFO[pid]['name_printed'] in (c['place_printed'],)
                                                        for c in cells) and \
                    len({c['place_printed'] for c in cells}) > 1 and len({c['category_printed'] for c in cells}) > 1:
                continue
            n = sum(1 for c in cells if num(c['value_num']) is not None)
            # the main table of a place is the one whose printed total equals the place total (households or
            # persons); detail tables ('פירוט ...', sub-groups) have smaller totals
            tots = {num(c['value_num']) for c in cells if {c['place_printed'], c['category_printed']} & TOT}
            sz = size.get(pid)
            match = bool(sz and tots & {sz[0], sz[1]})
            rank = (fam_rank.get(o['source_family'], 9), not match, -n)
            key = (cd, pid, o['population_scope'])
            if key not in best or rank < best[key][0]:
                best[key] = (rank, k, cells)
    dims = sorted({k[0] for k in best})
    for d in dims:
        sh = Shard()
        rows = []
        for (cd, pid, pop), (_, k, cells) in sorted(best.items()):
            if cd != d:
                continue
            ti = sh.add_table(table_meta(cells[0], 'place'), cells)
            rows.append([pid, pop, ti])
        dump(os.path.join(out, 'dim', d + '.json'), sh.obj(dim=d, idx=rows))

    # ---------------------------------------------------------- availability matrix + printed cross-tabs
    def row_dim(o, tabcells):
        sp = o['split']
        if 'העד' in sp:
            return 'A'
        if 'המושבות' in sp or 'השכונות' in sp:
            return 'place'
        return None

    xt = []
    level_dims = defaultdict(set)
    for scope_name, groups in (('place', by_place), ('unit', unit_tables)):
        for owner, tabs in groups.items():
            for k, cells in tabs.items():
                o = cells[0]
                fam = o['source_family']
                cd = content_dim(o)
                ptype = PINFO[owner]['type'] if scope_name == 'place' and owner in PINFO else ''
                level = {'colony': 'colony', 'city': 'city', 'neighborhood': 'neighborhood'}.get(ptype, '')
                if scope_name == 'unit':
                    level = 'entry' if fam == 'entry' else 'chapter'
                if not level:
                    continue
                rd = row_dim(o, cells)
                if fam == 'city' and scope_name == 'place' and ptype == 'city' and rd is None:
                    nr, nc = len({c['place_printed'] for c in cells}), len({c['category_printed'] for c in cells})
                    if nr > 2 and nc > 2 and o['split'] and o['split'] != 'סך-הכל':
                        rd = 'A' if 'העד' in o['split'] else 'row'
                level_dims[(level, cd, o['population_scope'])].add(o['pdf_page'])
                if rd == 'place' and level == 'neighborhood':
                    rd = None
                if rd and rd != 'place' and o['split'] != 'סך-הכל':
                    xt.append({'lvl': level, 'own': owner, 'tid': table_meta(o, scope_name)['id'], 'rd': rd, 'cd': cd,
                               'pop': o['population_scope'], 'pdf': o['pdf_page'], 'pp': o['printed_page'],
                               't': o['table_title'], 'sp': o['split'], 'u': o['unit'], 'n': len(cells)})
                if level == 'chapter' and rd == 'place':
                    pass
    # neighbourhood x dimension tables (Jerusalem/Jaffa): rows are neighbourhoods, columns a dimension
    hood_tabs = {}
    for pid, tabs in by_place.items():
        if PINFO.get(pid, {}).get('type') != 'neighborhood':
            continue
        for k, cells in tabs.items():
            o = cells[0]
            if content_dim(o) not in ('R',):
                hood_tabs.setdefault((o['unit'], o['pdf_page'], o['table_title']), (content_dim(o), o))
    for (u, pdf, t), (cd, o) in sorted(hood_tabs.items()):
        xt.append({'lvl': 'city', 'own': 'neighborhoods', 'tid': '', 'rd': 'R', 'cd': cd, 'pop': o['population_scope'],
                   'pdf': pdf, 'pp': o['printed_page'], 't': t, 'sp': o['split'], 'u': u, 'n': 0})
    avail = sorted([lv, cd, pop, len(pg)] for (lv, cd, pop), pg in level_dims.items())
    dump(os.path.join(out, 'xtabs.json'), {'avail': avail, 'xt': xt})

    # ---------------------------------------------------------- review queue
    items = []

    def item(typ, iid, chapter, printed, proposal, reason, src):
        st = status.get((typ, iid))
        items.append([typ, iid, chapter, printed, proposal, reason, src, st['decision'] if st else 'pending',
                      (st or {}).get('reviewer', ''), (st or {}).get('date', '')])

    unit_of_page = {}
    for o in obs:
        if o['unit']:
            unit_of_page.setdefault(o['pdf_page'], o['unit'])
    for pg in pages:
        unit_of_page.setdefault(pg['pdf_page'], 'colony_page')
    for i, c in enumerate(corr):
        item('correction', f'corr:{i}', unit_of_page.get(c['pdf_page'], ''), c['printed'], c['corrected'], c['reason'],
             f"PDF {c['pdf_page']} · {c['table']} · {c['row']} · {c['col']}")
    for i, f in enumerate(flags):
        item('flag', f'flag:{i}', unit_of_page.get(f['pdf_page'], ''), f['place_printed'], '', f['reason'],
             f"PDF {f['pdf_page']} · {f['table']} · {f['row']} · {f['col']}")
    for i, c in enumerate(checks):
        item('sum_mismatch', f'check:{i}', c['unit'] or unit_of_page.get(c['pdf_page'], ''), c['detail'], '',
             c['check'] + ' ' + c['location'], f"PDF {c['pdf_page']} · {c['table']}")
    for o in obs:
        if o['value_printed'].startswith('<'):
            item('printed_error', 'obs:' + o['obs_id'], o['unit'] or 'colony_page', o['value_printed'], '',
                 f"{o['place_printed']} / {o['category_printed']} / {o['column_name']}",
                 f"PDF {o['pdf_page']} · {o['table_title']}")
    for e in entities:
        if e['needs_review'] == '1':
            item('entity_decision', 'entity:' + e['entity_id'], e['entity_type'], e['canonical_he'], e['variants'],
                 e['notes'], e['status_source'])
    for p in places:
        if p['needs_review'] == '1':
            item('place_decision', 'place:' + p['place_id'], p['group_printed'], p['name_printed'], p['variants'],
                 p['notes'], p['status_source'])
    for pid, e in enrich.items():
        item('enrichment', 'enrich:' + pid, PINFO[pid]['group_printed'] if pid in PINFO else '', PINFO.get(pid, {}).get(
            'name_printed', pid), f"{e['wikidata_qid']} {e['lat']},{e['lon']}".strip(), e['coord_note'], e['coord_method'])
    for f in founding:
        if f['needs_review'] == '1':
            item('founding_extraction', f"found:{f['place_id']}:{f['kind']}", f['unit'], f['note'], f['year_printed'],
                 f['kind'], f"PDF {f['pdf_page']}")
    for t in trans:
        if t.get('needs_review') == '1' and t.get('status') == 'machine_translated' and t['key'].startswith(('entity:', 'group:', 'dim:')):
            item('translation', 'tr:' + t['key'], t['key'].split(':')[0], t['he'], t['en'], '', 'machine')
    item('missing_page', 'missing:A-112-113', 'A-ENTRY', 'עמודים מודפסים 112–113 של חוברת א\'', '',
         'חסרים בסריקה (טבלאות סדר כניסה 3–4)', '')
    dump(os.path.join(out, 'review.json'), {'cols': ['type', 'id', 'chapter', 'printed', 'proposal', 'reason', 'source',
                                                     'status', 'reviewer', 'date'], 'items': items})

    # ---------------------------------------------------------- i18n + meta
    tr = {t['key']: [t['he'], t['en'], t.get('status', ''), int(t.get('needs_review') or 0)] for t in trans}
    dump(os.path.join(out, 'i18n.json'), tr)
    with open(os.path.join(HERE, 'config', 'dimensions.json'), encoding='utf-8') as fh:
        dimcfg = {k: v for k, v in json.load(fh).items() if not k.startswith('_')}
    with open(os.path.join(HERE, 'config', 'regions.json'), encoding='utf-8') as fh:
        regions = {k: v for k, v in json.load(fh).items() if not k.startswith('_')}
    h = hashlib.sha1()
    for name in sorted(os.listdir(data)):
        if name.endswith('.csv'):
            with open(os.path.join(data, name), 'rb') as fh:
                h.update(fh.read())
    version = h.hexdigest()[:8]
    meta = {'version': version, 'built': os.environ.get('BUILD_DATE', ''), 'dims': dimcfg, 'regions': regions,
            'counts': {'places': len(places), 'observations': len(obs), 'tables': len({table_key(o) for o in obs}),
                       'corrections': len(corr), 'flags': len(flags), 'review_items': len(items),
                       'review_verified': sum(1 for i in items if i[7] == 'verified')},
            'units': units, 'dim_files': dims,
            'series_places': sorted({o['place_id'] for o in obs if o['dimension'] == 'S' and o['place_id']})}
    dump(os.path.join(out, 'meta.json'), meta)

    # ---------------------------------------------------------- budget
    return budget(site)


def budget(site):
    first = ['css/edition.css','css/research.css','js/scope.js','js/basemaps.js','js/visuals.js','index.html', 'css/site.css', 'css/atlas.css', 'js/atlas.js', 'data/coast.geojson', 'js/app.js', 'js/i18n.js', 'js/data.js', 'js/ui.js', 'js/map.js',
             'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'data/places.json', 'data/meta.json',
             'data/i18n.json', 'assets/logo_elijah_lab.svg', 'css/v33.css', 'js/portals.js', 'js/views.js', 'js/analytics.js', 'js/charts.js', 'js/maps.js', 'js/qlist.js', 'js/compare.js']
    total_first = sum(gz_size(os.path.join(site, f)) for f in first if os.path.exists(os.path.join(site, f)))
    worst, worst_name, total = 0, '', 0
    images = []
    for root, _, files in os.walk(site):
        for f in files:
            p = os.path.join(root, f)
            total += os.path.getsize(p)
            if f.lower().endswith(('.png', '.jpg', '.jpeg', '.gif', '.webp', '.tif', '.tiff', '.bmp')) and \
                    'vendor' not in p and f != 'logo_elijah_lab.svg':
                images.append(p)
            if f.endswith('.json') and os.sep + 'data' + os.sep in p and f not in ('places.json', 'meta.json', 'i18n.json'):
                g = gz_size(p)
                if g > worst:
                    worst, worst_name = g, os.path.relpath(p, site)
    ok = total_first <= 500_000 and worst <= 150_000 and total <= 40_000_000 and not images
    print(f'first load {total_first / 1024:.0f} KB gz (<=500) | largest shard {worst_name} {worst / 1024:.0f} KB gz '
          f'(<=150) | site {total / 1e6:.1f} MB (<=40) | images other than the logo: {len(images)}')
    return ok


if __name__ == '__main__':
    a = sys.argv[1:]
    kw = {}
    for i in range(0, len(a), 2):
        kw[a[i].lstrip('-')] = a[i + 1]
    ok = main(**kw)
    sys.exit(0 if ok else 1)
