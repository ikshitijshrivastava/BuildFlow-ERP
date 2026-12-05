# BuildFlow-ERP — Build 4 Release Report

**Baseline:** BuildFlow-ERP (Build 3)
**Firebase Project:** `buildflow-erp-2caa6`
**Service Worker Cache:** `buildflow-v7`

## Scope Delivered in Build 4

1. **Daily Site Progress Reports (`c_dpr_entries`)**
   - Mobile/tablet DPR capture linked to Project, Site, Stage, BOQ item, and Milestone with quantity executed, labour headcount, weather, remarks, and site photo/document attachments.
   - **Safe Flaky-Connectivity Handling:** Explicit **"Save Unsynced Local Draft"** option in browser `localStorage` with one-tap **Sync Online** when signal returns (zero false claims of background offline cloud sync).
   - Free-tier photo attachments: client-side Canvas compression strictly `< 80 KB` + Google Drive link support (stays 100% on Firebase Spark free plan with no credit card).
   - Maker-Checker DPR verification (`submitted -> verified`, `makerUid != verifiedUid`).
2. **Digital Measurement Book (`c_mb_entries`)**
   - Standard civil engineering **Nos × L × B × H** calculator, direct qty override, and **IS 1200 Deduction** flag (negative quantity for window/door cutouts).
   - **BOQ Overrun Guard:** Blocks entry and approval if cumulative executed qty exceeds `boqItem.totalAllowedQty` (`boqQty + approvedVoQty`) until a Variation Order is approved.
   - Multi-stage Maker-Checker workflow (`draft -> submitted -> verified -> approved -> locked`).
   - Approving an MB entry atomically updates `c_boq_items/{boqItemId}.executedQty` inside a Firestore `runTransaction()` and initializes `clientRaBillId: null` / `contractorRaBillId: null` ready for Build 5 measurement-based RA billing.
3. **BOQ & Schedule Progress Dashboard + CSV Exports**
   - Tracks BOQ Allowed Qty, Executed Qty, Pending MB Qty, Unbilled Approved MB Qty, DPR Logged Qty, Balance, Completion %, and Milestone schedule delays with CSV export.
4. **Backup, Rules, Indexes & Automated Tests**
   - Backup library synced identically across `scripts/backup-lib.js` and `index.html` to **44 collections** and **7 settings**.
   - Added `tests/test_build4_dpr_mb.js`, real Firebase Emulator rules tests in `tests/firestore_rules.test.mjs`, 14-role smoke checks in `tests/smoke-screens.js`, and 13-viewport Playwright checks in `tests/browser_ui.mjs`.
