// BuildFlow-ERP Build 1 Automated Test Gate:
// Verifies switchable construction & builder modules, 9 construction roles, project-scoped RBAC,
// financial masking, auto-linked site warehouses, weighted milestone progress, maker-checker rules,
// single-ledger cost-centre consolidation, backup coverage, and Firestore security rules wiring.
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

const rolesSrc = grab('const ROLES={', 'const MODS={');
const modsSrc = grab('const MODS={', 'const $=s=>');
const bf1Src = grab('/*PURE_BF1-BEGIN*/', '/*PURE_BF1-END*/');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${rolesSrc}\n${modsSrc}\n${bf1Src}\nglobalThis.T={ROLES,ORG_ROLES,MODS,fullMods,depsOf,reqAll,CONSTRUCTION_ROLES,canViewConstructionCosts,canManageProjects,canManageSites,canLogSiteProgress,canAccessApprovals,hasProjectAccess,visibleConstructionProjects,requiredApprovalTier,canApproveAmount,normalizeProjectDoc,buildSiteAndWarehousePair,computeProjectProgress,buildApprovalRequest,evaluateApprovalDecision,computeProjectCostSummary,buildDemoConstructionData};`, ctx);
const T = ctx.T;

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok  ' + name); };

t('MODS defines separately switchable construction and builder modules with clean dependencies', () => {
  assert.ok(T.MODS.construction && T.MODS.builder);
  const mc = T.fullMods(['construction']);
  ['construction', 'warehouse', 'inventory', 'purchase', 'billing', 'sales'].forEach(k => assert.strictEqual(mc[k], true, 'expected ' + k));
  assert.strictEqual(mc.builder, false);
  const mb = T.fullMods(['builder']);
  assert.strictEqual(mb.builder, true);
  assert.strictEqual(mb.construction, true);
  assert.ok(T.depsOf('construction').has('builder'));
  assert.deepEqual([...T.depsOf('reports')], ['reports']);
});

t('all 9 construction & builder roles are registered while preserving legacy roles', () => {
  ['admin', 'proj_mgr', 'site_eng', 'site_supv', 'storekeeper', 'purchase_mgr', 'accountant', 'contractor', 'builder_sales'].forEach(r => {
    assert.ok(T.ROLES[r], 'Missing role ' + r);
    assert.ok(T.ORG_ROLES.includes(r), 'ORG_ROLES missing ' + r);
  });
  ['manager', 'keeper', 'billdesk', 'ca'].forEach(r => assert.ok(T.ROLES[r], 'Legacy role missing ' + r));
});

t('financial visibility is strictly masked from site, storekeeper, contractor and builder sales roles', () => {
  ['admin', 'proj_mgr', 'purchase_mgr', 'accountant', 'manager', 'ca'].forEach(r => {
    assert.strictEqual(T.canViewConstructionCosts({ role: r }), true, r + ' should view costs');
  });
  ['site_eng', 'site_supv', 'storekeeper', 'contractor', 'builder_sales', 'keeper'].forEach(r => {
    assert.strictEqual(T.canViewConstructionCosts({ role: r }), false, r + ' MUST NOT view costs');
  });
});

t('project-scoped RBAC isolates assigned projects for restricted roles while granting org-wide access to admin/accountant', () => {
  const projs = [{ id: 'P1', active: true }, { id: 'P2', active: true }, { id: 'P3', active: false }];
  assert.strictEqual(T.visibleConstructionProjects({ role: 'admin' }, projs).length, 2);
  assert.strictEqual(T.visibleConstructionProjects({ role: 'accountant' }, projs).length, 2);
  const eng = { role: 'site_eng', assignedProjects: ['P1'] };
  const engVis = T.visibleConstructionProjects(eng, projs);
  assert.strictEqual(engVis.length, 1);
  assert.strictEqual(engVis[0].id, 'P1');
  assert.strictEqual(T.hasProjectAccess({ role: 'contractor', assignedProjects: [] }, 'P1'), false);
});

t('normalizeProjectDoc validates inputs and splits operational project doc from restricted financial doc', () => {
  assert.throws(() => T.normalizeProjectDoc({ code: 'X', name: 'Too Short' }), /at least 2/);
  assert.throws(() => T.normalizeProjectDoc({ code: 'PRJ1', name: 'AB' }), /at least 3/);
  const { doc, fin } = T.normalizeProjectDoc({
    code: 'prj-09', name: 'Skyline Residency', contractValue: 50000000, budgetTotal: 40000000, retentionPct: 5
  }, { name: 'Admin' }, 1000);
  assert.strictEqual(doc.code, 'PRJ-09');
  assert.strictEqual(doc.costCentreCode, 'CC-PRJ-09');
  assert.strictEqual('contractValue' in doc, false, 'Operational project doc must NOT hold contractValue');
  assert.strictEqual('budgetTotal' in doc, false, 'Operational project doc must NOT hold budgetTotal');
  assert.strictEqual(fin.contractValue, 50000000);
  assert.strictEqual(fin.budgetTotal, 40000000);
});

t('creating a construction site auto-links a native CONSTRUCTION_SITE warehouse (single stock ledger)', () => {
  const pair = T.buildSiteAndWarehousePair(
    { id: 'P1', code: 'PRJ-01', location: 'Bengaluru' },
    { code: 'SITE-A', name: 'Tower A Store', incharge: 'Ramesh' },
    { name: 'PM' },
    { siteId: 'CS1', whId: 'WH1' },
    2000
  );
  assert.strictEqual(pair.warehouseDoc.warehouseType, 'CONSTRUCTION_SITE');
  assert.strictEqual(pair.warehouseDoc.cProjectId, 'P1');
  assert.strictEqual(pair.warehouseDoc.cSiteId, 'CS1');
  assert.strictEqual(pair.siteDoc.warehouseId, 'WH1');
  assert.ok(pair.warehouseDoc.name.includes('PRJ-01'));
});

t('computeProjectProgress calculates weighted completion percentage and flags delayed milestones', () => {
  const res = T.computeProjectProgress([
    { weightagePct: 40, progressPct: 100, status: 'completed', plannedEnd: '2026-06-01' },
    { weightagePct: 60, progressPct: 50, status: 'in_progress', plannedEnd: '2026-10-01' }
  ], '2026-12-05');
  assert.strictEqual(res.overallPct, 70);
  assert.strictEqual(res.completedCount, 1);
  assert.strictEqual(res.delayedCount, 1);
});

t('maker-checker approvals enforce tiered thresholds, block self-approval, and require rejection reasons', () => {
  const cfg = { tier1Limit: 100000, tier2Limit: 500000, enforceMakerChecker: true };
  assert.strictEqual(T.requiredApprovalTier(50000, cfg).tier, 1);
  assert.strictEqual(T.requiredApprovalTier(250000, cfg).tier, 2);
  assert.strictEqual(T.requiredApprovalTier(800000, cfg).tier, 3);

  const req = T.buildApprovalRequest(
    { projectId: 'P1', projectCode: 'PRJ-01', title: 'Steel Rate Variation', amount: 250000 },
    { uid: 'u_pm', name: 'PM', role: 'proj_mgr' }, cfg, 5000
  );
  assert.strictEqual(req.status, 'pending');
  assert.strictEqual(req.requiredTier, 2);

  // Maker cannot approve own request
  assert.throws(() => T.evaluateApprovalDecision(req, { uid: 'u_pm', name: 'PM', role: 'admin' }, 'approved', 'ok', cfg, 6000), /Maker-checker violation/);
  // Tier 1 role (proj_mgr) cannot approve Tier 2 amount (250k)
  assert.throws(() => T.evaluateApprovalDecision(req, { uid: 'u_pm2', name: 'PM2', role: 'proj_mgr' }, 'approved', 'ok', cfg, 6000), /Approval limit exceeded/);
  // Rejection without reason must fail
  assert.throws(() => T.evaluateApprovalDecision(req, { uid: 'u_acc', name: 'Acc', role: 'accountant' }, 'rejected', '', cfg, 6000), /reason is mandatory/);
  // Valid checker approval succeeds
  const ok = T.evaluateApprovalDecision(req, { uid: 'u_acc', name: 'Acc', role: 'accountant' }, 'approved', 'Verified BOQ', cfg, 6000);
  assert.strictEqual(ok.status, 'approved');
  assert.strictEqual(ok.checkerUid, 'u_acc');
  // Already finalized request cannot be re-decided
  assert.throws(() => T.evaluateApprovalDecision({ ...req, ...ok }, { uid: 'u_adm', name: 'Admin', role: 'admin' }, 'rejected', 'late', cfg, 7000), /already finalized/);
});

t('computeProjectCostSummary consolidates existing POs, Expenses, GST Bills and linked Site Stock cleanly', () => {
  const summary = T.computeProjectCostSummary(
    { id: 'P1', code: 'PRJ-01', costCentreCode: 'CC-PRJ-01' },
    { contractValue: 2000000, budgetTotal: 1500000 },
    {
      sites: [{ id: 'S1', cProjectId: 'P1', warehouseId: 'WH_S1' }],
      purchases: [{ wh: 'WH_S1', status: 'received', lines: [{ received: 10, rate: 10000, gst: 18 }] }],
      expenses: [{ cProjectId: 'P1', amount: 82000, cancelled: false }, { cProjectId: 'P1', amount: 50000, cancelled: true }],
      bills: [{ cProjectId: 'P1', total: 600000, cancelled: false }],
      items: [{ id: 'TMT12', rate: 60000 }],
      stockBalances: { WH_S1__TMT12: { wh: 'WH_S1', item: 'TMT12', avail: 2 } }
    }
  );
  assert.strictEqual(summary.purchaseCost, 118000);
  assert.strictEqual(summary.expenseCost, 82000);
  assert.strictEqual(summary.actualCost, 200000);
  assert.strictEqual(summary.billedRevenue, 600000);
  assert.strictEqual(summary.siteStockValue, 120000);
  assert.strictEqual(summary.variance, 1300000);
});

t('Build 1 UI views, Firestore rules, composite indexes, demo data and backup collections are wired', () => {
  const demo = T.buildDemoConstructionData(Date.now());
  assert.strictEqual(demo.cProjects.length, 2);
  assert.strictEqual(demo.siteWarehouses.length, 2);
  assert.ok(html.includes('function cProjectsView()'));
  assert.ok(html.includes('function cApprovalsView()'));
  assert.ok(html.includes('function cCostCentreView()'));
  assert.ok(rules.includes('match /orgs/{oid}/c_projects/{projectId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_project_financials/{projectId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_sites/{siteId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_milestones/{msId}'));
  assert.ok(rules.includes('match /orgs/{oid}/c_approvals/{appId}'));
  assert.ok(rules.includes('resource.data.makerUid != uid()'));
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 3);
  ['c_projects', 'c_project_financials', 'c_sites', 'c_milestones', 'c_approvals'].forEach(c => {
    assert.ok(bLib.BACKUP_ALL_COLLECTIONS.includes(c), 'Backup missing ' + c);
  });
});

t('Build 1.1: UI role defaults isolate restricted construction roles from billing/financial screens & align canEdit/canBill/canCreateCh', () => {
  assert.ok(js.includes('["admin","manager","proj_mgr","purchase_mgr"].includes(me.role)'));
  assert.ok(js.includes('["admin","manager","billdesk","accountant"].includes(me.role)'));
  assert.ok(js.includes('const finRoleOk=!(me&&["site_eng","site_supv","storekeeper","contractor","builder_sales"].includes(me.role))'));
  assert.ok(js.includes('const b=balances(),canPost=canCreateCh();'));
  assert.ok(js.includes('cProjSel?"Project Workspace":""'));
});

console.log(`\n${pass} Build 1.1 construction foundation, RBAC, site warehouses & maker-checker tests passed`);
