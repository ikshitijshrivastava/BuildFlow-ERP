# BuildFlow-ERP — Build 6 Release Report

**Baseline:** BuildFlow-ERP (Build 5)
**Firebase Project:** `buildflow-erp-2caa6`
**Service Worker Cache:** `buildflow-v9`

## Scope Delivered in Build 6

1. **Equipment Allocation, Utilisation & Hire/Maintenance Costs (`cEquipment` — `c_equipment`, `c_equipment_logs`, `c_equipment_costs`)**
   - Allocate owned & hired machinery per construction project/site with service due dates and CSV export.
   - Daily utilisation logging (working hours, idle/breakdown hours with 24-hour cap, diesel/fuel litres, maintenance events) and automatic utilisation % rollup.
   - Document-level separation of equipment hire, maintenance, and fuel costs (`c_equipment_costs` hidden from site/contractor/sales roles) posting atomically into BuildFlow-ERP's single `expenses` ledger under the project's cost centre.
2. **Quality Inspection Checklists & Non-Conformance Reports (`cQuality` — `c_quality_checks`)**
   - Built-in Indian construction QA presets (RCC Slab Pour, AAC Block Masonry, Waterproofing, Electrical & Plumbing) + custom inspection points.
   - Any `FAIL` check automatically raises an NCR (`status: "open_ncr"`). Closing an NCR requires mandatory corrective action notes and enforces **Maker ≠ Checker** in both UI and Firestore rules.
3. **Snag / Defect Register (`cQuality` — `c_snags`)**
   - Location/flat/grid-tagged defects with severity (`critical`/`major`/`minor`), responsible contractor, target date, `<80 KB` Spark-tier photo thumbnail / Drive link, and CSV export.
   - Role-based closure lifecycle: site staff log `open` $\rightarrow$ contractors mark `rectified` $\rightarrow$ Site Engineer / PM / Admin verify and mark `closed`.
4. **Site Safety Incidents & CAPA Tracking (`cQuality` — `c_safety_incidents`)**
   - Near-miss, first-aid, minor injury, and major incident intake for all site staff; formal closure with mandatory Root Cause & CAPA restricted to Site Engineer / PM / Admin.
5. **Drawing & Document Register with Revision History (`cQuality` — `c_drawings`)**
   - Discipline-tagged GFC & shop drawings (`R0 -> R1 -> R2...`) with Google Drive links.
   - Issuing a new revision of an existing Drawing Number atomically marks older revisions `Superseded` (`isLatest: false`) while preserving full revision history.
6. **Backup, Rules, Indexes & Automated Tests**
   - Backup library synced identically across `scripts/backup-lib.js` and `index.html` to **58 collections** and **7 settings**.
   - Added `tests/test_build6_equipment_quality.js`, Firebase Emulator rules tests in `tests/firestore_rules.test.mjs`, 14-role smoke tests in `tests/smoke-screens.js`, and 13-viewport Playwright UI tests in `tests/browser_ui.mjs`.
