# עדכון אטלס הטיוטה

## התמונה הכללית
```
Census of the Jews of Palestine/
├── census_draft/                     ← תמלול הטיוטה; הפלט output/draft_colonies.csv, output/draft_cities.csv
├── census_colonies_package/census_pipeline/   ← שמות הספר: מקומות, ישויות, שנות ייסוד, מועדי ספירה
├── census_colonies_Atlas-V3.6/       ← אטלס הדפוס (להשוואה בלבד)
└── census_draft_atlas/               ← האפליקציה הזו
```
הכיוון חד-כיווני: התיקיות האחרות נקראות ואף פעם לא נכתבות. האתר והמסד (`data/`, `site/`) עצמאיים, ולא צריך את התיקיות האחרות כדי להריץ אותם.

## צעד אחר צעד
1. **ב-`census_draft`** (אחרי שינוי בתמלול): `python tools/build_long.py`, `python tools/build_long_cities.py`, `python tools/map_entities.py`, ושוב שני ה-build_long. כך הישויות נכנסות לטבלאות.
2. **כאן:** `python build/update.py` (בלי Playwright: `--no-browser`). השלבים:
   - `test_build`
   - `build_data`: טיוטה ושמות → `data/`
   - `validate_db --strict`
   - `make_datapackage`
   - `export_site` → `site/data/`
   - `test_questions` (11 שאלות עם ערכים ידועים מהטיוטה)
   - `test_site`
   - `test_browser_v41` (59 בדיקות)
3. `python build/compare_with_v36.py` → `docs/compare_v36_places.csv`.
4. מעדכנים את `worklog.md`.

## הרצה
`start.bat` או `python serve.py`. הכתובת: http://127.0.0.1:8001/ (אטלס הדפוס 3.6 רץ על 8000, כך ששניהם יכולים לרוץ יחד), ואז פותחים את הכתובת שמודפסת.
