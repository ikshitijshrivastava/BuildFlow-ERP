// BuildFlow-ERP Build 4 Automated Test Gate:
// Verifies Daily Progress Reports (DPR), Digital Measurement Book (L*B*H & IS 1200 deductions),
// 80KB Spark-tier photo thumbnail & Drive URL guards, BOQ overrun prevention, Maker-Checker verification
// & approval, atomic BOQ executedQty sync, BOQ & Schedule Progress Dashboard, backup coverage,
// Firestore rules & composite indexes.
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
const bf4 = grab('/*PURE_BF4-BEGIN*/', '/*PURE_BF4-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${bf1}\n${bf2}\n${bf4}\nglobalThis.T={
  computeMbQuantity,sanitizeDocAttachment,buildDprEntryDoc,evaluateDprVerification,
  buildMbEntryDoc,evaluateMbDecision,computeBoqExecutionDashboard,buildDemoDprMbData
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('computeMbQuantity calculates Nos*L*B*H, direct override, and IS 1200 negative deductions accurately', () => {
  assert.strictEqual(T.computeMbQuantity({ nos: 2, length: 10, breadth: 5, height: 0.15 }), 15);
  assert.strictEqual(T.computeMbQuantity({ nos: 10, length: 1.5, breadth: 1, height: 1.2, isDeduction: true }), -18);
  assert.strictEqual(T.computeMbQuantity({ qtyOverride: 42.75 }), 42.75);
  assert.strictEqual(T.computeMbQuantity({ qtyOverride: 5.5, isDeduction: true }), -5.5);
  assert.throws(() => T.computeMbQuantity({ nos: 0, length: 5, breadth: 2, height: 1 }), /greater than zero/);
  assert.throws(() => T.computeMbQuantity({ nos: 1, length: -2, breadth: 2, height: 1 }), /greater than zero/);
});

t('photo/document attachment validator enforces https URLs and <80KB Spark free-tier thumbnails', () => {
  const ok = T.sanitizeDocAttachment('https://drive.google.com/file/d/abc', 'data:image/jpeg;base64,AAAA');
  assert.strictEqual(ok.docUrl, 'https://drive.google.com/file/d/abc');
  assert.throws(() => T.sanitizeDocAttachment('javascript:alert(1)', ''), /http:\/\/ or https:\/\//);
  assert.throws(() => T.sanitizeDocAttachment('', 'data:image/jpeg;base64,' + 'A'.repeat(90000)), /80 KB/);
});

t('DPR creation and verification enforce required fields and maker != checker', () => {
  const prj = { id: 'P1', code: 'PRJ-01' };
  const site = { id: 'S1', name: 'Tower A' };
  const boq = { id: 'B1', itemCode: 'BOQ-02', unit: 'cum' };
  const supv = { uid: 'u_supv', name: 'Manoj', role: 'site_supv' };
  const eng = { uid: 'u_eng', name: 'Karthik', role: 'site_eng' };

  const dpr = T.buildDprEntryDoc({ date: '2026-12-05', activity: '5th Floor Slab Concrete Pour', qtyDone: 35, labourCount: 24, zone: 'East Wing' }, prj, site, boq, null, supv, 1000);
  assert.strictEqual(dpr.status, 'submitted');
  assert.strictEqual(dpr.qtyDone, 35);

  // Maker cannot self-verify; another supervisor cannot verify
  assert.throws(() => T.evaluateDprVerification(dpr, { uid: 'u_supv', name: 'Manoj', role: 'site_eng' }, 2000), /Maker-checker violation/);
  assert.throws(() => T.evaluateDprVerification(dpr, { uid: 'u_supv2', name: 'Other', role: 'site_supv' }, 2000), /Only Admin, Project Manager, or Site Engineer/);
  const ver = T.evaluateDprVerification(dpr, eng, 2000);
  assert.strictEqual(ver.status, 'verified');
  assert.strictEqual(ver.verifiedUid, 'u_eng');
});

t('Measurement Book blocks BOQ overruns, enforces maker != checker approval, syncs BOQ executedQty, and locks finalized entries', () => {
  const prj = { id: 'P1', code: 'PRJ-01' };
  const site = { id: 'S1', name: 'Tower A' };
  const boq = { id: 'B1', boqId: 'BOQ1', itemCode: 'BOQ-02', description: 'M30 RCC', unit: 'cum', totalAllowedQty: 100, executedQty: 80 };
  const eng = { uid: 'u_eng', name: 'Karthik', role: 'site_eng' };
  const eng2 = { uid: 'u_eng2', name: 'Ravi', role: 'site_eng' };
  const pm = { uid: 'u_pm', name: 'Arjun', role: 'proj_mgr' };

  // Overrun blocked at entry (80 + 25 = 105 > 100)
  assert.throws(() => T.buildMbEntryDoc({
    date: '2026-12-05', locationDesc: 'Slab East', nos: 1, length: 25, breadth: 1, height: 1
  }, prj, site, boq, eng, [], 1000), /BOQ overrun blocked/);

  // Valid measurement (15 cum -> 80 + 15 = 95 <= 100)
  const mb = T.buildMbEntryDoc({
    date: '2026-12-05', locationDesc: 'Slab Grid A-C', nos: 1, length: 10, breadth: 10, height: 0.15, workOrderRef: 'WO-01'
  }, prj, site, boq, eng, [], 1000);
  assert.strictEqual(mb.entryNo, 'MB-0001');
  assert.strictEqual(mb.executedQty, 15);
  assert.strictEqual(mb.clientRaBillId, null);
  assert.strictEqual(mb.contractorRaBillId, null);

  // Maker cannot self-verify or self-approve; Site Engineer cannot approve
  assert.throws(() => T.evaluateMbDecision(mb, boq, { uid: 'u_eng', name: 'Karthik', role: 'proj_mgr' }, 'approved', 'self', 2000), /Maker-checker violation/);
  assert.throws(() => T.evaluateMbDecision(mb, boq, eng2, 'approved', 'ok', 2000), /Only Project Manager or Organisation Admin/);

  // Second engineer verifies; PM approves -> next BOQ executedQty = 95
  const vRes = T.evaluateMbDecision(mb, boq, eng2, 'verified', '', 2000);
  assert.strictEqual(vRes.mbPatch.status, 'verified');
  const verifiedMb = { ...mb, ...vRes.mbPatch };

  // Concurrent overrun check at approval time (if BOQ already reached 90 concurrently, 90+15=105 > 100 MUST block!)
  assert.throws(() => T.evaluateMbDecision(verifiedMb, { ...boq, executedQty: 90 }, pm, 'approved', 'ok', 3000), /BOQ overrun blocked at approval/);

  const aRes = T.evaluateMbDecision(verifiedMb, boq, pm, 'approved', 'Joint measurement ok', 3000);
  assert.strictEqual(aRes.mbPatch.status, 'approved');
  assert.strictEqual(aRes.mbPatch.boqSynced, true);
  assert.strictEqual(aRes.boqNextExecutedQty, 95);

  // Already approved MB is immutable
  const approvedMb = { ...verifiedMb, ...aRes.mbPatch };
  assert.throws(() => T.evaluateMbDecision(approvedMb, boq, pm, 'rejected', 'late', 4000), /already finalized/);
});

t('BOQ & Schedule Progress Dashboard tracks approved MB, pending MB, unbilled MB, DPR qty & completion %', () => {
  const boq = [{ id: 'B1', cProjectId: 'P1', itemCode: 'BOQ-01', description: 'RCC', unit: 'cum', totalAllowedQty: 100, executedQty: 60, active: true }];
  const mbs = [
    { cProjectId: 'P1', boqItemId: 'B1', executedQty: 40, status: 'locked', clientRaBillId: 'RA1' },
    { cProjectId: 'P1', boqItemId: 'B1', executedQty: 20, status: 'approved', clientRaBillId: null },
    { cProjectId: 'P1', boqItemId: 'B1', executedQty: 15, status: 'verified', clientRaBillId: null }
  ];
  const dprs = [{ cProjectId: 'P1', boqItemId: 'B1', qtyDone: 65 }];
  const ms = [{ cProjectId: 'P1', weightagePct: 100, progressPct: 50, status: 'in_progress', plannedEnd: '2026-10-01' }];

  const dash = T.computeBoqExecutionDashboard('P1', boq, mbs, dprs, ms, '2026-12-05');
  assert.strictEqual(dash.rows.length, 1);
  assert.strictEqual(dash.rows[0].approvedMbQty, 60);
  assert.strictEqual(dash.rows[0].pendingMbQty, 15);
  assert.strictEqual(dash.rows[0].unbilledApprovedQty, 20);
  assert.strictEqual(dash.rows[0].dprLoggedQty, 65);
  assert.strictEqual(dash.rows[0].balanceQty, 40);
  assert.strictEqual(dash.rows[0].execPct, 60);
  assert.strictEqual(dash.msSummary.delayedCount, 1);
});

t('Build 4 UI, Demo DPR/MB Data, Backup Collections, Firestore Rules & Indexes are wired', () => {
  const demo = T.buildDemoDprMbData(Date.now());
  assert.strictEqual(demo.cDprEntries.length, 3);
  assert.strictEqual(demo.cMbEntries.length, 4);
  assert.ok(html.includes('function cProgressView()'));
  assert.ok(html.includes('window.decideMbEntry='));
  assert.ok(html.includes('Unsynced Local Draft'));
  assert.ok(rules.includes('match /orgs/{oid}/c_dpr_entries/{dprId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_mb_entries/{mbId}'));
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 12);
  ['c_dpr_entries', 'c_mb_entries'].forEach(c => assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Backup missing ' + c));
});

console.log(`\n${pass} Build 4 DPR, digital measurement book, overrun & maker-checker tests passed`);
