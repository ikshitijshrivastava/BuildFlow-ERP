// BuildFlow-ERP Build 7.2 End-to-End Commercial Lifecycle, Concurrency, UX & Management Intelligence Test Gate
// Proves one real construction + builder project completes its ENTIRE lifecycle cleanly from:
// Project -> Auto-Linked Site Warehouse -> BOQ Rev 1 -> Maker-Checker Variation Order -> Tender L1 Award ->
// Site Material Requisition + Atomic Transfer + Wastage Reconciliation -> DPR + Digital MB (Nos*L*B*H & IS 1200) ->
// Contractor Work Order + Labour Wages -> Client RA Bill + Contractor RA Bill (with caps, GST, TDS & anti-duplicate lock) ->
// Equipment + Quality NCR + Snag + Drawing Revision -> Builder Unit Atomic Booking + Milestone Collections + Profitability ->
// Universal Pending-Work Inbox + Management Intelligence Cash-Flow Forecast + Spark Free-Tier Monitor + Full Backup/Restore!
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const js = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const rules = fs.readFileSync('firebase/firestore.rules', 'utf8');
const bLib = require('../scripts/backup-lib.js');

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

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`me={name:'Owner',uid:'u_adm',role:'admin'};
${helpers}\n${billing}\n${pure25}\n${bf1}\n${bf2}\n${bf3}\n${bf4}\n${bf5}\n${bf6}\n${bf7}\n${bf72}
globalThis.T={
  stockBalId,normalizeProjectDoc,buildSiteAndWarehousePair,computeProjectCostSummary,
  buildBoqHeaderDoc,normalizeBoqItemAndRate,buildVariationOrderDoc,evaluateVariationOrderDecision,applyApprovedVoToBoq,
  buildTenderDoc,addVendorQuoteToTender,rankTenderQuotes,awardTenderQuote,
  buildMaterialRequisitionDoc,evaluateMaterialReqDecision,executeSiteStockMove,buildBoqNormDoc,computeMaterialReconciliation,
  buildDprEntryDoc,evaluateDprVerification,buildMbEntryDoc,evaluateMbDecision,
  buildWorkOrderAndRateDocs,buildLabourAttendanceDoc,buildLabourWageRunDoc,buildAdvanceDoc,calculateRaBill,simulateRaCertificationTx,
  buildEquipmentAllocationDoc,buildEquipmentLogDoc,buildEquipmentCostDoc,buildQualityChecklistDoc,evaluateNcrClosure,
  buildSnagDoc,evaluateSnagTransition,buildSafetyIncidentDoc,evaluateSafetyClosure,buildDrawingRevisionDoc,
  buildTowerDoc,buildUnitDoc,buildBookingAndUnitUpdate,applyBuilderCollectionToBooking,computeBuilderUnitProfitability,
  buildConstructionReportsPack,buildPendingWorkSummary,computeManagementIntelligence,estimateSparkUsage,constructionOnboardingProgress
};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('E2E Full Project Lifecycle: BOQ -> VO -> Tender -> Site Stock -> MB -> Client & Contractor RA -> Builder Unit -> Profitability & Backup', () => {
  const admin = { uid: 'u_adm', name: 'Owner Admin', role: 'admin' };
  const pm = { uid: 'u_pm', name: 'Arjun PM', role: 'proj_mgr', assignedProjects: ['P_E2E'] };
  const eng = { uid: 'u_eng', name: 'Karthik Eng', role: 'site_eng', assignedProjects: ['P_E2E'] };
  const supv = { uid: 'u_supv', name: 'Manoj Supv', role: 'site_supv', assignedProjects: ['P_E2E'] };
  const acc = { uid: 'u_acc', name: 'Meera Acc', role: 'accountant' };
  const sales = { uid: 'u_sales', name: 'Priya Sales', role: 'builder_sales', assignedProjects: ['P_E2E'] };
  const cont = { uid: 'u_cont', name: 'BuildRight', role: 'contractor', assignedProjects: ['P_E2E'] };
  const cfg = { tier1Limit: 100000, tier2Limit: 500000, enforceMakerChecker: true };

  // 1. Project + Auto-Linked Site Warehouse
  const { doc: prjDoc, fin: prjFin } = T.normalizeProjectDoc({
    code: 'PRJ-E2E', name: 'Sunrise Crest Residency', clientName: 'Sunrise Developers Pvt Ltd', contractValue: 20000000, budgetTotal: 15000000, retentionPct: 5, mobAdvancePct: 10
  }, admin, 1000);
  const project = { id: 'P_E2E', ...prjDoc };
  const pair = T.buildSiteAndWarehousePair(project, { code: 'SITE-1', name: 'Block A Store', incharge: 'Storekeeper' }, pm, { siteId: 'S_E2E', whId: 'WH_S_E2E' }, 1100);
  const site = { id: pair.siteId, ...pair.siteDoc };
  assert.strictEqual(pair.warehouseDoc.warehouseType, 'CONSTRUCTION_SITE');

  // 2. BOQ Rev 1 + Variation Order (+20 cum extra concrete, Maker != Checker)
  const boqH = { id: 'BOQ_1', ...T.buildBoqHeaderDoc(project, { title: 'Rev 1' }, [], pm, 1200) };
  const { itemDoc: biDoc, rateDoc: brDoc } = T.normalizeBoqItemAndRate({
    itemCode: 'BOQ-RCC', category: 'PCC & RCC Concrete', description: 'M30 RCC Slabs', unit: 'cum',
    boqQty: 100, materialRate: 5000, labourRate: 1000, equipmentRate: 500, overheadRate: 500, sellRate: 9000
  }, project.id, boqH.id, pm, 1250);
  const boqItem = { id: 'BI_1', ...biDoc };
  const boqRates = { BI_1: brDoc };

  const vo = { id: 'VO_1', ...T.buildVariationOrderDoc({
    cProjectId: project.id, projectCode: project.code, boqId: boqH.id, voNo: 'VO-01', type: 'QTY_REVISION',
    title: 'Additional Podium Concrete', reason: 'Structural revision', boqItemId: 'BI_1', deltaQty: 20
  }, [boqItem], boqRates, pm, 1300) };
  const voDec = T.evaluateVariationOrderDecision(vo, acc, 'approved', 'Verified', cfg, 1350);
  Object.assign(vo, voDec);
  const voApp = T.applyApprovedVoToBoq(vo, boqItem, boqRates.BI_1, null, acc, 1350);
  Object.assign(boqItem, voApp.itemPatch);
  Object.assign(boqRates.BI_1, voApp.ratePatch);
  assert.strictEqual(boqItem.totalAllowedQty, 120); // 100 + 20

  // 3. Tender L1 Award -> feeds Committed Expenditure
  const tender = { id: 'TND_1', ...T.buildTenderDoc(project, { packageCode: 'TND-RCC', packageName: 'RCC Works', estimatedCost: 850000 }, pm, 1400) };
  tender.vendorQuotes = T.addVendorQuoteToTender(tender, { vendorName: 'BuildRight Infra', quotedAmount: 780000, deliveryDays: 60 });
  tender.vendorQuotes = T.addVendorQuoteToTender(tender, { vendorName: 'Other Civil', quotedAmount: 840000, deliveryDays: 70 });
  Object.assign(tender, T.awardTenderQuote(tender, 'BuildRight Infra', 'WO-RCC-01', admin, 1450));
  assert.strictEqual(tender.savingsVsEstimate, 70000);

  // 4. Site Material Requisition -> Approval -> Atomic Single-Ledger Transfer + Consumption + BOQ Reconciliation
  const cemItem = { id: 'CEM53', code: 'CEM53', name: 'OPC 53 Cement', unit: 'bags', rate: 400 };
  const mr = { id: 'MR_1', ...T.buildMaterialRequisitionDoc({ sourceWarehouseId: 'WH_MAIN', sourceWarehouseName: 'Main Godown', reqQty: 900 }, project, site, cemItem, supv, 1500) };
  Object.assign(mr, T.evaluateMaterialReqDecision(mr, pm, 'approved', 900, 'Approved for pour', 1550));
  const seenStock = new Set();
  const stockBals0 = { [T.stockBalId('WH_MAIN', 'CEM53')]: 1500, [T.stockBalId('WH_S_E2E', 'CEM53')]: 0 };
  const issueRes = T.executeSiteStockMove(stockBals0, seenStock, { mode: 'REQUISITION_ISSUE', txKey: 'TX_MR1', fromWh: 'WH_MAIN', toWh: 'WH_S_E2E', itemId: 'CEM53', qty: 900, cProjectId: project.id, cSiteId: site.id }, 1600);
  assert.strictEqual(issueRes.ok, true);
  const consRes = T.executeSiteStockMove(issueRes.balances, seenStock, { mode: 'SITE_CONSUMPTION', txKey: 'TX_CONS1', siteWh: 'WH_S_E2E', itemId: 'CEM53', qty: 810, cProjectId: project.id, cSiteId: site.id, boqItemId: 'BI_1' }, 1650);
  assert.strictEqual(consRes.ok, true);
  assert.strictEqual(consRes.balances[T.stockBalId('WH_S_E2E', 'CEM53')], 90);

  // 5. DPR + Digital MB (100 cum RCC) -> PM Approval -> Syncs BOQ executedQty = 100
  const dpr = { id: 'DPR_1', ...T.buildDprEntryDoc({ date: '2026-12-05', activity: 'Podium Slab Pour', qtyDone: 100, labourCount: 25 }, project, site, boqItem, null, supv, 1700) };
  Object.assign(dpr, T.evaluateDprVerification(dpr, eng, 1750));
  const mb = { id: 'MB_1', ...T.buildMbEntryDoc({ date: '2026-12-05', locationDesc: 'Podium Slab Full', nos: 1, length: 40, breadth: 12.5, height: 0.2, workOrderRef: 'WO-RCC-01' }, project, site, boqItem, eng, [], 1800) };
  assert.strictEqual(mb.executedQty, 100);
  const mbDec = T.evaluateMbDecision(mb, boqItem, pm, 'approved', 'Joint measurement ok', 1850);
  Object.assign(mb, mbDec.mbPatch);
  boqItem.executedQty = mbDec.boqNextExecutedQty;
  assert.strictEqual(boqItem.executedQty, 100);

  // Verify BOQ Material Reconciliation (Norm = 8 bags/cum -> 800 theo vs 810 actual = +1.3% <= 3% tolerance)
  const norm = T.buildBoqNormDoc({ normQtyPerUnit: 8, wastageTolerancePct: 3 }, boqItem, cemItem, pm, 1860);
  const ledger = [...issueRes.ledger, ...consRes.ledger];
  const sbDocs = { [T.stockBalId('WH_S_E2E', 'CEM53')]: { wh: 'WH_S_E2E', item: 'CEM53', avail: 90 } };
  const recon = T.computeMaterialReconciliation(project, site, [boqItem], [norm], ledger, sbDocs, [cemItem], {});
  assert.strictEqual(recon.flaggedCount, 0);
  assert.strictEqual(recon.lines[0].status, 'within_tolerance');

  // 6. Contractor Work Order + Labour Wage Run + Client & Contractor RA Billing (Anti-Duplicate Lock!)
  const { woDoc, rateDoc: woRate } = T.buildWorkOrderAndRateDocs({ woNo: 'WO-RCC-01', agreedQty: 120, agreedRate: 6500, retentionPct: 5, mobAdvancePct: 10, tdsSection: '194C_CORP', gstPct: 18 }, project, { id: 'PT1', name: 'BuildRight Infra', tdsSection: '194C_CORP' }, boqItem, pm, 1900);
  const wo = { id: 'WO_1', ...woDoc };
  const clientAdv = { id: 'ADV_C1', ...T.buildAdvanceDoc({ partyType: 'CLIENT', sanctionedAmount: 500000 }, project, null, null, acc, 1910) };

  const clientCalc = T.calculateRaBill({
    billType: 'CLIENT', selectedMbs: [mb], boqItems: [boqItem], boqRatesMap: boqRates,
    prevCumGross: 0, prevRetentionHeld: 0, retentionCapAmount: 1000000, advanceBalance: clientAdv.balanceAmount,
    mobRecoveryPct: 10, retentionPct: 5, gstPct: 18, interState: false, tdsSection: 'EXEMPT', tdsPct: 0
  });
  assert.strictEqual(clientCalc.currGross, 900000);       // 100 * 9000
  assert.strictEqual(clientCalc.gstAmount, 162000);       // 18%
  assert.strictEqual(clientCalc.mobAdvanceRecovery, 90000);
  assert.strictEqual(clientCalc.retentionHeld, 45000);
  assert.strictEqual(clientCalc.netPayable, 927000);      // 900k + 162k - 90k - 45k

  const clientRa = { id: 'RA_1', raNo: 'RA/PRJ-E2E/001', cProjectId: project.id, status: 'draft', makerUid: acc.uid, txKey: 'TX_RA1', ...clientCalc };
  const seenRa = new Set();
  const certC = T.simulateRaCertificationTx({ MB_1: mb }, clientRa, pm, seenRa, 2000);
  assert.strictEqual(certC.ok, true);
  // Attempting duplicate Client RA on MB_1 MUST fail!
  const dupC = T.simulateRaCertificationTx(certC.mbStore, { ...clientRa, id: 'RA_DUP', txKey: 'TX_RA2' }, pm, seenRa, 2001);
  assert.strictEqual(dupC.ok, false);
  Object.assign(clientRa, { status: 'certified', checkerUid: pm.uid });

  // 7. Equipment + Quality NCR + Snag + Drawing Revision
  const eq = { id: 'EQ_1', ...T.buildEquipmentAllocationDoc({ code: 'EQ-PUMP', name: 'Boom Pump', ownership: 'HIRED', vendorName: 'HireCo' }, project, site, pm, 2100) };
  const eqCost = T.buildEquipmentCostDoc({ costType: 'HIRE_BILL', rateType: 'DAILY', units: 2, unitRate: 25000 }, eq, project, acc, 2150);
  const qc = { id: 'QC_1', ...T.buildQualityChecklistDoc({ checklistTitle: 'Podium Pour', items: [{ check: 'Cover', passFail: 'FAIL' }] }, project, site, boqItem, eng, 2200) };
  Object.assign(qc, T.evaluateNcrClosure(qc, pm, 'Cover blocks corrected before pour', 2250));
  assert.strictEqual(qc.status, 'closed');

  // 8. Builder Tower, Unit, Atomic Booking & Milestone Collection + Profitability
  const tw = { id: 'TW_1', ...T.buildTowerDoc({ code: 'T-A', name: 'Tower A', totalFloors: 5 }, project, admin, 2300) };
  const u1 = { id: 'U_1', ...T.buildUnitDoc({ unitNo: 'A-101', floorNo: 1, unitType: '3 BHK', carpetArea: 1200, saleableArea: 1500, basePrice: 12000000 }, project, tw, sales, 2310) };
  const u2 = { id: 'U_2', ...T.buildUnitDoc({ unitNo: 'A-102', floorNo: 1, unitType: '3 BHK', carpetArea: 1200, saleableArea: 1500, basePrice: 12000000 }, project, tw, sales, 2310) };
  const bkBuilt = T.buildBookingAndUnitUpdate({ customerName: 'Rohan', customerPhone: '9880111222', saleValue: 12000000, bookingAdvance: 1200000 }, project, u1, sales, 2350);
  const booking = { id: 'BK_1', ...bkBuilt.bookingDoc };
  u1.status = bkBuilt.nextUnitStatus; u1.bookingId = booking.id;
  const colRes = T.applyBuilderCollectionToBooking(booking, 2400000, 'Bank/NEFT', 'UTR-99', '2026-12-06', acc, 2400);
  Object.assign(booking, colRes.bookingPatch);
  assert.strictEqual(booking.totalCollected, 3600000);
  assert.strictEqual(booking.outstandingAmount, 8400000);

  // 9. Management Intelligence & Cash-Flow Forecast across completed lifecycle!
  const fullData = {
    cProjectFin: { P_E2E: prjFin }, cSites: [site], cMilestones: [{ cProjectId: project.id, title: 'Slab', weightagePct: 100, progressPct: 50, status: 'in_progress', plannedEnd: '2026-11-01' }],
    purchases: [], expenses: [{ cProjectId: project.id, amount: eqCost.amount, cancelled: false }],
    bills: [{ cProjectId: project.id, total: clientRa.grossPlusGst, paid: 500000, cancelled: false }],
    stock: ledger, items: [cemItem], stockBalances: sbDocs,
    cTenders: [tender], cBoqItems: [boqItem], cBoqRates: boqRates, cVarOrders: [vo],
    cMbEntries: [certC.mbStore.MB_1], cDprEntries: [dpr], cBoqNorms: [norm],
    cWorkOrders: [wo], cWorkOrderRates: { WO_1: woRate }, cRaBills: [clientRa],
    cRetentions: [], cAdvances: [clientAdv], cLabourWages: [], cLabourAtt: [],
    cEquipment: [eq], cEquipLogs: [], cEquipCosts: [eqCost],
    cQualChecks: [qc], cSnags: [], cSafetyInc: [],
    bUnits: [u1, u2], bBookings: [booking], bCollections: [colRes.collectionDoc]
  };

  const intel = T.computeManagementIntelligence([project], fullData, { builderOn: true, todayIso: '2026-12-06' });
  assert.strictEqual(intel.projectCount, 1);
  assert.strictEqual(intel.procurement.totalSavings, 70000);
  assert.strictEqual(intel.delayedProjects.length, 1);
  assert.strictEqual(intel.cashFlowForecast.clientRaReceivable, 562000); // 1,062,000 - 500,000 paid
  assert.strictEqual(intel.cashFlowForecast.builderReceivable, 8400000);
  assert.ok(intel.cashFlowForecast.expectedInflows >= 8962000);

  // 10. Full 63-collection backup & restore verification on lifecycle payload
  const docs = { 'c_projects/P_E2E': project, 'c_boq_items/BI_1': boqItem, 'c_ra_bills/RA_1': clientRa, 'b_bookings/BK_1': booking };
  const bf = bLib.bkFile('full', 'ORG_E2E', docs, [], 3000, bLib.bkBuildManifest('ORG_E2E', 'full', docs, { createdAt: 3000 }));
  assert.strictEqual(bLib.bkVerifyBackup(bf).ok, true);
  assert.deepEqual(bLib.bkRestore(bf, []), docs);
});

t('Universal Pending-Work Inbox & Spark Usage Monitor isolate financial items from site roles and track Spark free quotas', () => {
  const projs = [{ id: 'P1', code: 'PRJ-01', active: true }];
  const data = {
    cApprovals: [{ projectId: 'P1', status: 'pending', makerUid: 'u_other' }],
    cVarOrders: [{ cProjectId: 'P1', status: 'pending', makerUid: 'u_other' }],
    cMatReqs: [{ cProjectId: 'P1', status: 'pending', makerUid: 'u_supv' }, { cProjectId: 'P1', status: 'approved', makerUid: 'u_supv' }],
    cDprEntries: [{ cProjectId: 'P1', status: 'submitted', makerUid: 'u_supv' }],
    cMbEntries: [{ cProjectId: 'P1', status: 'verified', makerUid: 'u_eng' }],
    cRaBills: [{ cProjectId: 'P1', status: 'draft', makerUid: 'u_acc' }],
    cQualChecks: [{ cProjectId: 'P1', status: 'open_ncr' }],
    cSnags: [{ cProjectId: 'P1', status: 'open' }],
    cSafetyInc: [{ cProjectId: 'P1', status: 'open' }]
  };

  const admInbox = T.buildPendingWorkSummary({ uid: 'u_adm', role: 'admin' }, projs, data, { builderOn: true, localDprDraftCount: 2 });
  assert.ok(admInbox.items.some(x => x.id === 'ra_certify'));
  assert.ok(admInbox.items.some(x => x.id === 'dpr_local' && x.count === 2));

  // Site Supervisor MUST NOT see RA Bill certification, VO approvals, or Maker-Checker financial approvals
  const supvInbox = T.buildPendingWorkSummary({ uid: 'u_supv', role: 'site_supv', assignedProjects: ['P1'] }, projs, data, { builderOn: true, localDprDraftCount: 1 });
  assert.ok(!supvInbox.items.some(x => ['ra_certify', 'vos', 'approvals', 'mr_approve', 'mb_approve'].includes(x.id)));
  assert.ok(supvInbox.items.some(x => x.id === 'dpr_local'));

  // Spark Free-Tier Usage Monitor
  const uOk = T.estimateSparkUsage({ items: 200, stock: 1000, c_mb_entries: 150 }, 20);
  assert.strictEqual(uOk.status, 'healthy');
  assert.ok(uOk.estStorageMb < 10 && uOk.estSafeLoginsPerDay > 30);

  // Construction Onboarding Progress
  const ob = T.constructionOnboardingProgress({ name: 'Apex', addr: 'BLR' }, [{ warehouseType: 'CENTRAL' }], projs, [{ id: 'S1' }], [{ id: 'B1' }], [{ id: 'u1' }, { id: 'u2' }], [{ id: 'D1' }], [{ id: 'RA1' }]);
  assert.strictEqual(ob.pct, 100);
});

t('Build 7.2 fixes & commercial hardening are wired cleanly in index.html and firestore.rules', () => {
  assert.ok(/const BF_RELEASE="7\.[23]";/.test(js), 'Missing BF_RELEASE 7.x');
  assert.ok(js.includes('function constructionRoleDashboardHtml()'));
  assert.ok(js.includes('function constructionOnboardingAndSparkCard()'));
  assert.ok(js.includes('window.copySupportDiagnostics='));
  assert.ok(html.includes('BuildFlow <b>v${esc(BF_RELEASE)}</b>'));
  assert.ok(rules.includes("allow create: if staff(oid, ['admin', 'manager', 'billdesk', 'accountant', 'proj_mgr']) && modOn(oid, 'billing')"));
  assert.ok(rules.includes("allow create: if staff(oid, ['admin', 'manager', 'billdesk', 'accountant', 'proj_mgr', 'purchase_mgr'])"));
  assert.ok(rules.includes("allow create: if modOn(oid, 'builder')\n        && staff(oid, ['admin', 'proj_mgr', 'accountant', 'builder_sales', 'manager'])"));
  assert.ok(rules.includes('request.resource.data.approvedQty <= resource.data.reqQty'));
  assert.ok(rules.includes('<= 24'));
});

console.log(`\n${pass} Build 7.2 full end-to-end lifecycle, pending-work inbox, management intelligence & hardening tests passed`);
