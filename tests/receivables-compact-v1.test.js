const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const compact=fs.readFileSync(path.join(__dirname,'..','js','receivables-compact-v1.js'),'utf8');
const layout=fs.readFileSync(path.join(__dirname,'..','js','receivables-card-layout-v1.js'),'utf8');
const dashboard=fs.readFileSync(path.join(__dirname,'..','js','financial-dashboard-v16.js'),'utf8');
const index=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');

// V16 is the sole data/calculation owner for receivables. The compact module
// only balances the receivables and obligations cards; the layout module only
// styles V16 rows. The retired recovery renderer must not be injected.
assert.match(compact,/function alignCards\(\)/);
assert.match(compact,/data-receivables-obligations-balanced/);
assert.match(compact,/MutationObserver/);
assert.match(layout,/\[data-v16-kind\]/);
assert.match(layout,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(dashboard,/function allReceivables\(\)/);
assert.match(dashboard,/function allProformaCommitments\(\)/);
assert.match(dashboard,/ISSUED PROFORMAS · PIPELINE ONLY · EXCLUDED FROM RECEIVABLES/);
assert.doesNotMatch(index,/receivables-recovery-v1\.js/);
assert.match(index,/receivables-card-layout-v1\.js/);
assert.match(index,/receivables-compact-v1\.js/);
console.log('Receivables single-owner calculations + compact responsive layout: PASS');
