// BuildFlow-ERP Build 5 Automated Test Gate:
// Verifies Work Orders + separated rates, Labour Attendance & Wage Runs, Mobilisation Advance recovery caps,
// Retention cap enforcement, Cumulative Client & Contractor RA Billing math (intra-state CGST+SGST & inter-state IGST,
// configurable TDS, material recovery), concurrent duplicate-billing prevention across MB entries,
// backup coverage (51 collections), Firestore rules & composite indexes.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const js = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const rules = fs.readFileSync('firebase/firestore.rules', 'utf8');
const indexes = JSON.parse(fs.readFileSync('firebase/firestore.indexes.json', 'utf8'));
const bLib = require('../scripts/backup-lib.js');

const grab = (a, b) => {
  const i = js.indexOf(a), j = js.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('Missing marker: ' + a + ' -> ' + b);
  return js.slice(i, j);
};

const bf1 = grab('/*PURE_BF1-BEGIN*/', '/*PURE_BF1-END*/');
const bf2 = grab('/*PURE_BF2-BEGIN*/', '/*PURE_BF2-END*/');
const bf5 = grab('/*PURE_BF5-BEGIN*/', '/*PURE_BF5-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${bf1}\n${bf2}\n${bf5}\nglobalThis.T={
  TDS_PROFILES,buildWorkOrderAndRateDocs,buildLabourAttendanceDoc,buildLabourWageRunDoc,
  buildAdvanceDoc,calculateRaBill,simulateRaCertificationTx,buildDemoContractorRaData
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('Work Order builder splits operational scope from restricted agreed rates & retention cap', () => {
  const { woDoc, rateDoc } = T.buildWorkOrderAndRateDocs({
    woNo: 'wo-101', agreedQty: 1000, agreedRate: 5000, retentionPct: 5, retentionCapPct: 5, mobAdvancePct: 10, tdsSection: '194C_CORP', gstPct: 18
  }, { id: 'P1', code: 'PRJ-01' }, { id: 'PT1', name: 'BuildRight Infra', tdsSection: '194C_CORP' }, { id: 'B1', itemCode: 'BOQ-02', unit: 'cum', description: 'M30 RCC' }, { name: 'PM' }, 1000);

  assert.strictEqual(woDoc.woNo, 'WO-101');
  assert.strictEqual('agreedRate' in woDoc, false, 'Operational WO doc must NOT leak agreedRate');
  assert.strictEqual('totalWoValue' in woDoc, false, 'Operational WO doc must NOT leak totalWoValue');
  assert.strictEqual(rateDoc.agreedRate, 5000);
  assert.strictEqual(rateDoc.totalWoValue, 5000000);
  assert.strictEqual(rateDoc.retentionCapAmount, 250000);
});

t('Labour attendance & wage run aggregate only verified unpaid entries and compute regular + overtime wages', () => {
  const prj = { id: 'P1', code: 'PRJ-01', costCentreCode: 'CC-PRJ-01' };
  const site = { id: 'S1', name: 'Tower A' };
  const supv = { uid: 'u_supv', name: 'Manoj', role: 'site_supv' };
  const a1 = { id: 'A1', ...T.buildLabourAttendanceDoc({ date: '2026-12-03', category: 'Mason', headcount: 10, hoursPerWorker: 8, overtimeHours: 5 }, prj, site, null, supv, 1000), status: 'verified' };
  const a2 = { id: 'A2', ...T.buildLabourAttendanceDoc({ date: '2026-12-04', category: 'Helper', headcount: 15, hoursPerWorker: 8, overtimeHours: 0 }, prj, site, null, supv, 1000), status: 'submitted' }; // unverified -> ignored
  const a3 = { id: 'A3', ...T.buildLabourAttendanceDoc({ date: '2026-12-04', category: 'Mason', headcount: 5, hoursPerWorker: 8, overtimeHours: 0 }, prj, site, null, supv, 1000), status: 'verified', wageRunId: 'WG-OLD' }; // already paid -> ignored

  const run = T.buildLabourWageRunDoc({ dailyRate: 600, otRatePerHr: 100, deductions: 500, paymentMode: 'Cash' }, prj, [a1, a2, a3], { uid: 'u_acc', name: 'Acc', role: 'accountant' }, 2000);
  assert.strictEqual(run.attendanceIds.length, 1);
  assert.strictEqual(run.totalManDays, 10);
  assert.strictEqual(run.regularWages, 6000);
  assert.strictEqual(run.overtimeWages, 500);
  assert.strictEqual(run.grossWages, 6500);
  assert.strictEqual(run.netPayable, 6000);
});

t('Client & Contractor RA Bill engine computes cumulative gross, mobilisation cap, retention cap, GST (CGST/SGST & IGST), TDS, and material recovery accurately', () => {
  const boqItems = [{ id: 'B1', itemCode: 'BOQ-02', unit: 'cum', totalAllowedQty: 500, billedClientQty: 100 }];
  const boqRatesMap = { B1: { costRate: 6000, sellRate: 8000 } };
  const mbs = [
    { id: 'MB1', entryNo: 'MB-0001', boqItemId: 'B1', boqItemCode: 'BOQ-02', boqDescription: 'M30 RCC', unit: 'cum', executedQty: 100, status: 'approved', clientRaBillId: null, contractorRaBillId: null }
  ];

  // 1. Client RA Bill (intra-state 18% GST -> 9% CGST + 9% SGST; advance balance cap test; retention cap test)
  // CurrGross = 100 * 8000 = 800,000; GST 18% = 144,000 (72k CGST + 72k SGST) -> Gross+GST = 944,000
  // Mob recovery 10% = 80,000, but advance balance is only 50,000 -> capped at 50,000!
  // Retention 5% = 40,000, but cap is 100,000 with 80,000 already held -> capped at 20,000!
  // TDS 0% -> Total deductions = 70,000 -> Net Receivable = 944,000 - 70,000 = 874,000
  const clientRa = T.calculateRaBill({
    billType: 'CLIENT', selectedMbs: mbs, boqItems, boqRatesMap,
    prevCumGross: 800000, prevRetentionHeld: 80000, retentionCapAmount: 100000,
    advanceBalance: 50000, mobRecoveryPct: 10, retentionPct: 5,
    gstPct: 18, interState: false, tdsSection: 'EXEMPT', tdsPct: 0
  });
  assert.strictEqual(clientRa.currGross, 800000);
  assert.strictEqual(clientRa.cumGross, 1600000);
  assert.strictEqual(clientRa.cgst, 72000);
  assert.strictEqual(clientRa.sgst, 72000);
  assert.strictEqual(clientRa.igst, 0);
  assert.strictEqual(clientRa.mobAdvanceRecovery, 50000);
  assert.strictEqual(clientRa.retentionHeld, 20000);
  assert.strictEqual(clientRa.netPayable, 874000);
  assert.strictEqual(clientRa.lines[0].gross, 800000);
  assert.strictEqual(clientRa.lines[0].disc, 0);

  // 2. Contractor RA Bill (inter-state 18% IGST, TDS 2% on base gross, material recovery 15,000)
  // CurrGross = 100 * 6500 = 650,000; IGST 18% = 117,000 -> Gross+GST = 767,000
  // Mob 10% = 65,000; Ret 5% = 32,500; MatRec = 15,000; TDS 2% on 650k = 13,000
  // Total Deductions = 125,500 -> Net Payable = 767,000 - 125,500 = 641,500
  const contRa = T.calculateRaBill({
    billType: 'CONTRACTOR', selectedMbs: mbs, boqItems, boqRatesMap, workOrderRate: 6500,
    prevCumGross: 0, prevRetentionHeld: 0, retentionCapAmount: 300000,
    advanceBalance: 500000, mobRecoveryPct: 10, retentionPct: 5, materialRecovery: 15000,
    gstPct: 18, interState: true, tdsSection: '194C_CORP', tdsPct: 2
  });
  assert.strictEqual(contRa.currGross, 650000);
  assert.strictEqual(contRa.igst, 117000);
  assert.strictEqual(contRa.cgst, 0);
  assert.strictEqual(contRa.tdsAmount, 13000);
  assert.strictEqual(contRa.materialRecovery, 15000);
  assert.strictEqual(contRa.netPayable, 641500);

  // 3. Unapproved or already-billed MB entries MUST be rejected
  assert.throws(() => T.calculateRaBill({
    billType: 'CLIENT', selectedMbs: [{ ...mbs[0], status: 'verified' }], boqItems, boqRatesMap
  }), /only APPROVED measurements/);
  assert.throws(() => T.calculateRaBill({
    billType: 'CLIENT', selectedMbs: [{ ...mbs[0], clientRaBillId: 'RA-OLD' }], boqItems, boqRatesMap
  }), /Duplicate billing blocked/);
});

t('concurrent RA certification prevents duplicate billing of same MB entry and enforces Maker != Checker', () => {
  const seen = new Set();
  const store0 = {
    MB1: { id: 'MB1', entryNo: 'MB-0001', status: 'approved', clientRaBillId: null, contractorRaBillId: null }
  };
  const ra1 = { id: 'RA1', raNo: 'RA/PRJ/001', billType: 'CLIENT', mbEntryIds: ['MB1'], status: 'draft', makerUid: 'u_acc', txKey: 'TX1' };
  const ra1DupBill = { id: 'RA2', raNo: 'RA/PRJ/002', billType: 'CLIENT', mbEntryIds: ['MB1'], status: 'draft', makerUid: 'u_acc', txKey: 'TX2' };
  const contRa = { id: 'CRA1', raNo: 'CRA/PRJ/001', billType: 'CONTRACTOR', mbEntryIds: ['MB1'], status: 'draft', makerUid: 'u_acc', txKey: 'TX3' };

  // Maker self-certification blocked
  const selfTry = T.simulateRaCertificationTx(store0, ra1, { uid: 'u_acc', role: 'admin' }, seen, 1000);
  assert.strictEqual(selfTry.ok, false);
  assert.match(selfTry.error, /Maker-checker violation/);

  // Valid certification by PM locks clientRaBillId
  const ok1 = T.simulateRaCertificationTx(store0, ra1, { uid: 'u_pm', role: 'proj_mgr' }, seen, 2000);
  assert.strictEqual(ok1.ok, true);
  assert.strictEqual(ok1.mbStore.MB1.clientRaBillId, 'RA1');
  assert.strictEqual(ok1.mbStore.MB1.status, 'approved'); // still eligible for Contractor RA once

  // Concurrent second Client RA trying to bill MB1 again MUST FAIL!
  const dupTry = T.simulateRaCertificationTx(ok1.mbStore, ra1DupBill, { uid: 'u_pm', role: 'proj_mgr' }, seen, 2001);
  assert.strictEqual(dupTry.ok, false);
  assert.match(dupTry.error, /Concurrent duplicate billing blocked/);

  // Contractor RA billing the same MB1 once SUCCEEDS and transitions MB1 to fully 'locked'!
  const okCont = T.simulateRaCertificationTx(ok1.mbStore, contRa, { uid: 'u_pm', role: 'proj_mgr' }, seen, 2002);
  assert.strictEqual(okCont.ok, true);
  assert.strictEqual(okCont.mbStore.MB1.contractorRaBillId, 'CRA1');
  assert.strictEqual(okCont.mbStore.MB1.status, 'locked');
});

t('Build 5 UI, Demo Data, Backup Collections (51), Firestore Rules & Composite Indexes are wired', () => {
  const demo = T.buildDemoContractorRaData(Date.now());
  assert.strictEqual(demo.demoContractors.length, 2);
  assert.strictEqual(demo.cWorkOrders.length, 2);
  assert.strictEqual(demo.cLabourAtt.length, 3);
  assert.strictEqual(demo.cAdvances.length, 2);
  assert.ok(html.includes('function cContractorsView()'));
  assert.ok(html.includes('function cRaBillsView()'));
  assert.ok(html.includes('window.certifyRaBill='));
  assert.ok(html.includes('Chartered Accountant independently review'));
  ['c_work_orders', 'c_work_order_rates', 'c_labour_attendance', 'c_labour_wages', 'c_ra_bills', 'c_advances', 'c_retentions'].forEach(c => {
    assert.ok(rules.includes(`match /orgs/{oid}/${c}/`), 'Missing rule for ' + c);
    assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Missing backup for ' + c);
  });
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 16);
});

console.log(`\n${pass} Build 5 contractors, work orders, labour wages & measurement-based RA billing tests passed`);
