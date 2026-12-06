// Build 0 Gate: verifies BuildFlow-ERP rebrand, isolated Firebase config (buildflow-erp-2caa6),
// PWA manifest, and fresh service worker cache.
const fs = require('fs');
const assert = require('assert');

let pass = 0;
function t(name, fn) {
  fn();
  pass++;
  console.log('ok ', name);
}

const html = fs.readFileSync('index.html', 'utf8');
const man = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');

t('index.html connects exclusively to Firebase project buildflow-erp-2caa6', () => {
  assert.ok(html.includes('projectId:"buildflow-erp-2caa6"'), 'Missing new projectId');
  assert.ok(html.includes('authDomain:"buildflow-erp-2caa6.firebaseapp.com"'), 'Missing new authDomain');
  assert.ok(!html.includes('stockflow-d27fe'), 'Old StockFlow Firebase projectId must not remain');
});

t('index.html and manifest are cleanly rebranded to BuildFlow-ERP', () => {
  assert.ok(html.includes('<title>BuildFlow-ERP</title>'), 'Missing BuildFlow-ERP title');
  assert.ok(html.includes('<b>BuildFlow-ERP</b>'), 'Missing BuildFlow-ERP header');
  assert.ok(!html.includes('StockFlow-ERP'), 'Old StockFlow-ERP string must not remain');
  assert.strictEqual(man.name, 'BuildFlow-ERP');
  assert.strictEqual(man.short_name, 'BuildFlow-ERP');
});

t('service worker cache bumped for BuildFlow-ERP', () => {
  assert.ok(sw.includes('buildflow-v12'), 'Expected bumped buildflow-v12 cache');
});

t('zero legacy StockFlow or StockBill user-facing brand strings remain in app shell & emails', () => {
  assert.ok(!html.includes('stockflow-erp.in'), 'Old stockflow-erp.in email must not remain');
  assert.ok(!html.includes('stockbill-billing'), 'Old stockbill-billing placeholder must not remain');
  assert.ok(!sw.includes('StockBill'), 'Old StockBill comment must not remain in sw.js');
});

console.log(`\n${pass} Build 0 / Rebrand verification checks passed`);
