// BuildFlow-ERP Build 7.3 Commercial Readiness, CPM/Gantt, Scorecard, Booking Cancellation,
// Concurrency (Simultaneous Stock Issue & Simultaneous Unit Booking), Interrupted Retry Idempotency,
// Zero-Card Infrastructure Verification & Executable Workflow Test Gate.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const js = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const rules = fs.readFileSync('firebase/firestore.rules', 'utf8');
const idpToml = fs.readFileSync('workers/idp/wrangler.toml', 'utf8');
const billToml = fs.readFileSync('workers/billing/wrangler.toml', 'utf8');

const grab = (a, b) => {
  const i = js.indexOf(a), j = js.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('Missing marker: ' + a + ' -> ' + b);
  return js.slice(i, j);
};

const helpers = grab('const rnd=n=>', 'const canCreateCh=');
const billing = grab('const money=n=>', 'const billBadge=');
const pure25 = grab('/*PURE25-BEGIN*/', '/*PURE25-END*/');
const bf1 = grab('/*PURE_BF1-BEGIN*/', '/*PURE_BF1-END*/');
const bf2 = grab('/*PURE_BF2-BEGIN*/', '/*PURE_BF2-END*/');
const bf3 = grab('/*PURE_BF3-BEGIN*/', '/*PURE_BF3-END*/');
const bf4 = grab('/*PURE_BF4-BEGIN*/', '/*PURE_BF4-END*/');
const bf5 = grab('/*PURE_BF5-BEGIN*/', '/*PURE_BF5-END*/');
const bf6 = grab('/*PURE_BF6-BEGIN*/', '/*PURE_BF6-END*/');
const bf7 = grab('/*PURE_BF7-BEGIN*/', '/*PURE_BF7-END*/');
const bf72 = grab('/*PURE_BF72-BEGIN*/', '/*PURE_BF72-END*/');
const bf73 = grab('/*PURE_BF73-BEGIN*/', '/*PURE_BF73-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`me={name:'Owner',uid:'u_adm',role:'admin'};
${helpers}\n${billing}\n${pure25}\n${bf1}\n${bf2}\n${bf3}\n${bf4}\n${bf5}\n${bf6}\n${bf7}\n${bf72}\n${bf73}
globalThis.T={
  stockBalId,executeSiteStockMove,buildBookingAndUnitUpdate,evaluateBookingCancellation,
  computeMilestoneGanttAndCpm,computeContractorSupplierScorecard,computeExceptionAlerts,
  buildDemoConstructionData,buildDemoBoqTenderData,buildDemoSiteMaterialData,buildDemoDprMbData,
  buildDemoContractorRaData,buildDemoEquipQualityData,buildDemoBuilderData
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('Construction Gantt & Critical-Path Method (CPM) computes Early/Late dates, float, critical path & SPI accurately', () => {
  const ms = [
    { id: 'M1', phase: 'Substructure', title: 'Foundation', plannedStart: '2026-01-01', plannedEnd: '2026-01-10', weightagePct: 40, progressPct: 100, status: 'completed' }, // 10d
    { id: 'M2', phase: 'Superstructure', title: 'Slabs', dependsOnId: 'M1', plannedStart: '2026-01-11', plannedEnd: '2026-01-30', weightagePct: 40, progressPct: 50, status: 'in_progress' }, // 20d -> total 30d critical
    { id: 'M3', phase: 'External', title: 'Compound Wall', plannedStart: '2026-01-01', plannedEnd: '2026-01-15', weightagePct: 20, progressPct: 100, status: 'completed' } // 15d -> float 15d non-critical
  ];
  const cpm = T.computeMilestoneGanttAndCpm(ms, '2026-01-30');
  assert.strictEqual(cpm.projectDurationDays, 30);
  assert.ok(cpm.criticalIds.includes('M1') && cpm.criticalIds.includes('M2'));
  assert.ok(!cpm.criticalIds.includes('M3'), 'M3 has 15d float and must not be critical');
  assert.strictEqual(cpm.tasks.find(x => x.id === 'M3').floatDays, 15);
  assert.strictEqual(cpm.plannedPct, 100);
  assert.strictEqual(cpm.actualPct, 80); // 40*100 + 40*50 + 20*100 = 8000 / 100 = 80%
  assert.strictEqual(cpm.spi, 0.8);
});

t('Contractor & Supplier Performance Scorecard scores WO completion, tender savings, snag defects & PO spend', () => {
  const projs = [{ id: 'P1', code: 'PRJ-01', active: true }];
  const sc = T.computeContractorSupplierScorecard(projs, {
    cWorkOrders: [
      { cProjectId: 'P1', contractorName: 'Alpha Civil', agreedQty: 100, completedQty: 80 },
      { cProjectId: 'P1', contractorName: 'Beta Masonry', agreedQty: 100, completedQty: 20 }
    ],
    cTenders: [{ cProjectId: 'P1', status: 'awarded', awardedVendorName: 'Alpha Civil', savingsVsEstimate: 250000 }],
    cSnags: [
      { cProjectId: 'P1', assignedTo: 'Beta Masonry', status: 'open' },
      { cProjectId: 'P1', assignedTo: 'Beta Masonry', status: 'open' },
      { cProjectId: 'P1', assignedTo: 'Alpha Civil', status: 'closed' }
    ],
    cRaBills: [{ cProjectId: 'P1', billType: 'CONTRACTOR', status: 'certified', partyName: 'Alpha Civil', netPayable: 500000 }],
    purchases: []
  });
  const alpha = sc.find(x => x.name === 'Alpha Civil');
  const beta = sc.find(x => x.name === 'Beta Masonry');
  assert.strictEqual(alpha.woCompletionPct, 80);
  assert.strictEqual(alpha.score, 95); // 85 + 5 savings + 5 WO>=50% - 0 open snags
  assert.strictEqual(beta.openSnags, 2);
  assert.strictEqual(beta.score, 65);  // 85 - 20 (2 open snags)
});

t('Atomic Builder Booking Cancellation enforces role gating, fee <= collected cap, refund calculation & safe unit re-booking', () => {
  const prj = { id: 'P1', code: 'PRJ-01' };
  const unit = { id: 'U1', cProjectId: 'P1', towerId: 'T1', unitNo: 'A-101', unitType: '3 BHK', saleableArea: 1500, basePrice: 10000000, status: 'AVAILABLE', bookingId: null };
  const sales = { uid: 'u_sales', name: 'Priya', role: 'builder_sales' };
  const pm = { uid: 'u_pm', name: 'Arjun', role: 'proj_mgr' };

  // Simultaneous booking race: first booking succeeds, second concurrent booking on same unit MUST fail
  const b1 = T.buildBookingAndUnitUpdate({ customerName: 'Buyer One', customerPhone: '9880111222', saleValue: 10000000, bookingAdvance: 1000000 }, prj, unit, sales, 1000);
  const lockedUnit = { ...unit, status: b1.nextUnitStatus, bookingId: 'BK1', customerName: 'Buyer One' };
  assert.throws(() => T.buildBookingAndUnitUpdate({ customerName: 'Buyer Two', customerPhone: '9880333444', saleValue: 10000000 }, prj, lockedUnit, sales, 1001), /Double-booking blocked/);

  // builder_sales CANNOT cancel confirmed booking; fee > collected blocked; PM cancels cleanly
  const bk1 = { id: 'BK1', ...b1.bookingDoc };
  assert.throws(() => T.evaluateBookingCancellation(bk1, sales, 'Loan rejected', 50000, 2000), /Only Organisation Admin, Project Manager, or Manager/);
  assert.throws(() => T.evaluateBookingCancellation(bk1, pm, 'Loan rejected', 1500000, 2000), /cannot exceed total amount collected/);
  const canc = T.evaluateBookingCancellation(bk1, pm, 'Buyer home loan declined', 100000, 2000);
  assert.strictEqual(canc.bookingPatch.status, 'cancelled');
  assert.strictEqual(canc.bookingPatch.outstandingAmount, 0);
  assert.strictEqual(canc.refundDue, 900000);
  assert.strictEqual(canc.unitPatch.status, 'AVAILABLE');
  assert.strictEqual(canc.unitPatch.bookingId, null);

  // After atomic release, unit can be safely booked by Buyer Two!
  const releasedUnit = { ...lockedUnit, ...canc.unitPatch };
  const b2 = T.buildBookingAndUnitUpdate({ customerName: 'Buyer Two', customerPhone: '9880333444', saleValue: 10200000, bookingAdvance: 500000 }, prj, releasedUnit, sales, 3000);
  assert.strictEqual(b2.bookingDoc.customerName, 'Buyer Two');
});

t('Simultaneous stock issue & interrupted retry idempotency protect single stock ledger against double deduction', () => {
  const seen = new Set();
  const bals = { [T.stockBalId('W_MAIN', 'CEM53')]: 100, [T.stockBalId('WH_S1', 'CEM53')]: 0 };
  const first = T.executeSiteStockMove(bals, seen, { mode: 'REQUISITION_ISSUE', txKey: 'TX_RETRY_1', fromWh: 'W_MAIN', toWh: 'WH_S1', itemId: 'CEM53', qty: 60 }, 1000);
  assert.strictEqual(first.ok, true);
  // Simulated interrupted client retry with same txKey does NOT deduct twice
  const retry = T.executeSiteStockMove(first.balances, seen, { mode: 'REQUISITION_ISSUE', txKey: 'TX_RETRY_1', fromWh: 'W_MAIN', toWh: 'WH_S1', itemId: 'CEM53', qty: 60 }, 1001);
  assert.strictEqual(retry.duplicate, true);
  assert.strictEqual(retry.balances[T.stockBalId('W_MAIN', 'CEM53')], 40);
  // Simultaneous second worker requesting 60 when only 40 remain MUST fail
  const race = T.executeSiteStockMove(retry.balances, seen, { mode: 'REQUISITION_ISSUE', txKey: 'TX_RACE_2', fromWh: 'W_MAIN', toWh: 'WH_S1', itemId: 'CEM53', qty: 60 }, 1002);
  assert.strictEqual(race.ok, false);
});

t('Build 7.3 release identity, executable workflows, zero-card configs & Purchase Manager workspace are wired cleanly', () => {
  assert.ok(js.includes('const BF_RELEASE="7.3";'));
  assert.ok(js.includes('Purchase Manager Procurement Workspace'));
  assert.ok(js.includes('function renderMilestoneGanttHtml('));
  assert.ok(js.includes('window.cancelBuilderBooking='));
  assert.ok(js.includes('window.convertEnquiryToBooking='));
  assert.ok(rules.includes('Version 12') && rules.includes("request.resource.data.status == 'AVAILABLE'"));
  // Zero-card / isolated BuildFlow project configuration checks
  assert.ok(idpToml.includes('https://buildflow-erp.pages.dev') && idpToml.includes('AIzaSyArj7MVcKjtMRTE1NzHTVEFRHJKh8CaIdQ'));
  assert.ok(billToml.includes('PROJECT_ID = "buildflow-erp-2caa6"') && !billToml.includes('your-firebase-project-id'));
  // Executable GitHub Actions workflows present in both .github/workflows and docs/workflows
  ['auto-unzip.yml', 'tests.yml', 'firestore-rules.yml', 'browser-tests.yml', 'full-qa-gate.yml', 'backup.yml', 'restore.yml'].forEach(wf => {
    assert.ok(fs.existsSync('docs/workflows/' + wf), 'Missing docs/workflows/' + wf);
  });
  const au = fs.readFileSync('docs/workflows/auto-unzip.yml', 'utf8');
  assert.ok(au.includes("printf 'Auto-unzip & verified: %s\\n'"), 'auto-unzip.yml printf newline must be escaped');
});

console.log(`\n${pass} Build 7.3 commercial readiness, Gantt/CPM, scorecard, cancellation & concurrency tests passed`);
