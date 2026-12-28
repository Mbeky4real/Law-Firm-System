/* MOLMS MANUAL REVENUE → EXISTING INVOICE PAYMENT BRIDGE V1
 * Lets a user choose an open issued tax invoice from the manual revenue modal,
 * then hands the user to the existing Invoice Module payment workflow.
 * It never writes a manual revenue transaction or edits invoice balances itself.
 */
(function(){
  'use strict';
  if(window.MOLMSManualInvoicePaymentBridgeV1)return;

  const $=id=>document.getElementById(id);\n  const getSb=()=>typeof sb!=='undefined'&&sb?sb:(window.supabaseClient||window.sb||null);
  const clean=v=>String(v??'').trim();
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=(currency,amount)=>`${currency||'TZS'} ${Number(amount||0).toLocaleString()}`;
  let invoices=[];
  let loading=null;

  function outstanding(inv){
    return Math.max(0,Number(inv.total_due||0)-Number(inv.amount_paid||0)-Number(inv.withholding_tax_amount||0));
  }
  function eligible(inv){
    const status=clean(inv.status).toLowerCase();
    return clean(inv.invoice_type).toLowerCase()==='tax' &&
      !['draft','void','cancelled','superseded','paid'].includes(status) &&
      outstanding(inv)>0.01;
  }
  async function loadInvoices(force){
    if(invoices.length&&!force)return invoices;
    if(loading)return loading;
    loading=(async()=>{
      if(!window.sb)throw new Error('Database connection is not ready. Please try again.');
      const client=getSb();\n      if(!client)throw new Error('Database connection is not ready. Please try again.');\n      const {data,error}=await client.from('invoices')
        .select('id,invoice_number,invoice_date,due_date,client_name,matter_ref,matter_title,currency,invoice_type,status,total_due,amount_paid,withholding_tax_amount')
        .eq('invoice_type','tax')
        .order('invoice_date',{ascending:false});
      if(error)throw error;
      invoices=(data||[]).filter(eligible);
      return invoices;
    })().finally(()=>{loading=null;});
    return loading;
  }
  function ensurePanel(){
    const modal=$('fdManualModal'),amount=$('fdManualAmount');
    if(!modal||!amount)return null;
    let panel=$('fdExistingInvoicePaymentV1');
    if(panel)return panel;
    panel=document.createElement('section');
    panel.id='fdExistingInvoicePaymentV1';
    panel.style.cssText='margin-top:10px;padding:12px;border:1px solid #d7c7a5;border-radius:10px;background:#fffaf0';
    panel.innerHTML=
      '<div style="font-size:12px;font-weight:800;color:var(--navy);margin-bottom:5px">PAYMENT AGAINST AN EXISTING INVOICE</div>'+
      '<div style="font-size:11px;line-height:1.5;color:#667085;margin-bottom:9px">If this receipt settles an invoice already issued by M&O, select that invoice here. MOLMS will open the original invoice payment workflow; it will not create duplicate manual revenue.</div>'+
      '<label for="fdExistingInvoiceSelectV1" style="display:block;font-size:11px;font-weight:700;margin-bottom:4px">Open invoice</label>'+
      '<select id="fdExistingInvoiceSelectV1" class="search" style="width:100%;font-size:12px"><option value="">Loading open invoices…</option></select>'+
      '<div id="fdExistingInvoiceSummaryV1" style="font-size:11px;line-height:1.6;margin-top:8px;color:var(--navy)">Select an invoice to view its payment position.</div>'+
      '<button type="button" id="fdExistingInvoiceContinueV1" class="btn gold" disabled style="width:100%;margin-top:9px">Continue to Record Invoice Payment</button>'+
      '<div style="font-size:10px;color:#8a5a00;margin-top:7px">Do not also save this receipt as a manual revenue transaction.</div>';
    const row=amount.closest('div[style*="grid-template-columns"]');
    if(row&&modal.contains(row))row.insertAdjacentElement('afterend',panel);
    else (modal.children[0]||modal).appendChild(panel);
    $('fdExistingInvoiceSelectV1').addEventListener('change',renderSelected);
    $('fdExistingInvoiceContinueV1').addEventListener('click',continueToPayment);
    return panel;
  }
  function selectedInvoice(){
    const id=$('fdExistingInvoiceSelectV1')?.value;
    return invoices.find(inv=>inv.id===id)||null;
  }
  function renderSelected(){
    const inv=selectedInvoice(),summary=$('fdExistingInvoiceSummaryV1'),button=$('fdExistingInvoiceContinueV1');
    if(!summary||!button)return;
    if(!inv){
      summary.textContent='Select an invoice to view its payment position.';
      button.disabled=true;return;
    }
    const paid=Number(inv.amount_paid||0)+Number(inv.withholding_tax_amount||0);
    summary.innerHTML=
      '<div><b>'+esc(inv.invoice_number||'Invoice')+'</b> · '+esc(inv.client_name||'Client not specified')+'</div>'+
      '<div>Invoice total: <b>'+esc(money(inv.currency,inv.total_due))+'</b></div>'+
      '<div>Previously settled: <b>'+esc(money(inv.currency,paid))+'</b></div>'+
      '<div style="font-size:12px;color:#9a3412">Outstanding balance: <b>'+esc(money(inv.currency,outstanding(inv)))+'</b></div>'+
      '<div>Invoice status: '+esc(inv.status||'—')+'</div>';
    button.disabled=false;
  }
  async function populate(){
    const panel=ensurePanel(),select=$('fdExistingInvoiceSelectV1');
    if(!panel||!select)return;
    panel.style.display='block';
    select.disabled=true;
    select.replaceChildren(new Option('Loading open invoices…',''));
    try{
      await loadInvoices(true);
      select.replaceChildren(new Option(invoices.length?'Select an open invoice':'No open issued tax invoices found',''));
      invoices.forEach(inv=>{
        const label=[inv.invoice_number||'Unnumbered invoice',inv.client_name||'Client not specified',money(inv.currency,inv.total_due),'Outstanding '+money(inv.currency,outstanding(inv))].join(' — ');
        select.add(new Option(label,inv.id));
      });
      select.disabled=false;
      renderSelected();
    }catch(error){
      select.replaceChildren(new Option('Could not load invoices — '+clean(error.message),''));
      select.disabled=true;
      const summary=$('fdExistingInvoiceSummaryV1');
      if(summary)summary.textContent='Invoice lookup failed. No manual revenue has been recorded.';
    }
  }
  async function continueToPayment(){
    const inv=selectedInvoice();
    if(!inv){window.notice?.('Select an open invoice first.','err');return;}
    const button=$('fdExistingInvoiceContinueV1');
    if(button){button.disabled=true;button.textContent='Opening invoice payment…';}
    try{
      // Refresh the selected invoice immediately before handoff so the payment
      // workflow uses the latest recorded balance, not a stale dropdown value.
      const {data,error}=await window.sb.from('invoices')
        .select('id,invoice_type,status,total_due,amount_paid,withholding_tax_amount')
        .eq('id',inv.id).maybeSingle();
      if(error||!data)throw error||new Error('The selected invoice could not be reloaded.');
      if(data.invoice_type!=='tax'||['draft','void','cancelled','superseded','paid'].includes(clean(data.status).toLowerCase())||outstanding(data)<=0.01)
        throw new Error('This invoice is no longer open. Refresh the invoice list and select another invoice.');
      $('fdManualModal').style.display='none';
      if(typeof window.invLoadInvoice!=='function'||typeof window.invRecordPayment!=='function')
        throw new Error('The Invoice Module payment workflow is not available. Please open the Invoice Module and try again.');
      await window.invLoadInvoice(inv.id);
      await window.invRecordPayment();
    }catch(error){
      window.notice?.('Could not open invoice payment: '+clean(error.message),'err');
      if(button){button.disabled=false;button.textContent='Continue to Record Invoice Payment';}
    }
  }
  function install(){
    ensurePanel();
    const original=window.fdOpenManualModal;
    if(typeof original==='function'&&!original.__molmsInvoiceBridgeV1){
      const wrapped=function(type){
        const result=original.apply(this,arguments);
        const panel=ensurePanel();
        if(panel){
          const revenue=String(type||'').toLowerCase()==='revenue';
          panel.style.display=revenue?'block':'none';
          if(revenue)populate();
        }
        return result;
      };
      wrapped.__molmsInvoiceBridgeV1=true;
      window.fdOpenManualModal=wrapped;
    }
  }
  const observer=new MutationObserver(()=>install());
  if(document.documentElement)observer.observe(document.documentElement,{childList:true,subtree:true});
  install();
  window.MOLMSManualInvoicePaymentBridgeV1={loadInvoices,refresh:()=>populate(),audit:()=>({openInvoices:invoices.length,panelPresent:!!$('fdExistingInvoicePaymentV1')})};
})();