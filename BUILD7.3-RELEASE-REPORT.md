# BuildFlow-ERP — Build 7.3 Final Engineering, QA, Usability & Commercial Readiness Report

**Release:** BuildFlow-ERP **v7.3** (Core Engine `v16.5` · Service Worker `buildflow-v13` · Firestore Rules **Version 12**)
**Baseline Preserved Untouched:** `BuildFlow-ERP (Build 7.2.1).zip`
**Firebase Project:** `buildflow-erp-2caa6` (Spark No-Cost Plan — Zero Credit Card Required)

---

## 1. Verified Defects Found in Build 7.2.1 & Resolved in Build 7.3

| # | Severity | Verified Defect in Build 7.2.1 | Fix Implemented in Build 7.3 |
| :-: | :--- | :--- | :--- |
| 1 | **Critical** | `workers/idp/src/approve.mjs` `planApproval()` wrote stock docs missing `wh`, `item`, `type`, `qty`, and `exception: null` (rejected by `firestore.rules`) and omitted `stock_balances` updates, causing stock drift; `APPROVER_ROLES` also omitted `purchase_mgr` and `accountant`. | Unified `planApproval()` stock write schema with BuildFlow-ERP's single stock ledger, added atomic `stock_balances` merge ops, aligned `APPROVER_ROLES` with `idpCanReview()`, added optional Maker-Checker & `cProjectId`, and added tests in `workers/idp/test/idp.test.mjs`. |
| 2 | **Critical** | `workers/idp/wrangler.toml` still pointed to legacy `ALLOWED_ORIGINS = "https://sri-solar.pages.dev"` and old `FIREBASE_API_KEY`; `workers/billing/wrangler.toml` had placeholder `your-firebase-project-id`. | Updated both `wrangler.toml` files to `https://buildflow-erp.pages.dev`, `buildflow-erp-2caa6`, and BuildFlow-ERP's live Firebase web API key. |
| 3 | **High** | `.github/workflows/` was absent from the release ZIP, and `docs/workflows/auto-unzip.yml` had a broken literal newline inside `printf 'Auto-unzip & verified: %s\n'`. | Fixed `auto-unzip.yml`, added `full-qa-gate.yml` (1-tap 3-stage CI gate), and shipped all 7 executable workflows in both `.github/workflows/` and `docs/workflows/`. |
| 4 | **High** | `firebase/firestore.rules` blocked releasing a unit (`bookingId -> null`) when a buyer cancelled a confirmed Builder booking, and `stock`/`stock_balances` omitted `purchase_mgr` & `accountant` for IDP invoice approvals. | Hardened `b_units` and `b_bookings` rules (Version 12) so `admin`/`proj_mgr`/`manager` can atomically cancel a booking and release the unit to `AVAILABLE` while still blocking double-booking and preventing `builder_sales` from unilateral cancellation; aligned `stock`/`stock_balances` create roles. |
| 5 | **High** | `savePO` and `cancelPO` lacked `guardDemoWrite()` / `withLock()` concurrency protection and did not auto-tag `cProjectId`/`cSiteId` when delivering to an auto-linked `CONSTRUCTION_SITE` warehouse. | Added `guardDemoWrite()`, `withLock("savePO")`, and automatic site-warehouse `cProjectId`/`cSiteId` attribution to `savePO` and `saveDirectPurchase`. |
| 6 | **Medium** | Version and documentation inconsistencies: `BF_RELEASE="7.2"` (instead of `7.2.1`/`7.3`), `HANDOVER.md` opened with `# StockBill – Handover` (7 legacy `StockBill` refs), and `purchase_mgr` lacked a dedicated role dashboard in `constructionRoleDashboardHtml()`. | Unified `BF_RELEASE="7.3"`, `sw.js` `buildflow-v13`, cleaned `README.md` and `HANDOVER.md`, and added a dedicated **Purchase Manager Procurement Workspace**. |

---

## 2. Commercial & UX Enhancements Delivered (Zero Duplicate Modules)

1. **Construction Gantt & Critical-Path Method (CPM) Planning (`cProjects` Workspace):** Optional milestone predecessor (`dependsOnId`), forward/backward pass Early/Late dates, Total Float, **Critical Path (`CP`)** badges, **Planned % vs. Actual %**, **SPI (Schedule Performance Index)**, and pure-CSS responsive Gantt timeline bars.
2. **Contractor & Supplier Performance Scorecard (`cReports` Report #5):** Composite 0–100 score per contractor/supplier combining Work Order completion %, tender savings vs. estimate, open vs. closed snag defects, certified RA payables, and PO spend.
3. **Builder Lead Pipeline & Atomic Unit Booking Cancellation (`bBuilder`):** Inline enquiry status dropdown, overdue follow-up highlights, **1-Tap "Book Unit →"** pre-fill into the Booking form, and atomic `cancelBuilderBooking()` transaction (`admin`/`proj_mgr`/`manager` only) computing `refundDue = totalCollected - cancellationFee` and releasing the unit back to `AVAILABLE`.
4. **All-Role Daily Workspaces & Exception-Driven Management Intelligence (`dashboardView`):** Dedicated workspaces for all 9 construction/builder roles (now including **Purchase Manager**) plus live exception alerts for critical-path delays, budget overruns, excess material wastage, and overdue buyer follow-ups.

---

## 3. Zero-Credit-Card Infrastructure Verification

| Service | Tier Used | Credit Card Required? | Verified Free Quotas & Guardrails |
| :--- | :--- | :---: | :--- |
| **GitHub + GitHub Actions** | Free Personal / Public Repo | **No** | Unlimited public CI minutes (2,000 min/mo private) for all 3 QA gates & daily backup workflow. |
| **Cloudflare Pages** | Free Plan | **No** | Unlimited bandwidth & static requests, automatic HTTPS & CDN deploys from `main`. |
| **Firebase Auth & Firestore** | Spark No-Cost Plan | **No** | 50,000 MAUs, 1 GiB Firestore storage, 50K reads/day, 20K writes/day, 10 GiB/mo egress, 150 reset emails/day. Zero Cloud Functions, zero Firebase Storage. |
| **Photo & Drawing Storage** | Client Canvas + Google Drive Free | **No** | `<80 KB` JPEG thumbnails enforced in UI & Firestore rules; high-res GFC drawings & HD photos via free Google Drive (15 GB) share links. |
| **Optional Workers (`idp`/`billing`)** | Manual Mode Default / Workers Free | **No** | App operates 100% with zero Workers deployed (`GATEWAY_MODE = "manual"`). R2 is NOT configured (`workers/idp/wrangler.toml`), avoiding Cloudflare R2 card prompts. |

---

## 4. Independent Financial & Schedule Calculation Audit

| Calculation Domain | Independent Check Verified | Result |
| :--- | :--- | :---: |
| **BOQ M/L/E/O & Margin** | `100 cum × (5000+1000+500+500) = ₹7,00,000` budget; `100 × 8750 = ₹8,75,000` contract → `₹1,75,000` (`20%` margin). | Verified |
| **Client RA Bill (Intra-State GST + Caps)** | `100 × 8000 = ₹8,00,000` + 18% GST (`₹72,000` CGST + `₹72,000` SGST) = `₹9,44,000` − `₹50,000` capped mob advance − `₹20,000` capped retention = `₹8,74,000`. | Verified |
| **Contractor RA Bill (Inter-State IGST + TDS)** | `100 × 6500 = ₹6,50,000` + `₹1,17,000` IGST = `₹7,67,000` − (`₹65,000` mob + `₹32,500` ret + `₹15,000` mat rec + `₹13,000` 2% TDS) = `₹6,41,500`. | Verified |
| **CPM Gantt & SPI** | `M1 (10d) -> M2 (20d)` = `30d` critical path (`float=0`); parallel `M3 (15d)` = `float=15d`; Planned `100%` vs Actual `80%` → `SPI = 0.80`. | Verified |
| **Builder Booking Cancellation** | Collected `₹10,00,000` − Fee `₹1,00,000` = Refund Due `₹9,00,000`; Outstanding reset to `₹0`; Unit released to `AVAILABLE`. | Verified |
| **Material Reconciliation** | `900 in − 50 return − 40 closing = 810 actual` vs `100 × 8 = 800 theoretical` → `+1.3%` (`<= 3%` tolerance). | Verified |

---

## 5. QA Validation Matrix (Strict Separation of Executed vs. Pending Gates)

### Stage A — Executed & Passed Here (Python Static, Lexical, Math & Schema Audit)
- 138 / 138 archive files verified `> 0` bytes (`0` truncated files); `MANIFEST.sha256` regenerated.
- `static_check.js` exact mirror: `0` duplicate top-level declarations, `0` undefined inline handlers, `0` missing DOM IDs.
- 100% 1:1 mirror between `scripts/backup-lib.js` and `index.html` (63 collections, 7 settings).
- All `grab()` markers valid across every test file; regex-aware lexical balance passed across all JS, tests, workers, and `firebase/firestore.rules`.
- All Build 0–7.3 string/rule/config assertions and mathematical formulas independently verified.

### Stage B — Automated CI Gates Ready to Execute on GitHub Actions (NOT Executed in This Chat Runtime)
Because Node.js, Playwright Chromium, and the Firebase Emulator are unavailable in this sandbox, **commercial launch readiness requires executing and confirming green checkmarks on all 3 stages in GitHub Actions** (`BuildFlow-ERP Full 3-Stage QA Gate` or the 3 individual workflows):
1. **Stage 1 (`bash tests/run.sh`):** Full Node.js regression suite (all 55+ test files including `workers/idp/test/idp.test.mjs`, `test_build72_e2e_lifecycle.js`, and new `test_build73_commercial_qa.js`).
2. **Stage 2 (`tests/firestore_rules.test.mjs`):** Real Firebase Emulator testing all roles, cross-org/project isolation, maker-checker locks, IDP stock parity, and Build 7.3 booking cancellation rules.
3. **Stage 3 (`tests/browser_ui.mjs`):** Real Chromium Playwright across 13 viewports + **all 9 construction/builder roles at Lenovo Tab P12 Portrait (`800×1280`) and Landscape (`1280×800`)** + live Gantt chart + Builder Enquiry 1-tap booking prefill + Help Q&A.

### Stage C — Manual Live-Service Acceptance Checks (Owner on Lenovo Tab P12)
1. Publish Version 12 `firebase/firestore.rules` in Firebase Console (`buildflow-erp-2caa6`).
2. Verify live backup download + dry-run restore via `restore.yml` on a separate recovery org ID.
3. Obtain independent Chartered Accountant sign-off on configured GST (SAC 9954) & TDS (194C/194J) rates prior to statutory customer invoicing.

---

## 6. Outstanding Issue & Known-Limitation Register

| ID | Severity | Description & Free-Tier Mitigation |
| :--- | :---: | :--- |
| QA-01 | Gate | GitHub Actions 3-Stage QA Gate must be executed and confirmed green on the uploaded Build 7.3 ZIP before onboarding paying customers. |
| LIM-01 | Info | Firebase Spark has no Cloud Storage; `<80 KB` thumbnails are stored in Firestore and full drawings/photos link to free Google Drive (15 GB). |
| LIM-02 | Info | Atomic financial/stock/booking writes require internet; DPR supports explicit device-local `Unsynced Local Draft` queuing with 1-tap online sync. |
| LIM-03 | Info | First execution of new compound queries on a brand-new Spark project may show a 1-click index creation link (all 24 indexes are in `firebase/firestore.indexes.json`). |
| LIM-04 | Info | GitHub prevents bot pushes from overwriting `.github/workflows/`; `auto-unzip.yml` stages updated workflows in `_pending_workflows/` (copy to `.github/workflows/` once if desired). |

---

## 7. Safe Deployment & Rollback Procedure (Lenovo Tab P12 — Zero Code)

### Safe Staged Deployment (Recommended)
1. **Keep `BuildFlow-ERP (Build 7.2.1).zip` untouched** in your Google Drive / Downloads folder as your verified rollback archive.
2. **Take a live Firestore backup** inside your current app (**Setup & Admin → Backup → Download full backup now**) if you already have live data.
3. **Upload `BuildFlow-ERP (Build 7.3).zip`** to your GitHub repo root (`+` → **Upload files** → **Commit changes**). `Auto-Unzip & Test` runs `bash tests/run.sh` automatically and blocks deployment if any test fails.
4. **Publish Version 12 `firebase/firestore.rules`** in Firebase Console (`buildflow-erp-2caa6` → Firestore Database → Rules → Publish).
5. **Run Firestore Security Rules Tests & Browser UI Tests** in GitHub **Actions** (or copy `_pending_workflows/full-qa-gate.yml` into `.github/workflows/` to run all 3 stages in one click).
6. **Verify live on `https://buildflow-erp.pages.dev`** in Chrome Incognito (check sidebar says **`BuildFlow v7.3`**).

### Instant Rollback to Build 7.2.1 (Takes < 2 Minutes)
1. **Code Rollback:** Upload your untouched **`BuildFlow-ERP (Build 7.2.1).zip`** to your GitHub repo root and commit — `Auto-Unzip & Test` restores Build 7.2.1 cleanly and Cloudflare Pages auto-redeploys within 30 seconds (or tap **Rollback** on any prior deployment inside Cloudflare Pages dashboard).
2. **Rules Rollback:** In **Firebase Console → Firestore Database → Rules → History**, click the previous Version 11 rules snapshot and tap **Restore**.
3. **Data Compatibility:** Build 7.3 is 100% additive (`dependsOnId`, `cancellationFee`, `refundDue`, `cProjectId` on POs) — zero destructive schema migrations, so rolling back to Build 7.2.1 never corrupts or orphans existing Firestore records.
