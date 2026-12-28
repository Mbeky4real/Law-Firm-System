const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
global.addEventListener = ()=>{};
global.setInterval = ()=>0;
global.setTimeout = ()=>0;
global.document = {getElementById(){return null},addEventListener(){}};
let selectedPeriod={start:'2026-09-01',end:'2026-09-13',monthStr:'2026-09'};
global.fdGetPeriodDates = ()=>selectedPeriod;
global.fdCashContinuity = ()=>({openingByCur:{TZS:358000},closingByCur:{TZS:1258000}});
global._fdAllEntries = [{date:'2026-09-05',amount:100000,status:'verified'}];
global._fdAllPayroll = [];
global._fdAllOfficeExpenses = [];
global._fdAllHistPayroll = [];
global._fdAllInvoices = [
  {id:'earsc',invoice_type:'tax',status:'part_paid',client_name:'Test client A',currency:'TZS',invoice_date:'2026-08-23',updated_at:'2026-08-27',total_due:7000000,amount_paid:3500000},
  {id:'hesu',invoice_type:'tax',status:'issued',client_name:'Test client B',currency:'TZS',invoice_date:'2026-08-26',total_due:1180000,amount_paid:0},
  {id:'zana',invoice_type:'tax',status:'paid',client_name:'Test client C',currency:'TZS',invoice_date:'2026-08-26',updated_at:'2026-08-27',total_due:708000,amount_paid:678000,withholding_tax_amount:30000},
  {id:'royal',invoice_type:'tax',status:'issued',client_name:'Test client D',currency:'TZS',invoice_date:'2026-08-27',total_due:1000000,amount_paid:0},
  {id:'settled-vat',invoice_type:'tax',status:'paid',client_name:'Test client E',currency:'TZS',invoice_date:'2026-08-30',updated_at:'2026-09-13',vat_amount:180000,total_due:1180000,amount_paid:1130000,withholding_tax_amount:50000},
  {id:'kaisa',invoice_type:'proforma',status:'issued',client_name:'Test proforma client',currency:'USD',invoice_date:'2026-09-01',vat_amount:540,total_due:3540,amount_paid:0},
  {id:'petra',invoice_type:'tax',status:'part_paid',client_name:'Test client F',currency:'TZS',invoice_date:'2026-09-02',updated_at:'2026-09-05',total_due:6000000,amount_paid:5000000,notes:'[Payment 2026-09-03] Cash 5,000,000 · Cash'},
  {id:'pacific',invoice_type:'tax',status:'issued',client_name:'Test client G',currency:'USD',invoice_date:'2026-09-07',total_due:250,amount_paid:0},
];
global._fdAllManual = [
  {id:'expense-test',status:'approved',tx_type:'expenditure',date:'2026-09-06',amount:25000,currency:'TZS'},
  {id:'b1',status:'approved',tx_type:'revenue',date:'2026-09-01',amount:1000000,currency:'TZS',client_receivable:true,agreed_amount:1200000,outstanding_amount:200000,receivable_client_name:'Test manual client A'},
  {id:'b2',status:'approved',tx_type:'revenue',date:'2026-09-03',amount:1000000,currency:'TZS',client_receivable:true,agreed_amount:2000000,outstanding_amount:1000000,receivable_client_name:'Test manual client A'},
  {id:'magnus',status:'approved',tx_type:'revenue',date:'2026-09-11',amount:3000000,currency:'TZS',client_receivable:true,agreed_amount:5000000,outstanding_amount:2000000,receivable_client_name:'Test manual client B'},
  {id:'mama',status:'approved',tx_type:'revenue',date:'2026-09-12',amount:1000000,currency:'TZS',client_receivable:true,agreed_amount:3000000,outstanding_amount:2000000,receivable_client_name:'Test manual client C'},
  {id:'d1',status:'approved',tx_type:'drawing',date:'2026-09-05',amount:1000000,currency:'TZS'},
  {id:'d2',status:'approved',tx_type:'drawing',date:'2026-09-05',amount:6000000,currency:'TZS'},
  {id:'d3',status:'approved',tx_type:'drawing',date:'2026-09-11',amount:3000000,currency:'TZS'}
];

require('../js/financial-dashboard-v16.js');
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'pay-earsc',invoice_id:'earsc',payment_date:'2026-08-27',cash_amount:3500000,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-zana',invoice_id:'zana',payment_date:'2026-08-27',cash_amount:678000,withholding_tax_amount:30000,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-vat',invoice_id:'settled-vat',payment_date:'2026-09-13',cash_amount:1130000,withholding_tax_amount:50000,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-petra',invoice_id:'petra',payment_date:'2026-09-03',cash_amount:5000000,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'}
]);
const audit=global.MOLMSFinanceV16.audit();
assert.deepEqual(audit.revenue,{TZS:17200000,USD:250});
assert.deepEqual(audit.collected,{TZS:12130000}); // verified invoice cash plus four approved manual client receipts
assert.deepEqual(audit.newReceivables,{TZS:6200000,USD:250});
assert.deepEqual(audit.expenses,{TZS:25000}); // ordinary approved expenditure only; partner drawings are excluded from operating expenses
assert.deepEqual(audit.totalReceivables,{TZS:11880000,USD:250}); // proformas are excluded from receivables
assert.deepEqual(audit.proformaPipeline,{TZS:0,USD:3540});
assert.equal(global.MOLMSFinanceV16.allProformaCommitments().find(r=>r.client==='Test proforma client').outstanding,3540);
assert.equal(global.MOLMSFinanceV16.allReceivables().some(r=>r.client==='Test proforma client'),false);
assert.deepEqual(audit.cash,{TZS:6283000}); // recorded movements only; no unverified opening balance added
assert.deepEqual(audit.cashAvailable,{TZS:2105000}); // selected-period receipts less all approved manual outflows
assert.deepEqual(audit.vat.payable,{TZS:180000});
assert.deepEqual(audit.withholdingTax,{TZS:50000});
assert.equal(audit.reconciliationIssues,0);
assert.equal(global.MOLMSFinanceV16.paymentIntegrity({id:'missing-ledger',amount_paid:500,withholding_tax_amount:0}).needsReconciliation,true);
assert.equal(global.MOLMSFinanceV16.paymentIntegrity({id:'estimated-ledger',amount_paid:500,withholding_tax_amount:0}).needsReconciliation,true);
assert.deepEqual(audit.vat.pipeline,{TZS:0,USD:540});
assert.equal(audit.vat.taxInvoiceCount,1);
assert.equal(audit.vat.proformaCount,1);
assert.equal(global.MOLMSFinanceV16.periodClientRows().find(r=>r.client==='Test manual client B').outstanding,2000000);

// October collections must follow payment dates even when the invoices were
// issued in September. Those receipts must not become October recognised revenue.
global._fdAllInvoices.push(
  {id:'test-oct-invoice-a',invoice_type:'tax',status:'paid',client_name:'Synthetic October test A',currency:'TZS',invoice_date:'2026-09-02',total_due:100,amount_paid:100},
  {id:'test-oct-invoice-b',invoice_type:'tax',status:'paid',client_name:'Synthetic October test B',currency:'TZS',invoice_date:'2026-09-08',total_due:200,amount_paid:200},
  {id:'test-oct-invoice-c',invoice_type:'tax',status:'paid',client_name:'Synthetic October test C',currency:'TZS',invoice_date:'2026-09-10',total_due:300,amount_paid:300}
);
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'pay-earsc',invoice_id:'earsc',payment_date:'2026-08-27',cash_amount:3500000,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-zana',invoice_id:'zana',payment_date:'2026-08-27',cash_amount:678000,withholding_tax_amount:30000,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-vat',invoice_id:'settled-vat',payment_date:'2026-09-13',cash_amount:1130000,withholding_tax_amount:50000,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-petra',invoice_id:'petra',payment_date:'2026-09-03',cash_amount:5000000,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-oct-a',invoice_id:'test-oct-invoice-a',payment_date:'2026-10-03',cash_amount:100,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-oct-b',invoice_id:'test-oct-invoice-b',payment_date:'2026-10-08',cash_amount:200,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'pay-oct-c',invoice_id:'test-oct-invoice-c',payment_date:'2026-10-12',cash_amount:300,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'}
]);
selectedPeriod={start:'2026-10-01',end:'2026-10-14',monthStr:'2026-10'};
const october=global.MOLMSFinanceV16.audit();
assert.deepEqual(october.collected,{TZS:600}); // synthetic ledger receipts only
assert.deepEqual(october.revenue,{TZS:0});
assert.deepEqual(october.newReceivables,{TZS:0});
assert.equal(october.reconciliationIssues,0);

// Expense policy regression: payroll, obligations and expenditure-register
// rows are operational records only. Partner-entered manual expenses alone
// feed Operating Expenses and reduce cash, exactly once.
global._fdAllEntries.push(
  {id:'auto-register-expense',date:'2026-10-05',amount:200000,status:'verified',tx_type:'expenditure'},
  {id:'auto-obligation',date:'2026-10-06',amount:300000,status:'approved',tx_type:'expenditure'}
);
global._fdAllPayroll.push(
  {id:'auto-payroll-expense',date:'2026-10-07',net_salary:1100000,total_employer_cost:1300000,status:'approved'}
);
global._fdAllOfficeExpenses.push(
  {id:'auto-office-expense',date:'2026-10-08',amount:200000,status:'approved'}
);
global._fdAllManual.push(
  {id:'manual-salary-payment',status:'approved',tx_type:'expenditure',date:'2026-10-07',amount:1100000,currency:'TZS',description:'Partner-recorded salary payment'},
  {id:'manual-utilities-payment',status:'approved',tx_type:'expenditure',date:'2026-10-08',amount:200000,currency:'TZS',description:'Partner-recorded utilities payment'},
  {id:'pending-expense-not-approved',status:'pending',tx_type:'expenditure',date:'2026-10-09',amount:900000,currency:'TZS'},
  {id:'cancelled-expense',status:'approved',tx_type:'expenditure',date:'2026-10-10',amount:800000,currency:'TZS',status_detail:'cancelled'}
);
global._fdAllManual[global._fdAllManual.length-1].status='cancelled';
const expensePolicy=global.MOLMSFinanceV16.audit();
assert.deepEqual(expensePolicy.expenses,{TZS:1300000}); // two approved October manual expenses; September expense is outside the selected period
assert.deepEqual(expensePolicy.cash,{TZS:4983600}); // cumulative recorded movements; prior invoice receipts and manual cash transactions carry forward
assert.deepEqual(expensePolicy.cashAvailable,{TZS:-1299400}); // selected-period receipts less all approved manual outflows
assert.match(expensePolicy.cashAvailablePolicy,/historical periods show cumulative recorded ledger movements without claiming a reconciled balance/);


// An estimated payment date must not be counted as verified cash, but the
// recorded settlement still reduces the invoice balance for its issue month.
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'pay-earsc-estimated',invoice_id:'earsc',payment_date:'2026-08-27',cash_amount:3500000,withholding_tax_amount:0,payment_date_is_estimated:true,entry_origin:'legacy_reconciliation'}
]);
selectedPeriod={start:'2026-08-01',end:'2026-08-31',monthStr:'2026-08'};
const augustEstimatedSettlement=global.MOLMSFinanceV16.audit();
const estimatedEarsc=global.MOLMSFinanceV16.periodClientRows().find(r=>r.id==='earsc');
assert.equal(estimatedEarsc.outstanding,3500000); // the estimated settlement reduces this invoice balance
assert.deepEqual(augustEstimatedSettlement.collected,{TZS:0}); // estimated-date cash is excluded from verified cash
assert.equal(global.MOLMSFinanceV16.paymentIntegrity(global._fdAllInvoices.find(i=>i.id==='earsc')).estimated,true);

console.log('financial-dashboard-v16 reconciliation + estimated-date receivables + October payment-date + manual-expense-only regression: PASS');

// Regression: WHT may be recorded as a separate zero-cash ledger row.
// It settles the invoice but must never inflate cash received.
global._fdAllInvoices.push({
  id:'split-wht-test',invoice_type:'tax',status:'paid',client_name:'Split WHT test',
  currency:'TZS',invoice_date:'2026-09-14',total_due:150,amount_paid:100,
  withholding_tax_amount:50
});
selectedPeriod={start:'2026-09-01',end:'2026-09-30',monthStr:'2026-09'};
// Isolate this ledger-only test from manual receipts created by earlier fixtures.
global._fdAllManual=[];
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'split-wht-cash',invoice_id:'split-wht-test',payment_date:'2026-09-14',cash_amount:100,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'split-wht-tax',invoice_id:'split-wht-test',payment_date:'2026-09-14',cash_amount:0,withholding_tax_amount:50,payment_date_is_estimated:false,entry_origin:'manual'}
]);
const splitWht=global.MOLMSFinanceV16.audit();
assert.deepEqual(splitWht.collected,{TZS:100}); // cash excludes the WHT-only ledger row
assert.deepEqual(splitWht.withholdingTax,{TZS:50}); // WHT remains separately reported
const splitRow=global.MOLMSFinanceV16.periodClientRows().find(r=>r.client==='Split WHT test');
assert.equal(splitRow.paid,150); // cash + WHT settles the invoice
assert.equal(splitRow.outstanding,0);
console.log('split cash + WHT-only ledger row regression: PASS');


 // Executive snapshot renderer contract: V16 owns the only KPI render path.
 const source = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
 const v16Source = source('js/financial-dashboard-v16.js');
 const simpleSource = source('js/financial-dashboard-simple-v1.js');
 const shellSource = source('index.html');
 assert.match(v16Source, /card\('TOTAL REVENUE'/);
 assert.match(v16Source, /card\('TOTAL EXPENSES'/);
 assert.match(v16Source, /card\('CASH AVAILABLE'/);
 assert.match(v16Source, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(v16Source, /fdKpiRow>div:nth-child\(3\)\{display:block!important/);
 assert.match(v16Source, /function applyExecutiveSnapshotLayout\(\)/);
 assert.match(v16Source, /#page-findash div:has\(> #fdKpiRow\).*width:100%/);
 assert.match(v16Source, /return cards\.every\(\(el,index\)=>String\(el\.textContent\|\|''\)\.toUpperCase\(\)\.includes\(approvedKpiLabels\[index\]\)\)/);
 assert.match(v16Source, /set\(parent,'flex','1 1 100%'\)/);
 assert.match(v16Source, /set\(el,'grid-area','1 \/ '\+column\+' \/ 2 \/ '\+\(column\+1\)\)/);
 assert.match(v16Source, /sortedCards=cards\.slice\(\)\.sort\(\(a,b\)=>/);
 // Breakdown details are an allowed fourth grid child, never a fourth KPI card.
 assert.match(v16Source, /Array\.from\(host\.children\)\.filter\(el=>el\.matches\('\[data-finance-detail\]'\)\)/);
 assert.match(v16Source, /const detailsPanel=q\('fdKpiDetailsPanel'\)/);
 assert.match(v16Source, /set\(detailsPanel,'grid-column','1 \/ -1'\)/);
 assert.doesNotMatch(simpleSource, /enforceKpiOrder|renderSnapshot/);
 assert.doesNotMatch(simpleSource, /#fdKpiRow/);
 assert.doesNotMatch(shellSource, /KpiLockV1|KpiGuardV2/);
 console.log('single-owner three-card executive snapshot contract: PASS');


// Regression: partner allowances and loan principal repayments entered under
// Other must be excluded from operating expenses while still reducing cash.
global._fdAllManual = [
  {id:'ordinary-rent',status:'approved',tx_type:'expenditure',date:'2026-10-01',category:'Rent & Office Management',description:'October rent',amount:2000000,currency:'TZS'},
  {id:'ordinary-salary',status:'approved',tx_type:'expenditure',date:'2026-10-02',category:'Other',description:'October salaries',amount:1050000,currency:'TZS'},
  {id:'partner-allowance',status:'approved',tx_type:'expenditure',date:'2026-10-03',category:'Partner Allowances',description:'Monthly allowance',amount:200000,currency:'TZS'},
  {id:'partner-drawings',status:'approved',tx_type:'drawing',date:'2026-10-04',category:'Partner Drawings',description:'Partner drawing',amount:5000000,currency:'TZS'},
  {id:'loan-monthly',status:'approved',tx_type:'expenditure',date:'2026-10-05',category:'Other',description:'Loan monthly repayment',amount:700000,currency:'TZS'},
  {id:'loan-reverse-order',status:'approved',tx_type:'expenditure',date:'2026-10-06',category:'Other',description:'Monthly loan repayment',amount:500000,currency:'TZS'},
  {id:'loan-payment-of',status:'approved',tx_type:'expenditure',date:'2026-10-06',category:'Other',description:'Payment of loan',amount:300000,currency:'TZS'},
  {id:'usd-rent',status:'approved',tx_type:'expenditure',date:'2026-10-07',category:'Rent & Office Management',description:'Office rent',amount:1200,currency:'USD'},
  {id:'usd-drawing',status:'approved',tx_type:'drawing',date:'2026-10-08',category:'Partner Drawings',description:'Partner allowance',amount:800,currency:'USD'}
];
selectedPeriod={start:'2026-10-01',end:'2026-10-31',monthStr:'2026-10'};
const classified=global.MOLMSFinanceV16.audit();
assert.deepEqual(classified.expenses,{TZS:3050000,USD:1200});
assert.equal(classified.cash.TZS,-9749900); // recorded receipts less all TZS outflows; ledger starts at earliest available transaction
console.log('partner allowance + loan monthly repayment classification regression: PASS');


// Channel allocation regression: invoice cash is assigned to the invoice's
// designated bank account; manual transactions follow payment_method; WHT,
// pending entries and unknown payment methods never inflate bank balances.
global._fdAllInvoices = [{
  id:'bank-tzs',invoice_type:'tax',status:'issued',client_name:'Bank test',
  currency:'TZS',invoice_date:'2026-11-01',total_due:2000,amount_paid:0,
  bank_account_id:'da880fe2-70dc-494a-99de-527102ba3231'
}];
global._fdAllManual = [
  {id:'cash-receipt',status:'approved',approval_status:'approved',is_approved:true,tx_type:'revenue',date:'2026-11-02',amount:500,currency:'TZS',payment_method:'Cash'},
  {id:'bank-outflow',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-03',amount:100,currency:'TZS',payment_method:'Bank Transfer'},
  {id:'mobile-receipt',status:'approved',approval_status:'approved',is_approved:true,tx_type:'revenue',date:'2026-11-04',amount:200,currency:'TZS',payment_method:'Mobile Money'},
  {id:'missing-method',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-05',amount:50,currency:'TZS'},
  {id:'pending-advance',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-06',amount:285,currency:'TZS',category:'Petty Cash',remarks:'Advance pending acquittal'},
  {id:'partner-drawing',status:'approved',approval_status:'approved',is_approved:true,tx_type:'drawing',date:'2026-11-07',amount:50,currency:'TZS',payment_method:'Mobile Money'},
  {id:'loan-repayment',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-08',amount:75,currency:'TZS',category:'Loan Repayment',payment_method:'Bank Transfer'},
  {id:'pending-bank-outflow',status:'pending',tx_type:'expenditure',date:'2026-11-09',amount:900,currency:'TZS',payment_method:'Bank Transfer'}
];
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'bank-cash',invoice_id:'bank-tzs',payment_date:'2026-11-01',cash_amount:1000,withholding_tax_amount:100,payment_date_is_estimated:false,entry_origin:'manual'}
]);
selectedPeriod={start:'2026-11-01',end:'2026-11-30',monthStr:'2026-11'};
const channelAudit=global.MOLMSFinanceV16.audit();
assert.deepEqual(channelAudit.cashAvailable,{TZS:1140}); // invoice cash + manual revenue less every approved manual outflow, irrespective of channel or classification
assert.deepEqual(channelAudit.expenses,{TZS:150}); // pending advances, drawings and loan principal are excluded from operating expenses only
assert.deepEqual(channelAudit.newReceivables,{TZS:900}); // unpaid invoice balance remains a receivable; only recorded cash + WHT settle it
assert.deepEqual(channelAudit.cashChannels,{bank:{},cash:{},mobileMoney:{},unallocated:{},bankAccounts:{}});
assert.deepEqual(channelAudit.bankAccounts,{});
console.log('consolidated ledger cash reconciliation regression: PASS');


// November 2026 production-policy reconciliation regression. Manual client receipts
// include a linked receivable instalment (cash collection, not fresh recognised revenue).
// Partner allowance entered as expenditure remains counted once in the expenditure line.
global._fdAllInvoices = [
  {id:'nov-invoice',invoice_type:'tax',status:'issued',client_name:'November invoice client',currency:'TZS',invoice_date:'2026-11-01',total_due:6000000,amount_paid:0},
  {id:'nov-usd-invoice',invoice_type:'tax',status:'issued',client_name:'November USD invoice client',currency:'USD',invoice_date:'2026-11-01',total_due:2750,amount_paid:0}
];
global._fdAllManual = [
  {id:'nov-manual-mama',status:'approved',approval_status:'approved',is_approved:true,tx_type:'revenue',date:'2026-11-04',amount:1000000,currency:'TZS',receivable_parent_id:'mama',receivable_client_name:'Mama Chitemo'},
  {id:'nov-manual-deo',status:'approved',approval_status:'approved',is_approved:true,tx_type:'revenue',date:'2026-11-16',amount:1500000,currency:'TZS',counterparty:'Deogratius'},
  {id:'nov-expense',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-04',amount:1485000,currency:'TZS'},
  {id:'nov-drawings',status:'approved',approval_status:'approved',is_approved:true,tx_type:'drawing',date:'2026-11-04',amount:5200000,currency:'TZS'},
  {id:'nov-loan',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-04',category:'Loan Repayment',description:'Loan repayment',amount:700000,currency:'TZS'},
  {id:'nov-usd-outflow',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-11-04',amount:2650,currency:'USD'}
];
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'nov-invoice-cash',invoice_id:'nov-invoice',payment_date:'2026-11-14',cash_amount:4923500,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'},
  {id:'nov-usd-invoice-cash',invoice_id:'nov-usd-invoice',payment_date:'2026-11-14',cash_amount:2750,withholding_tax_amount:0,payment_date_is_estimated:false,entry_origin:'manual'}
]);
selectedPeriod={start:'2026-11-01',end:'2026-11-30',monthStr:'2026-11'};
const novemberCash=global.MOLMSFinanceV16.audit();
assert.deepEqual(novemberCash.cashAvailable,{TZS:38500,USD:100});
console.log('November 2026 cash available reconciliation regression: PASS');

// December must inherit the full November closing balance in both currencies,
// even where December has not yet recorded any receipts or outflows.
selectedPeriod={start:'2026-12-01',end:'2026-12-31',monthStr:'2026-12'};
const decemberCarryForward=global.MOLMSFinanceV16.audit();
assert.deepEqual(decemberCarryForward.cash,{TZS:38500,USD:100});
assert.deepEqual(decemberCarryForward.cashAvailable,{TZS:38500,USD:100});
assert.match(decemberCarryForward.cashAvailablePolicy,/December 2026 closing cash carries forward the recorded 30 November baseline/);
console.log('December 2026 TZS + USD opening cash carry-forward regression: PASS');


// Historical periods auto-reconcile against their available ledger records.
// A missing independently verified opening bank balance must not, by itself,
// force the financial status to "Needs Reconciliation" or "Critical".
global._fdAllInvoices = [];
global._fdAllManual = [
  {id:'historical-expense',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-07-10',amount:100,currency:'TZS'}
];
global.MOLMSFinanceV16.setPaymentRowsForTest([]);
selectedPeriod={start:'2026-07-01',end:'2026-07-31',monthStr:'2026-07'};
const historicalStatus=global.MOLMSFinanceV16.financialStatusSnapshot();
assert.equal(historicalStatus.confirmedCarryForward,false);
assert.equal(historicalStatus.level,'Healthy'); // no ledger or approval exception
assert.equal(historicalStatus.cash,-100); // negative monthly movement is not mislabelled as negative cash balance

// After the confirmed November baseline, the normal carried-forward cash
// position remains subject to the negative-cash check.
selectedPeriod={start:'2026-12-01',end:'2026-12-31',monthStr:'2026-12'};
global._fdAllManual = [];
const decemberStatus=global.MOLMSFinanceV16.financialStatusSnapshot();
assert.equal(decemberStatus.confirmedCarryForward,true);
assert.equal(decemberStatus.level,'Healthy');
console.log('financial status auto-reconciliation regression: PASS');


// Monthly reconciliation summary uses the same ledger rules as the dashboard:
// WHT is excluded, duplicate manual receipts are suppressed, and only approved
// manual cash transactions contribute to the net movement.
global._fdAllInvoices = [
  {id:'summary-aug',invoice_type:'tax',status:'issued',client_name:'Summary Client',currency:'TZS',invoice_date:'2026-08-01',total_due:5300,amount_paid:5000,withholding_tax_amount:300},
  {id:'summary-dec-tzs',invoice_type:'tax',status:'issued',client_name:'December Client',currency:'TZS',invoice_date:'2026-12-01',total_due:9500,amount_paid:9000,withholding_tax_amount:500},
  {id:'summary-dec-usd',invoice_type:'tax',status:'issued',client_name:'USD Client',currency:'USD',invoice_date:'2026-12-01',total_due:250,amount_paid:250}
];
global._fdAllManual = [
  {id:'summary-duplicate',status:'approved',approval_status:'approved',is_approved:true,tx_type:'revenue',date:'2026-08-05',amount:5000,currency:'TZS',counterparty:'Summary Client'},
  {id:'summary-manual-receipt',status:'approved',approval_status:'approved',is_approved:true,tx_type:'revenue',date:'2026-08-06',amount:1000,currency:'TZS',counterparty:'Walk-in'},
  {id:'summary-aug-outflow',status:'approved',approval_status:'approved',is_approved:true,tx_type:'expenditure',date:'2026-08-07',amount:2000,currency:'TZS'},
  {id:'summary-dec-outflow',status:'approved',approval_status:'approved',is_approved:true,tx_type:'drawing',date:'2026-12-07',amount:1500,currency:'TZS'},
  {id:'summary-cancelled',status:'cancelled',approval_status:'cancelled',is_approved:false,tx_type:'expenditure',date:'2026-12-08',amount:999999,currency:'TZS'}
];
global.MOLMSFinanceV16.setPaymentRowsForTest([
  {id:'summary-aug-payment',invoice_id:'summary-aug',payment_date:'2026-08-05',cash_amount:5000,withholding_tax_amount:300,payment_date_is_estimated:false},
  {id:'summary-dec-tzs-payment',invoice_id:'summary-dec-tzs',payment_date:'2026-12-05',cash_amount:9000,withholding_tax_amount:500,payment_date_is_estimated:false},
  {id:'summary-dec-usd-payment',invoice_id:'summary-dec-usd',payment_date:'2026-12-06',cash_amount:250,withholding_tax_amount:0,payment_date_is_estimated:false}
]);
const monthlySummary=global.MOLMSFinanceV16.cashReconciliationSummary();
assert.equal(monthlySummary.months.length,6);
assert.deepEqual(monthlySummary.months[1].invoiceCash,{TZS:5000});
assert.deepEqual(monthlySummary.months[1].manualCash,{TZS:1000});
assert.deepEqual(monthlySummary.months[1].outflows,{TZS:2000});
assert.deepEqual(monthlySummary.months[1].net,{TZS:4000});
assert.deepEqual(monthlySummary.months[5].net,{TZS:7500,USD:250});
assert.deepEqual(monthlySummary.decemberClosing,{TZS:46000,USD:350});
console.log('July-December monthly cash reconciliation display regression: PASS');
