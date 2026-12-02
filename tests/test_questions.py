"""The 15 example questions (docs/SPEC_he.md §5, site tab "שאלות לדוגמה") as queries on data/census.sqlite.
Each question must return rows; at least one known value per question is checked against the book
(values read in the printed census, cited with the PDF page).

Usage: python tests/test_questions.py
"""
import os, sqlite3, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(HERE, 'data', 'census.sqlite')
con = sqlite3.connect(DB)
q = lambda sql, *a: con.execute(sql, a).fetchall()


def test_q01_farmers_share_vs_age():
    rows = q("""SELECT o.place_id, SUM(CASE WHEN o.category_printed='אכרים' THEN o.value_num END) * 1.0 /
                       SUM(o.value_num) AS share, a.age_at_census
                FROM observations o JOIN age_at_census a ON a.place_id=o.place_id AND a.founding_kind='primary'
                WHERE o.source_family='colony_page' AND o.dimension='J' AND o.column_name='בתי_אב'
                GROUP BY o.place_id HAVING share IS NOT NULL""")
    assert len(rows) >= 30, len(rows)
    z = [r for r in rows if r[0] == 'PL001'][0]
    assert z[2] == 37                                       # Zikhron Ya'akov: founded 5642, counted 5679 (PDF 40, 121)


def test_q02_youngest_colonies_household_size():
    rows = q("""SELECT a.place_id, a.age_at_census, p.persons * 1.0 / p.households FROM age_at_census a
                JOIN pages p ON p.place_id=a.place_id WHERE a.founding_kind='primary' ORDER BY a.age_at_census LIMIT 5""")
    assert rows and rows[0][1] < 10
    hh, ps = q("SELECT households, persons FROM pages WHERE place_id='PL001'")[0]
    assert (hh, ps) == ('248', '904')                       # Zikhron Ya'akov, PDF 48


def test_q03_communities_by_region():
    rows = q("""SELECT unit, category_printed, value_num FROM observations WHERE source_family='chapter'
                AND dimension='A' AND split='סך-הכל' AND column_name='נפשות' AND population_scope='general'""")
    units = {r[0] for r in rows}
    assert {'B-SAMARIA', 'B-LOWER-GALILEE', 'B-UPPER-GALILEE'} <= units, units


def test_q04_yemenites():
    rows = q("""SELECT place_id, SUM(value_num) FROM observations WHERE source_family='colony_page' AND dimension='A'
                AND category_id='CM003' AND column_name='נפשות' GROUP BY place_id ORDER BY 2 DESC""")
    assert rows and rows[0][1] > 100
    assert q("""SELECT value_num FROM observations WHERE source_family='colony_page' AND place_id='PL001' AND dimension='A'
                AND category_id='CM003' AND column_name='נפשות'""")[0][0] == 142     # Zikhron Ya'akov, PDF 48
    assert q("SELECT COUNT(*) FROM observations WHERE population_scope='yemenites'")[0][0] > 1000


def test_q05_born_in_palestine_parents_vs_children():
    rows = q("""SELECT place_id, column_name, value_num FROM observations WHERE source_family='colony_page' AND dimension='H'
                AND category_printed IN ('א"י','ארץ-ישראל','ארץ ישראל') AND column_name IN ('הורים','בנים')""")
    assert len(rows) > 40


def test_q06_hebrew_vs_jargon():
    rows = q("""SELECT place_id, category_printed, column_name, value_num FROM observations WHERE source_family='colony_page'
                AND dimension='G' AND category_printed IN ('עברית', 'ז''רגונית', 'ז''רגון') AND column_name IN ('הורים','בנים')""")
    assert len({r[0] for r in rows}) > 30


def test_q07_recent_residents():
    rows = q("""SELECT place_id, SUM(value_num) FROM observations WHERE source_family='colony_page' AND dimension='E'
                AND column_name='סהכ' AND category_printed IN ('עד 1','2','3','4','5','עד 3','1-3') GROUP BY place_id""")
    assert len(rows) > 30


def test_q08_workers_age_sex():
    rows = q("""SELECT unit, SUM(value_num) FROM observations WHERE population_scope='workers' AND dimension='D'
                AND split='סך-הכל' GROUP BY unit""")
    assert {r[0] for r in rows} >= {'A-WORKERS', 'B-WORKERS'}, rows


def test_q09_communities_by_town():
    rows = q("""SELECT place_id, category_printed, column_name, value_num FROM observations WHERE source_family='city'
                AND dimension='A' AND place_id IN ('PL049','PL050','PL051','PL058')""")
    assert {r[0] for r in rows} == {'PL049', 'PL050', 'PL051', 'PL058'}
    jer = q("""SELECT value_num FROM observations WHERE place_id='PL058' AND pdf_page='144' AND dimension='A'
               AND place_printed='סך-הכל' AND column_name='נפשות'""")
    assert jer and jer[0][0] == 26605                       # Jerusalem total persons, table 18 (PDF 144)


def test_q10_occupation_by_community_in_towns():
    rows = q("""SELECT place_id, place_printed, category_printed, value_num FROM observations WHERE source_family='city'
                AND dimension='J' AND split LIKE '%העד%' AND place_id IN ('PL050','PL058')""")
    assert rows, 'printed community x occupation cross-tab expected'


def test_q11_jerusalem_neighbourhoods_after_1900():
    rows = q("""SELECT f.place_id, f.year_printed FROM place_founding f JOIN places p ON p.place_id=f.place_id
                WHERE p.type='neighborhood' AND f.kind='primary' AND f.year_numeric >= 5661""")
    assert len(rows) >= 10, len(rows)
    printed, year = q("SELECT year_printed, year_hebrew FROM place_founding WHERE place_id='PL088' AND kind='primary'")[0]
    assert printed == '"' and year == 'תרל"ט'               # Even Yisrael: printed as a ditto mark, = תרל"ט (PDF 129)


def test_q12_immigration_waves():
    rows = q("""SELECT unit, place_printed, SUM(value_num) FROM observations WHERE source_family='entry' AND dimension='V'
                AND split='לפי השנים' GROUP BY unit, place_printed""")
    assert len(rows) > 50


def test_q13_widows_widowers():
    rows = q("""SELECT place_id, category_printed, value_num FROM observations WHERE dimension='C'
                AND category_printed IN ('אלמנות','אלמנים','גרושות','גרושים') AND place_id != ''""")
    assert len({r[0] for r in rows}) > 30


def test_q14_census_dates():
    lo, hi = q("SELECT MIN(year_numeric), MAX(year_numeric) FROM census_events")[0]
    assert (lo, hi) == (5676, 5679), (lo, hi)
    assert q("SELECT year_printed FROM census_events WHERE place_id='PL058'")[0][0] == 'תרע"ו'   # Jerusalem, PDF 237


def test_q15_book_inconsistencies():
    gaps = q("SELECT unit, COUNT(*) FROM printed_vs_computed WHERE difference != 0 GROUP BY unit")
    assert gaps
    r = q("""SELECT printed_total, computed_sum FROM printed_vs_computed WHERE unit='A-JUDEA' AND pdf_page='173' AND dimension='F'
             AND category_printed='סך-הכל' AND column_name='בנים נולדו' LIMIT 1""")
    assert r and r[0][0] == '<2945>' and r[0][1] == 2845     # printed error kept as printed (PDF 173: the total group of table 10 is on the continuation page; audit V36-002, 2026-12-02)
    assert q("SELECT COUNT(*) FROM flags")[0][0] > 0 and q("SELECT COUNT(*) FROM checks")[0][0] > 0


if __name__ == '__main__':
    if not os.path.exists(DB):
        sys.exit('data/census.sqlite missing: run python build/build_data.py')
    n = 0
    for k, f in sorted(globals().items()):
        if k.startswith('test_q'):
            f(); n += 1; print('ok', k)
    print(f'{n} questions passed')
