// BuildFlow-ERP Build 3 Automated Test Gate:
// Verifies Site Material Requisitions (Maker-Checker), atomic site issue/return/inter-site transfer,
// concurrency & duplicate-transaction idempotency blocking negative stock races and double ledger writes,
// wastage/damage write-offs, BOQ Material Norms, Actual vs. BOQ Consumption Reconciliation,
// role-based site stock valuation masking, backup coverage, Firestore rules & composite indexes.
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

const helpers = grab('const rnd=n=>', 'const canCreateCh=');
const pure25 = grab('/*PURE25-BEGIN*/', '/*PURE25-END*/');
const bf1 = grab('/*PURE_BF1-BEGIN*/', '/*PURE_BF1-END*/');
const bf2 = grab('/*PURE_BF2-BEGIN*/', '/*PURE_BF2-END*/');
const bf3 = grab('/*PURE_BF3-BEGIN*/', '/*PURE_BF3-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${helpers}\n${pure25}\n${bf1}\n${bf2}\n${bf3}\nglobalThis.T={
  stockBalId,canRaiseMatReq,canApproveMatReq,canPostSiteStock,
  buildMaterialRequisitionDoc,evaluateMaterialReqDecision,executeSiteStockMove,
  buildBoqNormDoc,computeSiteStockVisibility,computeMaterialReconciliation,buildDemoSiteMaterialData
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('material requisition validates inputs, blocks same-warehouse self-request, and enforces Maker-Checker approval', () => {
  const prj = { id: 'P1', code: 'PRJ-01' };
  const site = { id: 'S1', code: 'SITE-A', name: 'Tower A', warehouseId: 'WH_S1' };
  const item = { id: 'CEM53', code: 'CEM53', name: 'OPC 53 Cement', unit: 'bags' };
  const supv = { uid: 'u_supv', name: 'Manoj', role: 'site_supv' };
  const pm = { uid: 'u_pm', name: 'Arjun', role: 'proj_mgr' };

  assert.throws(() => T.buildMaterialRequisitionDoc({ sourceWarehouseId: 'WH_S1', reqQty: 50 }, prj, site, item, supv, 1000), /cannot be the same/);
  assert.throws(() => T.buildMaterialRequisitionDoc({ sourceWarehouseId: 'W_MAIN', reqQty: 0 }, prj, site, item, supv, 1000), /greater than zero/);

  const req = T.buildMaterialRequisitionDoc({ sourceWarehouseId: 'W_MAIN', sourceWarehouseName: 'Main Godown', reqQty: 100, urgency: 'urgent' }, prj, site, item, supv, 1000);
  assert.strictEqual(req.status, 'pending');
  assert.strictEqual(req.reqQty, 100);

  // Maker cannot approve own requisition; site_supv cannot approve
  assert.throws(() => T.evaluateMaterialReqDecision(req, { uid: 'u_supv', name: 'Manoj', role: 'admin' }, 'approved', 100, 'self', 2000), /Maker-checker violation/);
  assert.throws(() => T.evaluateMaterialReqDecision(req, { uid: 'u_supv2', name: 'Other', role: 'site_supv' }, 'approved', 100, 'ok', 2000), /Only Admin, Project Manager/);
  // Approved qty cannot exceed requested qty
  assert.throws(() => T.evaluateMaterialReqDecision(req, pm, 'approved', 120, 'over', 2000), /cannot exceed requested/);
  // Rejection without reason blocked
  assert.throws(() => T.evaluateMaterialReqDecision(req, pm, 'rejected', 0, '', 2000), /reason is mandatory/);

  const dec = T.evaluateMaterialReqDecision(req, pm, 'approved', 80, 'Partial slab stock', 2000);
  assert.strictEqual(dec.status, 'approved');
  assert.strictEqual(dec.approvedQty, 80);
});

t('atomic site stock engine prevents concurrent negative-stock races and duplicate ledger submissions', () => {
  const seen = new Set();
  const s0 = { [T.stockBalId('W_MAIN', 'CEM53')]: 100, [T.stockBalId('WH_S1', 'CEM53')]: 20 };

  // First requisition issue of 70 succeeds (Main: 30, Site 1: 90) with 2 single-ledger entries
  const r1 = T.executeSiteStockMove(s0, seen, {
    mode: 'REQUISITION_ISSUE', txKey: 'MR_ISSUE_1', fromWh: 'W_MAIN', toWh: 'WH_S1', itemId: 'CEM53', qty: 70, cProjectId: 'P1', cSiteId: 'S1', reqId: 'MR1'
  }, 1000);
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(r1.duplicate, false);
  assert.strictEqual(r1.ledger.length, 2);
  assert.strictEqual(r1.balances[T.stockBalId('W_MAIN', 'CEM53')], 30);
  assert.strictEqual(r1.balances[T.stockBalId('WH_S1', 'CEM53')], 90);

  // Duplicate retry of same txKey is idempotently ignored with ZERO extra ledger rows
  const r1Dup = T.executeSiteStockMove(r1.balances, seen, {
    mode: 'REQUISITION_ISSUE', txKey: 'MR_ISSUE_1', fromWh: 'W_MAIN', toWh: 'WH_S1', itemId: 'CEM53', qty: 70
  }, 1001);
  assert.strictEqual(r1Dup.ok, true);
  assert.strictEqual(r1Dup.duplicate, true);
  assert.strictEqual(r1Dup.ledger.length, 0);
  assert.strictEqual(r1Dup.balances[T.stockBalId('W_MAIN', 'CEM53')], 30);

  // Concurrent second issue requesting 50 when only 30 remains MUST fail without modifying balances
  const r2 = T.executeSiteStockMove(r1.balances, seen, {
    mode: 'REQUISITION_ISSUE', txKey: 'MR_ISSUE_2', fromWh: 'W_MAIN', toWh: 'WH_S1', itemId: 'CEM53', qty: 50
  }, 1002);
  assert.strictEqual(r2.ok, false);
  assert.match(r2.error, /Insufficient stock/);
  assert.strictEqual(r2.balances[T.stockBalId('W_MAIN', 'CEM53')], 30);
});

t('inter-site transfers, site returns, site consumption, and wastage write-offs post exact single-ledger movements', () => {
  const seen = new Set();
  let bals = { [T.stockBalId('WH_S1', 'TMT12')]: 50, [T.stockBalId('WH_S2', 'TMT12')]: 10, [T.stockBalId('W_MAIN', 'TMT12')]: 100 };

  // Inter-site transfer: 15 MT from Site 1 -> Site 2
  const tr = T.executeSiteStockMove(bals, seen, {
    mode: 'INTER_SITE_TRANSFER', txKey: 'IST_1', fromWh: 'WH_S1', toWh: 'WH_S2', itemId: 'TMT12', qty: 15, cProjectId: 'P1', cSiteId: 'S1', toProjectId: 'P2', toSiteId: 'S2'
  }, 2000);
  assert.strictEqual(tr.ok, true);
  assert.strictEqual(tr.balances[T.stockBalId('WH_S1', 'TMT12')], 35);
  assert.strictEqual(tr.balances[T.stockBalId('WH_S2', 'TMT12')], 25);
  assert.strictEqual(tr.ledger[0].movementSubtype, 'INTER_SITE_TRANSFER');

  // Site return: 5 MT from Site 1 -> Main Godown
  const ret = T.executeSiteStockMove(tr.balances, seen, {
    mode: 'SITE_RETURN', txKey: 'RET_1', fromWh: 'WH_S1', toWh: 'W_MAIN', itemId: 'TMT12', qty: 5
  }, 2001);
  assert.strictEqual(ret.ok, true);
  assert.strictEqual(ret.balances[T.stockBalId('WH_S1', 'TMT12')], 30);
  assert.strictEqual(ret.balances[T.stockBalId('W_MAIN', 'TMT12')], 105);

  // Site consumption: 20 MT on Site 1
  const cons = T.executeSiteStockMove(ret.balances, seen, {
    mode: 'SITE_CONSUMPTION', txKey: 'CONS_1', siteWh: 'WH_S1', itemId: 'TMT12', qty: 20, boqItemId: 'BI_3'
  }, 2002);
  assert.strictEqual(cons.ok, true);
  assert.strictEqual(cons.balances[T.stockBalId('WH_S1', 'TMT12')], 10);
  assert.strictEqual(cons.ledger[0].type, 'out');

  // Wastage without reason fails; with reason posts type='damage'
  const badW = T.executeSiteStockMove(cons.balances, seen, { mode: 'WASTAGE_DAMAGE', txKey: 'W_BAD', siteWh: 'WH_S1', itemId: 'TMT12', qty: 2, wastageType: 'WASTAGE', reason: '' }, 2003);
  assert.strictEqual(badW.ok, false);
  const okW = T.executeSiteStockMove(cons.balances, seen, { mode: 'WASTAGE_DAMAGE', txKey: 'W_OK', siteWh: 'WH_S1', itemId: 'TMT12', qty: 2, wastageType: 'WASTAGE', reason: 'Offcut scrap' }, 2004);
  assert.strictEqual(okW.ok, true);
  assert.strictEqual(okW.ledger[0].type, 'damage');
  assert.strictEqual(okW.balances[T.stockBalId('WH_S1', 'TMT12')], 8);
});

t('BOQ Material Reconciliation computes theoretical vs actual consumption, flags excess wastage and physical shortages', () => {
  const prj = { id: 'P1', code: 'PRJ-01' };
  const site = { id: 'S1', name: 'Site A', warehouseId: 'WH_S1' };
  const items = [
    { id: 'CEM', code: 'CEM', name: 'Cement', unit: 'bags', rate: 400 },
    { id: 'AAC', code: 'AAC', name: 'AAC Blocks', unit: 'sqm', rate: 600 }
  ];
  const boq = [
    { id: 'B1', cProjectId: 'P1', boqId: 'BOQ1', itemCode: 'BOQ-01', unit: 'cum', executedQty: 100, active: true },
    { id: 'B2', cProjectId: 'P1', boqId: 'BOQ1', itemCode: 'BOQ-02', unit: 'sqm', executedQty: 200, active: true }
  ];
  const norms = [
    T.buildBoqNormDoc({ normQtyPerUnit: 8, wastageTolerancePct: 3 }, boq[0], items[0], { name: 'PM' }, 1000),  // Theo CEM = 800 bags (tol 3%)
    T.buildBoqNormDoc({ normQtyPerUnit: 1, wastageTolerancePct: 4 }, boq[1], items[1], { name: 'PM' }, 1000)   // Theo AAC = 200 sqm (tol 4%)
  ];
  const ledger = [
    // CEM: 900 in, 50 returned out, 810 consumed -> book closing = 40. Physical closing = 40 -> actual = 900 - 50 - 40 = 810 -> +10 bags = +1.25% (within 3% tol!)
    { wh: 'WH_S1', item: 'CEM', type: 'in', qty: 900, movementSubtype: 'SITE_RECEIPT' },
    { wh: 'WH_S1', item: 'CEM', type: 'out', qty: 50, movementSubtype: 'SITE_RETURN' },
    { wh: 'WH_S1', item: 'CEM', type: 'out', qty: 810, movementSubtype: 'SITE_CONSUMPTION' },
    // AAC: 250 in, 210 consumed, 10 damaged -> book closing = 30. Physical closing = 25 -> shortage = 5, actual = 250 - 25 = 225 -> +25 = +12.5% (flagged shortage!)
    { wh: 'WH_S1', item: 'AAC', type: 'in', qty: 250, movementSubtype: 'SITE_RECEIPT' },
    { wh: 'WH_S1', item: 'AAC', type: 'out', qty: 210, movementSubtype: 'SITE_CONSUMPTION' },
    { wh: 'WH_S1', item: 'AAC', type: 'damage', qty: 10, movementSubtype: 'DAMAGE' }
  ];
  const sb = {
    [T.stockBalId('WH_S1', 'CEM')]: { wh: 'WH_S1', item: 'CEM', avail: 40 },
    [T.stockBalId('WH_S1', 'AAC')]: { wh: 'WH_S1', item: 'AAC', avail: 30 }
  };

  const rec = T.computeMaterialReconciliation(prj, site, boq, norms, ledger, sb, items, { AAC: 25 });
  assert.strictEqual(rec.lines.length, 2);
  const cem = rec.lines.find(l => l.itemId === 'CEM');
  const aac = rec.lines.find(l => l.itemId === 'AAC');

  assert.strictEqual(cem.theoreticalQty, 800);
  assert.strictEqual(cem.actualConsumedQty, 810);
  assert.strictEqual(cem.varianceQty, 10);
  assert.strictEqual(cem.status, 'within_tolerance');

  assert.strictEqual(aac.theoreticalQty, 200);
  assert.strictEqual(aac.bookClosingQty, 30);
  assert.strictEqual(aac.physicalClosingQty, 25);
  assert.strictEqual(aac.shortageQty, 5);
  assert.strictEqual(aac.actualConsumedQty, 225);
  assert.strictEqual(aac.wastagePct, 12.5);
  assert.strictEqual(aac.status, 'shortage');
  assert.strictEqual(rec.flaggedCount, 1);
  assert.strictEqual(rec.totalShortageLines, 1);

  // Site stock visibility masks rupee valuation when canSeeValue=false
  const visHidden = T.computeSiteStockVisibility(site, items, sb, ledger, false);
  const visFin = T.computeSiteStockVisibility(site, items, sb, ledger, true);
  assert.strictEqual('stockValue' in visHidden[0], false, 'Valuation must be masked for restricted site roles');
  assert.strictEqual(visFin.find(x => x.itemId === 'CEM').stockValue, 16000); // 40 * 400
});

t('Build 3 UI, Demo Site Materials, Backup Collections, Firestore Rules & Composite Indexes are wired', () => {
  const demo = T.buildDemoSiteMaterialData(Date.now());
  assert.strictEqual(demo.demoItems.length, 3);
  assert.strictEqual(demo.cBoqNorms.length, 3);
  assert.strictEqual(demo.cMatReqs.length, 2);
  assert.ok(html.includes('function cMaterialsView()'));
  assert.ok(html.includes('window.issueMaterialReq='));
  assert.ok(rules.includes('match /orgs/{oid}/c_material_requisitions/{reqId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_boq_norms/{normId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_material_reconciliations/{recId}'));
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 9);
  ['c_material_requisitions', 'c_boq_norms', 'c_material_reconciliations'].forEach(c => {
    assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Backup missing ' + c);
  });
});

console.log(`\n${pass} Build 3 site materials, requisitions, concurrency & BOQ reconciliation tests passed`);
