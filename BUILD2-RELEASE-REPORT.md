# BuildFlow-ERP — Build 2 Release Report

**Baseline:** BuildFlow-ERP (Build 1.1)
**Firebase Project:** `buildflow-erp-2caa6`
**Service Worker Cache:** `buildflow-v4`

## Scope Delivered in Build 2

1. **Detailed BOQ & Cost Estimation (`c_boq_headers`, `c_boq_items`, `c_boq_rates`)**
   - Multi-revision BOQ headers (`Rev 1`, `Rev 2`, ...) with Admin approval & superseded history
   - Document-level separation: operational quantities/specs in `c_boq_items` (readable by site roles on assigned projects), while Labour, Material, Equipment, Overhead (`L/M/E/O`) unit costs, contract sell rates, and margins live in `c_boq_rates` (blocked by Firestore rules from `site_eng`, `site_supv`, `storekeeper`, `contractor`, `builder_sales`)
   - One-click CSV export for authorized financial roles
2. **Variation Orders & Rate Approvals (`c_variation_orders`)**
   - Supports `QTY_REVISION`, `EXTRA_ITEM`, and `RATE_REVISION`
   - Blocks negative quantity revisions below already-executed quantities
   - Enforces Maker-Checker (`makerUid != checkerUid`), configurable Tier 1/2/3 limits, and post-decision immutability in both UI and Firestore rules
   - Approving a VO atomically updates `c_boq_items` and `c_boq_rates` (or inserts the approved Extra Item)
3. **Quotation & Tender Comparison (`c_tenders`)**
   - Package-wise vendor bid intake with duplicate-vendor protection
   - Automatic `L1 / L2 / L3` lowest-bidder ranking and variance/savings vs BOQ estimate
   - One-click Tender Award recording Work Order reference and feeding directly into Committed Expenditure
4. **Budget vs. Actual vs. Committed Expenditure (`cCostCentre`)**
   - Consolidates Base Budget + Approved VO Deltas (`Revised Budget`), Awarded Tenders + Open PO balances (`Committed`), Received POs + Project Expenses (`Actual`), and `Available Headroom`
5. **QA Fix Carried Over from Build 1.1 Audit**
   - Restored 3 files (`sw.js`, `tests/test_build0.js`, `tests/test_round17.js`) that were zero-byte in Build 1.1 and added a mandatory zero-byte file check to the build pipeline
6. **Backup & Automated Tests**
   - Extended `scripts/backup-lib.js` and `index.html` identically to 39 collections and 7 settings
   - Added `tests/test_build2_boq_vo.js`, expanded `tests/firestore_rules.test.mjs`, `tests/smoke-screens.js`, `tests/browser_ui.mjs`, and `tests/test_backup_restore.js`
