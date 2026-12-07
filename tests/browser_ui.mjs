// Real Chromium Browser UI & Responsive Layout Tests (320px..1440px + Lenovo Tab P12 Portrait 800x1280 & Landscape 1280x800)
import http from 'http';
import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { chromium } from 'playwright';

const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const rel = (req.url || '/').split('?')[0];
  const fp = path.join(process.cwd(), rel === '/' ? 'index.html' : rel);
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});

fs.mkdirSync('test-screenshots', { recursive: true });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const viewports = [
  { name: 'mobile-320', width: 320, height: 640 },
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'mobile-540', width: 540, height: 960 },
  { name: 'mobile-600', width: 600, height: 960 },
  { name: 'tablet-760', width: 760, height: 1024 },
  { name: 'lenovo-p12-portrait-800x1280', width: 800, height: 1280 },
  { name: 'tablet-900', width: 900, height: 1200 },
  { name: 'tablet-1024', width: 1024, height: 768 },
  { name: 'tablet-1180', width: 1180, height: 820 },
  { name: 'lenovo-p12-landscape-1280x800', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

const pageErrors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => pageErrors.push(e.message));
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('h2', { timeout: 10000 });
  await page.screenshot({ path: 'test-screenshots/01-login-1280x800.png', fullPage: true });

  // Enter Demo Mode & verify key screens + screenshots
  await page.click('text=Try Demo Mode');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-screenshots/02-owner-dashboard-1280x800.png', fullPage: true });

  for (const [slug, tabCode] of [
    ['02b-construction-projects', "goTab('cProjects')"],
    ['02e-construction-boq', "goTab('cBoq')"],
    ['02f-construction-tenders', "goTab('cTenders')"],
    ['02g-site-materials', "goTab('cMaterials')"],
    ['02h-dpr-mb', "goTab('cProgress')"],
    ['02i-contractors-labour', "goTab('cContractors')"],
    ['02j-ra-billing', "goTab('cRaBills')"],
    ['02k-equipment', "goTab('cEquipment')"],
    ['02l-quality-snags-drawings', "goTab('cQuality')"],
    ['02m-builder-units', "goTab('bBuilder')"],
    ['02n-construction-reports', "goTab('cReports')"],
    ['02o-executive-dashboard', "goTab('dashboard')"],
    ['02p-help-guide', "goTab('help')"],
    ['02c-construction-approvals', "goTab('cApprovals')"],
    ['02d-construction-cost-centres', "goTab('cCostCentre')"],
    ['03-inventory', "goTab('items')"],
    ['04-purchase', "goTab('purchases','direct')"],
    ['05-billing', "goTab('bills')"],
    ['06-bank-recon', "goTab('bankRecon')"],
    ['07-subscription', "goTab('subscription')"],
  ]) {
    await page.evaluate(tabCode);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `test-screenshots/${slug}-1280x800.png`, fullPage: false });
  }

  // Test all 13 viewport profiles for zero horizontal document overflow
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`viewport ${vp.name} (${vp.width}x${vp.height}): overflow=${overflow}px`);
    assert.ok(overflow <= 2, `Horizontal overflow ${overflow}px at ${vp.name}`);
    if (vp.name.includes('lenovo-p12-portrait')) {
      await page.screenshot({ path: 'test-screenshots/08-lenovo-p12-portrait-800x1280.png', fullPage: false });
    }
  }
  // Build 7.2 Interactive Workflow & Lenovo Tab P12 Portrait (800x1280) + Landscape (1280x800) Role-Switching Test
  for (const [vpName, w, h] of [['p12-portrait', 800, 1280], ['p12-landscape', 1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const rKey of ['admin', 'proj_mgr', 'site_eng', 'site_supv', 'storekeeper', 'purchase_mgr', 'accountant', 'contractor', 'builder_sales']) {
      await page.evaluate(`switchDemoRole('${rKey}');goTab('dashboard')`);
      await page.waitForTimeout(200);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(ov <= 2, `Overflow ${ov}px on dashboard for role ${rKey} at ${vpName}`);
    }
  }
  await page.evaluate("switchDemoRole('admin');goTab('help');askHelpSample('How do I create a Client RA Bill or Contractor RA Bill from Measurement Book?')");
  await page.waitForTimeout(200);
  const helpText = await page.evaluate(() => document.body.innerText);
  assert.ok(helpText.includes('Best Answer') && helpText.includes('RA Billing'), 'Help Q&A failed to resolve RA Billing in live Chromium');
  // Verify Build 7.3 Gantt Chart in Project Workspace and Builder Enquiry -> 1-tap Booking prefill
  await page.evaluate("switchDemoRole('admin');goTab('cProjects');cProjSel='CP_DEMO_1';draw()");
  await page.waitForTimeout(200);
  const ganttText = await page.evaluate(() => document.body.innerText);
  assert.ok(ganttText.includes('Gantt Timeline') && ganttText.includes('SPI:'), 'Build 7.3 Gantt / CPM panel missing in Project Workspace');
  await page.evaluate("bSub='enquiries';goTab('bBuilder');convertEnquiryToBooking('ENQ_1')");
  await page.waitForTimeout(200);
  const bkNameVal = await page.evaluate(() => document.getElementById('bk_name') ? document.getElementById('bk_name').value : '');
  assert.strictEqual(bkNameVal, 'Vikram Deshmukh', 'Builder Enquiry 1-tap conversion did not pre-fill buyer name');

  assert.strictEqual(pageErrors.length, 0, 'Uncaught page errors: ' + pageErrors.join('; '));
  console.log(`\nALL ${viewports.length} browser viewport tests passed with 0 page errors!`);
} finally {
  await browser.close();
  server.close();
}
