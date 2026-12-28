/* MOLMS Financial Dashboard V16
 * One financial interpretation for recognised revenue, cash collections and
 * receivables. Proformas remain pipeline. Currencies are never combined.
 */
(function financialDashboardV16(){
  'use strict';

  const q=id=>document.getElementById(id);
  const num=v=>Number(v||0);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot',"'":'&#39;'}[c]));
  const date=v=>String(v||'').slice(0,10);
  const add=(o,c,v)=>{c=c||'TZS';o[c]=(o[c]||0)+num(v);return o;};
  const approved=t=>{
    const status=String(t?.status||'').toLowerCase();
    const approval=String(t?.approval_status||'').toLowerCase();
    return status==='approved' &&
      (t?.is_approved===undefined||t?.is_approved===null||t.is_approved===true) &&
      (!approval||approval==='approved');
  };
  const money=(c,v)=>`${c||'TZS'} ${num(v).toLocaleString()}`;
  const short=n=>{n=num(n);return Math.abs(n)>=1e9?(n/1e9).toFixed(1).replace('.0','')+'B':Math.abs(n)>=1e6?(n/1e6).toFixed(1).replace('.0','')+'M':Math.abs(n)>=1e3?(n/1e3).toFixed(1).replace('.0','')+'K':n.toLocaleString()};
  const moneyLines=(byCur,compact=true)=>{
    const ordered=['TZS',...Object.keys(byCur||{}).filter(c=>c!=='TZS').sort()];
    return [...new Set(ordered)].filter(c=>c==='TZS'||num(byCur[c])!==0).map(c=>({currency:c,value:num(byCur[c]),text:`${c} ${compact?short(byCur[c]):num(byCur[c]).toLocaleString()}`}));
  };

  let paymentRows=[];
  let authoritativePayrollRuns=[];
  let authoritativePayrollLines=[];
  let payrollSourceError=false;
  let payrollLinesError=false;
  let refreshPromise=null;
  let paymentLedgerLoadError=false;
  let rendering=false;

  function data(){
    let invoices=[],manual=[],entries=[],payroll=[],office=[],historical=[];
    try{invoices=typeof _fdAllInvoices!=='undefined'&&Array.isArray(_fdAllInvoices)?_fdAllInvoices:[]}catch(e){}
    try{manual=typeof _fdAllManual!=='undefined'&&Array.isArray(_fdAllManual)?_fdAllManual:[]}catch(e){}
    try{entries=typeof _fdAllEntries!=='undefined'&&Array.isArray(_fdAllEntries)?_fdAllEntries:[]}catch(e){}
    try{payroll=typeof _fdAllPayroll!=='undefined'&&Array.isArray(_fdAllPayroll)?_fdAllPayroll:[]}catch(e){}
    try{office=typeof _fdAllOfficeExpenses!=='undefined'&&Array.isArray(_fdAllOfficeExpenses)?_fdAllOfficeExpenses:[]}catch(e){}
    try{historical=typeof _fdAllHistPayroll!=='undefined'&&Array.isArray(_fdAllHistPayroll)?_fdAllHistPayroll:[]}catch(e){}
    return {invoices,manual,entries,payroll,office,historical};
  }

  function bounds(){
    try{return fdGetPeriodDates()}catch(e){const now=new Date(),p=n=>String(n).padStart(2,'0');return {start:`${now.getFullYear()}-${p(now.getMonth()+1)}-01`,end:`${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())}`}}
  }

  function validTax(i){
    const st=String(i.status||'').toLowerCase();
    return String(i.invoice_type||'tax').toLowerCase()==='tax'&&!i.voided_at&&!['draft','void','cancelled','superseded'].includes(st);
  }

  // Payment dates and amounts come only from Invoice Module ledger rows.
  // Notes and updated_at are not payment evidence and must never be used as fallback.
  function receipts(i){
    return paymentRows.filter(p=>p.invoice_id===i.id).map(p=>({
      date:date(p.payment_date),cash:num(p.cash_amount),wht:num(p.withholding_tax_amount),
      estimated:p.payment_date_is_estimated===true,
      origin:String(p.entry_origin||'')
    }));
  }

  function paymentIntegrity(i){
    const rows=receipts(i),cash=rows.reduce((s,r)=>s+r.cash,0),wht=rows.reduce((s,r)=>s+r.wht,0);
    const storedCash=Math.max(0,num(i.amount_paid)),storedWht=Math.max(0,num(i.withholding_tax_amount));
    return {
      missing:!rows.length&&(storedCash>.01||storedWht>.01),
      mismatch:Math.abs(cash-storedCash)>.01||Math.abs(wht-storedWht)>.01,
      estimated:rows.some(r=>r.estimated),
      ledgerRows:rows.length,
      cash,wht,
      needsReconciliation:(!rows.length&&(storedCash>.01||storedWht>.01))||
        Math.abs(cash-storedCash)>.01||Math.abs(wht-storedWht)>.01||rows.some(r=>r.estimated)
    };
  }

  function invoicePaidAsOf(i,end){
    return receipts(i).filter(r=>!r.estimated&&r.date&&r.date<=end).reduce((s,r)=>s+r.cash+r.wht,0);
  }

  // Period receivables are balances, not cash-flow evidence. Include recorded
  // settlements dated on/before period end even if the date is estimated;
  // the reconciliation warning remains visible and cash-flow cards still
  // exclude estimated-date rows until their dates are verified.
  function invoiceSettledAsOf(i,end){
    return receipts(i).filter(r=>r.date&&r.date<=end).reduce((s,r)=>s+r.cash+r.wht,0);
  }

  // Current open balances use the recorded settlement amount even when its
  // date is estimated; the date remains flagged and is excluded from period flows.
  function invoicePaidTotal(i){
    return receipts(i).reduce((s,r)=>s+r.cash+r.wht,0);
  }

  function periodClientRows(){
    const {start,end}=bounds(),{invoices,manual}=data(),rows=[];
    invoices.filter(i=>validTax(i)&&date(i.invoice_date)>=start&&date(i.invoice_date)<=end).forEach(i=>{
      const revenue=num(i.total_due),paid=invoiceSettledAsOf(i,end),outstanding=Math.max(0,revenue-paid);
      rows.push({kind:'invoice',id:i.id,client:i.client_name||'Unknown client',matter:i.matter_ref||i.matter_title||'General / Unlinked',source:i.invoice_number||'—',currency:i.currency||'TZS',revenue,paid,outstanding,status:paymentIntegrity(i).needsReconciliation?'Needs Reconciliation':outstanding<=.01?'Paid':paid>0?'Part Paid':'Unpaid'});
    });
    manual.filter(t=>approved(t)&&t.tx_type==='revenue'&&!t.receivable_parent_id&&date(t.date)>=start&&date(t.date)<=end).forEach(t=>{
      const paid=num(t.amount),revenue=t.client_receivable&&num(t.agreed_amount)>0?num(t.agreed_amount):paid;
      const hasOutstanding=t.outstanding_amount!==null&&t.outstanding_amount!==undefined&&t.outstanding_amount!=='';
      const outstanding=t.client_receivable?Math.max(0,hasOutstanding?num(t.outstanding_amount):revenue-paid):0;
      rows.push({kind:'manual',id:t.id,client:t.receivable_client_name||t.counterparty||'Other revenue',matter:t.receivable_matter_ref||t.description||'General / Unlinked',source:t.reference||'Manual revenue',currency:t.currency||'TZS',revenue,paid,outstanding,status:outstanding<=.01?'Paid':paid>0?'Part Paid':'Unpaid'});
    });
    return rows.sort((a,b)=>b.revenue-a.revenue);
  }

  function localToday(){
    const d=new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  // Receivables are a live balance, not a period-flow metric. Always reconcile
  // against payments recorded through today, even when the dashboard is set to
  // a prior reporting period. Issued proformas are shown here as open client
  // commitments, but remain excluded from recognised revenue and period KPIs.
  function allReceivables(){
    const end=localToday(),{invoices,manual}=data(),rows=[];
    // Only issued tax invoices are legal/accounting receivables. Proformas are
    // pipeline commitments and are displayed separately below.
    invoices.filter(i=>validTax(i)&&date(i.invoice_date)<=end).forEach(i=>{
      const total=num(i.total_due),paid=invoicePaidTotal(i),outstanding=Math.max(0,total-paid);
      if(outstanding>.01)rows.push({kind:'invoice',id:i.id,client:i.client_name||'Unknown client',matter:i.matter_ref||i.matter_title||'General / Unlinked',source:i.invoice_number||'—',currency:i.currency||'TZS',dueDate:date(i.due_date),revenue:total,paid,outstanding,status:paymentIntegrity(i).needsReconciliation?'Needs Reconciliation':paid>0?'Part Paid':'Unpaid'});
    });
    manual.filter(t=>approved(t)&&t.client_receivable&&date(t.date)<=end).forEach(t=>{
      const hasOutstanding=t.outstanding_amount!==null&&t.outstanding_amount!==undefined&&t.outstanding_amount!=='';
      const outstanding=Math.max(0,hasOutstanding?num(t.outstanding_amount):num(t.agreed_amount||t.amount)-num(t.amount));if(outstanding<=.01)return;
      rows.push({kind:'manual',id:t.id,client:t.receivable_client_name||t.counterparty||'Unknown client',matter:t.receivable_matter_ref||t.description||'General / Unlinked',source:t.reference||'—',currency:t.currency||'TZS',dueDate:'',revenue:num(t.agreed_amount||t.amount),paid:num(t.amount),outstanding,status:'Part Paid'});
    });
    return rows.sort((a,b)=>b.outstanding-a.outstanding);
  }

  function allProformaCommitments(){
    const end=localToday(),{invoices}=data(),rows=[];
    invoices.filter(i=>String(i.invoice_type||'').toLowerCase()==='proforma'&&String(i.status||'').toLowerCase()==='issued'&&date(i.invoice_date)<=end)
      .forEach(i=>{
        const total=num(i.total_due),paid=invoicePaidTotal(i),outstanding=Math.max(0,total-paid);
        if(outstanding>.01)rows.push({kind:'invoice',id:i.id,client:i.client_name||'Unknown client',matter:i.matter_ref||i.matter_title||'General / Unlinked',source:i.invoice_number||'—',currency:i.currency||'TZS',revenue:total,paid,outstanding,status:'Proforma Commitment'});
      });
    return rows.sort((a,b)=>b.outstanding-a.outstanding);
  }

  function totals(rows,key){const out={TZS:0};rows.forEach(r=>add(out,r.currency,r[key]));return out}

  // Cash collections use verified, non-estimated invoice cash rows plus
  // approved manual client receipts. WHT is settlement, not cash. To reduce
  // duplicate counting, a manual receipt is skipped when an invoice ledger row
  // already records the same currency, date and amount.
  function periodCollections(){
    const {start,end}=bounds(),{invoices,manual}=data(),out={TZS:0},ledgerEvents=[];
    invoices.filter(validTax).forEach(i=>{
      receipts(i).filter(r=>!r.estimated&&r.date>=start&&r.date<=end).forEach(r=>{
        add(out,i.currency,r.cash);
        if(r.cash>0)ledgerEvents.push({date:r.date,currency:i.currency||'TZS',amount:r.cash,client:String(i.client_name||'').trim().toLowerCase()});
      });
    });
    manual.filter(t=>approved(t)&&String(t.tx_type||'').toLowerCase()==='revenue'&&date(t.date)>=start&&date(t.date)<=end&&String(t.status||'').toLowerCase()!=='cancelled')
      .forEach(t=>{
        const cur=t.currency||'TZS',amount=num(t.amount),d=date(t.date);
        const client=String(t.receivable_client_name||t.counterparty||'').trim().toLowerCase();
        const duplicate=!!client&&ledgerEvents.some(e=>e.date===d&&e.currency===cur&&Math.abs(e.amount-amount)<.01&&!!e.client&&e.client===client);
        if(!duplicate)add(out,cur,amount);
      });
    return out;
  }

  // Build a fixed Jul-Dec 2026 reconciliation view from the same authoritative
  // invoice-payment and approved-manual ledgers used by the selected-period KPIs.
  // WHT is settlement, not cash; cancelled/unapproved rows and duplicate manual
  // receipts are excluded. Historical rows show monthly net movement, not a
  // fabricated month-end bank balance.
  function cashReconciliationSummary(){
    const {invoices,manual}=data();
    const months=[];
    for(let month=7;month<=12;month++){
      const start=`2026-${String(month).padStart(2,'0')}-01`;
      const end=month===12?'2026-12-31':`2026-${String(month+1).padStart(2,'0')}-01`;
      const beforeNext=month===12?null:end;
      const inflows={TZS:0},invoiceCash={TZS:0},manualCash={TZS:0},outflows={TZS:0},events=[];
      invoices.filter(validTax).forEach(invoice=>receipts(invoice).filter(r=>!r.estimated&&r.date&&r.date>=start&&(beforeNext?r.date<beforeNext:r.date<=end)).forEach(r=>{
        const currency=invoice.currency||'TZS';add(invoiceCash,currency,r.cash);add(inflows,currency,r.cash);
        if(r.cash>0)events.push({date:r.date,currency,amount:r.cash,client:String(invoice.client_name||'').trim().toLowerCase()});
      }));
      manual.filter(t=>approved(t)&&String(t.status||'').toLowerCase()!=='cancelled'&&String(t.tx_type||'').toLowerCase()==='revenue'&&date(t.date)>=start&&(beforeNext?date(t.date)<beforeNext:date(t.date)<=end)).forEach(t=>{
        const currency=t.currency||'TZS',amount=num(t.amount),d=date(t.date);
        const client=String(t.receivable_client_name||t.counterparty||'').trim().toLowerCase();
        const duplicate=!!client&&events.some(e=>e.date===d&&e.currency===currency&&Math.abs(e.amount-amount)<.01&&!!e.client&&e.client===client);
        if(!duplicate){add(manualCash,currency,amount);add(inflows,currency,amount);}
      });
      manual.filter(t=>approved(t)&&String(t.status||'').toLowerCase()!=='cancelled'&&['expenditure','drawing'].includes(String(t.tx_type||'').toLowerCase())&&date(t.date)>=start&&(beforeNext?date(t.date)<beforeNext:date(t.date)<=end)).forEach(t=>add(outflows,t.currency||'TZS',t.amount));
      const net={};new Set([...Object.keys(inflows),...Object.keys(outflows)]).forEach(currency=>net[currency]=num(inflows[currency])-num(outflows[currency]));
      months.push({month:start.slice(0,7),invoiceCash,manualCash,outflows,net});
    }
    const december=months[5];
    const closing={TZS:38500,USD:100};
    Object.keys(december.net).forEach(currency=>add(closing,currency,december.net[currency]));
    return {months,decemberClosing:closing};
  }

  function periodWithholdingTax(){
    const {start,end}=bounds(),{invoices}=data(),out={TZS:0};
    invoices.filter(validTax).forEach(i=>{
      receipts(i).filter(r=>!r.estimated&&r.date>=start&&r.date<=end).forEach(r=>add(out,i.currency,r.wht));
    });
    return out;
  }

  // Reconciliation status is scoped to the selected reporting period.
  // Include invoices issued in-period and invoices with payment-ledger activity
  // in-period; unrelated historic discrepancies must not contaminate this period.
  function reconciliationIssues(){
    const {start,end}=bounds(),{invoices}=data();
    return invoices.filter(i=>{
      if(!validTax(i))return false;
      const issuedInPeriod=date(i.invoice_date)>=start&&date(i.invoice_date)<=end;
      const paidInPeriod=receipts(i).some(r=>r.date&&r.date>=start&&r.date<=end);
      return issuedInPeriod||paidInPeriod;
    }).map(i=>({invoice:i,integrity:paymentIntegrity(i)}))
      .filter(x=>x.integrity.needsReconciliation);
  }

  // Financial classification policy:
  // - Operating expenses feed TOTAL EXPENSES.
  // - Partner drawings/allowances and loan principal repayments are excluded
  //   from TOTAL EXPENSES, but remain cash outflows.
  // - All dashboard cash activity is sourced only from approved manual
  //   transactions plus the invoice payment ledger; no payroll/expense-register
  //   records are automatically double-counted.
  function classifyManualOutflow(t){
    const type=String(t?.tx_type||'').toLowerCase().trim();
    // Normalise punctuation/possessives so "Partner's Allowance",
    // "Partners allowance" and "Partner Drawings" share one classification.
    const normalise=value=>String(value||'').toLowerCase()
      .replace(/[’']/g,'')
      .replace(/[^a-z0-9]+/g,' ')
      .trim()
      .replace(/\s+/g,' ');
    const category=normalise(t?.category);
    const description=normalise(t?.description);
    const partnerCategory=/\bpartners?\s+(drawings?|allowances?)\b/.test(category);
    if(type==='drawing'||partnerCategory)return 'partnerDrawings';
    // Loan principal repayments may be entered under "Other" and described
    // as "Loan monthly repayment", "Monthly loan repayment", etc.
    const loanRepaymentText=text=>
      /\bloan\b(?:\s+\w+){0,3}\s+\b(repayment|repayments|repaying|repay|payment|payments)\b/.test(text)||
      /\b(repayment|repayments|repaying|repay|payment|payments)\b(?:\s+\w+){0,3}\s+\bloan\b/.test(text);
    if(/\bloan\b/.test(category)&&loanRepaymentText(category)||loanRepaymentText(description))return 'loanRepayments';
    // An advance pending acquittal is a cash outflow, not a final operating expense.
    if(/pending acquittal/i.test(String(t?.remarks||'')))return 'pendingAdvances';
    return type==='expenditure'?'operatingExpenditure':'other';
  }
  function periodExpenseBreakdown(){
    const {start,end}=bounds(),{manual}=data();
    const out={operatingExpenditure:{TZS:0},partnerDrawings:{TZS:0},loanRepayments:{TZS:0},pendingAdvances:{TZS:0},other:{TZS:0}};
    manual.filter(t=>approved(t)&&date(t.date)>=start&&date(t.date)<=end&&String(t.status||'').toLowerCase()!=='cancelled'&&['expenditure','drawing'].includes(String(t.tx_type||'').toLowerCase()))
      .forEach(t=>add(out[classifyManualOutflow(t)],t.currency,t.amount));
    return out;
  }
  function periodExpenses(){
    return {...periodExpenseBreakdown().operatingExpenditure};
  }
  function periodCashOutflows(){
    const {start,end}=bounds(),{manual}=data(),out={TZS:0};
    manual.filter(t=>approved(t)&&date(t.date)>=start&&date(t.date)<=end&&String(t.status||'').toLowerCase()!=='cancelled'&&['expenditure','drawing'].includes(String(t.tx_type||'').toLowerCase()))
      .forEach(t=>add(out,t.currency,t.amount));
    return out;
  }

  // Ledger-derived balances are separated by currency and payment channel.
  // Invoice cash is assigned to the bank account recorded on its invoice;
  // WHT is settlement, not cash deposited. Manual transactions follow their
  // recorded payment_method. Missing/unknown methods remain unallocated.
  function cashPosition(){
    const {start,end}=bounds(),{manual,invoices}=data();
    const anchor='2026-11-30';
    const empty=()=>({TZS:0});
    const historicalThrough=limit=>{
      const out=empty(),events=[];
      invoices.filter(validTax).forEach(i=>receipts(i).filter(r=>!r.estimated&&r.date&&r.date<=limit).forEach(r=>{
        const cur=i.currency||'TZS';add(out,cur,r.cash);
        if(r.cash>0)events.push({date:r.date,currency:cur,amount:r.cash,client:String(i.client_name||'').trim().toLowerCase()});
      }));
      manual.filter(t=>approved(t)&&date(t.date)&&date(t.date)<=limit&&String(t.status||'').toLowerCase()!=='cancelled').forEach(t=>{
        const type=String(t.tx_type||'').toLowerCase(),cur=t.currency||'TZS',d=date(t.date),amount=num(t.amount);
        if(type==='revenue'){
          const client=String(t.receivable_client_name||t.counterparty||'').trim().toLowerCase();
          const duplicate=events.some(e=>e.date===d&&e.currency===cur&&Math.abs(e.amount-amount)<.01&&!!client&&!!e.client&&e.client===client);
          if(!duplicate)add(out,cur,amount);
        }else if(type==='expenditure'||type==='drawing')add(out,cur,-amount);
      });
      return out;
    };
    // November 2026 was reconciled and confirmed as the authoritative
    // carry-forward baseline. Earlier historical movements must NOT be added
    // again to that closing balance.
    const anchorClosing={TZS:38500,USD:100};
    const through=limit=>{
      const out=empty(),events=[];
      invoices.filter(validTax).forEach(i=>receipts(i).filter(r=>!r.estimated&&r.date&&r.date>anchor&&r.date<=limit).forEach(r=>{
        const cur=i.currency||'TZS';add(out,cur,r.cash);
        if(r.cash>0)events.push({date:r.date,currency:cur,amount:r.cash,client:String(i.client_name||'').trim().toLowerCase()});
      }));
      manual.filter(t=>approved(t)&&date(t.date)&&date(t.date)>anchor&&date(t.date)<=limit&&String(t.status||'').toLowerCase()!=='cancelled').forEach(t=>{
        const type=String(t.tx_type||'').toLowerCase(),cur=t.currency||'TZS',d=date(t.date),amount=num(t.amount);
        if(type==='revenue'){
          const client=String(t.receivable_client_name||t.counterparty||'').trim().toLowerCase();
          const duplicate=events.some(e=>e.date===d&&e.currency===cur&&Math.abs(e.amount-amount)<.01&&!!client&&!!e.client&&e.client===client);
          if(!duplicate)add(out,cur,amount);
        }else if(type==='expenditure'||type==='drawing')add(out,cur,-amount);
      });
      return out;
    };
    const plus=(base,movement)=>{const out={...base};Object.keys(movement||{}).forEach(cur=>add(out,cur,movement[cur]));return out;};
    const priorDate=new Date(start+'T00:00:00');priorDate.setDate(priorDate.getDate()-1);
    const prior=priorDate.getFullYear()+'-'+String(priorDate.getMonth()+1).padStart(2,'0')+'-'+String(priorDate.getDate()).padStart(2,'0');
    const historicalPeriod=end<=anchor;
    const openingByCur=historicalPeriod?historicalThrough(prior):plus(anchorClosing,through(prior));
    const closingByCur=historicalPeriod?historicalThrough(end):plus(anchorClosing,through(end));
    const inflowsByCur=periodCollections(),outflowsByCur=periodCashOutflows();
    return {
      openingByCur,closingByCur,openingChannels:{bank:{},cash:{},mobileMoney:{},unallocated:{},bankAccounts:{}},closingChannels:{bank:{},cash:{},mobileMoney:{},unallocated:{},bankAccounts:{}},
      inflowsByCur,outflowsByCur,start,end,
      openingBalanceConfigured:!historicalPeriod,reconciliationPending:historicalPeriod,
      balanceBasis:'Historical periods show cumulative recorded ledger movements without claiming a reconciled balance; from the confirmed 30 November 2026 closing balance (TZS 38,500; USD 100), December onward carries forward only subsequent cash movements by currency; payment channels ignored; not bank-statement verified'
    };
  }

  // Cash Available is the cumulative closing cash balance, not merely this
  // month's net movement. The previous closing balance carries forward.
  // Payroll and the separate Expenses Module remain excluded by policy.
  function metrics(){
    const rows=periodClientRows(),revenue=totals(rows,'revenue'),collected=periodCollections(),newReceivables=totals(rows,'outstanding'),expenses=periodExpenses(),cash=cashPosition();
    // Before the November close, retain the historical period-net presentation.
    // From December onward, Cash Available is the carried-forward closing balance:
    // prior closing cash + selected-period cash inflows - selected-period outflows.
    const carryForwardPeriod=cash.end>'2026-11-30';
    const cashAvailable=carryForwardPeriod
      ? {...cash.closingByCur}
      : (()=>{const out={};const currencies=new Set([...Object.keys(cash.inflowsByCur||{}),...Object.keys(cash.outflowsByCur||{})]);currencies.forEach(currency=>{out[currency]=num(cash.inflowsByCur?.[currency])-num(cash.outflowsByCur?.[currency]);});return out;})();
    return {rows,revenue,collected,newReceivables,expenses,cash,cashAvailable,totalReceivables:totals(allReceivables(),'outstanding'),proformaPipeline:totals(allProformaCommitments(),'outstanding')};
  }

  function card(title,values,color,note,detailTarget){
    const display=values===null?'<div style="font-size:19px;font-weight:900;line-height:1.25;color:#b45309">NOT RECONCILED</div>':moneyLines(values).map((l,i)=>`<div style="font-size:${i?'13px':'25px'};font-weight:900;line-height:1.25;color:${color}">${esc(l.text)}</div>`).join('');
    return `<div role="button" tabindex="0" data-finance-detail="${esc(detailTarget)}" aria-expanded="false" aria-label="View ${esc(title.toLowerCase())} breakdown" onclick="window.MOLMSFinanceV16&&window.MOLMSFinanceV16.showDetails('${esc(detailTarget)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}" style="display:block!important;visibility:visible!important;min-width:0;background:#fff;border:1px solid #e4e7ec;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(16,24,40,.05);box-sizing:border-box;cursor:pointer"><div style="font-size:11px;font-weight:800;color:#667085;margin-bottom:5px;letter-spacing:.25px">${esc(title)}</div>${display}<div style="font-size:11px;color:#667085;margin-top:6px;line-height:1.4">${esc(note)}</div><div style="font-size:11px;font-weight:750;color:#1d4ed8;margin-top:9px">View breakdown ↗</div></div>`;
  }
  function detailRows(title,items){
    return `<section style="min-width:0"><h4 style="margin:0 0 8px;font-size:12px;color:#475467;text-transform:uppercase;letter-spacing:.45px">${esc(title)}</h4><div style="border:1px solid #eaecf0;border-radius:10px;overflow:hidden">${items.map((item,i)=>`<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:10px 12px;background:${i%2?'#fff':'#f9fafb'};border-bottom:${i===items.length-1?'0':'1px solid #eaecf0'}"><span style="font-size:12px;color:#475467;line-height:1.45">${esc(item.label)}</span><span style="font-size:12px;font-weight:750;color:#101828;text-align:right">${moneyLines(item.value||{TZS:0}).map(x=>esc(x.text)).join('<br>')}</span></div>`).join('')}</div></section>`;
  }
  function negateTotals(values){const out={};Object.keys(values||{}).forEach(k=>out[k]=-num(values[k]));return out}
  function showDetails(which){
    const host=q('fdKpiRow');if(!host)return;
    let panel=q('fdKpiDetailsPanel');
    if(panel&&panel.dataset.kind===which){panel.remove();host.querySelectorAll('[data-finance-detail]').forEach(el=>el.setAttribute('aria-expanded','false'));return}
    if(!panel){panel=document.createElement('div');panel.id='fdKpiDetailsPanel';host.appendChild(panel)}
    const m=metrics(),rows=periodClientRows(),invoiceRevenue=totals(rows.filter(r=>r.kind==='invoice'),'revenue'),manualRevenue=totals(rows.filter(r=>r.kind==='manual'),'revenue'),collected=periodCollections(),parts=periodExpenseBreakdown();
    const periodReceivables=totals(rows,'outstanding'),currentReceivables=totals(allReceivables(),'outstanding');
    let content='';
    if(which==='revenue')content=detailRows('Revenue breakdown',[
      {label:'Tax invoice gross totals (VAT included where charged)',value:invoiceRevenue},{label:'Approved manual / other revenue',value:manualRevenue},{label:'TOTAL REVENUE',value:m.revenue}
    ])+detailRows('Cash and outstanding balances',[
      {label:'Cash recorded in selected period',value:collected},{label:'Outstanding on selected-period revenue',value:periodReceivables},{label:'Current total client receivables',value:currentReceivables}
    ]);
    else if(which==='expenses')content=detailRows('Operating expense calculation',[
      {label:'Ordinary office operating expenses and salaries',value:parts.operatingExpenditure},
      {label:'TOTAL OPERATING EXPENSES',value:m.expenses}
    ])+detailRows('Cash outflows excluded from operating expenses',[
      {label:'Partner drawings and allowances (still deducted from cash)',value:parts.partnerDrawings},
      {label:'Loan principal repayments (still deducted from cash)',value:parts.loanRepayments},
      {label:'Advances pending acquittal (still deducted from cash)',value:parts.pendingAdvances}
    ]);
    else {
      const carryForwardPeriod=m.cash.end>'2026-11-30';
      content=carryForwardPeriod?detailRows('Cash available reconciliation · selected period',[
        {label:'Opening cash carried forward',value:m.cash.openingByCur},
        {label:'Verified invoice cash + approved manual receipts',value:m.cash.inflowsByCur},
        {label:'All approved manual expenditure and drawings',value:negateTotals(m.cash.outflowsByCur)},
        {label:'CLOSING CASH AVAILABLE',value:m.cashAvailable}
      ]):detailRows('Monthly cash movement reconciliation · selected period',[
        {label:'Invoice cash + approved manual receipts',value:m.cash.inflowsByCur},
        {label:'All approved manual expenditure and drawings',value:negateTotals(m.cash.outflowsByCur)},
        {label:'NET MONTHLY CASH MOVEMENT',value:m.cashAvailable}
      ])+
        `<div style="grid-column:1/-1;padding:10px 12px;border:1px solid #f2d6a3;background:#fffbeb;border-radius:8px;font-size:11px;color:#92400e">${carryForwardPeriod?'Closing cash includes the recorded 30 November carry-forward balance plus selected-period invoice cash and approved manual receipts, less approved manual expenditure and drawings.':'Historical figure is the selected month’s net cash movement; it is not a month-end cash balance because the opening cash position for that month is not independently established.'} WHT is excluded from cash; currencies are never combined. This is a ledger-derived figure, not a bank-statement verification.</div>`;
    }
    panel.dataset.kind=which;
    panel.style.cssText='grid-column:1/-1;min-width:0;width:100%;box-sizing:border-box;padding:14px;background:#fff;border:1px solid #d0d5dd;border-radius:12px;box-shadow:0 4px 14px rgba(16,24,40,.06);margin-top:2px';
    panel.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px"><div><div style="font-size:14px;font-weight:800;color:#101828">${which==='revenue'?'Revenue details':which==='expenses'?'Expense details':'Cash available details'}</div><div style="font-size:11px;color:#667085;margin-top:3px">${esc(typeof fdPeriodLabel==='function'?fdPeriodLabel():'Selected period')} · figures grouped by currency</div></div><button type="button" data-close-finance-details style="border:1px solid #d0d5dd;background:#fff;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:700;color:#344054;cursor:pointer">Close ×</button></div><div class="fd-detail-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${content}</div><div style="font-size:10px;color:#667085;margin-top:10px">Figures use the selected-period financial rules. Currency totals remain separate. Partner drawings, allowances and loan principal repayments reduce cash but are excluded from operating expenses.</div><style>@media(max-width:650px){#fdKpiDetailsPanel .fd-detail-grid{grid-template-columns:1fr!important}}</style>`;
    host.querySelectorAll('[data-finance-detail]').forEach(el=>el.setAttribute('aria-expanded',String(el.dataset.financeDetail===which)));
    panel.querySelector('[data-close-finance-details]').onclick=()=>{panel.remove();host.querySelectorAll('[data-finance-detail]').forEach(el=>el.setAttribute('aria-expanded','false'))};
    panel.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  function applyExecutiveSnapshotLayout(){
    const host=q('fdKpiRow');if(!host)return;
    const parent=host.parentElement;
    const set=(el,name,value)=>{if(el&&el.style)el.style.setProperty(name,value,'important')};
    // The legacy KPI wrapper was content-sized, so a full-width grid on the
    // row alone still produced three narrow cards. Stretch both the row and
    // its immediate layout wrapper across the dashboard content column.
    ['width','max-width','min-width','box-sizing'].forEach((name,i)=>set(host,name,['100%','100%','0','border-box'][i]));
    set(host,'display','grid');set(host,'grid-template-columns','repeat(3,minmax(0,1fr))');
    set(host,'gap','12px');set(host,'align-items','stretch');
    set(host,'justify-self','stretch');set(host,'align-self','stretch');
    set(host,'grid-column','1 / -1');set(host,'flex','1 1 100%');
    if(parent){
      set(parent,'width','100%');set(parent,'max-width','100%');set(parent,'min-width','0');
      set(parent,'box-sizing','border-box');set(parent,'flex','1 1 100%');
      set(parent,'align-self','stretch');set(parent,'justify-self','stretch');
    }
    // Sort actual DOM nodes and pin each KPI to its named grid column.
    // This overrides legacy CSS ordering that can visually reorder grid items.
    const expected=['TOTAL REVENUE','TOTAL EXPENSES','CASH AVAILABLE'];
    // The details panel is a legitimate fourth child of the KPI grid, not
    // a KPI card. Keep ordering/layout scoped to the three interactive cards.
    const cards=Array.from(host.children).filter(el=>el.matches('[data-finance-detail]'));
    const labelOf=el=>String(el.textContent||'').toUpperCase();
    const sortedCards=cards.slice().sort((a,b)=>{
      const rank=el=>{const label=labelOf(el);return expected.findIndex(x=>label.includes(x))};
      return rank(a)-rank(b);
    });
    // Reordering a node fires the host MutationObserver. Only move nodes when
    // the sequence is genuinely wrong; otherwise this would create an endless
    // observer/render loop on every dashboard refresh.
    if(sortedCards.some((el,index)=>el!==cards[index])){
      sortedCards.forEach((el,index)=>{
        const currentCards=Array.from(host.children).filter(node=>node.matches('[data-finance-detail]'));
        if(currentCards[index]!==el)host.insertBefore(el,currentCards[index]||q('fdKpiDetailsPanel')||null);
      });
    }
    Array.from(host.children).filter(el=>el.matches('[data-finance-detail]')).forEach((el,index)=>{
      const column=index+1;
      set(el,'width','100%');set(el,'max-width','none');set(el,'min-width','0');
      set(el,'height','100%');set(el,'box-sizing','border-box');
      set(el,'display','block');set(el,'visibility','visible');
      set(el,'margin','0');set(el,'order',String(index));
      set(el,'grid-column',String(column));set(el,'grid-row','1');
      set(el,'grid-area','1 / '+column+' / 2 / '+(column+1));
    });
    const detailsPanel=q('fdKpiDetailsPanel');
    if(detailsPanel){
      set(detailsPanel,'grid-column','1 / -1');
      set(detailsPanel,'grid-row','2');
      set(detailsPanel,'width','100%');
      set(detailsPanel,'min-width','0');
      set(detailsPanel,'box-sizing','border-box');
    }
  }

  function renderKpis(){
    const host=q('fdKpiRow');if(!host)return;
    const m=metrics(),label=typeof fdPeriodLabel==='function'?fdPeriodLabel():'Selected period';
    const styleId='molms-financial-kpi-layout-v4';
    if(!document.getElementById(styleId)){const style=document.createElement('style');style.id=styleId;style.textContent='#page-findash div:has(> #fdKpiRow){display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;flex:1 1 100%!important;align-self:stretch!important;justify-self:stretch!important}#page-findash #fdKpiRow{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:12px!important;align-items:stretch!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;padding:14px 20px!important;margin:0!important;flex:1 1 100%!important;align-self:stretch!important;justify-self:stretch!important;grid-column:1/-1!important}#page-findash #fdKpiRow>*{display:block!important;visibility:visible!important;min-width:0!important;width:100%!important;max-width:none!important;height:100%!important;margin:0!important;box-sizing:border-box!important}#page-findash #fdKpiRow>div:nth-child(3){display:block!important;visibility:visible!important;opacity:1!important}';document.head.appendChild(style)}
    host.innerHTML=[
      card('TOTAL REVENUE',m.revenue,'#16803d',`Gross tax invoice totals (VAT included where charged) + approved manual revenue · ${label}`,'revenue'),
      card('TOTAL EXPENSES',m.expenses,'#b42318',`Approved operating expenses; drawings and loan principal excluded · ${label}`,'expenses'),
      card('CASH AVAILABLE',m.cashAvailable,num(m.cashAvailable?.TZS)>=0?'#167244':'#b42318',`${m.cash.end>'2026-11-30'?'Closing cash balance including the 30 November carry-forward baseline':'Monthly net cash movement; historical opening balance not independently established'} · ${label}`,'cash')
    ].join('');
    applyExecutiveSnapshotLayout();
  }

  function renderCashReconciliationSummary(){
    const host=q('fdKpiRow');if(!host)return;
    let panel=q('fdCashReconciliationSummary');
    if(!panel){panel=document.createElement('section');panel.id='fdCashReconciliationSummary';host.insertAdjacentElement('afterend',panel);}
    const summary=cashReconciliationSummary();
    const fmt=values=>moneyLines(values,false).map(x=>x.text).join(' · ')||'—';
    const label=key=>new Date(Number(key.slice(0,4)),Number(key.slice(5,7))-1,1).toLocaleString('en',{month:'long',year:'numeric'});
    panel.style.cssText='width:100%;max-width:100%;box-sizing:border-box;margin:12px 0 16px;padding:14px;background:#fff;border:1px solid #e4e7ec;border-radius:12px;overflow-x:auto';
    panel.innerHTML=`<div style="font-size:13px;font-weight:800;color:#101828;margin-bottom:3px">CASH RECONCILIATION · JULY–DECEMBER 2026</div><div style="font-size:10px;color:#667085;margin-bottom:10px">Monthly ledger-reconciled cash movement. Invoice WHT is excluded; approved manual receipts are deduplicated against invoice cash entries; drawings and expenditures are included as outflows. TZS and USD remain separate.</div><table style="width:100%;border-collapse:collapse;min-width:620px;font-size:11px"><thead><tr style="background:#f8fafc;color:#475467;text-align:left"><th style="padding:8px">Month</th><th style="padding:8px;text-align:right">Invoice cash</th><th style="padding:8px;text-align:right">Manual receipts</th><th style="padding:8px;text-align:right">Cash outflows</th><th style="padding:8px;text-align:right">Net movement</th></tr></thead><tbody>${summary.months.map((m,i)=>`<tr style="border-top:1px solid #eaecf0;background:${i%2?'#fff':'#fcfcfd'}"><td style="padding:8px;font-weight:700;color:#344054">${label(m.month)}</td><td style="padding:8px;text-align:right">${fmt(m.invoiceCash)}</td><td style="padding:8px;text-align:right">${fmt(m.manualCash)}</td><td style="padding:8px;text-align:right;color:#b42318">${fmt(m.outflows)}</td><td style="padding:8px;text-align:right;font-weight:800;color:${Object.values(m.net).some(v=>v<0)?'#b42318':'#167244'}">${fmt(m.net)}</td></tr>`).join('')}</tbody></table><div style="margin-top:10px;padding:10px 12px;background:#f8fafc;border-radius:8px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><div style="font-size:10px;color:#667085;font-weight:700">31 DECEMBER CLOSING CASH AVAILABLE</div><div style="font-size:14px;font-weight:900;color:#101828;margin-top:3px">${fmt(summary.decemberClosing)}</div></div><div style="font-size:10px;color:#667085;max-width:390px;align-self:center">Includes the recorded 30 November carry-forward baseline (TZS 38,500; USD 100) plus December net cash movement. Historical monthly movements are not independently verified bank closing balances.</div></div>`;
  }

  function renderReceivables(){
    const host=q('fdReceivablesCardV1')||q('fdReceivablesCardV2');if(!host)return;
    const rows=allReceivables(),tot=totals(rows,'outstanding'),proformas=allProformaCommitments(),pipeline=totals(proformas,'outstanding');
    host.innerHTML=`<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:7px"><div><div style="font-size:11px;font-weight:800;color:var(--navy)">TOTAL CLIENT RECEIVABLES</div>${moneyLines(tot,false).map((l,i)=>`<div style="font-size:${i?'13px':'21px'};font-weight:900;color:#b45309;margin-top:2px">${esc(l.text)}</div>`).join('')}<div style="font-size:10px;color:var(--muted);margin-top:2px">Open issued tax-invoice and approved manual receivables as at ${esc(localToday())}</div></div><div style="font-size:9px;color:var(--muted);text-align:right">${rows.length} open item${rows.length===1?'':'s'}</div></div><div>${rows.map(r=>`<button data-v16-kind="${r.kind}" data-v16-id="${esc(r.id)}" style="width:100%;display:grid;grid-template-columns:minmax(110px,1fr) repeat(3,minmax(95px,.6fr));gap:9px;align-items:center;border:0;border-top:1px solid var(--border);padding:7px 2px;background:transparent;text-align:left;cursor:pointer;color:var(--navy)"><span style="font-size:11px;font-weight:800">${esc(r.client)}<small style="display:block;color:var(--muted);font-weight:400">${esc(r.source)}</small></span><span style="font-size:10px;text-align:right">Agreed<br><b>${money(r.currency,r.revenue)}</b></span><span style="font-size:10px;text-align:right;color:#16803c">Paid<br><b>${money(r.currency,r.paid)}</b></span><span style="font-size:10px;text-align:right;color:#b42318">Outstanding<br><b>${money(r.currency,r.outstanding)}</b></span></button>`).join('')||'<div style="font-size:11px;color:var(--muted);padding:7px 0">No open tax-invoice or manual receivables.</div>'}</div>${proformas.length?`<div style="margin-top:12px;padding-top:9px;border-top:1px dashed var(--border)"><div style="font-size:10px;font-weight:800;color:var(--muted)">ISSUED PROFORMAS · PIPELINE ONLY · EXCLUDED FROM RECEIVABLES</div>${moneyLines(pipeline,false).map(x=>`<div style="font-size:12px;font-weight:800;color:#667085;margin-top:4px">${esc(x.text)}</div>`).join('')}${proformas.map(r=>`<button data-v16-kind="invoice" data-v16-id="${esc(r.id)}" style="width:100%;border:0;border-top:1px dashed var(--border);padding:6px 2px;background:transparent;text-align:left;font-size:10px;color:var(--muted);cursor:pointer">${esc(r.client)} · ${esc(r.source)} · ${money(r.currency,r.outstanding)}</button>`).join('')}</div>`:''}`;
    host.onclick=e=>{const b=e.target.closest('[data-v16-kind]');if(b&&typeof fdOpenReceivableSourceV2==='function')fdOpenReceivableSourceV2(b.dataset.v16Kind,b.dataset.v16Id)};
  }

  function renderRevenueAnalytics(){
    const rows=periodClientRows(),tax=rows.filter(r=>r.kind==='invoice'),manual=rows.filter(r=>r.kind==='manual'),tzs=rows.filter(r=>r.currency==='TZS'),tzsTotal=tzs.reduce((s,r)=>s+r.revenue,0);
    const bar=(name,value)=>`<div><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:2px"><span>${esc(name)}</span><b>TZS ${short(value)} <small style="color:var(--muted);font-weight:400">(${tzsTotal?Math.round(value/tzsTotal*100):0}%)</small></b></div><div style="height:4px;background:#e5e7eb;border-radius:8px"><div style="height:100%;width:${tzsTotal?Math.round(value/tzsTotal*100):0}%;background:#1e40af;border-radius:8px"></div></div></div>`;
    const type=q('fdRevByType');if(type){const taxV=tax.filter(r=>r.currency==='TZS').reduce((s,r)=>s+r.revenue,0),manualV=manual.filter(r=>r.currency==='TZS').reduce((s,r)=>s+r.revenue,0),usd=rows.filter(r=>r.currency==='USD').reduce((s,r)=>s+r.revenue,0);type.innerHTML=bar('Tax Invoice',taxV)+bar('Agreed Client Fees',manualV)+(usd?`<div style="border-top:1px dashed var(--border);padding-top:6px">USD revenue shown separately <b style="float:right">USD ${usd.toLocaleString()}</b></div>`:'')}
    const clients=q('fdRevByClient');if(clients){const grouped={};tzs.forEach(r=>grouped[r.client]=(grouped[r.client]||0)+r.revenue);clients.innerHTML=Object.entries(grouped).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,v],i)=>`<div style="display:flex;gap:6px"><b style="color:var(--muted)">${i+1}.</b><span style="flex:1">${esc(n)}</span><b style="color:#16803c">TZS ${short(v)}</b></div>`).join('')}
    const practice=q('fdRevByPractice');if(practice){
      const areas=[
        {key:'litigation',label:'Litigation',color:'#1d4ed8'},
        {key:'nonlitigation',label:'Non-Litigation',color:'#16803c'},
        {key:'general',label:'Other / General',color:'#64748b'}
      ];
      const classifyPractice=r=>{
        const matter=String(r.matter||r.matter_ref||r.matter_title||'').toUpperCase();
        if(/^LIT:|MOL\/LIT\//.test(matter))return 'litigation';
        if(/^NL:|MOL\/NLT\//.test(matter))return 'nonlitigation';
        return 'general';
      };
      const all=rows;
      const totalBy=(key,currency)=>all.filter(r=>classifyPractice(r)===key&&String(r.currency||'TZS').toUpperCase()===currency).reduce((s,r)=>s+num(r.revenue),0);
      practice.style.setProperty('display','grid','important');
      practice.style.setProperty('grid-template-columns','repeat(3,minmax(0,1fr))','important');
      practice.style.setProperty('gap','10px','important');
      practice.style.setProperty('width','100%','important');
      practice.style.setProperty('min-width','0','important');
      practice.innerHTML=areas.map(a=>{
        const tz=totalBy(a.key,'TZS'),usd=totalBy(a.key,'USD');
        return '<div class="fd-practice-mini-card" style="min-width:0;box-sizing:border-box;border:1px solid #e4ddd2;border-radius:10px;background:#faf9f6;padding:12px 14px;display:flex;flex-direction:column;gap:9px">'+
          '<div style="font-size:12px;font-weight:800;color:'+a.color+'">'+esc(a.label)+'</div>'+
          '<div><div style="font-size:9px;color:var(--muted);margin-bottom:2px">TZS REVENUE</div><div style="font-size:19px;line-height:1.2;font-weight:800;color:#172f69;overflow-wrap:anywhere">TZS '+esc(tz.toLocaleString())+'</div></div>'+
          '<div style="border-top:1px solid #e4ddd2;padding-top:7px"><div style="font-size:9px;color:var(--muted);margin-bottom:2px">USD REVENUE</div><div style="font-size:15px;line-height:1.2;font-weight:800;color:#172f69;overflow-wrap:anywhere">USD '+esc(usd.toLocaleString())+'</div></div>'+
        '</div>';
      }).join('');
    }
    const partner=q('fdRevByPartner');if(partner)partner.innerHTML='<div style="font-size:11px;color:var(--muted)">Partner attribution is shown only where the source is linked to a matter. Unlinked fees are not guessed.</div>';
  }

  function renderCollectionHealth(){
    const host=q('fdClientMatterRevenueV2');if(!host)return;const rows=periodClientRows(),rev=totals(rows,'revenue'),paid=totals(rows,'paid'),due=totals(rows,'outstanding'),ratio=num(rev.TZS)?Math.min(100,Math.round(num(paid.TZS)/num(rev.TZS)*100)):0,usdRatio=num(rev.USD)?Math.min(100,Math.round(num(paid.USD)/num(rev.USD)*100)):0;
    const open=rows.filter(r=>r.outstanding>.01),clients=new Set(open.map(r=>`${r.client}|${r.currency}`)).size;
    host.innerHTML=`<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div><div style="font-size:12px;font-weight:900;color:var(--navy)">COLLECTION HEALTH</div><div style="font-size:9px;color:var(--muted);margin-top:2px">Settlement performance · TZS status basis; USD shown separately</div></div><div style="font-size:24px;font-weight:900;color:${ratio>=80?'#16803c':ratio>=60?'#b45309':'#b42318'}">${ratio}%</div></div><div style="height:7px;background:#e5e7eb;border-radius:8px;margin:10px 0"><div style="height:100%;width:${ratio}%;background:${ratio>=80?'#16803c':ratio>=60?'#d97706':'#b42318'};border-radius:8px"></div></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:10px;margin-bottom:8px"><div>Gross billed<br><b>${money('TZS',rev.TZS)}</b></div><div>Settled incl. WHT<br><b style="color:#16803c">${money('TZS',paid.TZS)}</b></div><div>Outstanding<br><b style="color:#b42318">${money('TZS',due.TZS)}</b></div></div><div style="font-size:9px;color:var(--muted);margin-bottom:5px">${clients} client${clients===1?'':'s'} with open selected-period balances${num(rev.USD)?` · USD settlement ${usdRatio}%`:''}${num(due.USD)?` · USD ${num(due.USD).toLocaleString()} outstanding`:''}</div>${open.map(r=>`<button data-v16-kind="${r.kind}" data-v16-id="${esc(r.id)}" style="width:100%;display:grid;grid-template-columns:1fr repeat(3,minmax(74px,.55fr));gap:7px;border:0;border-top:1px solid var(--border);background:transparent;padding:7px 0;text-align:left;cursor:pointer;font-size:10px"><b>${esc(r.client)}</b><span style="text-align:right">Agreed<br><b>${money(r.currency,r.revenue)}</b></span><span style="text-align:right;color:#16803c">Paid<br><b>${money(r.currency,r.paid)}</b></span><span style="text-align:right;color:#b42318">Due<br><b>${money(r.currency,r.outstanding)}</b></span></button>`).join('')}`;
    host.onclick=e=>{const b=e.target.closest('[data-v16-kind]');if(b&&typeof fdOpenReceivableSourceV2==='function')fdOpenReceivableSourceV2(b.dataset.v16Kind,b.dataset.v16Id)};
  }

  function renderAttention(){
    const host=q('fdAlerts');if(!host)return;
    const today=localToday(),rows=[];
    allReceivables().forEach(r=>{
      if(r.kind==='manual'){rows.push({client:r.client,amount:r.outstanding,currency:r.currency,label:'Manual client balance · follow up'});return;}
      const dueDate=date(r.dueDate),days=dueDate?Math.round((new Date(dueDate+'T00:00:00')-new Date(today+'T00:00:00'))/86400000):null;
      if(days===null)rows.push({client:r.client,amount:r.outstanding,currency:r.currency,label:'Outstanding · due date not recorded'});
      else if(days<0)rows.push({client:r.client,amount:r.outstanding,currency:r.currency,label:`Overdue by ${Math.abs(days)} day(s)`});
      else if(days===0)rows.push({client:r.client,amount:r.outstanding,currency:r.currency,label:'Due today'});
      else if(days<=7)rows.push({client:r.client,amount:r.outstanding,currency:r.currency,label:`Due in ${days} day(s)`});
    });
    rows.sort((a,b)=>a.label.startsWith('Overdue')?-1:b.label.startsWith('Overdue')?1:a.amount-b.amount);
    host.innerHTML=`<div style="font-size:11px;font-weight:800;color:${rows.length?'#b45309':'#16803c'}">${rows.length} item${rows.length===1?'':'s'} require follow-up</div>${rows.slice(0,5).map(r=>`<div style="display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--border);padding-top:6px"><span style="font-size:10px"><b>${esc(r.client||'Unknown client')}</b><br><small style="color:var(--muted)">${esc(r.label)}</small></span><b style="font-size:10px;color:#b42318">${money(r.currency,r.amount)}</b></div>`).join('')||'<div style="font-size:10px;color:var(--muted);padding-top:6px">No overdue or near-due receivables.</div>'}<div style="font-size:9px;color:var(--muted);margin-top:5px">Only overdue, due-today, due-soon and un-dated open balances are listed. Not-yet-due invoices are not treated as overdue.</div>`;
  }

  function vatRecognitionDate(i){
    const firstReceipt=receipts(i)
      .filter(r=>!r.estimated&&num(r.cash)+num(r.wht)>0&&r.date)
      .map(r=>r.date)
      .sort()[0];
    return firstReceipt||date(i.invoice_date);
  }

  function vatPosition(){
    const {start,end}=bounds(),{invoices}=data(),payable={TZS:0},pipeline={TZS:0};
    let taxInvoiceCount=0,proformaCount=0;
    invoices.forEach(i=>{
      const amount=Math.max(0,num(i.vat_amount)),type=String(i.invoice_type||'').toLowerCase(),status=String(i.status||'').toLowerCase();
      if(type==='tax'&&!['draft','void','cancelled','superseded'].includes(status)){
        const recognitionDate=vatRecognitionDate(i);
        if(amount>0&&recognitionDate>=start&&recognitionDate<=end){
          add(payable,i.currency,amount);taxInvoiceCount++;
        }
      }else if(type==='proforma'&&status==='issued'&&amount>0&&date(i.invoice_date)>=start&&date(i.invoice_date)<=end){
        add(pipeline,i.currency,amount);proformaCount++;
      }
    });
    return {payable,pipeline,taxInvoiceCount,proformaCount};
  }

  function renderObligations(){
    const host=q('fdMonthlyObligationsStableV6')||q('fdMonthlyObligations');if(!host)return;
    const monthKey=bounds().start.slice(0,7);
    const runs=authoritativePayrollRuns.filter(r=>String(r.payroll_month||'')===monthKey&&!r.deleted_at&&String(r.status||'').toLowerCase()!=='cancelled');
    const rank=r=>String(r.status||'').toLowerCase()==='locked'?2:String(r.status||'').toLowerCase()==='approved'?1:0;
    const chosen=runs.slice().sort((a,b)=>rank(b)-rank(a)||String(b.created_at||'').localeCompare(String(a.created_at||'')))[0]||null;
    const finalised=chosen&&['approved','locked'].includes(String(chosen.status||'').toLowerCase());
    const lines=chosen?authoritativePayrollLines.filter(r=>r.payroll_run_id===chosen.id):[];
    const health=lines.reduce((sum,r)=>sum+num(r.health_insurance_amount),0);
    const vat=vatPosition(),vatLines=moneyLines(vat.payable,false),pipelineLines=moneyLines(vat.pipeline,false).filter(x=>x.value>0);
    const monthLabel=new Date(monthKey+'-01T00:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
    const pendingLabel=payrollSourceError?'Payroll data unavailable':chosen?'Payroll pending approval':'Payroll not generated';
    const payrollRows=finalised?[
      ['Net Salaries',chosen.total_net],
      ['Employee PAYE',chosen.total_employee_paye??chosen.total_paye],
      ['Employer PAYE',chosen.total_employer_paye],
      ['Employee NSSF',chosen.total_employee_nssf],
      ['Employer NSSF',chosen.total_employer_nssf],
      ['Health Insurance',payrollLinesError?'Not available':health],
      ['SDL',chosen.total_sdl],
      ['WCF',chosen.total_wcf],
      ['Total Employer Cost',chosen.total_employer_cost]
    ]:[
      ['Net Salaries',null],['PAYE',null],['NSSF',null],['Health Insurance',null],['SDL',null],['WCF',null]
    ];
    const payrollHtml=payrollRows.map(([label,value])=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:5px 0;border-top:1px solid var(--border);font-size:11px"><span style="color:var(--muted)">${esc(label)}</span><b style="color:${finalised?'var(--navy)':'#92400e'}">${finalised?(value==='Not available'?'Not available':money('TZS',value)):esc(pendingLabel)}</b></div>`).join('');
    host.innerHTML=`<div style="background:#fff;border:1px solid var(--border);border-radius:12px;padding:16px;margin:0">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:3px">
        <div style="font-size:11px;font-weight:800;letter-spacing:.5px;color:var(--muted)">MONTHLY OBLIGATIONS</div>
        <span style="font-size:10px;font-weight:800;color:${finalised?'#166534':'#92400e'};background:${finalised?'#ecfdf3':'#fef3c7'};padding:3px 8px;border-radius:10px">${finalised?'Payroll '+String(chosen.status).toUpperCase():esc(pendingLabel)}</span>
      </div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:10px">${esc(monthLabel)} · payroll is sourced from the selected month's approved/locked payroll run</div>
      <div style="font-size:12px;font-weight:900;color:var(--navy);margin-bottom:5px">PAYROLL STATUTORY AND EMPLOYMENT COSTS</div>
      ${payrollHtml}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0 4px;margin-top:8px;border-top:2px solid var(--border);font-size:12px"><b style="color:var(--navy)">VAT recorded on tax invoices</b><b style="color:#1e40af">${vatLines.map(x=>esc(x.text)).join(' · ')||'TZS 0'}</b></div>
      <div style="font-size:9px;color:var(--muted);text-align:right">${vat.taxInvoiceCount} VAT-bearing tax invoice(s) using the dashboard's existing recognition-date rule</div>
      ${pipelineLines.length?`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 0 3px;margin-top:5px;border-top:1px dashed var(--border);font-size:11px"><span style="color:var(--muted)">Proforma VAT · pipeline only, not included in tax-invoice VAT</span><span style="font-weight:700;color:#64748b">${pipelineLines.map(x=>esc(x.text)).join(' · ')}</span></div>`:''}
      ${payrollSourceError?'<div style="font-size:10px;color:#b42318;margin-top:8px">Payroll source could not be verified. Refresh the dashboard or check payroll permissions.</div>':payrollLinesError?'<div style="font-size:10px;color:#92400e;margin-top:8px">Payroll summary is available, but employee-level health-insurance detail could not be read.</div>':''}
    </div>`;
  }
  // Derive status from actual ledger and approval exceptions. Historical periods
  // before the 30 November 2026 carry-forward baseline are calculated from the
  // recorded transaction ledger; the absence of a separately verified opening
  // bank balance is not itself a reconciliation exception. We only assess a
  // negative carried-forward cash balance once the confirmed baseline applies.
  function financialStatusSnapshot(){
    const m=metrics(),periodRows=periodClientRows(),periodRevenue=totals(periodRows,'revenue'),periodSettled=totals(periodRows,'paid'),ratio=num(periodRevenue.TZS)?num(periodSettled.TZS)/num(periodRevenue.TZS):0;
    const cashAvailableLoaded=!paymentLedgerLoadError&&!!m.cashAvailable&&Object.values(m.cashAvailable).every(value=>Number.isFinite(Number(value)));
    const cash=cashAvailableLoaded?num(m.cashAvailable.TZS):null;
    const confirmedCarryForward=m.cash.end>'2026-11-30';
    const {start,end}=bounds(),{manual}=data();
    const activeManual=manual.filter(t=>{
      const d=date(t.date),type=String(t.tx_type||'').toLowerCase();
      return d>=start&&d<=end&&!['cancelled','void','rejected'].includes(String(t.status||'').toLowerCase())&&['revenue','expenditure','drawing','loan'].includes(type);
    });
    const isConsistentlyApproved=t=>String(t.status||'').toLowerCase()==='approved'&&t.is_approved===true&&String(t.approval_status||'').toLowerCase()==='approved';
    const pendingManual=activeManual.filter(t=>!isConsistentlyApproved(t)&&!['rejected','cancelled','void'].includes(String(t.status||'').toLowerCase())&&!(String(t.status||'').toLowerCase()==='approved'||t.is_approved===true||String(t.approval_status||'').toLowerCase()==='approved'));
    const approvalInconsistencies=activeManual.filter(t=>{
      const anyApproved=String(t.status||'').toLowerCase()==='approved'||t.is_approved===true||String(t.approval_status||'').toLowerCase()==='approved';
      return anyApproved&&!isConsistentlyApproved(t);
    });
    let level='Healthy',color='#16a34a',statusKey='healthy';
    const issues=reconciliationIssues();
    if(issues.length||paymentLedgerLoadError||pendingManual.length||approvalInconsistencies.length){level='Needs Reconciliation';color='#b45309';statusKey='reconciliation'}
    else if(confirmedCarryForward&&cashAvailableLoaded&&cash<0){level='Critical';color='#dc2626';statusKey='critical'}
    else if(num(m.revenue.TZS)>0&&ratio<0.6){level='Poor Collections';color='#ea580c';statusKey='poor'}
    else if(num(m.revenue.TZS)>0&&ratio<0.8){level='Watch';color='#ca8a04';statusKey='watch'}
    const notices=[];
    if(pendingManual.length)notices.push(`${pendingManual.length} manual transaction(s) awaiting approval`);
    if(approvalInconsistencies.length)notices.push(`${approvalInconsistencies.length} approval record(s) inconsistent`);
    if(issues.length)notices.push(`${issues.length} invoice payment issue(s)`);
    if(paymentLedgerLoadError)notices.push('invoice payment ledger unavailable');
    return {m,ratio,cash,cashAvailableLoaded,confirmedCarryForward,level,color,statusKey,issues,notices,pendingManual,approvalInconsistencies};
  }

  function renderStatus(){
    const {m,ratio,cash,cashAvailableLoaded,confirmedCarryForward,level,color,statusKey,issues,notices,pendingManual,approvalInconsistencies}=financialStatusSnapshot();
    const statusLabel=`Financial Status: ${level} · ${typeof fdPeriodLabel==='function'?fdPeriodLabel():'Selected period'}${notices.length?' · '+notices.join(' · '):''}`;
    const text=q('fdStatusText');
    if(text)text.textContent=statusLabel;
    // Keep reconciliation information in the existing financial-status notification.
    // Do not create a separate card or panel.
    const warning=q('fdPaymentReconciliationWarning');
    if(warning){warning.textContent='';warning.style.display='none';}
    const box=q('fdStatusIndicator');if(box){
      box.style.color=color;
      box.style.background=statusKey==='healthy'?'#f0fdf4':statusKey==='critical'?'#fef2f2':statusKey==='poor'?'#fff7ed':statusKey==='watch'?'#fefce8':'#fffbeb';
      box.style.borderColor=statusKey==='healthy'?'#86efac':statusKey==='critical'?'#fca5a5':statusKey==='poor'?'#fdba74':statusKey==='watch'?'#fde047':'#fcd34d';
      box.setAttribute('data-financial-status',statusKey);
      box.setAttribute('data-pending-manual-count',String(pendingManual.length));
      box.setAttribute('data-approval-inconsistency-count',String(approvalInconsistencies.length));
      const detail=[...pendingManual,...approvalInconsistencies].map(t=>`${t.reference||t.description||t.id}: ${t.currency||'TZS'} ${num(t.amount).toLocaleString()} (${t.tx_type||'transaction'})`);
      box.title=detail.join(' | ')|| (issues.length?'Invoice payment records require review.':'');
      // Enforce exactly one status marker. Legacy markup may contain a second
      // marker or a pseudo-element; remove duplicate dot elements and suppress
      // decorative pseudo-elements on the status pill.
      let dotStyle=document.getElementById('molms-financial-status-single-dot-style');
      if(!dotStyle){
        dotStyle=document.createElement('style');
        dotStyle.id='molms-financial-status-single-dot-style';
        dotStyle.textContent='#fdStatusIndicator::before,#fdStatusIndicator::after{content:none!important;display:none!important}';
        document.head.appendChild(dotStyle);
      }
      box.querySelectorAll('[data-molms-financial-status-dot],#molmsFinancialStatusDot').forEach(node=>node.remove());
      const legacyMarkers=[];
      box.querySelectorAll('*').forEach(node=>{
        if(node===box||node.id==='fdStatusText')return;
        const cs=window.getComputedStyle?window.getComputedStyle(node):null;
        const w=node.offsetWidth||parseFloat(cs?.width)||0,h=node.offsetHeight||parseFloat(cs?.height)||0;
        const radius=cs?.borderRadius||'';
        const round=radius==='50%'||radius==='9999px'||radius==='999px';
        if(round&&w>=5&&h>=5&&w<=20&&h<=20&&node.children.length===0)legacyMarkers.push(node);
      });
      legacyMarkers.forEach(node=>node.remove());
      dot=document.createElement('span');
      dot.id='molmsFinancialStatusDot';
      dot.setAttribute('data-molms-financial-status-dot','true');
      dot.setAttribute('aria-hidden','true');
      dot.style.cssText='display:inline-block!important;flex:0 0 10px!important;width:10px!important;height:10px!important;min-width:10px!important;max-width:10px!important;border-radius:50%!important;margin:0 8px 0 0!important;padding:0!important;box-shadow:none!important;vertical-align:middle!important';
      dot.style.setProperty('background',color,'important');
      dot.style.setProperty('background-color',color,'important');
      dot.style.setProperty('border-color',color,'important');
      box.insertBefore(dot,box.firstChild);
    }
    const intel=q('fdIntelligence');if(intel)intel.innerHTML=`<b>${level}:</b> ${Math.round(ratio*100)}% of TZS gross billings settled. ${cashAvailableLoaded?(confirmedCarryForward?`Cash available after carrying forward the confirmed closing balance is <b>${money('TZS',cash)}</b>.`:'Historical cash movement is ledger-derived; it is not represented as a bank-statement-verified closing balance.'):'Cash figures are unavailable because the invoice payment ledger could not be loaded.'} ${notices.length?esc(notices.join('; '))+'.':''}`;
  }

  function render(){
    if(rendering)return;rendering=true;
    try{renderKpis();renderCashReconciliationSummary();renderReceivables();renderRevenueAnalytics();renderCollectionHealth();renderAttention();renderObligations();renderStatus()}finally{rendering=false}
  }

  function installLedgerReceiptAdapter(){
    if(typeof window.fdInvoiceCashReceipts==='function'&&!window.fdInvoiceCashReceipts.__molmsLedgerOnly){
      const ledgerOnly=function(inv){
        return receipts(inv).filter(r=>!r.estimated&&r.date).map(r=>({
          date:r.date,amount:r.cash,currency:inv.currency||'TZS',invoice:inv,
          withholding_tax_amount:r.wht
        }));
      };
      ledgerOnly.__molmsLedgerOnly=true;
      window.fdInvoiceCashReceipts=ledgerOnly;
    }
  }

  async function loadPayments(){
    try{
      if(typeof sb==='undefined'||!sb)throw new Error('Invoice payment ledger connection unavailable');
      const {data:rows,error}=await sb.from('invoice_payments').select('id,invoice_id,payment_date,cash_amount,withholding_tax_amount,reference,created_at,entry_origin,payment_date_is_estimated');
      if(error)throw error;
      paymentRows=rows||[];
      paymentLedgerLoadError=false;
      installLedgerReceiptAdapter();
    }catch(e){
      console.warn('[MOLMS finance V16 payments]',e);
      paymentRows=[];
      paymentLedgerLoadError=true;
      installLedgerReceiptAdapter();
    }
  }

  async function loadAuthoritativeExpenseAndPayrollSources(){
    try{
      if(typeof sb==='undefined'||!sb)throw new Error('Finance database connection unavailable');
      const month=bounds().start.slice(0,7);
      const {data:runs,error}=await sb.from('hr_payroll_runs')
        .select('id,payroll_month,status,total_net,total_gross,total_employee_nssf,total_employer_nssf,total_employee_paye,total_employer_paye,total_paye,total_sdl,total_wcf,total_employer_cost,created_at,deleted_at')
        .eq('payroll_month',month).is('deleted_at',null).order('created_at',{ascending:false});
      if(error)throw error;
      authoritativePayrollRuns=Array.isArray(runs)?runs:[];
      const chosen=authoritativePayrollRuns.filter(r=>String(r.status||'').toLowerCase()!=='cancelled')
        .sort((a,b)=>(String(b.status||'').toLowerCase()==='locked'?2:String(b.status||'').toLowerCase()==='approved'?1:0)-(String(a.status||'').toLowerCase()==='locked'?2:String(a.status||'').toLowerCase()==='approved'?1:0)||String(b.created_at||'').localeCompare(String(a.created_at||'')))[0];
      authoritativePayrollLines=[];payrollLinesError=false;
      payrollSourceError=false;
      if(chosen&&['approved','locked'].includes(String(chosen.status||'').toLowerCase())){
        try{
          const {data:lines,error:lineError}=await sb.from('hr_payroll_lines')
            .select('payroll_run_id,health_insurance_amount')
            .eq('payroll_run_id',chosen.id);
          if(lineError)throw lineError;
          authoritativePayrollLines=Array.isArray(lines)?lines:[];
        }catch(lineError){
          console.warn('[MOLMS financial dashboard payroll line source]',lineError);
          payrollLinesError=true;
        }
      }
    }catch(e){
      console.warn('[MOLMS financial dashboard payroll source]',e);
      authoritativePayrollRuns=[];authoritativePayrollLines=[];payrollSourceError=true;payrollLinesError=false;
    }
  }
  async function refresh(){
    if(refreshPromise)return refreshPromise;
    refreshPromise=(async()=>{
      await Promise.all([loadPayments(),loadAuthoritativeExpenseAndPayrollSources()]);
      render();
      return {payments:paymentRows.length,payrollRuns:authoritativePayrollRuns.length,paymentLedgerLoadError,payrollSourceError};
    })().finally(()=>{refreshPromise=null});
    return refreshPromise;
  }
  window.addEventListener('load',()=>{setTimeout(refresh,900)});
  // The legacy application can repaint its executive snapshot after the V16
  // render. Enforce the approved three-card structure, not merely the old labels.
  const approvedKpiLabels=['TOTAL REVENUE','TOTAL EXPENSES','CASH AVAILABLE'];
  function executiveSnapshotIsCorrect(){
    const host=q('fdKpiRow');if(!host)return false;
    // A visible breakdown panel is a valid extra grid child. Only count the
    // three cards carrying the dedicated data-finance-detail marker.
    const cards=Array.from(host.children).filter(el=>el.matches('[data-finance-detail]'));
    if(cards.length!==3)return false;
    return cards.every((el,index)=>String(el.textContent||'').toUpperCase().includes(approvedKpiLabels[index]));
  }
  let snapshotRepairQueued=false;
  function enforceExecutiveSnapshot(){
    if(snapshotRepairQueued)return;
    const host=q('fdKpiRow');if(!host)return;
    if(executiveSnapshotIsCorrect()){applyExecutiveSnapshotLayout();return;}
    snapshotRepairQueued=true;
    queueMicrotask(()=>{
      snapshotRepairQueued=false;
      try{
        render();
        if(executiveSnapshotIsCorrect())return;
        // If a legacy renderer repaints the old five-card snapshot after V16,
        // rebuild the executive row directly from the same authoritative audit.
        const a=window.MOLMSFinanceV16&&window.MOLMSFinanceV16.audit?window.MOLMSFinanceV16.audit():metrics();
        host.innerHTML=[
          card('TOTAL REVENUE',a.revenue||{TZS:0},'#16803d','Issued tax invoice totals + approved manual revenue · '+(typeof fdPeriodLabel==='function'?fdPeriodLabel():'Selected period'),'revenue'),
          card('TOTAL EXPENSES',a.expenses||{TZS:0},'#b42318','Approved operating expenses; partner drawings and loan principal repayments excluded · '+(typeof fdPeriodLabel==='function'?fdPeriodLabel():'Selected period'),'expenses'),
          card('CASH AVAILABLE',a.cashAvailable,num(a.cashAvailable?.TZS)>=0?'#167244':'#b42318','Cumulative ledger-derived balance; channels and currencies shown separately · '+(typeof fdPeriodLabel==='function'?fdPeriodLabel():'Selected period'),'cash')
        ].join('');
        host.setAttribute('data-molms-approved-kpi-snapshot','3-card-v2');
        applyExecutiveSnapshotLayout();
      }catch(e){console.error('[MOLMS KPI snapshot repair]',e)}
    });
  }
  let lastDataSignature='';
  setInterval(()=>{
    const kpi=q('fdKpiRow'),client=q('fdClientMatterRevenueV2');
    if(!kpi&&!client)return;
    const d=data();
    // Include approval fields in the polling signature: approval updates do not change row counts.
    const manualApprovalSignature=d.manual.map(t=>[t.id,t.status,t.is_approved,t.approval_status,t.amount,t.date,t.agreed_amount,t.outstanding_amount].join(':')).join(';');
    const invoiceSignature=d.invoices.map(i=>[i.id,i.status,i.amount_paid,i.withholding_tax_amount,i.total_due,i.updated_at].join(':')).join(';');
    const signature=[invoiceSignature,manualApprovalSignature,d.entries.length,d.payroll.length,d.office.length,bounds().start,bounds().end].join('|');
    enforceExecutiveSnapshot();
    if(signature!==lastDataSignature){lastDataSignature=signature;refresh()}
  },500);
  if(typeof MutationObserver!=='undefined'){
    const snapshotObserver=new MutationObserver(()=>enforceExecutiveSnapshot());
    const observeSnapshot=()=>{const host=q('fdKpiRow');if(host&&!host.__molmsApprovedSnapshotObserver){snapshotObserver.observe(host,{childList:true,subtree:true,characterData:true});host.__molmsApprovedSnapshotObserver=true}};
    observeSnapshot();
    new MutationObserver(observeSnapshot).observe(document.documentElement,{childList:true,subtree:true});
  }
  // The legacy app-core fdRender() calls fdRenderKpi() on every refresh.
  // That function creates the old six-card snapshot. Wrap it at the source
  // boundary so every legacy refresh is immediately followed by the approved
  // V16 three-card renderer. This is the authoritative integration point.
  const legacyFdRenderKpi=window.fdRenderKpi;
  if(typeof legacyFdRenderKpi==='function'&&!legacyFdRenderKpi.__molmsV16ThreeCardBridge){
    const bridgedFdRenderKpi=function(){
      const result=legacyFdRenderKpi.apply(this,arguments);
      try{render()}catch(e){console.error('[MOLMS V16 KPI bridge]',e)}
      return result;
    };
    bridgedFdRenderKpi.__molmsV16ThreeCardBridge=true;
    window.fdRenderKpi=bridgedFdRenderKpi;
  }
  window.MOLMSFinanceV16={metrics,periodClientRows,allReceivables,allProformaCommitments,render,refresh,showDetails,financialStatusSnapshot,cashReconciliationSummary,
    setPaymentRowsForTest(rows){paymentRows=Array.isArray(rows)?rows:[];paymentLedgerLoadError=false},
    paymentIntegrity,
    audit:()=>{const m=metrics();return {version:22,period:bounds(),revenue:m.revenue,collected:m.collected,withholdingTax:periodWithholdingTax(),reconciliationIssues:reconciliationIssues().length,newReceivables:m.newReceivables,totalReceivables:m.totalReceivables,proformaPipeline:m.proformaPipeline,cash:m.cash.closingByCur,expenses:m.expenses,cashAvailable:m.cashAvailable,cashAvailablePolicy:'July-November 2026 selected periods show monthly net cash movement from verified invoice cash receipts plus approved manual revenue less approved expenditure, partner drawings and loan repayments; December 2026 closing cash carries forward the recorded 30 November baseline (TZS 38,500; USD 100) plus December net movement; payment channels ignored; WHT excluded; TZS and USD are never combined; historical monthly movements are not bank-statement-verified closing balances',cashChannels:m.cash.closingChannels,bankAccounts:m.cash.closingChannels.bankAccounts,balanceBasis:m.cash.balanceBasis,vat:vatPosition(),paymentLedgerRows:paymentRows.length}}
  };
})();