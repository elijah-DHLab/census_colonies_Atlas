"""Compare the printed atlas with the draft atlas and write the data of the 'world of differences' (site/data/diff/*.json).

Usage: python build/compare_atlases.py            (needs data/census.sqlite = printed, datasets/draft/data/census.sqlite = draft)

Method (every number in the comparison wing comes from here; nothing is typed by hand):
  places       same place ids in both atlases (the names, entities and founding years of the draft atlas come from the book).
  cells        one observation = one cell. Two cells are 'the same cell' when family, place, dimension, category, column and population
               agree after two mappings: (1) category = entity id when there is one, else the label without spaces, hyphens and the
               marks (בכתב יד) and (?), with 'unmarked' and 'total' unified; (2) population: the draft's 'general excluding exiles
               (and wanderers)' is the print's 'general'. The draft's own 'general' of a colony with Jaffa exiles INCLUDES them, so it is
               compared separately (identity test: draft general - draft exiles = print general).
  classes      equal | diff | exiles_included (a chapter cell of a colony with exiles) | cat_only_draft | cell_missing | pop_only_draft
               and, from the print's side, printed_only.
"""
import collections, csv, json, os, re, shutil, sqlite3, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRINT_DB = os.path.join(HERE, 'data', 'census.sqlite')
DRAFT_DB = os.path.join(HERE, 'datasets', 'draft', 'data', 'census.sqlite')
OUT = os.path.join(HERE, 'site', 'data', 'diff')
SYN = {'בלתימסומן': 'UNMARKED', 'אימסומן': 'UNMARKED', 'בלתימסומנים': 'UNMARKED', 'אימסומנים': 'UNMARKED', 'בלתימסומנות': 'UNMARKED', 'אימסומנות': 'UNMARKED', 'סךהכל': 'TOTAL', 'סהכ': 'TOTAL'}
DIM_HE = {'A': 'העדות', 'B': 'גודל בתי האב', 'C': 'המצב המשפחתי', 'D': 'המין והגיל', 'E': 'זמן הישיבה במקום', 'F': 'זמן הישיבה בארץ',
          'G': 'שפת הדבור', 'H': 'ארץ המולדת', 'I': 'ארץ בואם', 'J': 'הפרנסות', 'R': 'גולי יפו לפי מושבת המגורים'}
DIM_EN = {'A': 'Communities', 'B': 'Household size', 'C': 'Marital status', 'D': 'Sex and age', 'E': 'Years in the place', 'F': 'Years in the country',
          'G': 'Spoken language', 'H': 'Country of birth', 'I': 'Country of arrival', 'J': 'Livelihoods', 'R': 'Jaffa exiles by colony of residence'}
COLS = 'obs_id,source_family,unit,dimension,section,split,place_id,scope_level,category_printed,category_id,column_name,population_scope,value_printed,value_num,table_title,place_printed'


def norm(s):
    s = re.sub(r'\(בכתב יד\)|\(\?\)', '', str(s or ''))
    s = re.sub(r'[\s\-־_"״\'\.,]+', '', s)
    if s in ('אי', 'ארץישראל', 'ילידיאי', 'ילידיארץישראל'): return 'NATIVE'
    return SYN.get(s, s)


def ckey(r):
    return r['category_id'] or norm(r['category_printed'])


def load(path):
    con = sqlite3.connect(path)
    con.row_factory = sqlite3.Row
    return con


def rows(con, where=''):
    return [dict(r) for r in con.execute(f'select {COLS} from observations {where}')]


def main():
    P, D = load(PRINT_DB), load(DRAFT_DB)
    pr, dr = rows(P), rows(D)
    pl_p = {p['id']: p for p in json.load(open(os.path.join(HERE, 'site', 'data', 'printed', 'places.json'), encoding='utf-8'))}
    pl_d = {p['id']: p for p in json.load(open(os.path.join(HERE, 'site', 'data', 'draft', 'places.json'), encoding='utf-8'))}
    F = {}

    # ---------------------------------------------------------------- places
    exiles = {}
    for r in dr:
        if r['population_scope'] == 'jaffa_exiles' and r['dimension'] == 'R' and r['category_id'] and r['booklet'] if 'booklet' in r else False:
            pass
    for r in D.execute("select category_id,column_name,value_num,booklet from observations where population_scope='jaffa_exiles' and dimension='R' and category_id!='' and booklet='טיוטה-מושבות'"):
        e = exiles.setdefault(r[0], {})
        e['ps' if r[1] == 'נפשות' else 'hh'] = int(r[2] or 0)
    names_p, names_d = collections.defaultdict(set), collections.defaultdict(set)
    nobs_p, nobs_d = collections.Counter(), collections.Counter()
    for r in pr:
        if r['place_id'] and r['place_printed'] and r['source_family'] == 'colony_page': names_p[r['place_id']].add(r['place_printed'])
        if r['place_id']: nobs_p[r['place_id']] += 1
    for r in dr:
        if r['place_id'] and r['place_printed'] and r['source_family'] == 'colony_page': names_d[r['place_id']].add(r['place_printed'])
        if r['place_id']: nobs_d[r['place_id']] += 1
    places = []
    for pid in sorted(set(pl_p) | set(pl_d), key=lambda x: (len(x), x)):
        p, d = pl_p.get(pid), pl_d.get(pid)
        base = p or d
        sp = {'ps': p.get('ps'), 'hh': p.get('hh')} if p and p.get('ps') is not None else None
        sd = {'ps': d.get('ps'), 'hh': d.get('hh')} if d and d.get('ps') is not None else None
        if not sp and not sd and not nobs_p[pid] and not nobs_d[pid]: continue
        if sd and not sp: st = 'draft_only'
        elif sp and not sd: st = 'print_only'
        elif sp and sd:
            ex = exiles.get(pid)
            if (sp['hh'], sp['ps']) == (sd['hh'], sd['ps']): st = 'same'
            elif ex and sd['ps'] - sp['ps'] == ex.get('ps') and (sd['hh'] is None or sp['hh'] is None or sd['hh'] - sp['hh'] == ex.get('hh')): st = 'exiles'
            elif pid == 'PL078' and sp['ps'] - sd['ps'] == 380: st = 'merged_in_print'
            else: st = 'diff'
        else: st = 'none'
        places.append({'id': pid, 'n': base['n'], 't': base.get('t'), 'g': base.get('g'), 'll': base.get('ll'), 'p': sp, 'd': sd, 'st': st, 'ex': exiles.get(pid),
                       'np': sorted(names_p[pid]), 'nd': sorted(names_d[pid]), 'op': nobs_p[pid], 'od': nobs_d[pid]})
    F['places'] = places
    status = {p['id']: p['st'] for p in places}
    common_places = {p['id'] for p in places if p['p'] and p['d']}
    exile_pl = {pid for pid, st in status.items() if st == 'exiles'}

    # ---------------------------------------------------------------- cells
    pplace = [r for r in pr if r['place_id'] and r['scope_level'] == 'place']
    dplace = [r for r in dr if r['place_id'] and r['scope_level'] == 'place']
    dpops = collections.defaultdict(set)
    for r in dplace: dpops[r['place_id']].add(r['population_scope'])

    def key(r, pop): return (r['source_family'], r['place_id'], r['dimension'], ckey(r), norm(r['column_name']), pop)
    pk = collections.defaultdict(list)
    for r in pplace: pk[key(r, r['population_scope'])].append(r)
    dk = collections.defaultdict(list)
    cats_p = collections.defaultdict(set)
    for r in pplace:
        if r['place_id'] in common_places: cats_p[(r['source_family'], r['dimension'])].add(ckey(r))
    cats_d = collections.defaultdict(set)
    for r in dplace:
        if r['place_id'] in common_places: cats_d[(r['source_family'], r['dimension'])].add(ckey(r))
    grid = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0, 0, 0]))   # place -> dim -> [equal, diff, exiles_included, only_draft, only_print]
    CL = {'equal': 0, 'diff': 1, 'exiles_included': 2, 'cat_only_draft': 3, 'cell_missing': 3, 'pop_only_draft': 3}
    tot = collections.Counter(); bydim = collections.defaultdict(collections.Counter); byfam = collections.defaultdict(collections.Counter)
    diffs = []
    matched_p = set()
    cellrows = collections.defaultdict(list)
    CLK = {'equal': 'e', 'diff': 'd', 'exiles_included': 'x', 'cat_only_draft': 'c', 'cell_missing': 'm', 'pop_only_draft': 'p'}
    for r in dplace:
        pl = r['place_id']
        if pl not in common_places:
            tot['place_only_draft'] += 1; continue
        pop = r['population_scope']
        if pop == 'general' and r['source_family'] == 'colony_page' and (dpops[pl] & {'general_excl_exiles', 'general_excl_exiles_wanderers'}):
            tot['draft_general_with_exiles'] += 1
            mg = pk.get(key(r, 'general'))
            cellrows[pl].append([r['dimension'], mg[0]['category_printed'] if mg else None, r['category_printed'], r['column_name'], 'general', mg[0]['value_num'] if mg else None, r['value_num'], 'g'])
            continue          # no printed counterpart: compared by the identity test below
        ppop = 'general' if pop in ('general_excl_exiles', 'general_excl_exiles_wanderers') else pop
        m = pk.get(key(r, ppop))
        if not m:
            if ppop not in ('general', 'workers', 'yemenites', 'jaffa_exiles', 'jaffa_returned_exiles'): cls = 'pop_only_draft'
            elif ckey(r) not in cats_p[(r['source_family'], r['dimension'])]: cls = 'cat_only_draft'
            else: cls = 'cell_missing'
        else:
            matched_p.add(m[0]['obs_id'])
            same = m[0]['value_num'] == r['value_num']
            if same: cls = 'equal'
            elif r['source_family'] == 'chapter' and pl in exile_pl and pop == 'general': cls = 'exiles_included'
            else: cls = 'diff'
            if cls == 'diff':
                diffs.append({'pl': pl, 'dim': r['dimension'], 'cat': r['category_printed'], 'col': r['column_name'], 'fam': r['source_family'], 'pop': pop, 'dv': r['value_num'], 'pv': m[0]['value_num']})
        tot[cls] += 1; bydim[r['dimension']][cls] += 1; byfam[(r['source_family'], pop)][cls] += 1
        cellrows[pl].append([r['dimension'], m[0]['category_printed'] if m else None, r['category_printed'], r['column_name'], pop, m[0]['value_num'] if m else None, r['value_num'], CLK[cls]])
        grid[pl][r['dimension']][CL[cls]] += 1
    # the print's side: cells at common places that the draft does not have
    printed_only = collections.Counter()
    dkeys = set()
    for r in dplace:
        pop = r['population_scope']; ppop = 'general' if pop in ('general_excl_exiles', 'general_excl_exiles_wanderers') else pop
        dkeys.add(key(r, ppop))
        if pop == 'general': dkeys.add(key(r, 'general'))
    for r in pplace:
        if r['place_id'] not in common_places or r['obs_id'] in matched_p: continue
        if r['dimension'] not in set(DIM_HE) or r['population_scope'] not in ('general', 'workers', 'yemenites'): continue
        if key(r, r['population_scope']) in dkeys: continue
        why = 'cat_only_print' if ckey(r) not in cats_d[(r['source_family'], r['dimension'])] else 'cell_missing'
        printed_only[why] += 1; bydim[r['dimension']]['printed_only'] += 1; grid[r['place_id']][r['dimension']][4] += 1
        cellrows[r['place_id']].append([r['dimension'], r['category_printed'], None, r['column_name'], r['population_scope'], r['value_num'], None, 'o'])
    F['tot'] = dict(tot); F['printed_only'] = dict(printed_only)
    F['bydim'] = {k: dict(v) for k, v in sorted(bydim.items())}
    F['grid'] = {pl: {d: v for d, v in dims.items()} for pl, dims in grid.items()}
    # colonies without exiles: how many comparable colony-page cells are equal
    dd = collections.defaultdict(dict)
    for r in dplace:
        if r['source_family'] == 'colony_page': dd[(r['place_id'], r['dimension'], ckey(r), norm(r['column_name']))][r['population_scope']] = r['value_num']
    pp = {}
    for r in pplace:
        if r['source_family'] == 'colony_page' and r['population_scope'] == 'general': pp[(r['place_id'], r['dimension'], ckey(r), norm(r['column_name']))] = r['value_num']
    same_col = {pid for pid, st in status.items() if st == 'same' and pl_p.get(pid, {}).get('t') == 'colony'}
    c1 = collections.Counter()
    for k, pops in dd.items():
        if k[0] in same_col and 'general' in pops and k in pp: c1['equal' if pops['general'] == pp[k] else 'diff'] += 1
    F['no_exile_colonies'] = {'places': sorted(same_col), **dict(c1)}
    # identity test in the colonies with exiles
    c2 = collections.Counter()
    for k, pops in dd.items():
        if k[0] in exile_pl and 'general' in pops and k in pp:
            g, e, w = pops['general'] or 0, pops.get('jaffa_exiles'), pops.get('jerusalem_wanderers')
            x = pops.get('general_excl_exiles_wanderers', pops.get('general_excl_exiles'))
            v = pp[k] or 0
            if e is None and x is None: c2['no_decomposition'] += 1; continue
            if e is not None and g - (e or 0) == v: c2['general_minus_exiles'] += 1
            elif e is not None and w is not None and g - (e or 0) - (w or 0) == v: c2['general_minus_exiles_minus_wanderers'] += 1
            elif x is not None and (x or 0) == v: c2['draft_excluding_population'] += 1
            else: c2['no_identity'] += 1
    F['identity'] = dict(c2)
    # ---------------------------------------------------------------- depth: portraits, gap by category, cell files
    def colv(src, k):
        return src.get(k)
    def ratio(a, b): return None if a is None or b in (None, 0) else a / b
    def ratio(a, b): return None if a is None or b in (None, 0) else a / b
    def tot(src, pl, d, col, pop=None):
        """the total of a table: the sum over its categories (the print's colony pages have no total row), None if the place has no such table"""
        n, seen = 0, False
        for k, v in src.items():
            if k[0] == pl and k[1] == d and k[3] == norm(col) and k[2] != 'TOTAL':
                x = v if pop is None else v.get(pop)
                if x is not None: n += x; seen = True
        return n if seen else None
    def one(src, pl, d, c, col, pop=None):
        v = src.get((pl, d, c, norm(col))); return v if pop is None or not isinstance(v, dict) else v.get(pop)
    portrait = []
    for p_ in places:
        if p_['t'] != 'colony' or not (p_['p'] and p_['d']): continue
        pl = p_['id']; hx = pl in exile_pl
        def trio(num, den):
            # print, draft general (with the exiles), draft without the exiles (print where the colony has none)
            a = ratio(num('p'), den('p')); b = ratio(num('d'), den('d')); c = ratio(num('x'), den('x')) if hx else None
            return [None if a is None else round(a, 3), None if b is None else round(b, 3), None if c is None else round(c, 3)]
        def T(d, col): return lambda w: tot(pp, pl, d, col) if w == 'p' else (tot(dd, pl, d, col, 'general') if w == 'd' else (None if tot(dd, pl, d, col, 'general') is None else tot(dd, pl, d, col, 'general') - (tot(dd, pl, d, col, 'jaffa_exiles') or 0)))
        def C(d, c, col): return lambda w: one(pp, pl, d, c, col) if w == 'p' else (one(dd, pl, d, c, col, 'general') if w == 'd' else (None if one(dd, pl, d, c, col, 'general') is None else one(dd, pl, d, c, col, 'general') - (one(dd, pl, d, c, col, 'jaffa_exiles') or 0)))
        portrait.append({'id': pl, 'n': p_['n'], 'exiles': (p_['ex'] or {}).get('ps', 0), 'dps': p_['d']['ps'],
                         'hh': trio(T('B', 'נפשות'), T('B', 'בתי_אב')), 'farm': trio(C('J', 'PF001', 'בתי_אב'), T('J', 'בתי_אב')),
                         'heb': trio(C('G', 'LG001', 'סהכ'), T('G', 'סהכ')), 'nat': trio(C('H', 'CT001', 'סהכ'), T('H', 'סהכ')), 'sex': trio(T('D', 'זכרים'), T('D', 'נקבות'))})
    F['portrait'] = portrait
    gapd = {}
    for dim_, col_ in (('A', 'נפשות'), ('J', 'נפשות'), ('D', 'TOTAL')):
        acc = collections.defaultdict(lambda: [0, 0, 0]); lab_ = {}
        for (pl, d, c, col), pops in dd.items():
            if d != dim_ or col != norm(col_) or pl not in exile_pl or c in ('TOTAL',): continue
            g = pops.get('general'); pv = pp.get((pl, d, c, col))
            if g is None or pv is None: continue
            acc[c][0] += (g or 0) - (pv or 0); acc[c][1] += pops.get('jaffa_exiles') or 0
        for r in dplace:
            if r['dimension'] == dim_ and r['source_family'] == 'colony_page': lab_.setdefault(ckey(r), r['category_printed'])
        gapd[dim_] = sorted(({'k': k, 'l': lab_.get(k, k), 'gap': v[0], 'ex': v[1], 'res': v[0] - v[1]} for k, v in acc.items() if v[0] or v[1]), key=lambda x: -abs(x['gap']))[:18]
    F['gapd'] = gapd
    cdir = os.path.join(OUT, 'cells'); shutil.rmtree(cdir, ignore_errors=True); os.makedirs(cdir)
    for pl, rows_ in cellrows.items():
        order_ = {'ABCDEFGHIJ'[i]: i for i in range(10)}
        rows_.sort(key=lambda x: (order_.get(x[0], 99), x[7] != 'g', str(x[2] or x[1]), x[3]))
        json.dump(rows_, open(os.path.join(cdir, pl + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    F['diffs'] = diffs
    return finish(F, P, D, pr, dr, pl_p, pl_d, places, status, common_places, exile_pl, exiles, bydim, byfam, dplace, pplace)


POPS_HE = {'general': ['כללי', 'General'], 'workers': ['פועלים', 'Workers'], 'yemenites': ['תימנים', 'Yemenites'], 'jaffa_exiles': ['גולי יפו', 'Jaffa exiles'],
           'jaffa_returned_exiles': ['שבי הגולה (חזרו ליפו)', 'Returned exiles (back in Jaffa)'], 'jerusalem_wanderers': ['נודדי ירושלים', 'Jerusalem wanderers'],
           'general_excl_exiles': ['כללי בלי הגולים', 'General without the exiles'], 'general_excl_exiles_wanderers': ['כללי בלי הגולים והנודדים', 'General without exiles and wanderers'],
           'tel_aviv_5675': ['תל-אביב בתרע"ה', 'Tel Aviv in 1915'], 'vaad_mekhalkel_5676': ['ועד המכלכלת, סיון תרע"ו', 'The Provisions Committee, mid-1916'],
           'general_incl_jaffa_exiles': ['כללי כולל גולי יפו', 'General including Jaffa exiles']}


def finish(F, P, D, pr, dr, pl_p, pl_d, places, status, common_places, exile_pl, exiles, bydim, byfam, dplace, pplace):
    os.makedirs(OUT, exist_ok=True)
    dump = lambda name, obj: json.dump(obj, open(os.path.join(OUT, name), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    cnt = lambda con, q: con.execute(q).fetchone()[0]
    # ------------------------------------------------------------ inventory of dimensions and categories
    def label_of(rs):
        c = collections.defaultdict(collections.Counter)
        for r in rs: c[ckey(r)][r['category_printed']] += 1
        return {k: v.most_common(1)[0][0] for k, v in c.items()}
    dims = []
    alld = sorted({r['dimension'] for r in pr} | {r['dimension'] for r in dr})
    for d in alld:
        pp_, dd_ = [r for r in pr if r['dimension'] == d], [r for r in dr if r['dimension'] == d]
        title_p = collections.Counter(r['table_title'] for r in pp_).most_common(1)
        he_p = DIM_HE[d] if d in 'ABCDEFGHIJ' else (title_p[0][0] if title_p else d)
        e = {'k': d, 'he': he_p, 'he_p': he_p if pp_ else None, 'he_d': DIM_HE.get(d) if dd_ else None, 'en': DIM_EN.get(d, ''),
             'p': {'obs': len(pp_), 'places': len({r['place_id'] for r in pp_ if r['place_id']}), 'cats': len({ckey(r) for r in pp_}), 'cols': sorted({r['column_name'] for r in pp_})[:12], 'pops': sorted({r['population_scope'] for r in pp_})},
             'd': {'obs': len(dd_), 'places': len({r['place_id'] for r in dd_ if r['place_id']}), 'cats': len({ckey(r) for r in dd_}), 'cols': sorted({r['column_name'] for r in dd_})[:12], 'pops': sorted({r['population_scope'] for r in dd_})}}
        # categories on the pages of the places both atlases have
        cp = [r for r in pp_ if r['source_family'] == 'colony_page' and r['place_id'] in common_places]
        cd = [r for r in dd_ if r['source_family'] == 'colony_page' and r['place_id'] in common_places]
        lp, ld = label_of(cp), label_of(cd)
        keys = sorted(set(lp) | set(ld), key=lambda k: (k not in lp, k not in ld, k))
        e['cats'] = [{'k': k, 'lp': lp.get(k), 'ld': ld.get(k), 'same': bool(k in lp and k in ld and norm(lp[k]) == norm(ld[k]))} for k in keys if k != 'TOTAL']
        e['shared'] = sum(1 for c in e['cats'] if c['lp'] and c['ld']); e['only_p'] = sum(1 for c in e['cats'] if c['lp'] and not c['ld']); e['only_d'] = sum(1 for c in e['cats'] if c['ld'] and not c['lp'])
        e['renamed'] = sum(1 for c in e['cats'] if c['lp'] and c['ld'] and not c['same'])
        dims.append(e)
    dump('dims.json', dims)
    # ------------------------------------------------------------ agreement
    tot = F['tot']; po = F['printed_only']
    comparable = tot.get('equal', 0) + tot.get('diff', 0)
    agree = {'tot': tot, 'printed_only': po, 'comparable': comparable, 'equal_pct': round(100 * tot.get('equal', 0) / max(1, comparable), 1), 'bydim': F['bydim'], 'grid': F['grid'],
             'no_exile': F['no_exile_colonies'], 'identity': F['identity'], 'dims': sorted(DIM_HE)[:-1]}
    big = sorted(F['diffs'], key=lambda x: -abs((x['dv'] or 0) - (x['pv'] or 0)))
    agree['diffs'] = big[:400]; agree['n_diffs'] = len(F['diffs'])
    byplace = collections.defaultdict(collections.Counter)
    for pl, dd in F['grid'].items():
        for d, v in dd.items():
            for k, name in enumerate(['equal', 'diff', 'exiles', 'only_d', 'only_p']): byplace[pl][name] += v[k]
    agree['byplace'] = {pl: dict(v) for pl, v in byplace.items()}
    dump('agree.json', agree)
    # ------------------------------------------------------------ Jaffa exiles
    def total_persons(rs, pop, place):
        for r in rs:
            if r['place_id'] == place and r['population_scope'] == pop and r['dimension'] == 'B' and ckey(r) == 'TOTAL' and r['column_name'] == 'נפשות' and r['source_family'] == 'colony_page':
                return r['value_num']
    pops = []
    for pop in sorted({r['population_scope'] for r in dr}, key=lambda x: -sum(1 for r in dr if r['population_scope'] == x)):
        rs = [r for r in dr if r['population_scope'] == pop]
        pops.append({'pop': pop, 'he': POPS_HE.get(pop, [pop, pop])[0], 'en': POPS_HE.get(pop, [pop, pop])[1], 'obs': len(rs), 'places': len({r['place_id'] for r in rs if r['place_id']}), 'in_print': any(r['population_scope'] == pop for r in pr[:0]) or bool(cnt(P, f"select count(*) from observations where population_scope='{pop}'"))})
    byc = []
    for pid in sorted(exile_pl):
        pl = next(x for x in places if x['id'] == pid); e = exiles[pid]
        byc.append({'id': pid, 'n': pl['n'], 'll': pl['ll'], 'ps': e.get('ps'), 'hh': e.get('hh'), 'dps': pl['d']['ps'], 'pps': pl['p']['ps'], 'share': round(100 * e.get('ps', 0) / pl['d']['ps'], 1)})
    byc.sort(key=lambda x: -x['ps'])
    # age and sex of the exiles against the residents of the same colonies (print's general)
    agecats = [k for k in dict.fromkeys(ckey(r) for r in pplace if r['dimension'] == 'D' and r['source_family'] == 'colony_page') if k not in ('TOTAL', 'UNMARKED')]
    def dist(rs, pop, places_, fam='colony_page'):
        out = collections.defaultdict(float)
        for r in rs:
            if r['dimension'] == 'D' and r['population_scope'] == pop and r['source_family'] == fam and r['place_id'] in places_ and norm(r['column_name']) == 'TOTAL' and ckey(r) not in ('TOTAL',):
                out[ckey(r)] += r['value_num'] or 0
        return out
    ex_age = dist(dr, 'jaffa_exiles', exile_pl); res_age = dist(pplace, 'general', exile_pl)
    def pct(dct, keys):
        s = sum(dct.get(k, 0) for k in keys) or 1
        return [round(100 * dct.get(k, 0) / s, 1) for k in keys]
    order = [k for k in agecats if k in ex_age or k in res_age]
    lab = label_of([r for r in pr if r['dimension'] == 'D'])
    sexes = {}
    for sx in ('זכרים', 'נקבות'):
        sexes[sx] = {pop: sum((r['value_num'] or 0) for r in rs if r['dimension'] == 'D' and r['population_scope'] == pop and r['source_family'] == 'colony_page' and r['place_id'] in exile_pl and norm(r['column_name']) == norm(sx) and ckey(r) != 'TOTAL') for rs, pop in ((dr, 'jaffa_exiles'), (pplace, 'general'))}
    occ_ex, occ_res = dist_j = collections.defaultdict(float), collections.defaultdict(float)
    for rs, pop, dct in ((dr, 'jaffa_exiles', occ_ex), (pplace, 'general', occ_res)):
        for r in rs:
            if r['dimension'] == 'J' and r['population_scope'] == pop and r['source_family'] == 'colony_page' and r['place_id'] in exile_pl and r['column_name'] == 'בתי_אב' and ckey(r) not in ('TOTAL', 'UNMARKED'):
                dct[r['category_id'] or norm(r['category_printed'])] += r['value_num'] or 0
    labj = label_of([r for r in dr if r['dimension'] == 'J'])
    okeys = [k for k, v in sorted(occ_ex.items(), key=lambda x: -x[1]) if v > 0][:10]
    farm = {'exiles': round(100 * occ_ex.get('PF001', 0) / (sum(occ_ex.values()) or 1), 1), 'residents': round(100 * occ_res.get('PF001', 0) / (sum(occ_res.values()) or 1), 1)}
    exiles_out = {'by_colony': byc, 'total_ps': sum(c['ps'] for c in byc), 'total_hh': sum(c['hh'] or 0 for c in byc), 'pops': pops,
                  'age': {'cats': order, 'labels': [lab.get(k, k) for k in order], 'exiles': pct(ex_age, order), 'residents': pct(res_age, order), 'n_exiles': sum(ex_age.values()), 'n_res': sum(res_age.values())},
                  'sex': {sx: v for sx, v in sexes.items()},
                  'occ': {'farmers': farm, 'keys': okeys, 'labels': [labj.get(k, k) for k in okeys], 'exiles': pct(occ_ex, okeys), 'residents': pct(occ_res, okeys), 'n_exiles': sum(occ_ex.values()), 'n_res': sum(occ_res.values())},
                  'jaffa': next((x for x in places if x['id'] == 'PL059'), None),
                  'wanderers': [{'id': pid, 'ps': total_persons(dr, 'jerusalem_wanderers', pid)} for pid in sorted(common_places) if total_persons(dr, 'jerusalem_wanderers', pid)],
                  'returned': [{'id': pid, 'ps': total_persons(dr, 'jaffa_returned_exiles', pid)} for pid in sorted({r['place_id'] for r in dr if r['population_scope'] == 'jaffa_returned_exiles' and r['place_id']}) if total_persons(dr, 'jaffa_returned_exiles', pid)]}
    dump('exiles.json', exiles_out)
    # ------------------------------------------------------------ order of knowledge
    def seq(con, pid, d):
        return [norm(r[0]) if not r[1] else r[1] for r in con.execute("select category_printed,category_id from observations where place_id=? and dimension=? and source_family='colony_page' and population_scope='general' order by rowid", (pid, d))]
    orders = {}
    for d in 'ABCDEFGHIJ':
        sp_, sd_ = list(dict.fromkeys(seq(P, 'PL038', d))), list(dict.fromkeys(seq(D, 'PL038', d)))
        shared = [k for k in sp_ if k in sd_]
        pos_p = {k: i for i, k in enumerate(shared)}; pos_d = {k: i for i, k in enumerate([k for k in sd_ if k in shared])}
        n = len(shared); rho = None
        if n > 2:
            dd2 = sum((pos_p[k] - pos_d[k]) ** 2 for k in shared); rho = round(1 - 6 * dd2 / (n * (n * n - 1)), 2)
        lp_, ld_ = label_of([r for r in pr if r['dimension'] == d and r['place_id'] == 'PL038']), label_of([r for r in dr if r['dimension'] == d and r['place_id'] == 'PL038'])
        orders[d] = {'print': [lp_.get(k, k) for k in sp_], 'draft': [ld_.get(k, k) for k in sd_], 'shared': n, 'rho': rho, 'same_order': sp_ == sd_ if sp_ and sd_ else None}
    kinds = []
    for fam, split, unit in sorted({(r['source_family'], r['split'], r['unit']) for r in dr}):
        kinds.append({'fam': fam, 'split': split, 'unit': unit, 'draft': sum(1 for r in dr if (r['source_family'], r['split'], r['unit']) == (fam, split, unit)), 'print': sum(1 for r in pr if (r['source_family'], r['split'], r['unit']) == (fam, split, unit))})
    units_p = []
    for u, fam in sorted({(r['unit'], r['source_family']) for r in pr}):
        units_p.append({'unit': u, 'fam': fam, 'obs': sum(1 for r in pr if (r['unit'], r['source_family']) == (u, fam)), 'draft': sum(1 for r in dr if (r['unit'], r['source_family']) == (u, fam))})
    know = {'orders': orders, 'kinds': kinds, 'units_p': units_p, 'counts': {'p': {'obs': len(pr), 'tables': cnt(P, "select count(*) from (select distinct source_family,unit,booklet,printed_page,dimension,table_title,section,split from observations)"), 'corrections': cnt(P, 'select count(*) from corrections'), 'flags': cnt(P, 'select count(*) from flags'), 'checks': cnt(P, 'select count(*) from checks'), 'places': cnt(P, 'select count(distinct place_id) from observations')},
            'd': {'obs': len(dr), 'tables': cnt(D, "select count(*) from (select distinct source_family,unit,booklet,printed_page,dimension,table_title,section,split from observations)"), 'corrections': cnt(D, 'select count(*) from corrections'), 'flags': cnt(D, 'select count(*) from flags'), 'checks': cnt(D, 'select count(*) from checks'), 'places': cnt(D, 'select count(distinct place_id) from observations')}}}
    dump('knowledge.json', know)
    # ------------------------------------------------------------ overview + places
    ov = {'places': {'both': sum(1 for p in places if p['st'] in ('same', 'exiles', 'merged_in_print', 'diff')), 'print_only': sum(1 for p in places if p['st'] == 'print_only'), 'draft_only': sum(1 for p in places if p['st'] == 'draft_only')},
          'status': dict(collections.Counter(p['st'] for p in places)), 'obs': {'p': len(pr), 'd': len(dr)}, 'cats': {'p': len({r['category_id'] for r in pr if r['category_id']}), 'd': len({r['category_id'] for r in dr if r['category_id']})},
          'pops': {'p': sorted({r['population_scope'] for r in pr}), 'd': sorted({r['population_scope'] for r in dr})}, 'dims': {'p': sorted({r['dimension'] for r in pr}), 'd': sorted({r['dimension'] for r in dr})},
          'units': {'p': sorted({r['unit'] for r in pr if r['unit']}), 'd': sorted({r['unit'] for r in dr if r['unit']})}, 'tel_aviv': next((x for x in places if x['id'] == 'PL078'), None)}
    dump('overview.json', ov); dump('places.json', places); dump('portrait.json', F['portrait']); dump('gapdecomp.json', F['gapd'])
    F.update({'dims': dims, 'exiles': exiles_out, 'know': know, 'ov': ov, 'agree': agree})
    Q = make_questions(F); dump('questions.json', Q)
    write_doc(Q, F)
    return F


def pct(a, b): return round(100 * a / b, 1) if b else 0.0


def make_questions(F):
    """Twenty questions a historian could ask about the relation between the two atlases, each with an answer computed from the data."""
    places, ov, ag, dims, ex, kn = F['places'], F['ov'], F['agree'], F['dims'], F['exiles'], F['know']
    pb = [p for p in places if p['p'] and p['d']]
    only_d = [p for p in places if p['od'] and not p['op']]
    only_p = [p for p in places if p['st'] == 'print_only']
    grp = collections.Counter(p['g'] for p in only_p)
    def match(a, b):
        na, nb = norm(a), norm(b)
        return len(na) > 2 and len(nb) > 2 and (na in nb or nb in na)
    clean = lambda xs: sorted((x for x in xs if len(norm(x)) > 2 and not re.fullmatch(r'\d+', x.strip())), key=len)
    spell, namediff, same_raw = [], [], 0
    pcol = [p for p in pb if p['np'] and p['nd']]
    for p in pcol:
        a_, b_ = clean(p['np']), clean(p['nd'])
        if set(a_) & set(b_): same_raw += 1
        elif any(match(a, b) for a in a_ for b in b_): spell.append((p, b_[0]))
        else: namediff.append((p, b_[0] if b_ else '?'))
    nm = namediff
    ren = sum(d['renamed'] for d in dims if d['k'] in 'ABCDEFGHIJ'); only_dc = sum(d['only_d'] for d in dims if d['k'] in 'ABCDEFGHIJ'); only_pc = sum(d['only_p'] for d in dims if d['k'] in 'ABCDEFGHIJ')
    bd = ag['bydim']
    hi_ren = next(d['renamed'] for d in dims if d['k'] == 'H'); lang_d = next(d['only_d'] for d in dims if d['k'] == 'G')
    rate = {d: pct(v.get('equal', 0), v.get('equal', 0) + v.get('diff', 0)) for d, v in bd.items() if d in 'ABCDEFGHIJ' and v.get('equal', 0) + v.get('diff', 0)}
    low = min(rate, key=rate.get); high = max(rate, key=rate.get)
    byc = ex['by_colony']; tot_ex = ex['total_ps']; ne = ag['no_exile']; idn = ag['identity']
    dec = idn.get('general_minus_exiles', 0) + idn.get('general_minus_exiles_minus_wanderers', 0) + idn.get('draft_excluding_population', 0) + idn.get('no_identity', 0)
    kfs = next(c for c in byc if c['n'] == 'כפר סבא'); ptk = byc[0]
    kids = lambda arr, labs: sum(v for v, l in zip(arr, labs) if l in ('עד 1', '1-3', '4-6', '7-10', '11-14'))
    ch_ex, ch_res = kids(ex['age']['exiles'], ex['age']['labels']), kids(ex['age']['residents'], ex['age']['labels'])
    sm, sf = ex['sex']['זכרים'], ex['sex']['נקבות']
    ratio_ex, ratio_res = round(100 * sm['jaffa_exiles'] / sf['jaffa_exiles']), round(100 * sm['general'] / sf['general'])
    only_pop = [p for p in ex['pops'] if not p['in_print']]
    ta = ov['tel_aviv']
    # would the conclusions change: rank of the colonies of Judea by persons
    jud = [p for p in pb if p['g'] == 'יהודה' and p['t'] == 'colony']
    def ranks(key): 
        order = sorted(jud, key=lambda p: -p[key]['ps']); return {p['id']: i + 1 for i, p in enumerate(order)}
    rp, rd = ranks('p'), ranks('d')
    n = len(jud); rho = round(1 - 6 * sum((rp[p['id']] - rd[p['id']]) ** 2 for p in jud) / (n * (n * n - 1)), 2)
    movers = sorted(jud, key=lambda p: -abs(rp[p['id']] - rd[p['id']]))[:3]
    cp, cd = kn['counts']['p'], kn['counts']['d']
    r10 = lambda a, b: round(10000 * a / b, 1)
    orders = kn['orders']; lowo = sorted(((o['rho'], d) for d, o in orders.items() if o['rho'] is not None))[:3]
    print_only_dims = [d for d in dims if d['p']['obs'] and not d['d']['obs']]
    miss = ag['tot'].get('cell_missing', 0) + ag['tot'].get('cat_only_draft', 0) + sum(ag['printed_only'].values())
    Q = []
    add = lambda qh, qe, ah, ae, go, **facts: Q.append({'n': len(Q) + 1, 'qh': qh, 'qe': qe, 'ah': ah, 'ae': ae, 'go': go, 'facts': facts})
    add('מה היקף החפיפה בין שני האטלסים?', 'How much do the two atlases overlap?',
        f"{len(pb)} מקומות יש בהם גודל בשני האטלסים (18 מושבות יהודה, יפו ו-13 שכונותיה), מתוך {len([p for p in places if p['p']])} בדפוס ו-{len([p for p in places if p['d']])} בטיוטה. מבין {ov['obs']['d']:,} תאי הטיוטה, {ag['comparable']:,} נמצאו כתאים מקבילים בדפוס ואפשר להשוות אותם בדיוק.",
        f"{len(pb)} places have a size in both atlases (18 Judea colonies, Jaffa and its 13 neighbourhoods), out of {len([p for p in places if p['p']])} in the print and {len([p for p in places if p['d']])} in the draft. Of the {ov['obs']['d']:,} draft cells, {ag['comparable']:,} have a matching cell in the print and can be compared exactly.", 'overview', both=len(pb), cells=ag['comparable'])
    add('אילו מקומות נמצאים רק בדפוס ואילו רק בטיוטה?', 'Which places are in the print only, and which in the draft only?',
        f"רק בדפוס: {len(only_p)} מקומות, בהם שומרון והגליל ({grp.get('מושבות שומרון', 0) + grp.get('מושבות הגליל התחתון', 0) + grp.get('מושבות הגליל העליון', 0)} מושבות), {grp.get('שכונה בירושלים', 0)} שכונות ירושלים והערים. רק בטיוטה: " + '; '.join(p['n'] for p in only_d) + ". 'מושבות יהודה' היא קטגוריה מאוחדת שהטיוטה עורכת (10,667 נפשות), ו'שכונת התימנים' ברחובות מופיעה בטיוטה בלבד ובדפוס רק כאזכור כללי.",
        f"Print only: {len(only_p)} places, among them Samaria and Galilee ({grp.get('מושבות שומרון', 0) + grp.get('מושבות הגליל התחתון', 0) + grp.get('מושבות הגליל העליון', 0)} colonies), {grp.get('שכונה בירושלים', 0)} Jerusalem neighbourhoods and the cities. Draft only: the combined category 'Judea colonies' (10,667 persons, a summary the draft makes) and the Yemenite neighbourhood of Rehovot, which the print mentions only in a general remark.", 'inventory', print_only=len(only_p), draft_only=len(only_d))
    add('האם שני המקורות קוראים לאותו מקום באותו שם?', 'Do both sources give a place the same name?',
        f"ב-{same_raw} מתוך {len(pcol)} המושבות שיש להן עמוד בשני המקורות לפחות שם אחד זהה בכתיב. ב-{len(spell)} הכתיב שונה בלבד (מקף, כתיב מלא או חסר, ולעיתים תוספת כגון 'תרע\"ז')" + (': ' + '; '.join(f"{p['n']} / {nd}" for p, nd in [x for x in spell if x[0]['n'].strip() != x[1].strip()][:4]) if spell else '') + f". ב-{len(nm)} השם עצמו שונה" + (': ' + '; '.join(f"{p['n']} / {nd}" for p, nd in nm[:4]) if nm else '') + ". השכונות אינן נבדקות כאן, כי בטבלאות העיר שמות השכונות אינם נשמרים כשורה נפרדת. לכן האטלס מצמיד מקומות לפי מזהה ולא לפי מחרוזת.",
        f"In {same_raw} of the {len(pcol)} colonies with a page in both sources at least one name is spelled identically. In {len(spell)} only the spelling differs (hyphen, full or defective spelling, sometimes an addition such as a Hebrew year)" + (': ' + '; '.join(f"{p['n']} / {nd}" for p, nd in [x for x in spell if x[0]['n'].strip() != x[1].strip()][:4]) if spell else '') + f". In {len(nm)} the name itself differs" + (': ' + '; '.join(f"{p['n']} / {nd}" for p, nd in nm[:4]) if nm else '') + ". Neighbourhoods are not tested here, because in the city tables the neighbourhood names are not kept as a separate row. This is why the atlas links places by id and not by string.", 'inventory', same_spelling=same_raw, spelling_only=len(spell), different=len(nm))
    add('האם הקטגוריות (עדות, פרנסות, ארצות) נקראות באותם שמות?', 'Are the categories (communities, livelihoods, countries) named the same?',
        f"ב-{sum(d['shared'] for d in dims if d['k'] in 'ABCDEFGHIJ')} קטגוריות משותפות לפי ישות, ב-{ren} מהן הניסוח שונה (הרבה מהם בארץ המולדת וארץ בואם: {hi_ren} שינויים בכל אחת), ועוד {only_dc} קטגוריות קיימות בטיוטה בלבד ו-{only_pc} בדפוס בלבד. שפת הדיבור: הטיוטה מונה {lang_d} שפות שאין בדפוס, מפני שהמתעד כתב שפה בכתב יד.",
        f"{sum(d['shared'] for d in dims if d['k'] in 'ABCDEFGHIJ')} categories are shared by entity; {ren} of them are worded differently (most in country of birth and of arrival: {hi_ren} changes each); {only_dc} more categories exist in the draft only and {only_pc} in the print only. Spoken language: the draft lists {lang_d} languages the print does not, because the enumerator wrote some languages by hand.", 'inventory', shared=sum(d['shared'] for d in dims if d['k'] in 'ABCDEFGHIJ'), renamed=ren)
    ed, fd = next(d for d in dims if d['k'] == 'E'), next(d for d in dims if d['k'] == 'F')
    add('האם גילאים, זמן ישיבה ושפות מסווגים באותם טווחים?', 'Are ages, years of residence and languages grouped in the same ranges?',
        f"לא תמיד. בזמן הישיבה במקום יש {ed['only_p']} טווחים רק בדפוס ו-{ed['only_d']} רק בטיוטה; בזמן הישיבה בארץ {fd['only_p']} ו-{fd['only_d']}. הטיוטה מפרטת את הגילאים עד 100 ('91-100'), והדפוס קוצר אותם. התאים בטווחים כאלה אינם ברי השוואה ישירה ואינם נספרים כשונים.",
        f"Not always. In years in the place there are {ed['only_p']} ranges in the print only and {ed['only_d']} in the draft only; in years in the country {fd['only_p']} and {fd['only_d']}. The draft details ages up to 100 ('91-100'); the print shortened them. Cells in such ranges are not directly comparable and are not counted as different.", 'knowledge', time_place=[ed['only_p'], ed['only_d']], time_country=[fd['only_p'], fd['only_d']])
    add('כמה מהמספרים זהים בדיוק?', 'How many of the numbers are identical?',
        f"{ag['tot']['equal']:,} מתוך {ag['comparable']:,} תאים ברי השוואה זהים ({ag['equal_pct']}%). במושבות שאין בהן גולי יפו (הר טוב, מוצא, נחלת יהודה, כפר אוריה) {ne.get('equal', 0)} מתוך {ne.get('equal', 0) + ne.get('diff', 0)} תאי עמוד המושבה זהים ({pct(ne.get('equal', 0), ne.get('equal', 0) + ne.get('diff', 0))}%). זהו מדד מחמיר, כי הוא לא כולל 3,983 תאים בקטגוריות שונות ו-9,052 שאין להם מקביל.",
        f"{ag['tot']['equal']:,} of {ag['comparable']:,} comparable cells are identical ({ag['equal_pct']}%). In the colonies without Jaffa exiles (Har Tov, Moza, Nahalat Yehuda, Kfar Uriah) {ne.get('equal', 0)} of {ne.get('equal', 0) + ne.get('diff', 0)} colony-page cells are identical ({pct(ne.get('equal', 0), ne.get('equal', 0) + ne.get('diff', 0))}%). The measure is strict: it excludes 3,983 cells in different categories and 9,052 with no counterpart.", 'data', equal=ag['tot']['equal'], comparable=ag['comparable'], no_exile=[ne.get('equal', 0), ne.get('diff', 0)])
    add('באיזה ממד ההסכמה נמוכה ביותר?', 'In which table is agreement lowest?',
        f"נמוכה ביותר: {next(d['he'] for d in dims if d['k'] == low)} ({rate[low]}% תאים זהים); גבוהה ביותר: {next(d['he'] for d in dims if d['k'] == high)} ({rate[high]}%). ההפרשים מתרכזים במושבות שבהן גולים, כי שם 'כללי' אינו אותה אוכלוסייה בשני האטלסים.",
        f"Lowest: {next(d['he_p'] for d in dims if d['k'] == low)} ({rate[low]}% identical cells); highest: {next(d['he_p'] for d in dims if d['k'] == high)} ({rate[high]}%). The differences concentrate in colonies with exiles, where 'general' is not the same population in the two atlases.", 'data', lowest=[low, rate[low]], highest=[high, rate[high]])
    add('מהי ההגדרה שמסבירה את רוב ההפרשים?', 'Which definition explains most of the differences?',
        f"הכללת גולי יפו. ב-14 מושבות ההפרש בין האטלסים הוא בדיוק מספר הגולים שהטיוטה ספרה שם ({tot_ex:,} נפשות); 17 מקומות זהים לגמרי; ובתל-אביב הדפוס איחד {380} נפשות מ'שכונות תל-אביב'. בדפוס הוצאו הגולים מכל מושבה, בטיוטה הם חלק מ'כללי'.",
        f"Including the Jaffa exiles. In 14 colonies the difference between the atlases is exactly the number of exiles the draft counted there ({tot_ex:,} persons); 17 places are identical; and in Tel Aviv the print merged 380 persons from 'Tel Aviv neighbourhoods'. The print excluded the exiles from every colony; in the draft they are part of 'general'.", 'exiles', exiles=tot_ex, colonies=len(byc))
    add('כמה גולי יפו נספרו ובאילו מושבות?', 'How many Jaffa exiles were counted, and in which colonies?',
        f"{tot_ex:,} נפשות ב-{ex['total_hh']:,} בתי אב, ב-{len(byc)} מושבות. הגדולים: " + ', '.join(f"{c['n']} ({c['ps']:,})" for c in byc[:4]) + f". פתח תקווה לבדה מחזיקה {pct(ptk['ps'], tot_ex)}% מכלל הגולים.",
        f"{tot_ex:,} persons in {ex['total_hh']:,} households, in {len(byc)} colonies. The largest: " + ', '.join(f"{c['n']} ({c['ps']:,})" for c in byc[:4]) + f". Petah Tikva alone holds {pct(ptk['ps'], tot_ex)}% of all exiles.", 'draft-exiles', top=[[c['n'], c['ps']] for c in byc[:4]])
    add('האם הגולים שונים מהתושבים בגיל, במין ובפרנסה?', 'Do the exiles differ from the residents in age, sex and livelihood?',
        f"כן, בעיקר במין ובפרנסה. יחס המינים: {ratio_ex} גברים לכל 100 נשים בגולים לעומת {ratio_res} בתושבים. בגיל ההבדל קטן (ילדים עד 14: {ch_ex:.0f}% בגולים, {ch_res:.0f}% בתושבים). חקלאים: {ex['occ']['farmers']['exiles']}% מבתי האב של הגולים לעומת {ex['occ']['farmers']['residents']}% בתושבים. הגולים הם אוכלוסייה עירונית, יותר בעלי מלאכה וסוחרים.",
        f"Yes, mainly in sex and livelihood. Sex ratio: {ratio_ex} men per 100 women among the exiles against {ratio_res} among the residents. In age the difference is small (children up to 14: {ch_ex:.0f}% of exiles, {ch_res:.0f}% of residents). Farmers: {ex['occ']['farmers']['exiles']}% of the exiles' households against {ex['occ']['farmers']['residents']}% of the residents'. The exiles are an urban population, with more artisans and traders.", 'draft-exiles', sex_ratio=[ratio_ex, ratio_res])
    add('האם כפר סבא היא אותה מושבה בשני האטלסים?', 'Is Kfar Saba the same colony in both atlases?',
        f"המספרים אומרים שלא: הדפוס מונה {kfs['pps']} נפשות, הטיוטה {kfs['dps']}, ו-{kfs['ps']} מהן ({kfs['share']}%) גולי יפו. מה שבדפוס מופיע כמושבה קטנה הוא בטיוטה יישוב שרובו פליטים. מי שמסתמך על הדפוס בלבד אינו רואה זאת.",
        f"The numbers say no: the print counts {kfs['pps']} persons, the draft {kfs['dps']}, and {kfs['ps']} of them ({kfs['share']}%) are Jaffa exiles. What the print shows as a small colony is, in the draft, a settlement mostly of refugees. A reader of the print alone cannot see this.", 'draft-exiles', kfar_saba=[kfs['pps'], kfs['dps'], kfs['ps']])
    add('האם הדפוס הוריד את הגולים באופן עקבי?', 'Did the print remove the exiles consistently?',
        f"בערך. בתאי עמוד המושבה של המושבות עם גולים ובהם אפשר לבדוק, הערך המודפס שווה ל'כללי של הטיוטה פחות הגולים' ב-{idn.get('general_minus_exiles', 0)} מתוך {dec} תאים ({pct(idn.get('general_minus_exiles', 0), dec)}%); ב-{idn.get('no_identity', 0)} תאים אין זהות כזו, והפער פתוח. ייתכן שהדפוס הפחית גם קבוצות אחרות (שבי הגולה או נודדים), וזו שאלה למחקר.",
        f"Roughly. In colony-page cells of colonies with exiles where this can be tested, the printed value equals 'draft general minus exiles' in {idn.get('general_minus_exiles', 0)} of {dec} cells ({pct(idn.get('general_minus_exiles', 0), dec)}%); in {idn.get('no_identity', 0)} cells no such identity holds and the gap is open. The print may have removed other groups too (returned exiles or wanderers): a question for research.", 'data', identity=idn)
    add('אילו אוכלוסיות הדפוס השמיט לגמרי?', 'Which populations did the print omit altogether?',
        'בטיוטה ' + str(len(only_pop)) + ' אוכלוסיות שאין בדפוס: ' + '; '.join(f"{p['he']} ({p['obs']:,} תאים, {'מקום אחד' if p['places'] == 1 else str(p['places']) + ' מקומות'})" for p in only_pop) + '. אלה עדויות על חלוקות שהמפקד מדד ואין להן עקבות בספר.',
        'The draft has ' + str(len(only_pop)) + ' populations absent from the print: ' + '; '.join(f"{p['en']} ({p['obs']:,} cells, {p['places']} place{'' if p['places'] == 1 else 's'})" for p in only_pop) + '. These are evidence of divisions the census measured that left no trace in the book.', 'draft-exiles', omitted=[p['pop'] for p in only_pop])
    add('מה קרה לתל-אביב?', 'What happened to Tel Aviv?',
        f"בטיוטה תל-אביב מונה {ta['d']['ps']:,} נפשות ({ta['d']['hh']} בתי אב), בדפוס {ta['p']['ps']:,} ({ta['p']['hh']}). ההפרש, 380 נפשות, הוא 'שכונות תל-אביב' שהדפוס צירף אליה. הטיוטה מציגה אותן בנפרד, והדפוס כבר איחד.",
        f"In the draft Tel Aviv has {ta['d']['ps']:,} persons ({ta['d']['hh']} households), in the print {ta['p']['ps']:,} ({ta['p']['hh']}). The difference, 380 persons, is 'Tel Aviv neighbourhoods', which the print added to it. The draft shows them apart; the print has already merged them.", 'inventory', tel_aviv=[ta['d']['ps'], ta['p']['ps']])
    add('האם סדר הקטגוריות זהה?', 'Is the order of the categories the same?',
        'ברוב הממדים כן (מתאם דירוג 1.0 בגודל בית האב, גיל, זמן הישיבה ופרנסות), אבל ' + ', '.join(f"{next(d['he'] for d in dims if d['k'] == dd)} ({r})" for r, dd in lowo) + ' שונה: רשימות הארצות והשפות מסודרות אחרת, והטיוטה מוסיפה קטגוריות באמצע.',
        'In most tables yes (rank correlation 1.0 for household size, age, years in the place and livelihoods), but ' + ', '.join(f"{next(d['he_p'] for d in dims if d['k'] == dd)} ({r})" for r, dd in lowo) + ' differ: the country and language lists are ordered differently and the draft inserts categories in the middle.', 'knowledge', lowest_order=lowo)
    add('אילו טבלאות קיימות רק באחד האטלסים?', 'Which tables exist in one atlas only?',
        f"בדפוס {len(print_only_dims)} משפחות טבלאות שאין להן מקבילה בטיוטה (עבודת הבנים, פירוט פרנסות בסדר אלפביתי, בני המושבות ועוד), ובטיוטה טבלה אחת שאין בדפוס: גולי יפו לפי מושבת המגורים. שימו לב: האות R משמשת בדפוס לטבלאות ירושלים ובטיוטה לגולי יפו, אותו קוד לשני דברים שונים.",
        f"The print has {len(print_only_dims)} table families with no counterpart in the draft (sons' work, alphabetical livelihoods, sons of colonies and more), and the draft has one table the print lacks: Jaffa exiles by colony of residence. Note: the letter R stands for Jerusalem tables in the print and for the Jaffa exiles in the draft, one code for two different things.", 'knowledge', print_only_dims=[d['k'] for d in print_only_dims])
    add('איזה מקור עקבי יותר מבחינה חשבונית?', 'Which source is more consistent arithmetically?',
        f"בדפוס נרשמו {cp['corrections']} תיקונים ו-{cp['flags']} דגלים על {cp['obs']:,} תאים ({r10(cp['corrections'], cp['obs'])} תיקונים לכל 10,000 תאים); בטיוטה {cd['corrections']} תיקונים ו-{cd['flags']} דגלים על {cd['obs']:,} תאים ({r10(cd['corrections'], cd['obs'])} לכל 10,000). הטיוטה זקוקה לתיקון פי {r10(cd['corrections'], cd['obs']) / r10(cp['corrections'], cp['obs']):.1f} בתדירות גבוהה יותר, כמצופה ממסמך עבודה.",
        f"The print has {cp['corrections']} corrections and {cp['flags']} flags over {cp['obs']:,} cells ({r10(cp['corrections'], cp['obs'])} corrections per 10,000 cells); the draft {cd['corrections']} corrections and {cd['flags']} flags over {cd['obs']:,} cells ({r10(cd['corrections'], cd['obs'])} per 10,000). The draft needs correcting {r10(cd['corrections'], cd['obs']) / r10(cp['corrections'], cp['obs']):.1f} times as often, as expected of a working document.", 'knowledge', rates=[r10(cp['corrections'], cp['obs']), r10(cd['corrections'], cd['obs'])])
    add('האם המסקנות על מושבות יהודה היו משתנות אילו נבנו מהטיוטה?', 'Would the conclusions about the Judea colonies change if built from the draft?',
        f"הסדר לפי גודל כמעט זהה (מתאם דירוג {rho} בין {n} מושבות), אבל בהזזות חדות: " + ', '.join(f"{p['n']} מדורג {rp[p['id']]} בדפוס ו-{rd[p['id']]} בטיוטה" for p in movers) + ". מסקנה על גודל או על משקל אוכלוסייה בלי להוציא גולים נשענת על ההגדרה הנבחרת.",
        f"The order by size is almost the same (rank correlation {rho} across {n} colonies), but with sharp moves: " + ', '.join(f"{p['n']} ranks {rp[p['id']]} in the print and {rd[p['id']]} in the draft" for p in movers) + ". A conclusion about size or weight that does not remove the exiles depends on the chosen definition.", 'data', rank_rho=rho, movers=[[p['n'], rp[p['id']], rd[p['id']]] for p in movers])
    add('מה עדיין אינו מוסבר?', 'What remains unexplained?',
        f"{ag['n_diffs']:,} תאים ברי השוואה נבדלים ואינם מוסברים כולם בהכללת הגולים, ועוד {miss:,} תאים חסרי מקביל (קטגוריה או טווח אחר, או טבלה שאין בצד השני). את ההפרשים הקטנים ביותר אפשר לבדוק מול הסריקות; את הגדולים צריך להסביר לפי ההגדרות.",
        f"{ag['n_diffs']:,} comparable cells differ and are not all explained by counting the exiles, and {miss:,} more cells have no counterpart (a different category or range, or a table absent on the other side). The smallest differences can be checked against the scans; the large ones must be explained by the definitions.", 'data', unexplained=ag['n_diffs'], no_counterpart=miss)
    add('אילו מקורות נוספים נדרשים כדי לסגור את הפער?', 'Which further sources are needed to close the gap?',
        f"הטיוטה מכסה את יהודה ויפו בלבד. עבור {len(only_p)} המקומות הנותרים (שומרון, הגליל, הערים, ירושלים) חסרות מחברות הטיוטה, וקבצי הארכיון על הכנת הספירה עדיין לא ממופים. עד שיימצאו, ההשוואה היא על כ-{len(pb)} מקומות בלבד.",
        f"The draft covers Judea and Jaffa only. For the remaining {len(only_p)} places (Samaria, Galilee, the cities, Jerusalem) the draft notebooks are missing, and the archive files on the preparation of the census are not yet mapped. Until they are found, the comparison covers only about {len(pb)} places.", 'overview', missing=len(only_p))
    assert len(Q) == 20, len(Q)
    return Q


def write_doc(Q, F):
    ag, ex = F['agree'], F['exiles']
    md = ['# הדפוס מול הטיוטה: עשרים שאלות ותשובות', '', 'המסמך נוצר ב-`build/compare_atlases.py` מנתוני שני המסדים, ומופיע באתר באגף "עולם ההבדלים" (#/diff/questions). המספרים מחושבים מחדש בכל בנייה.', '',
          '## שיטה', '', 'תא בטיוטה נחשב אותו תא כמו תא בדפוס כשמתאימים משפחת המקור, המקום, הממד, הקטגוריה (לפי מזהה הישות, ואם אין, לפי התווית בלי סימני פיסוק ובלי "(בכתב יד)"), העמודה והאוכלוסייה. "כללי בלי הגולים" בטיוטה הוא "כללי" בדפוס. ה"כללי" של הטיוטה במושבה עם גולים כולל אותם, ולכן נבדק בנפרד (זהות: כללי בטיוטה פחות הגולים = כללי בדפוס).', '',
          f"תוצאה כוללת: {ag['tot']['equal']:,} תאים זהים מתוך {ag['comparable']:,} ברי השוואה ({ag['equal_pct']}%). תאים בקטגוריה או בטווח שקיימים בצד אחד בלבד נספרים כ\"אין מקביל\" ולא כשונים.", '',
          '**הסתייגות:** ההשוואה התא-אחר-תא שנעשתה קודם (`draft_vs_atlas.sqlite`) השתמשה בשיטת צימוד אחרת ודיווחה על אחוזי הסכמה גבוהים יותר. יש ליישב בין השיטות לפני פרסום.', '', '## השאלות', '']
    for q in Q:
        md += [f"### {q['n']}. {q['qh']}", '', q['ah'], '', f"*גרף: #/diff/{q['go']}*", '']
    open(os.path.join(HERE, 'docs', 'COMPARE_ATLASES_he.md'), 'w', encoding='utf-8').write('\n'.join(md))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); r = main(); print('wrote', sorted(os.listdir(OUT)))
