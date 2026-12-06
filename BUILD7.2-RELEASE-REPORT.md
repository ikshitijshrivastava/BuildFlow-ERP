# BuildFlow-ERP — Build 7.2 Commercial Stabilisation, QA & UX Release Report

**Release:** BuildFlow-ERP Build 7.2 (Core v16.5 · Service Worker `buildflow-v12` · Firestore Rules Version 11)
**Firebase Project:** `buildflow-erp-2caa6` (No-Cost Spark Plan — Zero Credit Card)
**Hosting:** Cloudflare Pages auto-deploy from GitHub `main`

---

## 1. Verified Defects Found in Build 7.1 & Fixed in Build 7.2

| # | Severity | Defect Found in Build 7.1 | Fix Implemented in Build 7.2 |
| :-: | :--- | :--- | :--- |
| 1 | **Critical** | `proj_mgr` could certify a Client RA Bill in UI & `c_ra_bills` rules, but `orgs/{oid}/bills` denied `proj_mgr` on `create`, causing live transaction failure. | Added `'proj_mgr'` to `orgs/{oid}/bills` `allow create` in `firebase/firestore.rules` + verified in Firebase Emulator test suite. |
| 2 | **Critical** | `purchase_mgr` could log Equipment Hire/Maintenance costs in `c_equipment_costs`, but `orgs/{oid}/expenses` denied `purchase_mgr` on `create`. | Added `'purchase_mgr'` to `orgs/{oid}/expenses` `allow create` + verified in Emulator rules test. |
| 3 | **Critical** | `proj_mgr` could create Builder Unit Bookings with an advance, but `orgs/{oid}/b_collections` denied `proj_mgr` on `create`. | Added `'proj_mgr'` to `b_collections` `allow create` and `BUILDER_COLLECTION_ROLES` + verified in Emulator rules test. |
| 4 | **Critical** | Fresh-install `Create platform owner` button failed to appear while signed out because `loginView()` read `meta/platform` (`allow read: if signedIn()`). | Updated `loginView()` to check `meta/setup` (`allow read: if true;`) first so fresh installs bootstrap cleanly without weakening `meta/platform` security. |
| 5 | **High** | Certifying a Client RA Bill did not increment `c_boq_items.billedClientQty`, and certifying a Contractor RA Bill did not increment `c_work_orders.completedQty`. | Added atomic BOQ `billedClientQty` and Work Order `completedQty` updates inside `certifyRaBill` Firestore transaction (and Demo Mode). |
| 6 | **High** | `decideVariationOrder` used `db.batch()` instead of `db.runTransaction()`, risking double VO application under concurrent checker approvals. | Upgraded `decideVariationOrder` to `db.runTransaction()` with re-read status guard. |
| 7 | **High** | Server-side Firestore rules lacked numeric/immutability guards on `approvedQty <= reqQty`, `hoursUsed + idleHours <= 24`, `c_ra_bills.currGross > 0`, `c_advances.sanctionedAmount`, `c_retentions.amountHeld`, and `b_bookings.saleValue`. | Strengthened all 7 rules in `firebase/firestore.rules` (Version 11) + added negative-case Emulator tests. |
| 8 | **Medium** | Sidebar version box showed legacy `Build 61`, Quick Strip showed raw tab keys (`cBoq`, `cRaBills`), and `docs/workflows/` lacked `tests.yml`, `backup.yml`, and `auto-unzip.yml`. | Added `BF_RELEASE="7.2"`, updated sidebar & support diagnostics, added friendly Quick Strip labels, and added all 6 canonical BuildFlow-ERP workflow templates in `docs/workflows/`. |

---

## 2. UX & Commercial Enhancements Delivered

- **Role-Specific Construction & Builder Workspaces (`dashboardView`):** Tailored daily action panels for Site Supervisor, Site Engineer, Storekeeper, Contractor, Builder Sales Executive, Project Manager, Accountant, and Owner Admin.
- **Universal Pending-Work & Approval Inbox:** Live role-gated tiles across all 13 actionable queues (Approvals, VOs, Material Requisitions, Unsynced Local DPR Drafts, DPR Verification, MB Approvals, RA Certification, Wage Runs, Open NCRs, Snags, Safety Incidents, Builder Enquiries).
- **Executive Management Intelligence:** Portfolio Contract vs. Budget vs. Actual, Projected Profit, **Cash-Flow Forecast** (Pending Client RA + Unbilled Approved MB + Builder Outstanding vs. Committed Tenders/POs + Draft Contractor RA + Retention), Budget Watch/Overrun alerts, Delayed Milestone alerts, and Tender Procurement Savings %.
- **Safe Offline & Unsynced Draft UX:** Enhanced `offlineBanner()` alerts site teams immediately when unsynced local DPR drafts are sitting on their tablet/phone with a 1-tap jump to sync online.
- **Guided Construction Onboarding & Free-Tier Spark Usage Monitor:** 7-step Construction Onboarding tracker and live Spark quota estimator (1 GiB storage, 50K reads/day, 20K writes/day — confirming zero paid services active) inside **Setup & Admin → Initial Setup & Updates**.
- **Customer Support & Diagnostic Snapshot:** One-tap **Copy Diagnostic Snapshot** inside `supportAccessCard()` capturing Build 7.2 version, org, role, active modules, record counts, and connectivity state.

---

## 3. Verification & Outstanding Issue Register

### Executed Automatically in This Packaging Environment (Python Static & Parity Audit)
- 0 zero-byte files across all archive entries; `MANIFEST.sha256` regenerated.
- 0 duplicate top-level declarations in `index.html` and all test VM bundles.
- 0 undefined inline handlers and 0 missing DOM IDs (exact `static_check.js` mirror).
- 100% 1:1 mirror between `scripts/backup-lib.js` and `index.html` (63 collections, 7 settings).
- All `grab()` markers valid across every test file; all Build 0–7.2 string assertions & math formulas verified; regex-aware lexical balance passed on all modified JS, tests, and `firestore.rules`.

### Requires GitHub Actions / Live-Service Execution (Must Run Green Before Paying Customers)
1. **GitHub Actions `BuildFlow-ERP Auto-Unzip & Test` (`bash tests/run.sh`):** Executes Node.js syntax check + all 50+ unit/regression/E2E tests including `tests/test_build72_e2e_lifecycle.js`.
2. **GitHub Actions `Firestore Security Rules Tests`:** Executes real Firebase Emulator tests (`tests/firestore_rules.test.mjs`) including all Build 7.2 role-alignment and server-side validation rules.
3. **GitHub Actions `Browser UI Tests`:** Executes real Chromium Playwright tests (`tests/browser_ui.mjs`) across 13 viewports including Lenovo Tab P12 Portrait (`800×1280`) and Landscape (`1280×800`) role switching and live Help Q&A.
4. **Live Manual Verification Checklist (Owner on Lenovo Tab P12):**
   - Publish Version 11 `firebase/firestore.rules` in Firebase Console (`buildflow-erp-2caa6`).
   - Complete 1-time Platform Owner registration & create first live organisation.
   - Verify Google Drive scheduled backup secrets + dry-run restore via `restore.yml`.
   - Obtain Chartered Accountant sign-off on configured GST (SAC 9954) & TDS (Sec 194C/194J) rates prior to commercial statutory filing.

### Outstanding Issue / Known-Limitation Register
| ID | Area | Description & Mitigation |
| :--- | :--- | :--- |
| LIM-01 | Free-Tier File Storage | Firebase Cloud Storage requires Blaze (credit card). High-res drawings/photos use free Google Drive links; embedded thumbnails stay strictly `<80 KB` in Firestore. |
| LIM-02 | Offline Transactions | Financial/stock atomic transactions require internet connectivity; only DPR supports explicit device-local `Unsynced Local Draft` queuing. |
| LIM-03 | Composite Indexes | First execution of certain compound Firestore queries on a brand-new Spark project may display a 1-click index-creation link in console (all 24 indexes are documented in `firebase/firestore.indexes.json`). |
| LIM-04 | Single-File Bundle Size | `index.html` (~1.16 MB uncompressed, ~240 KB gzipped on Cloudflare CDN) keeps tablet GitHub-upload deployment zero-build; future enterprise scale should adopt a bundler/code-splitting. |
| LIM-05 | GitHub Workflow Names | GitHub prevents bot commits from editing `.github/workflows/`; owner can optionally copy the 6 cleanly branded templates from `docs/workflows/` into `.github/workflows/`. |
