"""One command to update the app from the pipeline (see docs/UPDATE_he.md).

    python build/update.py            # build data/ from the pipeline, validate, export site/data/, run the tests
    python build/update.py --no-browser   # skip the browser test (e.g. without Playwright)

Steps (each must pass, otherwise it stops):
  1. tests/test_build.py                      unit tests of the build scripts (fixtures, no real data)
  2. build/build_data.py                      pipeline output (config/paths.json) -> data/*.csv + data/census.sqlite
  3. build/validate_db.py data --strict       headers, keys, references, layers, coordinates, expected volumes
  3b. build/make_datapackage.py               schema/tables.json, datapackage.json, docs/CODEBOOK.md
  4. build/export_site.py                     data/ -> site/data/ (+ weight budget check)
  5. tests/test_questions.py                  the 15 example questions against data/census.sqlite
  6. tests/test_site.py                       site files: budget, no images but the logo, no external requests
  7. tests/test_browser_v41.py               atlas, portals, maps and basemap switching in a headless browser (optional)
"""
import os, subprocess, sys, time

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEPS = [
    ['tests/test_build.py'],
    ['build/build_data.py'],
    ['build/validate_db.py', 'data', '--strict'],
    ['build/make_datapackage.py'],
    ['build/export_site.py'],
    ['build/compare_atlases.py'],
    ['build/export_workspace.py'],
    ['tests/test_questions.py'],
    ['tests/test_site.py'],
    ['tests/test_browser_v41.py'],
]

def main():
    skip_browser = '--no-browser' in sys.argv
    env = dict(os.environ, PYTHONIOENCODING='utf-8')
    for step in STEPS:
        if skip_browser and step[0] == 'tests/test_browser_v41.py':
            print('-- skipped', step[0]); continue
        t = time.time()
        print(f'== {" ".join(step)}', flush=True)
        r = subprocess.run([sys.executable] + step, cwd=HERE, env=env, capture_output=True, text=True, encoding='utf-8')
        lines = [l for l in r.stdout.splitlines() if l.strip()]
        print('\n'.join(lines[-12:]))
        if r.returncode:
            print(r.stderr[-3000:])
            print(f'!! FAILED: {step[0]} (exit {r.returncode}). Nothing after this step was run.')
            sys.exit(r.returncode)
        print(f'   ok ({time.time() - t:.0f}s)')
    print('\nUPDATE COMPLETE. Review the diff (git status / git diff --stat), update worklog.md, then commit.')

if __name__ == '__main__':
    main()
