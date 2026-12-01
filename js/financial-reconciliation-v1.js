/* MOLMS Financial Dashboard Manual Ledger Renderer V2
 * Presentation-only manual transaction register.
 * KPI calculations, invoice cash ledger and opening-balance reconciliation are
 * owned by Financial Dashboard V16; this file must not calculate cash.
 */
(function molmsFinanceManualLedger(){
  'use strict';
  const n=v=>Number(v||0),d=v=>String(v||'').slice(0,10);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const period=()=>{try{return fdGetPeriodDates()}catch(_){const x=new Date(),p=v=>String(v).padStart(2,'0');return {start:x.getFullYear()+'-'+p(x.getMonth()+1)+'-01',end:x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())};}};
  const rows=()=>{try{return typeof _fdAllManual!=='undefined'&&Array.isArray(_fdAllManual)?_fdAllManual:[]}catch(_){return []}};
  const status=t=>String(t?.status||(t?.is_approved?'approved':'pending')).toLowerCase();

  function renderManual(){
    const tbody=document.getElementById('fdManualBody');if(!tbody)return;
    const {start,end}=period(),mode=document.getElementById('fdPeriod')?.value||'month';
    const list=rows().filter(t=>mode==='all'||(d(t.date)>=start&&d(t.date)<=end))
      .slice().sort((a,b)=>d(b.date).localeCompare(d(a.date))||String(b.created_at||'').localeCompare(String(a.created_at||'')));
    if(!list.length){
      tbody.innerHTML='<tr><td colspan="10" style="padding:12px;text-align:center;color:var(--muted)">No manual transactions recorded for '+esc(typeof fdPeriodLabel==='function'?fdPeriodLabel():'the selected period')+'. Historical transactions remain saved.</td></tr>';
      return;
    }
    tbody.innerHTML=list.map(t=>{
      const s=status(t),col={approved:'#16a34a',rejected:'#dc2626',cancelled:'#64748b',pending:'#d97706'}[s]||'#64748b';
      const id=esc(t.id);
      const actions=s==='pending'
        ? `<button onclick="fdSetManualStatus('${id}','approved')" title="Approve">✓</button><button onclick="fdSetManualStatus('${id}','rejected')" title="Reject">✕</button><button onclick="fdSetManualStatus('${id}','cancelled')" title="Cancel">⊘</button><button onclick="fdEditManual('${id}')" title="Edit">✎</button>`
        :s==='approved'
        ? `<button onclick="fdEditManual('${id}')" title="Edit — reopens for approval">✎</button><button onclick="fdSetManualStatus('${id}','cancelled')" title="Cancel">⊘</button>`
        :s==='cancelled'
        ? `<button onclick="fdEditManual('${id}')" title="Edit & Resubmit">✎</button><button onclick="fdDeleteManual('${id}')" title="Delete">🗑</button>`
        :`<button onclick="fdEditManual('${id}')" title="Edit — reopens for approval">✎</button>`;
      return `<tr><td style="padding:5px;font:10px monospace;color:#1e40af">${esc(t.reference||'—')}</td><td>${esc(d(t.date))}</td><td>${esc(t.tx_type||'—')}</td><td>${esc(t.category||'—')}</td><td>${esc(t.description||'—')}</td><td style="text-align:right;font-weight:700">${esc(t.currency||'TZS')} ${n(t.amount).toLocaleString()}</td><td>${esc(t.counterparty||'—')}</td><td>${esc(t.approved_by||t.approved_by_name||'—')}</td><td><span style="color:${col};font-weight:700">${esc(s)}</span></td><td>${actions}</td></tr>`;
    }).join('');
  }

  let lastSignature='';
  function signature(){
    return rows().map(t=>[t.id,t.status,t.is_approved,t.approval_status,t.amount,t.date,t.updated_at].join(':')).join('|')+'|'+period().start+'|'+period().end;
  }
  function refresh(){renderManual();lastSignature=signature();return true;}
  window.addEventListener('load',refresh);
  document.addEventListener('change',e=>{
    if(e.target&&e.target.id==='fdPeriod')refresh();
  });
  setInterval(()=>{
    if(!document.getElementById('page-findash'))return;
    const next=signature();if(next!==lastSignature)refresh();
  },1500);
  window.MOLMSFinanceReconciliationV1={
    refresh:async()=>refresh(),
    audit:()=>({
      period:period(),
      manualRowsLoaded:rows().length,
      manualRowsVisible:document.querySelectorAll('#fdManualBody tr').length,
      cashCalculationOwner:'MOLMSFinanceV16',
      cashContinuityOverride:false,
      dashboardAudit:window.MOLMSFinanceV16?.audit?.()||null
    })
  };
})();