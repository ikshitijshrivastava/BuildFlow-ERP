// BuildFlow-ERP Build 6 Automated Test Gate:
// Verifies Equipment allocation, daily utilisation & 24h cap, separated Hire/Maintenance cost masking,
// Quality Inspection Checklists & automatic NCR trigger + Maker-Checker closure, Snag lifecycle
// (open -> rectified -> closed), Safety Incident CAPA closure, Drawing Revision auto-superseding,
// backup coverage (58 collections), Firestore rules & composite indexes.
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
const bf6 = grab('/*PURE_BF6-BEGIN*/', '/*PURE_BF6-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${bf1}\n${bf2}\n${bf4}\n${bf6}\nglobalThis.T={
  buildEquipmentAllocationDoc,buildEquipmentLogDoc,buildEquipmentCostDoc,summarizeEquipmentUtilisation,
  buildQualityChecklistDoc,evaluateNcrClosure,buildSnagDoc,evaluateSnagTransition,
  buildSafetyIncidentDoc,evaluateSafetyClosure,buildDrawingRevisionDoc,buildDemoEquipQualityData
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('equipment allocation, 24h utilisation cap, hire/maintenance cost calculation & financial masking work cleanly', () => {
  const prj = { id: 'P1', code: 'PRJ-01', costCentreCode: 'CC-PRJ-01' };
  const site = { id: 'S1', name: 'Tower A' };
  assert.throws(() => T.buildEquipmentAllocationDoc({ code: 'TC1', name: 'Tower Crane', ownership: 'HIRED', vendorName: '' }, prj, site, { name: 'PM' }, 1000), /vendor/);

  const eq = { id: 'EQ1', ...T.buildEquipmentAllocationDoc({ code: 'eq-01', name: 'Potain Crane', ownership: 'HIRED', vendorName: 'Deccan Rentals' }, prj, site, { name: 'PM' }, 1000) };
  assert.strictEqual(eq.code, 'EQ-01');
  assert.strictEqual('hireRate' in eq, false, 'Operational equipment doc must not hold hire rates');

  assert.throws(() => T.buildEquipmentLogDoc({ date: '2026-12-05', hoursUsed: 20, idleHours: 6 }, eq, { uid: 'u1', name: 'Supv' }, 1000), /cannot exceed 24/);
  const l1 = T.buildEquipmentLogDoc({ date: '2026-12-05', hoursUsed: 8, idleHours: 2, fuelLitres: 40, maintenanceFlag: true }, eq, { uid: 'u1', name: 'Supv' }, 1000);
  assert.strictEqual(l1.hoursUsed, 8);

  const c1 = T.buildEquipmentCostDoc({ costType: 'HIRE_BILL', rateType: 'MONTHLY', units: 1, unitRate: 200000 }, eq, prj, { uid: 'u2', name: 'Acc' }, 1000);
  const c2 = T.buildEquipmentCostDoc({ costType: 'MAINTENANCE', rateType: 'LUMPSUM', units: 1, unitRate: 15000 }, eq, prj, { uid: 'u2', name: 'Acc' }, 1000);
  assert.strictEqual(c1.amount, 200000);

  const masked = T.summarizeEquipmentUtilisation([eq], [l1], [c1, c2], false);
  assert.strictEqual(masked[0].utilPct, 80); // 8 / (8+2) = 80%
  assert.strictEqual(masked[0].maintEvents, 1);
  assert.strictEqual('totalCost' in masked[0], false, 'Equipment costs must be masked when canSeeCosts=false');

  const full = T.summarizeEquipmentUtilisation([eq], [l1], [c1, c2], true);
  assert.strictEqual(full[0].hireCost, 200000);
  assert.strictEqual(full[0].maintenanceCost, 15000);
  assert.strictEqual(full[0].totalCost, 215000);
});

t('Quality Checklists auto-raise NCR on any FAIL check and enforce Maker != Checker closure with corrective action', () => {
  const prj = { id: 'P1', code: 'PRJ-01' }, site = { id: 'S1', name: 'Tower A' };
  const eng = { uid: 'u_eng', name: 'Karthik', role: 'site_eng' };
  const pm = { uid: 'u_pm', name: 'Arjun', role: 'proj_mgr' };

  const passQc = T.buildQualityChecklistDoc({
    checklistTitle: 'Slab Pour', items: [{ check: 'Cover blocks', passFail: 'PASS' }, { check: 'Slump', passFail: 'PASS' }]
  }, prj, site, null, eng, 1000);
  assert.strictEqual(passQc.status, 'passed');
  assert.strictEqual(passQc.ncrRaised, false);

  const failQc = T.buildQualityChecklistDoc({
    checklistTitle: 'Waterproofing', items: [{ check: 'Coving', passFail: 'PASS' }, { check: 'Pond test', passFail: 'FAIL' }], ncrSeverity: 'major'
  }, prj, site, null, eng, 1000);
  assert.strictEqual(failQc.status, 'open_ncr');
  assert.strictEqual(failQc.ncrRaised, true);
  assert.strictEqual(failQc.failCount, 1);

  // Maker cannot close own NCR; empty corrective action blocked
  assert.throws(() => T.evaluateNcrClosure(failQc, eng, 'fixed', 2000), /Maker-checker violation/);
  assert.throws(() => T.evaluateNcrClosure(failQc, pm, '', 2000), /mandatory/);
  const closed = T.evaluateNcrClosure(failQc, pm, 'Re-grouted and 72-hr pond test passed', 2000);
  assert.strictEqual(closed.status, 'closed');
  assert.strictEqual(closed.closedUid, 'u_pm');
});

t('Snag Register & Safety Incidents enforce role-based rectification/closure and mandatory CAPA', () => {
  const prj = { id: 'P1', code: 'PRJ-01' }, site = { id: 'S1', name: 'Tower A' };
  const supv = { uid: 'u_supv', name: 'Manoj', role: 'site_supv' };
  const cont = { uid: 'u_cont', name: 'Subcontractor', role: 'contractor' };
  const eng = { uid: 'u_eng', name: 'Karthik', role: 'site_eng' };

  const snag = T.buildSnagDoc({ locationTag: 'Flat 201', trade: 'Plaster', severity: 'major', description: 'Wall plaster hollow sound' }, prj, site, supv, [], 1000);
  assert.strictEqual(snag.snagNo, 'SNG-0001');
  assert.strictEqual(snag.status, 'open');

  // Contractor marks rectified, CANNOT close; Site Eng verifies & closes
  const rect = T.evaluateSnagTransition(snag, cont, 'rectified', 'Hacked and replastered', 2000);
  assert.strictEqual(rect.status, 'rectified');
  assert.throws(() => T.evaluateSnagTransition({ ...snag, ...rect }, cont, 'closed', '', 3000), /Only Admin, Project Manager, or Site Engineer/);
  const closedSnag = T.evaluateSnagTransition({ ...snag, ...rect }, eng, 'closed', '', 3000);
  assert.strictEqual(closedSnag.status, 'closed');

  // Safety incident CAPA closure
  const inc = T.buildSafetyIncidentDoc({ date: '2026-12-05', category: 'Working at Height', severity: 'near_miss', description: 'Unsecured toe-board on 5th floor scaffold' }, prj, site, supv, [], 1000);
  assert.strictEqual(inc.incidentNo, 'SAF-0001');
  assert.throws(() => T.evaluateSafetyClosure(inc, supv, 'Loose', 'Fixed', 2000), /Only Admin, Project Manager, or Site Engineer/);
  assert.throws(() => T.evaluateSafetyClosure(inc, eng, 'Bad', '', 2000), /mandatory/);
  const closedInc = T.evaluateSafetyClosure(inc, eng, 'Missing toe-board clamp', 'Replaced clamps and conducted scaffold audit', 2000);
  assert.strictEqual(closedInc.status, 'closed');
});

t('Drawing Register auto-increments revision numbers (R0 -> R1 -> R2) and flags older revisions as superseded', () => {
  const prj = { id: 'P1', code: 'PRJ-01', architect: 'Studio Form' };
  const r0 = T.buildDrawingRevisionDoc({ drawingNo: 'str-101', discipline: 'Structural', title: 'Foundation Layout', docUrl: 'https://drive.google.com/r0' }, prj, [], { name: 'PM' }, 1000);
  assert.strictEqual(r0.doc.drawingNo, 'STR-101');
  assert.strictEqual(r0.doc.revNo, 'R0');
  assert.strictEqual(r0.doc.isLatest, true);
  assert.strictEqual(r0.supersededIds.length, 0);

  const r1 = T.buildDrawingRevisionDoc({ drawingNo: 'STR-101', discipline: 'Structural', title: 'Foundation Layout Rev 1', docUrl: 'https://drive.google.com/r1' }, prj, [{ id: 'D0', ...r0.doc }], { name: 'PM' }, 2000);
  assert.strictEqual(r1.doc.revNo, 'R1');
  assert.strictEqual(r1.doc.revNum, 1);
  assert.deepEqual(r1.supersededIds, ['D0']);
});

t('Build 6 UI, Demo Data, Backup Collections (58), Firestore Rules & Composite Indexes are wired', () => {
  const demo = T.buildDemoEquipQualityData(Date.now());
  assert.strictEqual(demo.cEquipment.length, 3);
  assert.strictEqual(demo.cQualChecks.length, 2);
  assert.strictEqual(demo.cSnags.length, 2);
  assert.strictEqual(demo.cSafetyInc.length, 1);
  assert.strictEqual(demo.cDrawings.length, 3);
  assert.ok(html.includes('function cEquipmentView()'));
  assert.ok(html.includes('function cQualityView()'));
  ['c_equipment', 'c_equipment_logs', 'c_equipment_costs', 'c_quality_checks', 'c_snags', 'c_safety_incidents', 'c_drawings'].forEach(c => {
    assert.ok(rules.includes(`match /orgs/{oid}/${c}/`), 'Missing rule for ' + c);
    assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Missing backup for ' + c);
  });
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 20);
});

console.log(`\n${pass} Build 6 equipment, quality NCR, snags, safety & drawing revision tests passed`);
