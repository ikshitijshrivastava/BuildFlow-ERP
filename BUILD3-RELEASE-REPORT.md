# BuildFlow-ERP — Build 3 Release Report

**Baseline:** BuildFlow-ERP (Build 2.3)
**Firebase Project:** `buildflow-erp-2caa6`
**Service Worker Cache:** `buildflow-v6`

## Scope Delivered in Build 3

1. **Single Inventory Truth (Zero Parallel Stock Ledgers)**
   - Every construction site material receipt, issue, consumption, site return, inter-site transfer, and wastage/damage write-off writes directly into BuildFlow-ERP's existing immutable `stock` ledger and atomic `stock_balances` collection via Firestore transactions.
2. **Site-Wise Material Requisitions & Maker-Checker Workflow (`c_material_requisitions`)**
   - Site Supervisors, Site Engineers, and Storekeepers raise requisitions linked to source warehouse, site warehouse, and optional BOQ item.
   - Project Managers, Purchase Managers, and Admins approve/reject (`makerUid != checkerUid`, `approvedQty <= reqQty`).
   - Approved requisitions convert atomically into stock transfers (`out` from source + `in` to site warehouse) with transaction-level `issueTxKey` idempotency preventing double issuance and negative-stock races.
3. **Site Consumption, Site Returns, Inter-Site Transfers & Wastage/Damage**
   - Dedicated mobile/tablet-friendly `cMaterials` workspace under **Purchase & Stock** (`Site Materials & Requisitions`) and quick-jump from **Projects & Sites**.
   - Mandatory reason enforcement on wastage/damage/shortage write-offs (`stock.type = "damage"`).
4. **BOQ Material Norms & Actual vs. BOQ Consumption Reconciliation (`c_boq_norms`, `c_material_reconciliations`)**
   - Maps BOQ items to inventory materials with per-unit norm quantities and configurable wastage tolerance %.
   - Computes Theoretical BOQ Consumption (`Executed BOQ Qty × Norm`), Book Closing Stock, Physical Closing Stock input, Shortage, Actual Consumed, Variance, and Wastage %, highlighting excess wastage and physical shortages.
   - Saves append-only immutable reconciliation snapshots and supports CSV export.
5. **Role-Based Site Stock Valuation Masking**
   - Site Stock Visibility shows live atomic quantities to site staff while masking unit rates and rupee stock valuations from restricted roles (`site_eng`, `site_supv`, `storekeeper`, `contractor`, `builder_sales`).
6. **Backup, Rules, Indexes & Tests**
   - Backup library synced identically across `scripts/backup-lib.js` and `index.html` to **42 collections** and **7 settings**.
   - Added `tests/test_build3_site_inventory.js` (including concurrency, duplicate-issue idempotency, and BOQ reconciliation tests), plus Firebase Emulator rules tests, 14-role smoke tests, and 13-viewport Playwright UI tests.
