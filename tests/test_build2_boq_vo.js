// BuildFlow-ERP Build 2 Automated Test Gate:
// Verifies BOQ estimation (L+M+E+O cost rates, sell rates, margin %), document-level separation of
// operational BOQ items vs restricted BOQ rates, Variation Orders (Extra Item, Qty Revision, Rate Revision),
// Maker-Checker VO approval enforcement, Tender L1/L2/L3 comparison & award, Committed vs Actual vs Revised
// Budget consolidation, backup coverage, and Firestore security rules / composite index wiring.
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

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${bf1}\n${bf2}\nglobalThis.T={
  canEditBoq,canManageTenders,buildBoqHeaderDoc,normalizeBoqItemAndRate,summarizeBoq,
  buildVariationOrderDoc,evaluateVariationOrderDecision,applyApprovedVoToBoq,
  buildTenderDoc,addVendorQuoteToTender,rankTenderQuotes,awardTenderQuote,
  computeProjectCostSummary,buildDemoBoqTenderData
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('BOQ item normalization splits operational quantities from restricted L/M/E/O cost & sell rates', () => {
  const { itemDoc, rateDoc } = T.normalizeBoqItemAndRate({
    itemCode: 'boq-10', category: 'PCC & RCC Concrete', description: 'M30 Concrete Columns', unit: 'cum',
    boqQty: 100, materialRate: 5000, labourRate: 1000, equipmentRate: 500, overheadRate: 500, sellRate: 8750
  }, 'P1', 'BOQ1', { name: 'PM' }, 1000);

  assert.strictEqual(itemDoc.itemCode, 'BOQ-10');
  assert.strictEqual(itemDoc.totalAllowedQty, 100);
  assert.strictEqual('costRate' in itemDoc, false, 'Operational BOQ item must NOT leak costRate');
  assert.strictEqual('sellRate' in itemDoc, false, 'Operational BOQ item must NOT leak sellRate');
  assert.strictEqual(rateDoc.costRate, 7000);
  assert.strictEqual(rateDoc.sellRate, 8750);
  assert.strictEqual(rateDoc.budgetAmount, 700000);
  assert.strictEqual(rateDoc.contractAmount, 875000);
  assert.strictEqual(rateDoc.marginAmount, 175000);
  assert.strictEqual(rateDoc.marginPct, 20);
  assert.throws(() => T.normalizeBoqItemAndRate({ itemCode: 'X', description: 'Bad', boqQty: 5 }, 'P1', 'B1'), /at least 2/);
  assert.throws(() => T.normalizeBoqItemAndRate({ itemCode: 'B1', description: 'Zero qty', boqQty: 0 }, 'P1', 'B1'), /greater than zero/);
});

t('BOQ revision builder auto-increments revision numbers per project', () => {
  const h1 = T.buildBoqHeaderDoc({ id: 'P1', code: 'PRJ-01' }, {}, [], { name: 'PM' }, 1000);
  assert.strictEqual(h1.revNo, 1);
  assert.strictEqual(h1.isActive, true);
  const h2 = T.buildBoqHeaderDoc({ id: 'P1', code: 'PRJ-01' }, { title: 'Revised BOQ' }, [{ id: 'B1', cProjectId: 'P1', revNo: 1 }], { name: 'PM' }, 2000);
  assert.strictEqual(h2.revNo, 2);
  assert.strictEqual(h2.parentBoqId, 'B1');
  assert.strictEqual(h2.isActive, false);
});

t('Variation Orders handle QTY_REVISION, EXTRA_ITEM, and RATE_REVISION with Maker-Checker & executed-qty guard', () => {
  const items = [{ id: 'I1', cProjectId: 'P1', boqId: 'B1', itemCode: 'BOQ-01', description: 'RCC M30', unit: 'cum', boqQty: 100, voQty: 0, totalAllowedQty: 100, executedQty: 60 }];
  const rates = { I1: { materialRate: 5000, labourRate: 1000, equipmentRate: 500, overheadRate: 500, costRate: 7000, sellRate: 8000 } };
  const maker = { uid: 'u_pm', name: 'PM', role: 'proj_mgr' };
  const acc = { uid: 'u_acc', name: 'Accountant', role: 'accountant' };
  const admin = { uid: 'u_adm', name: 'Admin', role: 'admin' };
  const cfg = { tier1Limit: 100000, tier2Limit: 500000, enforceMakerChecker: true };

  // Cannot revise allowed qty below already executed qty (60)
  assert.throws(() => T.buildVariationOrderDoc({
    cProjectId: 'P1', boqId: 'B1', type: 'QTY_REVISION', title: 'Cut qty', reason: 'Scope cut', boqItemId: 'I1', deltaQty: -50
  }, items, rates, maker, 1000), /cannot be less than already executed/);

  // Valid QTY_REVISION (+25 cum -> budget +175k, contract +200k -> Tier 2)
  const voQty = T.buildVariationOrderDoc({
    cProjectId: 'P1', boqId: 'B1', voNo: 'VO-01', type: 'QTY_REVISION', title: 'Extra Raft Depth', reason: 'Soil report', boqItemId: 'I1', deltaQty: 25
  }, items, rates, maker, 1000);
  assert.strictEqual(voQty.netBudgetDelta, 175000);
  assert.strictEqual(voQty.netContractDelta, 200000);

  // Maker cannot approve own VO; another PM cannot approve Tier 2 VO (200k > 100k)
  assert.throws(() => T.evaluateVariationOrderDecision(voQty, { uid: 'u_pm', name: 'PM', role: 'admin' }, 'approved', 'self', cfg, 2000), /Maker-checker violation/);
  assert.throws(() => T.evaluateVariationOrderDecision(voQty, { uid: 'u_pm2', name: 'PM2', role: 'proj_mgr' }, 'approved', 'ok', cfg, 2000), /Approval limit exceeded/);
  const dec = T.evaluateVariationOrderDecision(voQty, acc, 'approved', 'Verified drawings', cfg, 2000);
  assert.strictEqual(dec.status, 'approved');

  // Apply approved QTY_REVISION to BOQ
  const appliedQty = T.applyApprovedVoToBoq(voQty, items[0], rates.I1, null, acc, 2000);
  assert.strictEqual(appliedQty.itemPatch.voQty, 25);
  assert.strictEqual(appliedQty.itemPatch.totalAllowedQty, 125);
  assert.strictEqual(appliedQty.ratePatch.budgetAmount, 875000);
  assert.strictEqual(appliedQty.ratePatch.contractAmount, 1000000);

  // EXTRA_ITEM VO
  const voEx = T.buildVariationOrderDoc({
    cProjectId: 'P1', boqId: 'B1', voNo: 'VO-02', type: 'EXTRA_ITEM', title: 'DG Pad', reason: 'Client add',
    itemCode: 'BOQ-EX-1', description: 'Acoustic DG Foundation', unit: 'LS', deltaQty: 1,
    materialRate: 100000, labourRate: 30000, equipmentRate: 10000, overheadRate: 10000, sellRate: 200000
  }, items, rates, maker, 3000);
  assert.strictEqual(voEx.netBudgetDelta, 150000);
  assert.strictEqual(voEx.netContractDelta, 200000);
  const appliedEx = T.applyApprovedVoToBoq(voEx, null, null, 'NEW_I2', admin, 3500);
  assert.strictEqual(appliedEx.action, 'create');
  assert.strictEqual(appliedEx.itemDoc.isExtraItem, true);
  assert.strictEqual(appliedEx.rateDoc.marginPct, 25);

  // RATE_REVISION VO (+500 cost, +600 sell on 100 cum -> +50k budget, +60k contract)
  const voRate = T.buildVariationOrderDoc({
    cProjectId: 'P1', boqId: 'B1', voNo: 'VO-03', type: 'RATE_REVISION', title: 'Cement Escalation', reason: 'Price index',
    boqItemId: 'I1', materialRate: 5500, labourRate: 1000, equipmentRate: 500, overheadRate: 500, sellRate: 8600
  }, items, rates, maker, 4000);
  assert.strictEqual(voRate.netBudgetDelta, 50000);
  assert.strictEqual(voRate.netContractDelta, 60000);
});

t('Tender comparison ranks vendor bids L1/L2/L3, blocks duplicate vendors, and computes award savings', () => {
  const tn = T.buildTenderDoc({ id: 'P1', code: 'PRJ-01' }, { packageCode: 'TND-01', packageName: 'MEP Works', estimatedCost: 5000000 }, { name: 'PM' }, 1000);
  tn.vendorQuotes = T.addVendorQuoteToTender(tn, { vendorName: 'Beta Engg', quotedAmount: 5200000, deliveryDays: 90 });
  tn.vendorQuotes = T.addVendorQuoteToTender(tn, { vendorName: 'Alpha MEP', quotedAmount: 4650000, deliveryDays: 100 });
  assert.throws(() => T.addVendorQuoteToTender(tn, { vendorName: 'alpha mep', quotedAmount: 4600000 }), /already exists/);

  const ranked = T.rankTenderQuotes(tn);
  assert.strictEqual(ranked[0].vendorName, 'Alpha MEP');
  assert.strictEqual(ranked[0].rank, 'L1');
  assert.strictEqual(ranked[0].varianceVsEst, 350000);
  assert.strictEqual(ranked[1].rank, 'L2');

  const aw = T.awardTenderQuote(tn, 'Alpha MEP', 'WO-MEP-01', { name: 'Admin' }, 2000);
  assert.strictEqual(aw.status, 'awarded');
  assert.strictEqual(aw.awardedAmount, 4650000);
  assert.strictEqual(aw.savingsVsEstimate, 350000);
  assert.throws(() => T.addVendorQuoteToTender({ ...tn, ...aw }, { vendorName: 'Gamma', quotedAmount: 4000000 }), /already awarded/);
});

t('Project Cost Centre rolls up Approved VO Deltas, Awarded Tenders, Open PO Committed Cost, Actual Cost & Headroom without double-counting', () => {
  const s = T.computeProjectCostSummary(
    { id: 'P1', code: 'PRJ-01', costCentreCode: 'CC-PRJ-01' },
    { contractValue: 10000000, budgetTotal: 8000000 },
    {
      sites: [{ id: 'S1', cProjectId: 'P1', warehouseId: 'W1' }],
      purchases: [
        { wh: 'W1', status: 'received', lines: [{ ordered: 10, received: 10, rate: 100000, gst: 0 }] }, // 1.0M actual, 0 committed
        { wh: 'W1', status: 'open', lines: [{ ordered: 5, received: 2, rate: 100000, gst: 0 }] },      // 0.2M actual, 0.3M committed
        { wh: 'W1', status: 'open', lines: [{ ordered: 4, received: 0, rate: 50000, gst: 0 }] }        // 0 actual, 0.2M committed (no double-count)
      ],
      expenses: [{ cProjectId: 'P1', amount: 200000, cancelled: false }],                              // 0.2M actual
      tenders: [{ cProjectId: 'P1', status: 'awarded', awardedAmount: 2500000 }, { cProjectId: 'P1', status: 'open', estimatedCost: 999999 }],
      varOrders: [{ cProjectId: 'P1', status: 'approved', netBudgetDelta: 500000, netContractDelta: 650000 }, { cProjectId: 'P1', status: 'pending', netBudgetDelta: 900000, netContractDelta: 900000 }]
    }
  );
  assert.strictEqual(s.revisedBudgetTotal, 8500000);
  assert.strictEqual(s.revisedContractValue, 10650000);
  assert.strictEqual(s.purchaseCost, 1200000);  // 1.0M + 0.2M received only
  assert.strictEqual(s.actualCost, 1400000);    // 1.2M received POs + 0.2M expenses
  assert.strictEqual(s.committedCost, 3000000); // 2.5M awarded tender + 0.3M + 0.2M unreceived PO balances
  assert.strictEqual(s.headroom, 4100000);      // 8.5M - 1.4M - 3.0M
});

t('Build 2 UI, Demo BOQ/Tender Data, Backup Collections, Firestore Rules & Indexes are wired cleanly', () => {
  const demo = T.buildDemoBoqTenderData(Date.now());
  assert.strictEqual(demo.cBoqHeaders.length, 1);
  assert.strictEqual(demo.cBoqItems.length, 6);
  assert.strictEqual(demo.cVarOrders.length, 2);
  assert.strictEqual(demo.cTenders.length, 2);
  const sum = T.summarizeBoq(demo.cBoqItems, demo.cBoqRates, demo.cVarOrders);
  assert.ok(sum.totalBudget > 0 && sum.totalContract > sum.totalBudget);

  assert.ok(html.includes('function cBoqView()'));
  assert.ok(html.includes('function cTendersView()'));
  assert.ok(rules.includes('match /orgs/{oid}/c_boq_headers/{boqId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_boq_items/{itemId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_boq_rates/{itemId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_variation_orders/{voId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_tenders/{tenderId}'));
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 6);
  ['c_boq_headers', 'c_boq_items', 'c_boq_rates', 'c_variation_orders', 'c_tenders'].forEach(c => {
    assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Backup missing ' + c);
  });
});

console.log(`\n${pass} Build 2 BOQ, estimation, tenders & variation order tests passed`);
