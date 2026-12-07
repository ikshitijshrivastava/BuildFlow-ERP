# BuildFlow-ERP (Build 7.3 — Commercial Construction & Builders ERP)

**BuildFlow-ERP** is a standalone, multi-organisation Progressive Web App (PWA) for Indian construction contractors, EPC firms, and real-estate builders—engineered to run on **100% free-tier infrastructure with zero credit-card registration** (GitHub Free + GitHub Actions, Firebase Spark Plan `buildflow-erp-2caa6`, Cloudflare Pages Free, and Google Drive Free 15 GB).

## Authoritative Release Identity
- **Release:** BuildFlow-ERP **v7.3** (Core Engine `v16.5`)
- **Service Worker Cache:** `buildflow-v13`
- **Firestore Security Rules:** Version 12 (`firebase/firestore.rules`)
- **Composite Indexes:** 24 indexes (`firebase/firestore.indexes.json`)
- **Backup Coverage:** 63 organisation collections + 7 settings documents (backward-compatible with legacy archives)

## Complete Module Map
1. **Core ERP (`warehouse`, `inventory`, `sales`, `billing`, `purchase`, `reports`, `users`):** Items (8 name parts, HSN, reorder levels), Warehouses, Atomic Stock Ledger, Quotations, Delivery Challans (Rule 55 & E-Way Bills), GST Tax Invoices & Credit/Debit Notes, Purchase Orders & Invoice Upload, Bank Reconciliation, GSTR-1 / GSTR-3B / GSTR-2B ITC Reconciliation, Trading & Net Profit P&L, Subscriptions, and Audit Log.
2. **Construction Management (`construction` — separately switchable):** Projects (Cost Centres), Auto-Linked Site Warehouses, Gantt & Critical-Path Method (CPM) Planning with Planned vs. Actual SPI, Multi-Revision BOQ (M/L/E/O), Maker-Checker Variation Orders, L1 Tender Comparison, Site Material Requisitions, Atomic Inter-Site Transfers, BOQ Wastage Reconciliation, Daily Progress Reports (with Unsynced Local Drafts), Digital Measurement Book (`Nos × L × B × H` & IS 1200 deductions), Contractors/Work Orders, Labour Attendance & Wage Runs, Measurement-Based Client & Contractor RA Billing (Mobilisation Advance, Retention Cap, Configurable SAC 9954 GST & TDS), Equipment Fleet/Hire Costs, Quality Checklists/NCRs, Snags, Safety Incidents & CAPA, Revision-Controlled Drawings, Contractor Performance Scorecard, and 10 Consolidated Reports (CSV + Print/PDF).
3. **Builder & Real Estate (`builder` — separately switchable):** Towers/Blocks (RERA), Unit Inventory (`1 BHK`–`4 BHK`, Villas, Commercial, Plots), Lead Pipeline & 1-Tap Booking Conversion, Atomic Unit Bookings (anti-double-booking), Controlled Booking Cancellation & Unit Release, Milestone Payment Schedules, Immutable Customer Collections, and Unit-Wise Construction Cost & Profitability.

## Repository Structure
- `index.html`, `sw.js`, `manifest.webmanifest`, `icon-*.png`, `_headers` — Complete zero-build PWA deployed directly by Cloudflare Pages.
- `firebase/firestore.rules`, `firebase/firestore.indexes.json` — Authoritative Version 12 security rules and composite indexes.
- `.github/workflows/` & `docs/workflows/` — All 7 executable GitHub Actions workflows (`auto-unzip.yml`, `tests.yml`, `firestore-rules.yml`, `browser-tests.yml`, `full-qa-gate.yml`, `backup.yml`, `restore.yml`).
- `scripts/` — Backup, retention, integrity verification, and safe dry-run/execute restore scripts.
- `workers/idp/` & `workers/billing/` — Optional Cloudflare Workers (free tier; manual mode works with zero workers deployed).
- `tests/` — 55+ automated regression, concurrency, E2E lifecycle, real Firebase Emulator rules, and Playwright Chromium browser tests (`bash tests/run.sh`).

## Key Documentation
- **`BUILD7.3-RELEASE-REPORT.md`** — Verified defect fixes, QA report, zero-card infrastructure audit, outstanding issue register, deployment & rollback guide.
- **`USER-FAQ-GUIDE.md`** — Non-accountant plain-English guide, Platform Owner & Organisation registration steps, and Construction/Builder glossary.
- **`HANDOVER.md`** — Complete technical architecture and operations handover.
- **`BACKUP-RECOVERY-GUIDE.md`** — Backup verification and disaster recovery runbook.
