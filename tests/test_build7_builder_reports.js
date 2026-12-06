// BuildFlow-ERP Build 7 Automated Test Gate:
// Verifies separately switchable Builder submodule (Towers, Units, Enquiries, Atomic Anti-Double-Booking,
// Milestone Payment Schedules, Customer Collections, Unit Construction Cost Allocation & Profitability Masking),
// All 10 Consolidated & Project-Wise Reports, Role-Based Report Masking, Backup Coverage (63 collections),
// Legacy Backup Restore Compatibility, Firestore Rules & Composite Indexes.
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
const billing = grab('const money=n=>', 'const billBadge=');
const pure2 = grab('/*PURE2-BEGIN*/', '/*PURE2-END*/');
const pure11 = grab('/*PURE11-BEGIN*/', '/*PURE11-END*/');
const pure13 = grab('/*PURE13-BEGIN*/', '/*PURE13-END*/');
const pure18 = grab('/*PURE18-BEGIN*/', '/*PURE18-END*/');
const pure25 = grab('/*PURE25-BEGIN*/', '/*PURE25-END*/');
const bf1 = grab('/*PURE_BF1-BEGIN*/', '/*PURE_BF1-END*/');
const bf2 = grab('/*PURE_BF2-BEGIN*/', '/*PURE_BF2-END*/');
const bf3 = grab('/*PURE_BF3-BEGIN*/', '/*PURE_BF3-END*/');
const bf4 = grab('/*PURE_BF4-BEGIN*/', '/*PURE_BF4-END*/');
const bf5 = grab('/*PURE_BF5-BEGIN*/', '/*PURE_BF5-END*/');
const bf6 = grab('/*PURE_BF6-BEGIN*/', '/*PURE_BF6-END*/');
const bf7 = grab('/*PURE_BF7-BEGIN*/', '/*PURE_BF7-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`me={name:'Asha',uid:'u1'};${helpers}\n${billing}\n${pure2}\n${pure11}\n${pure13}\n${pure18}\n${pure25}\n${bf1}\n${bf2}\n${bf3}\n${bf4}\n${bf5}\n${bf6}\n${bf7}\nglobalThis.T={
  buildTowerDoc,buildUnitDoc,buildEnquiryDoc,generatePaymentSchedule,buildBookingAndUnitUpdate,
  applyBuilderCollectionToBooking,computeBuilderUnitProfitability,buildConstructionReportsPack,
  buildDemoConstructionData,buildDemoBoqTenderData,buildDemoSiteMaterialData,buildDemoDprMbData,
  buildDemoContractorRaData,buildDemoEquipQualityData,buildDemoBuilderData,HELP_DOCS,searchHelpDocs,answerHelpQuestion
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('Builder Tower, Unit & Booking engine validates floors/area, builds 100% payment schedule, and blocks double-booking', () => {
  const prj = { id: 'P1', code: 'PRJ-01' };
  const tw = { id: 'T1', ...T.buildTowerDoc({ code: 't-a', name: 'Tower A', totalFloors: 10 }, prj, { name: 'Admin' }, 1000) };
  assert.strictEqual(tw.code, 'T-A');
  assert.throws(() => T.buildUnitDoc({ unitNo: 'A-1501', floorNo: 15, carpetArea: 900, saleableArea: 1200, basePrice: 8000000 }, prj, tw), /max floors/);
  assert.throws(() => T.buildUnitDoc({ unitNo: 'A-101', floorNo: 1, carpetArea: 1200, saleableArea: 1000, basePrice: 8000000 }, prj, tw), /less than carpet/);

  const unit = { id: 'U1', ...T.buildUnitDoc({ unitNo: 'a-101', floorNo: 1, unitType: '3 BHK', carpetArea: 1200, saleableArea: 1500, basePrice: 10000000 }, prj, tw, { name: 'Sales' }, 1000) };
  assert.strictEqual(unit.status, 'AVAILABLE');
  assert.strictEqual(unit.bookingId, null);

  const bkRes = T.buildBookingAndUnitUpdate({
    customerName: 'Asha Sharma', customerPhone: '9845001122', saleValue: 10000000, bookingAdvance: 1500000, agreementDate: '2026-12-05'
  }, prj, unit, { uid: 'u_sales', name: 'Sales' }, 2000);
  assert.strictEqual(bkRes.nextUnitStatus, 'AGREEMENT');
  assert.strictEqual(bkRes.bookingDoc.totalCollected, 1500000);
  assert.strictEqual(bkRes.bookingDoc.outstandingAmount, 8500000);
  assert.strictEqual(bkRes.bookingDoc.milestones[0].status, 'paid');    // 10% = 1,000,000 fully paid
  assert.strictEqual(bkRes.bookingDoc.milestones[1].status, 'partial'); // 10% = 1,000,000 -> 500,000 paid

  // Double-booking an already booked unit MUST fail
  assert.throws(() => T.buildBookingAndUnitUpdate({
    customerName: 'Second Buyer', customerPhone: '9845999888', saleValue: 10000000
  }, prj, { ...unit, status: 'AGREEMENT', bookingId: 'BK1' }, { uid: 'u_sales', name: 'Sales' }, 3000), /Double-booking blocked/);
});

t('Customer collections waterfall across milestones, update outstanding, and block overpayment', () => {
  const bk = {
    id: 'BK1', cProjectId: 'P1', projectCode: 'PRJ-01', bookingNo: 'BK-1', unitId: 'U1', unitNo: 'A-101', customerName: 'Asha',
    saleValue: 10000000, totalCollected: 1500000, outstandingAmount: 8500000,
    milestones: T.generatePaymentSchedule(10000000, 1500000), status: 'agreement_signed'
  };
  // Overpayment blocked
  assert.throws(() => T.applyBuilderCollectionToBooking(bk, 9000000, 'Bank/NEFT', 'UTR1', '2026-12-05', { uid: 'u1', name: 'Acc' }, 1000), /exceeds remaining/);

  // Valid collection of 2,000,000 finishes milestone 2 (500k) and milestone 3 (1,500k)
  const col = T.applyBuilderCollectionToBooking(bk, 2000000, 'Bank/NEFT', 'UTR-2', '2026-12-05', { uid: 'u1', name: 'Acc' }, 1000);
  assert.strictEqual(col.bookingPatch.totalCollected, 3500000);
  assert.strictEqual(col.bookingPatch.outstandingAmount, 6500000);
  assert.strictEqual(col.bookingPatch.milestones[1].status, 'paid');
  assert.strictEqual(col.bookingPatch.milestones[2].status, 'paid');
  assert.strictEqual(col.bookingPatch.milestones[3].status, 'pending');
});

t('Unit construction cost allocation computes proportional sq.ft cost & margin, and strictly masks cost when canSeeCosts=false', () => {
  const units = [
    { id: 'U1', cProjectId: 'P1', towerName: 'T-A', floorNo: 1, unitNo: 'A-101', unitType: '3 BHK', saleableArea: 1500, basePrice: 12000000, status: 'BOOKED', active: true },
    { id: 'U2', cProjectId: 'P1', towerName: 'T-A', floorNo: 1, unitNo: 'A-102', unitType: '2 BHK', saleableArea: 1000, basePrice: 8000000, status: 'AVAILABLE', active: true }
  ];
  const bookings = [{ id: 'BK1', cProjectId: 'P1', unitId: 'U1', customerName: 'Asha', saleValue: 12000000, totalCollected: 4000000, outstandingAmount: 8000000, possessionStatus: 'under_construction', status: 'booked' }];
  const costSum = { revisedBudgetTotal: 15000000, actualCost: 6000000 }; // 15M / 2500 sqft = 6000/sqft

  const salesView = T.computeBuilderUnitProfitability('P1', units, bookings, costSum, false);
  assert.strictEqual('allocatedCost' in salesView.rows[0], false, 'Unit construction cost MUST be hidden from builder_sales');
  assert.strictEqual('costPerSqft' in salesView.summary, false);

  const finView = T.computeBuilderUnitProfitability('P1', units, bookings, costSum, true);
  assert.strictEqual(finView.summary.costPerSqft, 6000);
  assert.strictEqual(finView.rows[0].allocatedCost, 9000000); // 1500 * 6000
  assert.strictEqual(finView.rows[0].profit, 3000000);        // 12M - 9M
  assert.strictEqual(finView.rows[0].marginPct, 25);
});

t('Consolidated 10-Report Analytics Engine generates all 10 reports cleanly & respects financial role masking', () => {
  const now = Date.now();
  const d1 = T.buildDemoConstructionData(now);
  const d2 = T.buildDemoBoqTenderData(now);
  const d3 = T.buildDemoSiteMaterialData(now);
  const d4 = T.buildDemoDprMbData(now);
  const d5 = T.buildDemoContractorRaData(now);
  const d6 = T.buildDemoEquipQualityData(now);
  const d7 = T.buildDemoBuilderData(now);

  const payload = {
    cProjectFin: d1.cProjectFin, cSites: d1.cSites, cMilestones: d1.cMilestones, expenses: d1.demoExpenses,
    purchases: [], bills: [], items: d3.demoItems, stock: d3.demoStock, stockBalances: d3.demoBalances,
    cBoqItems: d2.cBoqItems, cBoqRates: d2.cBoqRates, cVarOrders: d2.cVarOrders, cTenders: d2.cTenders,
    cBoqNorms: d3.cBoqNorms, cDprEntries: d4.cDprEntries, cMbEntries: d4.cMbEntries,
    cWorkOrders: d5.cWorkOrders, cWorkOrderRates: d5.cWorkOrderRates, cLabourAtt: d5.cLabourAtt,
    cLabourWages: d5.cLabourWages, cRaBills: d5.cRaBills, cAdvances: d5.cAdvances, cRetentions: d5.cRetentions,
    cEquipment: d6.cEquipment, cEquipLogs: d6.cEquipLogs, cEquipCosts: d6.cEquipCosts,
    bUnits: d7.bUnits, bBookings: d7.bBookings, bCollections: d7.bCollections
  };

  const fullPack = T.buildConstructionReportsPack(d1.cProjects, payload, { canFin: true, builderOn: true, todayIso: '2026-12-05' });
  assert.strictEqual(fullPack.budgetVsActual.length, 2);
  assert.strictEqual(fullPack.boqVsExecuted.length, 6);
  assert.ok(fullPack.materialWastage.length >= 3);
  assert.strictEqual(fullPack.progressAndDelays.length, 2);
  assert.strictEqual(fullPack.contractorOutstanding.length, 2);
  assert.strictEqual(fullPack.clientRaSummary.length, 2);
  assert.strictEqual(fullPack.labourEquipment.length, 2);
  assert.strictEqual(fullPack.profitCashFlow.length, 2);
  assert.ok(fullPack.siteStock.length >= 3 && 'stockValue' in fullPack.siteStock[0]);
  assert.strictEqual(fullPack.builderSummary.length, 1);
  assert.strictEqual(fullPack.builderSummary[0].totalUnits, 6);

  // Restricted site role receives empty financial reports and masked stock valuation
  const restrictedPack = T.buildConstructionReportsPack(d1.cProjects, payload, { canFin: false, builderOn: true, todayIso: '2026-12-05' });
  assert.strictEqual(restrictedPack.budgetVsActual.length, 0);
  assert.strictEqual(restrictedPack.contractorOutstanding.length, 0);
  assert.strictEqual(restrictedPack.profitCashFlow.length, 0);
  assert.strictEqual('stockValue' in restrictedPack.siteStock[0], false);
});

t('Build 7 UI, Backup Coverage (63 collections), Legacy Backup Restore, Firestore Rules & Indexes are wired', () => {
  assert.ok(html.includes('function bBuilderView()'));
  assert.ok(html.includes('function cReportsView()'));
  assert.ok(html.includes('window.saveBuilderBooking='));
  ['b_towers', 'b_units', 'b_enquiries', 'b_bookings', 'b_collections'].forEach(c => {
    assert.ok(rules.includes(`match /orgs/{oid}/${c}/`), 'Missing rule for ' + c);
    assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Missing backup for ' + c);
  });
  assert.strictEqual(bLib.BACKUP_ALL_COLLECTIONS.length, 63);
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 24);

  // Verify backward-compatible restoration of legacy pre-construction "stockbill-backup" archive
  const legacyFull = { format: 'stockbill-backup', version: 1, kind: 'full', orgId: 'ORG_LEGACY', createdAt: 1000, docCount: 1, deleted: [], docs: { 'items/I1': { code: 'I1' } } };
  assert.strictEqual(bLib.bkVerifyBackup(legacyFull).ok, true);
  assert.deepEqual(bLib.bkRestore(legacyFull, []), { 'items/I1': { code: 'I1' } });
});

t('Build 7.1 Help & Guide covers all 37 topics (Core + Construction + Builder + Owner Setup) and resolves Construction Q&A cleanly', () => {
  const faq = fs.readFileSync('USER-FAQ-GUIDE.md', 'utf8');
  assert.ok(T.HELP_DOCS.length >= 37, 'expected >=37 help topics, got ' + T.HELP_DOCS.length);
  T.HELP_DOCS.forEach(h => {
    assert.ok(h.plainAnswer && h.plainAnswer.length > 20, 'missing plainAnswer on ' + h.id);
    assert.ok(Array.isArray(h.questions) && h.questions.length >= 1, 'missing questions on ' + h.id);
    assert.ok(Array.isArray(h.steps) && h.steps.length >= 2, 'missing steps on ' + h.id);
  });
  assert.strictEqual(T.answerHelpQuestion('How do I register as Platform Owner on a fresh BuildFlow-ERP install?').topic.id, 'bf_owner_org_setup');
  assert.strictEqual(T.answerHelpQuestion('How do I create a Client RA Bill or Contractor RA Bill from Measurement Book?').topic.id, 'bf_ra_billing');
  assert.strictEqual(T.answerHelpQuestion('How do I reconcile actual material wastage against BOQ theoretical consumption?').topic.id, 'bf_site_materials');
  assert.strictEqual(T.answerHelpQuestion('How do I book a unit and track milestone customer collections without double-booking?').topic.id, 'bf_builder_units');
  assert.strictEqual(T.answerHelpQuestion('How do I raise and approve a Variation Order or Extra Item?').topic.id, 'bf_boq_vo_tenders');
  assert.ok(faq.includes('Registering as Platform Owner') && faq.includes('Variation Order (VO)') && faq.includes('RA Bill (Running-Account Bill)'));
});

console.log(`\n${pass} Build 7.1 Builder submodule, 10 consolidated reports, Help & Guide & backup compatibility tests passed`);
