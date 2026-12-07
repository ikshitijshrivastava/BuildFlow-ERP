// Real Firebase Emulator Security Rules Tests across all 6 roles + unauthenticated + cross-org isolation
import fs from 'fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';

const testEnv = await initializeTestEnvironment({
  projectId: process.env.GCLOUD_PROJECT || 'buildflow-test',
  firestore: { rules: fs.readFileSync('firebase/firestore.rules', 'utf8') },
});

// Seed two isolated organisations (orgA, orgB) and all 6 roles
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const mods = { warehouse: true, inventory: true, sales: true, billing: true, purchase: true, reports: true, construction: true, builder: true };
  const modsNoCon = { warehouse: true, inventory: true, sales: true, billing: true, purchase: true, reports: true, construction: false };
  await db.doc('platform/owner_uid').set({ createdAt: 1 });
  await db.doc('orgs/orgA').set({ name: 'Org A', active: true, validUntil: 0, modules: mods });
  await db.doc('orgs/orgB').set({ name: 'Org B', active: true, validUntil: 0, modules: mods });
  await db.doc('orgs/orgNoCon').set({ name: 'Org NoCon', active: true, validUntil: 0, modules: modsNoCon });
  await db.doc('userOrg/u_nocon').set({ orgId: 'orgNoCon' });
  await db.doc('orgs/orgNoCon/users/u_nocon').set({ name: 'NoCon Admin', role: 'admin', active: true });
  for (const [uid, role, assignedProjects] of [
    ['u_pm', 'proj_mgr', ['P1']],
    ['u_eng', 'site_eng', ['P1']],
    ['u_supv', 'site_supv', ['P1']],
    ['u_acc', 'accountant', []],
    ['u_cont', 'contractor', ['P1']],
    ['u_store', 'storekeeper', ['P1']],
    ['u_sales', 'builder_sales', ['P1']],
  ]) {
    await db.doc(`userOrg/${uid}`).set({ orgId: 'orgA' });
    await db.doc(`orgs/orgA/users/${uid}`).set({ name: role, role, active: true, assignedProjects });
  }
  await db.doc('orgs/orgA/c_projects/P1').set({ code: 'PRJ-01', name: 'Tower A', active: true });
  await db.doc('orgs/orgA/c_projects/P2').set({ code: 'PRJ-02', name: 'Tower B', active: true });
  await db.doc('orgs/orgA/c_project_financials/P1').set({ projectId: 'P1', contractValue: 50000000, budgetTotal: 40000000 });
  await db.doc('orgs/orgB/c_projects/PB1').set({ code: 'PRJ-B1', name: 'Org B Project', active: true });
  await db.doc('orgs/orgA/c_boq_headers/BOQ1').set({ cProjectId: 'P1', revNo: 1, title: 'Rev 1', status: 'approved' });
  await db.doc('orgs/orgA/c_boq_items/BI1').set({ cProjectId: 'P1', boqId: 'BOQ1', itemCode: 'BOQ-01', boqQty: 100, totalAllowedQty: 100 });
  await db.doc('orgs/orgA/c_boq_items/BI2').set({ cProjectId: 'P2', boqId: 'BOQ2', itemCode: 'BOQ-01', boqQty: 50, totalAllowedQty: 50 });
  await db.doc('orgs/orgA/c_boq_rates/BI1').set({ cProjectId: 'P1', boqId: 'BOQ1', costRate: 5000, sellRate: 6200 });
  await db.doc('orgs/orgA/c_tenders/T1').set({ cProjectId: 'P1', packageCode: 'TND-1', estimatedCost: 1000000, status: 'open' });
  await db.doc('orgs/orgA/c_variation_orders/VO1').set({
    cProjectId: 'P1', boqId: 'BOQ1', voNo: 'VO-1', type: 'QTY_REVISION', title: 'Extra Concrete',
    status: 'pending', makerUid: 'u_pm', checkerUid: null
  });
  await db.doc('orgs/orgA/c_approvals/app1').set({
    projectId: 'P1', title: 'Waterproofing VO', amount: 250000, status: 'pending',
    makerUid: 'u_pm', checkerUid: null
  });
  for (const [uid, role] of [['u_admin', 'admin'], ['u_mgr', 'manager'], ['u_keep', 'keeper'], ['u_bill', 'billdesk'], ['u_ca', 'ca']]) {
    await db.doc(`userOrg/${uid}`).set({ orgId: 'orgA' });
    await db.doc(`orgs/orgA/users/${uid}`).set({ name: role, role, active: true });
  }
  await db.doc('userOrg/u_orgB').set({ orgId: 'orgB' });
  await db.doc('orgs/orgB/users/u_orgB').set({ name: 'Org B Admin', role: 'admin', active: true });
  await db.doc('orgs/orgA/expenses/exp1').set({ amount: 5000, category: 'Rent', cancelled: false });
  await db.doc('orgs/orgA/notes/cn1').set({ no: 'CN-1', total: 118, irn: '' });
  await db.doc('orgs/orgB/bills/b_secret').set({ no: 'INV-B1', total: 99999 });
});

let pass = 0;
const t = async (name, fn) => { await fn(); pass++; console.log('ok  ' + name); };

const unauth = testEnv.unauthenticatedContext().firestore();
const admin = testEnv.authenticatedContext('u_admin').firestore();
const manager = testEnv.authenticatedContext('u_mgr').firestore();
const keeper = testEnv.authenticatedContext('u_keep').firestore();
const billdesk = testEnv.authenticatedContext('u_bill').firestore();
const ca = testEnv.authenticatedContext('u_ca').firestore();
const owner = testEnv.authenticatedContext('owner_uid').firestore();

try {
  await t('unauthenticated users cannot read org data or public_leads, but can submit valid public_leads', async () => {
    await assertFails(unauth.doc('orgs/orgA/bills/b1').get());
    await assertFails(unauth.doc('public_leads/l1').get());
    await assertSucceeds(unauth.doc('public_leads/l1').set({
      businessName: 'SunSpark Traders', contactName: 'Ravi', phone: '9876543210', email: 'r@s.in',
      planId: 'professional', planName: 'BuildFlow-ERP Professional', status: 'new', at: Date.now(),
    }));
    await assertFails(unauth.doc('public_leads/l_bad').set({ businessName: 'X', contactName: 'Y', status: 'approved', at: Date.now() }));
  });

  await t('cross-organisation isolation: orgA admin cannot read or write orgB records', async () => {
    await assertFails(admin.doc('orgs/orgB/bills/b_secret').get());
    await assertFails(admin.doc('orgs/orgB/expenses/e_hack').set({ amount: 100 }));
  });

  await t('CA has read-only access and cannot create expenses, bills, or items', async () => {
    await assertSucceeds(ca.doc('orgs/orgA/expenses/exp1').get());
    await assertFails(ca.doc('orgs/orgA/expenses/e_ca').set({ amount: 500, category: 'Rent' }));
    await assertFails(ca.doc('orgs/orgA/items/i_ca').set({ code: 'X' }));
  });

  await t('Keeper can write stock but cannot create bills or expenses', async () => {
    await assertSucceeds(keeper.doc('orgs/orgA/stock/s1').set({ wh: 'w1', item: 'i1', type: 'in', qty: 5, exception: null }));
    await assertFails(keeper.doc('orgs/orgA/expenses/e_k').set({ amount: 500, category: 'Rent' }));
  });

  await t('Expenses are immutable after creation (only soft-cancel by admin/manager allowed; hard delete denied)', async () => {
    await assertSucceeds(billdesk.doc('orgs/orgA/expenses/exp2').set({ amount: 1200, category: 'Freight & Transport', cancelled: false }));
    await assertFails(admin.doc('orgs/orgA/expenses/exp1').update({ amount: 1 }));
    await assertFails(billdesk.doc('orgs/orgA/expenses/exp1').update({ cancelled: true, cancelReason: 'x', cancelledAt: 1, cancelledBy: 'b' }));
    await assertSucceeds(manager.doc('orgs/orgA/expenses/exp1').update({ cancelled: true, cancelReason: 'dup', cancelledAt: 1, cancelledBy: 'mgr' }));
    await assertFails(admin.doc('orgs/orgA/expenses/exp1').delete());
  });

  await t('Billdesk can only update IRN fields on notes (cannot alter totals)', async () => {
    await assertSucceeds(billdesk.doc('orgs/orgA/notes/cn1').update({ irn: 'abc123', ackNo: '111', ackDate: '2026-12-05' }));
    await assertFails(billdesk.doc('orgs/orgA/notes/cn1').update({ total: 1 }));
  });

  await t('Platform Owner can read public_leads and manage org subscriptions; org admin cannot forge own subscription', async () => {
    await assertSucceeds(owner.doc('public_leads/l1').get());
    await assertFails(admin.doc('orgs/orgA/subscription/current').set({ status: 'active', planId: 'enterprise' }));
    await assertSucceeds(owner.doc('orgs/orgA/subscription/current').set({ status: 'active', planId: 'enterprise' }));
  });

  const pm = testEnv.authenticatedContext('u_pm').firestore();
  const eng = testEnv.authenticatedContext('u_eng').firestore();
  const supv = testEnv.authenticatedContext('u_supv').firestore();
  const acc = testEnv.authenticatedContext('u_acc').firestore();
  const cont = testEnv.authenticatedContext('u_cont').firestore();
  const store = testEnv.authenticatedContext('u_store').firestore();
  const sales = testEnv.authenticatedContext('u_sales').firestore();
  const nocon = testEnv.authenticatedContext('u_nocon').firestore();

  await t('Build 1: construction module flag blocks construction collections when disabled', async () => {
    await assertFails(nocon.doc('orgs/orgNoCon/c_projects/PX').set({ code: 'PX', name: 'Blocked' }));
    await assertFails(nocon.doc('orgs/orgNoCon/c_projects/PX').get());
  });

  await t('Build 1: project-scoped RBAC & cross-org isolation on c_projects', async () => {
    await assertSucceeds(eng.doc('orgs/orgA/c_projects/P1').get());
    await assertFails(eng.doc('orgs/orgA/c_projects/P2').get());
    await assertFails(cont.doc('orgs/orgA/c_projects/P2').get());
    await assertSucceeds(acc.doc('orgs/orgA/c_projects/P2').get());
    await assertFails(admin.doc('orgs/orgB/c_projects/PB1').get());
  });

  await t('Build 1: sensitive c_project_financials hidden from site_eng, site_supv & contractor; readable by PM/Accountant/Admin', async () => {
    await assertSucceeds(pm.doc('orgs/orgA/c_project_financials/P1').get());
    await assertSucceeds(acc.doc('orgs/orgA/c_project_financials/P1').get());
    await assertFails(eng.doc('orgs/orgA/c_project_financials/P1').get());
    await assertFails(supv.doc('orgs/orgA/c_project_financials/P1').get());
    await assertFails(cont.doc('orgs/orgA/c_project_financials/P1').get());
  });

  await t('Build 1: maker-checker blocks self-approval on c_approvals and locks finalized approvals', async () => {
    await assertFails(pm.doc('orgs/orgA/c_approvals/app1').update({
      status: 'approved', checkerUid: 'u_pm', checkerName: 'PM', checkerRole: 'proj_mgr', decisionReason: 'self', decidedAt: 2
    }));
    await assertSucceeds(acc.doc('orgs/orgA/c_approvals/app1').update({
      status: 'approved', checkerUid: 'u_acc', checkerName: 'Acc', checkerRole: 'accountant', decisionReason: 'verified', decidedAt: 2
    }));
    await assertFails(admin.doc('orgs/orgA/c_approvals/app1').update({
      status: 'rejected', checkerUid: 'u_admin', checkerName: 'Admin', checkerRole: 'admin', decisionReason: 'tamper', decidedAt: 3
    }));
    await assertFails(admin.doc('orgs/orgA/c_approvals/app1').delete());
  });

  await t('Build 2: site_eng/site_supv/contractor can read assigned c_boq_items, CANNOT read unassigned projects, and are DENIED c_boq_rates & c_tenders', async () => {
    await assertSucceeds(eng.doc('orgs/orgA/c_boq_items/BI1').get());
    await assertSucceeds(supv.doc('orgs/orgA/c_boq_items/BI1').get());
    await assertSucceeds(cont.doc('orgs/orgA/c_boq_items/BI1').get());
    await assertFails(eng.doc('orgs/orgA/c_boq_items/BI2').get());

    // Direct queries to sensitive rate & tender documents MUST fail for restricted roles
    await assertFails(eng.doc('orgs/orgA/c_boq_rates/BI1').get());
    await assertFails(supv.doc('orgs/orgA/c_boq_rates/BI1').get());
    await assertFails(cont.doc('orgs/orgA/c_boq_rates/BI1').get());
    await assertFails(eng.doc('orgs/orgA/c_tenders/T1').get());
    await assertFails(supv.doc('orgs/orgA/c_tenders/T1').get());
    await assertFails(cont.doc('orgs/orgA/c_tenders/T1').get());

    // Authorized financial roles succeed
    await assertSucceeds(pm.doc('orgs/orgA/c_boq_rates/BI1').get());
    await assertSucceeds(acc.doc('orgs/orgA/c_boq_rates/BI1').get());
    await assertSucceeds(pm.doc('orgs/orgA/c_tenders/T1').get());
    await assertSucceeds(acc.doc('orgs/orgA/c_tenders/T1').get());
  });

  await t('Build 2: c_variation_orders enforces maker != checker and locks after approval', async () => {
    await assertFails(pm.doc('orgs/orgA/c_variation_orders/VO1').update({
      status: 'approved', checkerUid: 'u_pm', checkerName: 'PM', checkerRole: 'proj_mgr', decisionReason: 'self', decidedAt: 2
    }));
    await assertSucceeds(acc.doc('orgs/orgA/c_variation_orders/VO1').update({
      status: 'approved', checkerUid: 'u_acc', checkerName: 'Acc', checkerRole: 'accountant', decisionReason: 'verified', decidedAt: 2
    }));
    await assertFails(admin.doc('orgs/orgA/c_variation_orders/VO1').update({
      status: 'rejected', checkerUid: 'u_admin', checkerName: 'Admin', checkerRole: 'admin', decisionReason: 'tamper', decidedAt: 3
    }));
    await assertFails(admin.doc('orgs/orgA/c_variation_orders/VO1').delete());
  });

  await t('Build 3: c_material_requisitions enforces site creation, maker != checker approval, atomic issue transition & post-issue immutability', async () => {
    // Supervisor creates requisition on assigned project P1
    await assertSucceeds(supv.doc('orgs/orgA/c_material_requisitions/MR1').set({
      cProjectId: 'P1', cSiteId: 'S1', siteWarehouseId: 'WH1', sourceWarehouseId: 'W0',
      itemId: 'CEM53', reqQty: 100, approvedQty: 0, issuedQty: 0, status: 'pending',
      makerUid: 'u_supv', checkerUid: null, issueTxKey: null
    }));
    // Supervisor cannot create requisition on unassigned project P2
    await assertFails(supv.doc('orgs/orgA/c_material_requisitions/MR_BAD').set({
      cProjectId: 'P2', cSiteId: 'S2', siteWarehouseId: 'WH2', sourceWarehouseId: 'W0',
      itemId: 'CEM53', reqQty: 10, status: 'pending', makerUid: 'u_supv', checkerUid: null, issueTxKey: null
    }));
    // Supervisor cannot approve own requisition; PM approves it
    await assertFails(supv.doc('orgs/orgA/c_material_requisitions/MR1').update({
      status: 'approved', approvedQty: 100, checkerUid: 'u_supv', checkerName: 'Supv', checkerRole: 'site_supv', decisionReason: 'self', decidedAt: 2, updatedAt: 2
    }));
    await assertSucceeds(pm.doc('orgs/orgA/c_material_requisitions/MR1').update({
      status: 'approved', approvedQty: 80, checkerUid: 'u_pm', checkerName: 'PM', checkerRole: 'proj_mgr', decisionReason: 'ok', decidedAt: 2, updatedAt: 2
    }));
    // Storekeeper executes atomic issue transition (approved -> issued)
    await assertSucceeds(store.doc('orgs/orgA/c_material_requisitions/MR1').update({
      status: 'issued', issuedQty: 80, issuedBy: 'Store', issuedUid: 'u_store', issuedAt: 3, issueTxKey: 'MR_ISSUE_MR1', updatedAt: 3
    }));
    // Issued requisition is now immutable (blocks double issuance or tampering) and cannot be deleted
    await assertFails(store.doc('orgs/orgA/c_material_requisitions/MR1').update({
      status: 'issued', issuedQty: 160, issuedBy: 'Store', issuedUid: 'u_store', issuedAt: 4, issueTxKey: 'MR_ISSUE_MR1_DUP', updatedAt: 4
    }));
    await assertFails(admin.doc('orgs/orgA/c_material_requisitions/MR1').delete());
  });

  await t('Build 3: c_material_reconciliations snapshots are append-only (immutable) and project-scoped', async () => {
    await assertSucceeds(store.doc('orgs/orgA/c_material_reconciliations/REC1').set({
      cProjectId: 'P1', cSiteId: 'S1', flaggedCount: 1, createdUid: 'u_store', createdAt: 10
    }));
    await assertFails(admin.doc('orgs/orgA/c_material_reconciliations/REC1').update({ flaggedCount: 0 }));
    await assertFails(admin.doc('orgs/orgA/c_material_reconciliations/REC1').delete());
    await assertFails(store.doc('orgs/orgA/c_material_reconciliations/REC_P2').set({
      cProjectId: 'P2', cSiteId: 'S2', flaggedCount: 0, createdUid: 'u_store', createdAt: 10
    }));
  });

  await t('Build 4: c_dpr_entries enforces supervisor create, maker != checker verification & immutability', async () => {
    await assertSucceeds(supv.doc('orgs/orgA/c_dpr_entries/DPR1').set({
      cProjectId: 'P1', cSiteId: 'S1', date: '2026-12-05', activity: 'Slab pour', qtyDone: 30,
      status: 'submitted', makerUid: 'u_supv', verifiedUid: null, photoThumb: ''
    }));
    // Self-verification blocked; Site Engineer verification succeeds
    await assertFails(supv.doc('orgs/orgA/c_dpr_entries/DPR1').update({
      status: 'verified', verifiedBy: 'Supv', verifiedUid: 'u_supv', verifiedAt: 2, updatedAt: 2
    }));
    await assertSucceeds(eng.doc('orgs/orgA/c_dpr_entries/DPR1').update({
      status: 'verified', verifiedBy: 'Eng', verifiedUid: 'u_eng', verifiedAt: 2, updatedAt: 2
    }));
    // Verified DPR cannot be altered or deleted
    await assertFails(admin.doc('orgs/orgA/c_dpr_entries/DPR1').update({ qtyDone: 999 }));
    await assertFails(admin.doc('orgs/orgA/c_dpr_entries/DPR1').delete());
  });

  await t('Build 4: c_mb_entries enforces maker != checker approval, quantity immutability & locked billing immutability', async () => {
    // Site Supervisor cannot create MB (only site_eng/proj_mgr/admin)
    await assertFails(supv.doc('orgs/orgA/c_mb_entries/MB_BAD').set({
      cProjectId: 'P1', cSiteId: 'S1', boqItemId: 'BI1', executedQty: 10, status: 'submitted',
      makerUid: 'u_supv', boqSynced: false, clientRaBillId: null, contractorRaBillId: null, photoThumb: ''
    }));
    // Site Engineer creates submitted MB on assigned project P1
    await assertSucceeds(eng.doc('orgs/orgA/c_mb_entries/MB1').set({
      cProjectId: 'P1', cSiteId: 'S1', boqItemId: 'BI1', executedQty: 25, status: 'submitted',
      makerUid: 'u_eng', boqSynced: false, clientRaBillId: null, contractorRaBillId: null, photoThumb: ''
    }));
    // Engineer cannot self-approve own MB; PM cannot tamper with executedQty while approving
    await assertFails(eng.doc('orgs/orgA/c_mb_entries/MB1').update({
      status: 'approved', boqSynced: true, approvedBy: 'Eng', approvedUid: 'u_eng', approvedAt: 2, decisionReason: 'self', updatedAt: 2
    }));
    await assertFails(pm.doc('orgs/orgA/c_mb_entries/MB1').update({
      status: 'approved', executedQty: 999, boqSynced: true, approvedBy: 'PM', approvedUid: 'u_pm', approvedAt: 2, decisionReason: 'tamper', updatedAt: 2
    }));
    // PM approves cleanly
    await assertSucceeds(pm.doc('orgs/orgA/c_mb_entries/MB1').update({
      status: 'approved', boqSynced: true, approvedBy: 'PM', approvedUid: 'u_pm', approvedAt: 2, decisionReason: 'verified', updatedAt: 2
    }));
    // Accountant locks approved MB into RA Bill; once locked, even Admin cannot edit or delete
    await assertSucceeds(acc.doc('orgs/orgA/c_mb_entries/MB1').update({
      status: 'locked', clientRaBillId: 'RA_1', updatedAt: 3
    }));
    await assertFails(admin.doc('orgs/orgA/c_mb_entries/MB1').update({ status: 'approved', clientRaBillId: null, updatedAt: 4 }));
    await assertFails(admin.doc('orgs/orgA/c_mb_entries/MB1').delete());
  });

  await t('Build 5: c_work_order_rates, c_labour_wages & c_ra_bills hidden from site/contractor roles; RA certification enforces maker != checker & post-cert immutability', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.doc('orgs/orgA/c_work_orders/WO1').set({ cProjectId: 'P1', woNo: 'WO-1', agreedQty: 100 });
      await db.doc('orgs/orgA/c_work_order_rates/WO1').set({ cProjectId: 'P1', woNo: 'WO-1', agreedRate: 6500 });
      await db.doc('orgs/orgA/c_mb_entries/MB2').set({
        cProjectId: 'P1', cSiteId: 'S1', boqItemId: 'BI1', executedQty: 30, status: 'approved',
        makerUid: 'u_eng', boqSynced: true, clientRaBillId: null, contractorRaBillId: null
      });
    });

    // Operational WO readable by site_eng; WO rates DENIED to site_eng/supv/contractor
    await assertSucceeds(eng.doc('orgs/orgA/c_work_orders/WO1').get());
    await assertFails(eng.doc('orgs/orgA/c_work_order_rates/WO1').get());
    await assertFails(supv.doc('orgs/orgA/c_work_order_rates/WO1').get());
    await assertFails(cont.doc('orgs/orgA/c_work_order_rates/WO1').get());
    await assertSucceeds(acc.doc('orgs/orgA/c_work_order_rates/WO1').get());

    // Accountant drafts RA Bill; site_eng cannot read RA Bill; accountant cannot self-certify
    await assertSucceeds(acc.doc('orgs/orgA/c_ra_bills/RA1').set({
      cProjectId: 'P1', billType: 'CLIENT', raNo: 'RA/P1/001', currGross: 100000, status: 'draft',
      makerUid: 'u_acc', checkerUid: null
    }));
    await assertFails(eng.doc('orgs/orgA/c_ra_bills/RA1').get());
    await assertFails(acc.doc('orgs/orgA/c_ra_bills/RA1').update({
      status: 'certified', linkedCoreDocId: 'B1', linkedCoreDocNo: 'INV-0001', checkerUid: 'u_acc', checkerName: 'Acc', checkerRole: 'accountant', certifiedAt: 2, updatedAt: 2
    }));
    // PM certifies RA Bill; once certified, even Admin cannot edit or delete
    await assertSucceeds(pm.doc('orgs/orgA/c_ra_bills/RA1').update({
      status: 'certified', linkedCoreDocId: 'B1', linkedCoreDocNo: 'INV-0001', checkerUid: 'u_pm', checkerName: 'PM', checkerRole: 'proj_mgr', certifiedAt: 2, updatedAt: 2
    }));
    await assertFails(admin.doc('orgs/orgA/c_ra_bills/RA1').update({ currGross: 999999 }));
    await assertFails(admin.doc('orgs/orgA/c_ra_bills/RA1').delete());

    // Anti-duplicate MB lock rule: MB2 can be linked to Client RA ONCE, then cannot be overwritten to another Client RA, while Contractor RA can still link once!
    await assertSucceeds(acc.doc('orgs/orgA/c_mb_entries/MB2').update({
      status: 'approved', clientRaBillId: 'RA1', contractorRaBillId: null, updatedAt: 5
    }));
    await assertFails(acc.doc('orgs/orgA/c_mb_entries/MB2').update({
      status: 'approved', clientRaBillId: 'RA_DUP', contractorRaBillId: null, updatedAt: 6
    }));
    await assertSucceeds(acc.doc('orgs/orgA/c_mb_entries/MB2').update({
      status: 'locked', clientRaBillId: 'RA1', contractorRaBillId: 'CRA1', updatedAt: 7
    }));
  });

  await t('Build 6: c_equipment_costs hidden from site/contractor roles; NCR closure enforces maker != checker; contractor can rectify snag but cannot close it; drawings never hard-deleted', async () => {
    // Equipment cost creation & financial masking
    await assertSucceeds(acc.doc('orgs/orgA/c_equipment_costs/EC1').set({
      cProjectId: 'P1', equipmentId: 'EQ1', costType: 'HIRE_BILL', amount: 245000, createdUid: 'u_acc'
    }));
    await assertFails(eng.doc('orgs/orgA/c_equipment_costs/EC1').get());
    await assertFails(supv.doc('orgs/orgA/c_equipment_costs/EC1').get());
    await assertFails(cont.doc('orgs/orgA/c_equipment_costs/EC1').get());
    await assertSucceeds(pm.doc('orgs/orgA/c_equipment_costs/EC1').get());
    await assertFails(admin.doc('orgs/orgA/c_equipment_costs/EC1').delete());

    // Quality NCR: Engineer logs open_ncr; cannot self-close; PM closes cleanly
    await assertSucceeds(eng.doc('orgs/orgA/c_quality_checks/QC1').set({
      cProjectId: 'P1', checklistTitle: 'Waterproofing', status: 'open_ncr', makerUid: 'u_eng'
    }));
    await assertFails(eng.doc('orgs/orgA/c_quality_checks/QC1').update({
      status: 'closed', correctiveAction: 'self close', closedBy: 'Eng', closedUid: 'u_eng', closedAt: 2, updatedAt: 2
    }));
    await assertSucceeds(pm.doc('orgs/orgA/c_quality_checks/QC1').update({
      status: 'closed', correctiveAction: 'Pond test passed', closedBy: 'PM', closedUid: 'u_pm', closedAt: 2, updatedAt: 2
    }));

    // Snag lifecycle: Supervisor logs open -> Contractor marks rectified -> Contractor CANNOT close -> Site Eng closes!
    await assertSucceeds(supv.doc('orgs/orgA/c_snags/SNG1').set({
      cProjectId: 'P1', locationTag: 'Flat 101', description: 'Plaster crack', status: 'open', makerUid: 'u_supv', photoThumb: ''
    }));
    await assertSucceeds(cont.doc('orgs/orgA/c_snags/SNG1').update({
      status: 'rectified', rectificationNotes: 'Re-plastered', rectifiedBy: 'Cont', rectifiedAt: 2, updatedAt: 2
    }));
    await assertFails(cont.doc('orgs/orgA/c_snags/SNG1').update({
      status: 'closed', closedBy: 'Cont', closedUid: 'u_cont', closedAt: 3, updatedAt: 3
    }));
    await assertSucceeds(eng.doc('orgs/orgA/c_snags/SNG1').update({
      status: 'closed', closedBy: 'Eng', closedUid: 'u_eng', closedAt: 3, updatedAt: 3
    }));
    await assertFails(admin.doc('orgs/orgA/c_snags/SNG1').delete());

    // Safety & Drawings
    await assertSucceeds(supv.doc('orgs/orgA/c_safety_incidents/SAF1').set({
      cProjectId: 'P1', description: 'Near miss', status: 'open', reportedUid: 'u_supv'
    }));
    await assertFails(supv.doc('orgs/orgA/c_safety_incidents/SAF1').update({
      status: 'closed', rootCause: 'x', correctiveAction: 'y', closedBy: 'Supv', closedUid: 'u_supv', closedAt: 2, updatedAt: 2
    }));
    await assertSucceeds(pm.doc('orgs/orgA/c_safety_incidents/SAF1').update({
      status: 'closed', rootCause: 'Clamp loose', correctiveAction: 'Toolbox talk + check', closedBy: 'PM', closedUid: 'u_pm', closedAt: 2, updatedAt: 2
    }));
    await assertSucceeds(eng.doc('orgs/orgA/c_drawings/DWG1').set({
      cProjectId: 'P1', drawingNo: 'STR-101', revNo: 'R0', isLatest: true, status: 'current'
    }));
    await assertSucceeds(eng.doc('orgs/orgA/c_drawings/DWG1').update({ isLatest: false, status: 'superseded', updatedAt: 5 }));
    await assertFails(admin.doc('orgs/orgA/c_drawings/DWG1').delete());
  });

  await t('Build 7: Builder module switch gates b_units/b_bookings; builder_sales manages sales but is DENIED construction costs; anti-double-booking & immutable collections enforced', async () => {
    // Org without builder module enabled is denied b_units
    await assertFails(nocon.doc('orgs/orgNoCon/b_units/U1').set({
      cProjectId: 'PX', unitNo: 'A-101', status: 'AVAILABLE', bookingId: null
    }));

    // builder_sales creates unit on assigned P1, books it once, CANNOT overwrite bookingId to another booking
    await assertSucceeds(sales.doc('orgs/orgA/b_units/U1').set({
      cProjectId: 'P1', towerId: 'T1', unitNo: 'A-101', status: 'AVAILABLE', bookingId: null
    }));
    await assertSucceeds(sales.doc('orgs/orgA/b_units/U1').update({
      status: 'BOOKED', bookingId: 'BK1', customerName: 'Buyer 1'
    }));
    await assertFails(sales.doc('orgs/orgA/b_units/U1').update({
      status: 'BOOKED', bookingId: 'BK_DOUBLE', customerName: 'Buyer 2'
    }));

    // site_eng & contractor CANNOT read builder units; builder_sales CANNOT read c_project_financials or c_boq_rates!
    await assertFails(eng.doc('orgs/orgA/b_units/U1').get());
    await assertFails(cont.doc('orgs/orgA/b_units/U1').get());
    await assertFails(sales.doc('orgs/orgA/c_project_financials/P1').get());
    await assertFails(sales.doc('orgs/orgA/c_boq_rates/BI1').get());

    // Customer collections are append-only (immutable once saved)
    await assertSucceeds(sales.doc('orgs/orgA/b_collections/C1').set({
      cProjectId: 'P1', bookingId: 'BK1', amount: 500000, createdUid: 'u_sales'
    }));
    await assertFails(admin.doc('orgs/orgA/b_collections/C1').update({ amount: 1 }));
    await assertFails(admin.doc('orgs/orgA/b_collections/C1').delete());
  });

  await t('Build 7.2: cross-collection role alignment (proj_mgr Client RA bill & booking advance, purchase_mgr equipment expense) and server-side validation rules', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.doc('userOrg/u_pur').set({ orgId: 'orgA' });
      await db.doc('orgs/orgA/users/u_pur').set({ name: 'Purchase Mgr', role: 'purchase_mgr', active: true, assignedProjects: ['P1'] });
      await db.doc('orgs/orgA/c_material_requisitions/MR_VAL').set({
        cProjectId: 'P1', cSiteId: 'S1', itemId: 'CEM', reqQty: 50, approvedQty: 0, status: 'pending',
        makerUid: 'u_supv', checkerUid: null, issueTxKey: null
      });
      await db.doc('orgs/orgA/c_advances/ADV_VAL').set({
        cProjectId: 'P1', partyType: 'CLIENT', sanctionedAmount: 500000, recoveredAmount: 0, balanceAmount: 500000, status: 'active'
      });
      await db.doc('orgs/orgA/b_bookings/BK_VAL').set({
        cProjectId: 'P1', unitId: 'U1', saleValue: 10000000, totalCollected: 1000000, outstandingAmount: 9000000, status: 'booked'
      });
    });
    const pur = testEnv.authenticatedContext('u_pur').firestore();

    // Fix #1: proj_mgr can post GST bill when certifying Client RA Bill
    await assertSucceeds(pm.doc('orgs/orgA/bills/BILL_RA_PM').set({ no: 'INV-0099', total: 118000, exception: null }));
    // Fix #2: purchase_mgr can post equipment hire expense
    await assertSucceeds(pur.doc('orgs/orgA/expenses/EXP_EQ_PUR').set({ amount: 45000, category: 'Equipment Hire & Fuel', cancelled: false }));
    // Fix #3: proj_mgr can record booking advance collection
    await assertSucceeds(pm.doc('orgs/orgA/b_collections/COL_PM').set({ cProjectId: 'P1', bookingId: 'BK_VAL', amount: 500000, createdUid: 'u_pm' }));

    // Server-side validation: approvedQty > reqQty (80 > 50) MUST fail!
    await assertFails(pm.doc('orgs/orgA/c_material_requisitions/MR_VAL').update({
      status: 'approved', approvedQty: 80, checkerUid: 'u_pm', checkerName: 'PM', checkerRole: 'proj_mgr', decisionReason: 'over', decidedAt: 2, updatedAt: 2
    }));
    // Server-side validation: equipment log hoursUsed + idleHours > 24 MUST fail!
    await assertFails(supv.doc('orgs/orgA/c_equipment_logs/EQL_BAD').set({
      cProjectId: 'P1', equipmentId: 'EQ1', hoursUsed: 18, idleHours: 10, makerUid: 'u_supv'
    }));
    // Server-side validation: tampering with c_advances.sanctionedAmount or b_bookings.saleValue MUST fail!
    await assertFails(acc.doc('orgs/orgA/c_advances/ADV_VAL').update({ sanctionedAmount: 9999999, balanceAmount: 9999999 }));
    await assertFails(sales.doc('orgs/orgA/b_bookings/BK_VAL').update({ saleValue: 1, outstandingAmount: 0 }));
    // Valid collection update on b_bookings succeeds
    await assertSucceeds(sales.doc('orgs/orgA/b_bookings/BK_VAL').update({ totalCollected: 1500000, outstandingAmount: 8500000 }));
  });

  await t('Build 7.3: IDP stock parity for purchase_mgr/accountant; Builder booking cancellation allowed for admin/PM, DENIED for builder_sales; anti-double-booking preserved', async () => {
    const pur = testEnv.authenticatedContext('u_pur').firestore();
    // Purchase Manager & Accountant can post approved IDP stock + stock_balances
    await assertSucceeds(pur.doc('orgs/orgA/stock/ST_IDP1').set({ wh: 'W1', item: 'I1', type: 'in', qty: 5, exception: null }));
    await assertSucceeds(acc.doc('orgs/orgA/stock_balances/W1__I1').set({ wh: 'W1', item: 'I1', avail: 5 }));

    // Builder Sales CANNOT unilaterally cancel a booked unit or release bookingId to null
    await assertFails(sales.doc('orgs/orgA/b_units/U1').update({ status: 'AVAILABLE', bookingId: null, customerName: '' }));
    await assertFails(sales.doc('orgs/orgA/b_bookings/BK_VAL').update({ status: 'cancelled', cancellationFee: 0, outstandingAmount: 0 }));

    // PM / Admin CANNOT set cancellationFee > totalCollected (1,500,000)
    await assertFails(pm.doc('orgs/orgA/b_bookings/BK_VAL').update({ status: 'cancelled', cancellationFee: 2000000, outstandingAmount: 0 }));

    // PM validly cancels booking & releases unit back to AVAILABLE
    await assertSucceeds(pm.doc('orgs/orgA/b_bookings/BK_VAL').update({ status: 'cancelled', cancellationFee: 100000, refundDue: 1400000, outstandingAmount: 0 }));
    await assertSucceeds(pm.doc('orgs/orgA/b_units/U1').update({ status: 'AVAILABLE', bookingId: null, customerName: '' }));
  });

  console.log(`\n${pass} Firebase Emulator Firestore security rules tests passed (Core + Build 1-7.3 Complete Commercial BuildFlow-ERP)!`);
} finally {
  await testEnv.cleanup();
}
