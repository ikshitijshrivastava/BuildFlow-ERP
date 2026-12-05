# BuildFlow-ERP — Build 1 Release Report

**Baseline:** BuildFlow-ERP (Build 0) / StockFlow-ERP Build 61
**Firebase Project:** `buildflow-erp-2caa6`
**Deployment:** Cloudflare Pages auto-deploy from GitHub `main`

## Scope Delivered in Build 1

1. **Separately Switchable Modules (`MODS` + Firestore `modOn`)**
   - `construction` (requires `warehouse`, `inventory`, `purchase`, `billing`)
   - `builder` (requires `construction`, `billing`)
2. **9 Construction & Builder Roles (Backward-Compatible with Legacy Roles)**
   - `admin`, `proj_mgr`, `site_eng`, `site_supv`, `storekeeper`, `purchase_mgr`, `accountant`, `contractor`, `builder_sales`
   - Preserves `manager`, `keeper`, `billdesk`, `ca`, `super`
3. **Project-Scoped RBAC & Financial Masking**
   - Per-user `assignedProjects` selector in User Management -> Permissions
   - Operational project records (`c_projects`) separated from restricted budgets/contract values (`c_project_financials`)
4. **Projects, Sites, Milestones & Auto-Linked Site Warehouses**
   - Creating a construction site atomically creates a native BuildFlow warehouse (`warehouseType: "CONSTRUCTION_SITE"`) inside the single existing stock ledger
   - Weighted milestone progress calculation with automatic delay detection
5. **Maker-Checker Approval Desk (`c_approvals`)**
   - Configurable Tier 1 / Tier 2 / Tier 3 monetary limits (`settings/constructionApprovals`)
   - Enforces `makerUid != checkerUid` and post-decision immutability in both UI and Firestore rules
6. **Project Cost Centres (`cCostCentre`) & Backup Compatibility**
   - Optional `cProjectId` attribution on Expenses; consolidated view of POs, site expenses, GST bills, and linked site warehouse stock
   - Backup library (`scripts/backup-lib.js` and `index.html`) extended to 34 collections and 7 settings documents
7. **Demo Mode & Automated Tests**
   - Pre-loaded with 2 Indian construction projects, auto-linked site warehouses, 5 milestones, 1 pending approval, and live construction role switcher
   - Automated tests added in `tests/test_build1_projects_rbac.js` and `tests/firestore_rules.test.mjs`
