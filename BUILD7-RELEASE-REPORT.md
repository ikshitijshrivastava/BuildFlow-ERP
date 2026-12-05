# BuildFlow-ERP — Build 7 (v1.0 Complete) Release Report & Launch-Readiness Assessment

**Application:** BuildFlow-ERP (Standalone Construction & Builders ERP)
**Firebase Project:** `buildflow-erp-2caa6` (Spark Free Tier — No Credit Card Required)
**Live Auto-Deploy:** Cloudflare Pages connected to GitHub `main`
**Service Worker Cache:** `buildflow-v10`

---

## 1. Complete Module & Collection Architecture (Builds 0–7)

| Module Flag (`MODS`) | Dependencies | Collections Covered (63 Org Collections + 7 Settings) |
| :--- | :--- | :--- |
| Core ERP (`warehouse`, `inventory`, `sales`, `billing`, `purchase`, `reports`, `users`) | Existing StockFlow-ERP core preserved unchanged | `items`, `products`, `warehouses`, `stock`, `stock_balances`, `parties`, `challans`, `bills`, `notes`, `quotes`, `projects`, `eway_bills`, `purchases`, `offers`, `counters`, `users`, `audit`, `expenses`, IDP & Subscription collections |
| **`construction`** (Separately Switchable) | `warehouse`, `inventory`, `purchase`, `billing` | `c_projects`, `c_project_financials`, `c_sites`, `c_milestones`, `c_approvals`, `c_boq_headers`, `c_boq_items`, `c_boq_rates`, `c_variation_orders`, `c_tenders`, `c_material_requisitions`, `c_boq_norms`, `c_material_reconciliations`, `c_dpr_entries`, `c_mb_entries`, `c_work_orders`, `c_work_order_rates`, `c_labour_attendance`, `c_labour_wages`, `c_ra_bills`, `c_advances`, `c_retentions`, `c_equipment`, `c_equipment_logs`, `c_equipment_costs`, `c_quality_checks`, `c_snags`, `c_safety_incidents`, `c_drawings` |
| **`builder`** (Separately Switchable) | `construction`, `billing` | `b_towers`, `b_units`, `b_enquiries`, `b_bookings`, `b_collections` |

---

## 2. Role & Permission Matrix (9 Construction/Builder Roles + Legacy Roles)

| Role Key | Display Name | Project Scope | Financial Visibility (`c_project_financials`, `c_boq_rates`, `c_work_order_rates`, `c_ra_bills`, `c_equipment_costs`, Unit Cost) | Key Operational Actions |
| :--- | :--- | :--- | :---: | :--- |
| `admin` | Organisation Admin | All Org Projects | Full | All modules, approval limit config, user/project assignment |
| `proj_mgr` | Project Manager | Assigned Projects | Full | Projects, BOQ, VOs, Tenders, MB Approval, RA Certification, Quality/Safety Closure |
| `site_eng` | Site Engineer | Assigned Projects | **Blocked (Firestore Rules)** | Sites, DPR verification, MB creation/verification, Site Materials, QC/NCR, Snag/Safety closure, Drawings |
| `site_supv` | Site Supervisor | Assigned Projects | **Blocked (Firestore Rules)** | DPR entry (incl. local draft), Material Requisitions, Labour Attendance, Equipment logs, Snag & Safety reporting |
| `storekeeper` | Site Storekeeper | Assigned Projects | **Blocked (Firestore Rules)** | Requisition issue, Site consumption/returns/transfers, Wastage write-offs, Material Reconciliation |
| `purchase_mgr` | Purchase Manager | Assigned Projects | Full | POs, BOQ, Tenders, Material Requisition approval, Work Orders, Equipment costs |
| `accountant` | Accountant / Billing Desk | All Org Projects | Full | RA Billing, Retention/Advances, GST Bills, Expenses, Labour Wage Runs, Bank Reconciliation |
| `contractor` | Contractor (Restricted) | Assigned Projects | **Blocked (Firestore Rules)** | View assigned project BOQ qty, DPR/MB, Labour Attendance submission, Mark Snags Rectified (cannot self-close) |
| `builder_sales` | Builder Sales Executive | Assigned Projects | **Blocked (Firestore Rules)** | Builder Towers, Units, Enquiries, Atomic Unit Bookings, Milestone Schedules, Customer Collections (no construction cost visibility) |

---

## 3. Simple GitHub Deployment Guide (Lenovo Tab P12 — Browser Only)

1. Open your `BuildFlow-ERP` repository in Chrome (enable **Desktop site**).
2. Tap **`+` (Add file) -> Upload files**, select `BuildFlow-ERP (Build 7).zip`, and tap **Commit changes**.
3. Open the **Actions** tab and wait ~20 seconds for **Auto-Unzip & Test Uploaded Releases** to run `bash tests/run.sh` (all 50+ test files) and push to `main` with a green checkmark.
4. In **Firebase Console (`buildflow-erp-2caa6`) -> Firestore Database -> Rules**, paste the Build 7 rules block (or complete `firebase/firestore.rules`) and tap **Publish**.
5. In GitHub **Actions**, manually run **Firestore Security Rules Tests** and **Browser UI Tests** to confirm green checkmarks.
6. Cloudflare Pages auto-deploys `https://buildflow-erp.pages.dev` within ~30 seconds. Open in Incognito or reload twice for Service Worker `buildflow-v10`.

---

## 4. Known Limitations (Honest Commercial Disclosure)

1. **Free-Tier Spark Plan Photo/Drawing Storage:** Because Firebase Cloud Storage requires the Blaze billing plan (credit card), site photos are stored as `<80 KB` compressed thumbnails in Firestore and high-resolution drawings/photos use external Google Drive links.
2. **Online Transactions Required:** Critical financial and stock writes (stock issues, MB approvals, RA bill certification, unit bookings) require active internet connectivity to execute atomic Firestore transactions. Only DPR entry includes explicit device-local "Unsynced Local Draft" storage.
3. **Statutory Tax Validation Required:** Works-contract GST (SAC 9954), TDS sections (194C/194J/206AA), retention, and RERA payment schedules are configurable templates and **must be reviewed by an independent Chartered Accountant** before commercial filing or live customer invoicing.
4. **Firestore Composite Indexes:** The 24 composite indexes in `firebase/firestore.indexes.json` may prompt a one-click "Create Index" link in the browser console the first time a live filtered query runs on a brand-new Spark project (or can be deployed anytime via Firebase CLI).
5. **Single-File App Bundle Size:** `index.html` is ~1.1 MB uncompressed (~230 KB gzipped over Cloudflare CDN). Future scale beyond Build 7 should split modules into lazy-loaded ES modules via a bundler.

---

## 5. Launch-Readiness Assessment

* **Pilot / Controlled Commercial Launch Readiness:** **READY (Conditional on 3 Pre-Go-Live Sign-Offs)**
  1. All 3 GitHub Actions gates (`Auto-Unzip & Test`, `Firestore Security Rules Tests`, `Browser UI Tests`) pass green on Build 7.
  2. Complete Version 10 `firebase/firestore.rules` published live in `buildflow-erp-2caa6` and verified with a non-admin test account.
  3. Chartered Accountant sign-off on configured GST, TDS, and works-contract invoice templates for your state and entity type, plus scheduled Google Drive backup secrets (`FIREBASE_SERVICE_ACCOUNT`, `GDRIVE_SERVICE_ACCOUNT`, `BACKUP_FOLDERS`) verified via a dry-run restore.
