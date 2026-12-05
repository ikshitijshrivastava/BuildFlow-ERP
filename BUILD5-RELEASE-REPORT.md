# BuildFlow-ERP — Build 5 Release Report

**Baseline:** BuildFlow-ERP (Build 4)
**Firebase Project:** `buildflow-erp-2caa6`
**Service Worker Cache:** `buildflow-v8`

## Scope Delivered in Build 5

1. **Contractors, Subcontractors & Work Orders (`cContractors` — `c_work_orders`, `c_work_order_rates`)**
   - Unified contractor/subcontractor master inside BuildFlow-ERP's existing `parties` collection (`isContractor`, PAN, trade, configurable TDS category) — zero parallel supplier ledgers.
   - Work Orders linked to BOQ items with document-level separation of operational scope (`c_work_orders`) vs. financially restricted rates (`c_work_order_rates`), agreed vs. completed quantities, retention %, retention cap %, mobilisation %, GST %, and TDS %.
2. **Site Labour Attendance & Wage Runs (`c_labour_attendance`, `c_labour_wages`)**
   - Category-wise daily attendance with Maker-Checker verification (`submitted -> verified`) and anti-duplicate `wageRunId` locks.
   - Wage Run generation (regular man-days + overtime hours - deductions) with Maker-Checker approval that posts atomically into BuildFlow-ERP's existing `expenses` ledger under the project's cost centre.
3. **Measurement-Based Client & Contractor RA Billing (`cRaBills` — `c_ra_bills`, `c_advances`, `c_retentions`)**
   - Strictly built from **approved, unbilled Measurement Book (`c_mb_entries`)** records.
   - Cumulative RA engine calculating Previous Cumulative Gross, Current Gross, Cumulative Gross, Mobilisation Advance Recovery (capped at active advance balance), Retention Money (capped at Retention Cap Amount), Material Recovery, configurable Works-Contract GST (SAC 9954 — intra-state CGST+SGST or inter-state IGST), configurable TDS (Sec 194C/194J/206AA/Exempt), and Net Payable/Receivable.
   - **One Source of Financial Truth:** Certifying a Client RA Bill atomically posts a GST Invoice into `orgs/{oid}/bills` (integrating with Receivables & Bank Reconciliation); certifying a Contractor RA Bill atomically posts into `orgs/{oid}/expenses`.
   - **Zero Duplicate Billing Lock:** Atomic Firestore transaction + tightened `c_mb_entries` security rules ensure each MB entry can be linked at most once to a Client RA Bill and at most once to a Contractor RA Bill, locking permanently once billed.
   - Configurable statutory GST/TDS notice explicitly flags Chartered Accountant review before commercial filing.
4. **Backup, Rules, Indexes & Automated Tests**
   - Backup library synced identically across `scripts/backup-lib.js` and `index.html` to **51 collections** and **7 settings**.
   - Added `tests/test_build5_ra_billing.js`, real Firebase Emulator security tests in `tests/firestore_rules.test.mjs`, 14-role smoke tests in `tests/smoke-screens.js`, and 13-viewport Playwright UI tests in `tests/browser_ui.mjs`.
