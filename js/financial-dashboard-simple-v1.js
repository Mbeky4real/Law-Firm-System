/* MOLMS Financial Dashboard Simple Presentation V1
 * Presentation only: underlying financial calculations and workflows remain authoritative.
 * Executive summaries stay visible; detailed registers and charts stay off the landing view.
 */
(function () {
  'use strict';
  if (window.MOLMSFinancialDashboardSimpleV1 && window.MOLMSFinancialDashboardSimpleV1.version >= 35) return;
  window.MOLMSFinancialDashboardSimpleV1 = {
    version: 35, applied: false,
    showDetails(targetId) {
      const page=document.getElementById('page-findash');
      if(!page)return;
      const target=page.querySelector('#'+targetId);
      if(!target)return;
      const scroll=Array.from(page.children).find(el=>/overflow-y:\s*auto/i.test(el.getAttribute('style')||''));
      const card=scroll?dashboardCardFor(target,scroll):null;
      if(card&&card!==scroll)card.style.setProperty('display','block','important');
      target.style.setProperty('display','block','important');
      if(card)card.scrollIntoView({behavior:'smooth',block:'start'});
      else target.scrollIntoView({behavior:'smooth',block:'start'});
    }
  };
  const styleId = 'molms-financial-dashboard-simple-v3-style';

  function installStyle() {
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      #page-findash>div[style*="overflow-y:auto"] { padding:16px 20px!important; }
      #page-findash .fd-simple-quick-actions { display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:12px; }
      #page-findash .fd-simple-quick-actions strong { font-size:11px;color:var(--navy);margin-right:4px; }
      #page-findash .fd-simple-quick-actions button { font-size:12px!important; }
      #page-findash .fd-simple-summary { display:grid;gap:8px;margin-top:8px; }
      #page-findash .fd-simple-summary-item { display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #edf0f2;font-size:12px;line-height:1.35; }
      #page-findash .fd-simple-summary-item:last-child { border-bottom:0; }
      #page-findash .fd-simple-summary-label { min-width:0;overflow-wrap:anywhere;color:#344054; }
      #page-findash .fd-simple-summary-value { flex:0 0 auto;text-align:right;font-weight:700;color:#182230; }
      #page-findash .fd-simple-summary-note { display:block;color:#667085;font-size:11px;font-weight:400;margin-top:2px; }
      /* Manual table styles target the scroll wrapper (an ancestor of the table), not its tbody. */
      #page-findash #fdManualBody { width:auto!important;max-width:none!important;overflow:visible!important;box-sizing:border-box!important; }
      #page-findash .fd-manual-table-scroll { display:block!important;position:relative!important;width:100%!important;max-width:100%!important;height:250px!important;max-height:250px!important;overflow:auto!important;overscroll-behavior:contain!important;scrollbar-width:auto!important;scrollbar-color:#7b8794 #e8edf1!important;border:1px solid #e4ddd2!important;border-radius:6px!important;box-sizing:border-box!important; }
      #page-findash .fd-manual-table-scroll table { display:table!important;width:1370px!important;min-width:1370px!important;max-width:none!important;table-layout:fixed!important;border-collapse:collapse!important;border-spacing:0!important;font-size:11px!important; }
      #page-findash .fd-manual-table-scroll thead { display:table-header-group!important; }
      #page-findash .fd-manual-table-scroll tbody { display:table-row-group!important;width:auto!important; }
      #page-findash .fd-manual-table-scroll tr { display:table-row!important;width:auto!important; }
      #page-findash .fd-manual-table-scroll th,#page-findash .fd-manual-table-scroll td { display:table-cell!important;float:none!important;position:static!important;flex:none!important;box-sizing:border-box!important;padding:5px 7px!important;line-height:1.2!important;vertical-align:middle!important;border-bottom:1px solid #edf0f2!important; }
      #page-findash .fd-manual-table-scroll thead th { height:34px!important;white-space:nowrap!important;background:#faf9f6!important;color:#667085!important;font-size:10px!important;border-bottom:1px solid #e4ddd2!important;text-align:left!important; }
      #page-findash .fd-manual-table-scroll tbody tr { height:38px!important; }
      #page-findash .fd-manual-table-scroll tbody td { height:38px!important;white-space:normal!important;overflow-wrap:anywhere!important; }
      #page-findash .fd-manual-table-scroll th:nth-child(1),#page-findash .fd-manual-table-scroll td:nth-child(1){width:190px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(2),#page-findash .fd-manual-table-scroll td:nth-child(2){width:90px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(3),#page-findash .fd-manual-table-scroll td:nth-child(3){width:105px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(4),#page-findash .fd-manual-table-scroll td:nth-child(4){width:190px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(5),#page-findash .fd-manual-table-scroll td:nth-child(5){width:180px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(6),#page-findash .fd-manual-table-scroll td:nth-child(6){width:115px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(7),#page-findash .fd-manual-table-scroll td:nth-child(7){width:160px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(8),#page-findash .fd-manual-table-scroll td:nth-child(8){width:150px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(9),#page-findash .fd-manual-table-scroll td:nth-child(9){width:100px!important}
      #page-findash .fd-manual-table-scroll th:nth-child(10),#page-findash .fd-manual-table-scroll td:nth-child(10){width:90px!important}
      #page-findash .fd-manual-table-scroll tbody td button { display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;float:none!important;position:static!important;width:28px!important;min-width:28px!important;height:24px!important;min-height:24px!important;margin:0 3px 0 0!important;padding:0!important;line-height:1!important;border-radius:5px!important;font-size:11px!important; }
      #page-findash .fd-manual-table-scroll td:nth-child(6) { white-space:nowrap!important;text-align:right!important;font-weight:600!important; }
      #page-findash .fd-manual-table-scroll td:nth-child(9) { white-space:nowrap!important; }
      #page-findash .fd-manual-table-scroll::-webkit-scrollbar { width:12px!important;height:12px!important;display:block!important; }
      #page-findash .fd-manual-table-scroll::-webkit-scrollbar-thumb { background:#7b8794!important;border:2px solid #e8edf1!important;border-radius:8px!important; }
      #page-findash .fd-manual-table-scroll::-webkit-scrollbar-track { background:#e8edf1!important; }
      #page-findash #fdPracticePerformance { min-width:0!important;overflow-x:auto!important; }
      #page-findash #fdPracticePerformance table { width:100%!important;border-collapse:collapse!important;border-spacing:0!important; }
      #page-findash #fdPracticePerformance th { padding:8px 7px!important;background:#faf9f6!important;color:#667085!important;font-size:10px!important;white-space:nowrap!important; }
      #page-findash #fdPracticePerformance td { padding:8px 7px!important;font-size:11px!important;line-height:1.35!important;border-bottom:1px solid #edf0f2!important; }
      #page-findash #fdPracticePerformance button { font-size:11px!important; }
      #page-findash .fd-compact-workspace { display:block!important;width:100%!important;max-width:100%!important;overflow:visible!important;margin:8px 0 14px!important; }
      #page-findash .fd-compact-workspace-card { display:block!important;min-width:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;box-sizing:border-box!important;margin:0 0 14px!important;padding:14px!important;border:1px solid #e4ddd2!important;border-radius:14px!important;background:#fff!important;box-shadow:0 3px 12px rgba(16,35,59,.05)!important; }
    `;
    document.head.appendChild(style);
  }

  function dashboardCardFor(el, scroll) {
    let node = el;
    while (node && node.parentElement && node.parentElement !== scroll) {
      if (node.matches && node.matches('div') &&
          /border-radius:\s*12px/i.test(node.getAttribute('style') || '') &&
          /background:\s*#fff/i.test(node.getAttribute('style') || '')) return node;
      node = node.parentElement;
    }
    return node && node.parentElement === scroll ? node : null;
  }

  function textOf(cell) {
    return String(cell && (cell.innerText || cell.textContent) || '').replace(/\s+/g, ' ').trim();
  }

  function compactTable(id, page) {
    const target = page.querySelector('#' + id);
    if (!target) return;
    const table = target.matches('table') ? target : target.querySelector('table');
    if (!table) return;
    let list = target.querySelector(':scope > .fd-simple-summary');
    if (!list) {
      list = document.createElement('div');
      list.className = 'fd-simple-summary';
      list.setAttribute('aria-label', 'Financial summary');
      table.insertAdjacentElement('afterend', list);
    }
    const rows = Array.from(table.querySelectorAll('tbody tr')).filter(row => row.querySelectorAll('td').length);
    const items = rows.slice(0, 5).map(row => {
      const cells = Array.from(row.querySelectorAll('td')).map(textOf).filter(Boolean);
      if (!cells.length) return '';
      const label = cells[0] || 'Item';
      const value = cells.length > 1 ? cells[cells.length - 1] : '';
      const note = cells.length > 2 ? cells.slice(1, -1).join(' · ') : '';
      return '<div class="fd-simple-summary-item"><span class="fd-simple-summary-label">' +
        escapeHtml(label) + (note ? '<span class="fd-simple-summary-note">' + escapeHtml(note) + '</span>' : '') +
        '</span><span class="fd-simple-summary-value">' + escapeHtml(value) + '</span></div>';
    }).filter(Boolean);
    const summaryHtml = items.length ? items.join('') :
      '<div class="fd-simple-summary-item"><span class="fd-simple-summary-label">No summary entries for this period.</span></div>';
    if (list.innerHTML !== summaryHtml) list.innerHTML = summaryHtml;
    table.style.display = 'none';
    list.style.display = 'grid';
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  const revenueCategories = [
    'Legal Fees — Litigation',
    'Legal Fees — Non-Litigation',
    'Legal Fees — Other / Non-Invoiced Work',
    'Client Fee Payment — Manual Receipt',
    'Consultation Fees',
    'Retainer Fees — Direct Receipt',
    'Legal Opinion & Advisory Fees',
    'Drafting & Documentation Fees',
    'Court Attendance Fees',
    'Court Filing & Process Fees Recovered',
    'Client Disbursement Reimbursements',
    'Government & Regulatory Fees Recovered',
    'Gift',
    'Donation Received',
    'Interest Income',
    'Insurance Claim Proceeds',
    'Rental Income',
    'Training & Seminar Fees',
    'Commission & Referral Income',
    'Recovery of Bad Debts',
    'Sale / Disposal of Office Assets',
    'Capital Contribution',
    'Loan Received',
    'Refunds / Reimbursements Received',
    'Other Operating Income',
    'Other Non-Operating Income',
    'Other / Unclassified Income'
  ];

  function upgradeRevenueCategory(root) {
    // The manual transaction modal is mounted at document level, outside
    // #page-findash. Target its real select directly so opening the modal
    // cannot restore the legacy FD_REVENUE_CATS list.
    const select = document.getElementById('fdManualCategory') ||
      (root && root.querySelector ? root.querySelector('#fdManualCategory') : null);
    if (!select) return;

    // The modal is shared by revenue and expenditure. The core modal builder
    // already supplies FD_EXPENSE_CATS for expenditure; never replace that
    // list with the revenue taxonomy when the active transaction is OEX.
    const activeType = String(document.getElementById('fdManualTxType')?.value || '').toLowerCase();
    if (activeType === 'expenditure' || activeType === 'drawing') return;

    const normal = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const legacyMap = {
      'cash client payment': 'Client Fee Payment — Manual Receipt',
      'legal fees — non-invoiced legal tasks': 'Legal Fees — Other / Non-Invoiced Work',
      'reimbursement of expenses': 'Client Disbursement Reimbursements',
      'court attendance & filing fees recovered': 'Court Filing & Process Fees Recovered',
      'insurance claim': 'Insurance Claim Proceeds',
      'asset sale': 'Sale / Disposal of Office Assets',
      'refund': 'Refunds / Reimbursements Received',
      'other': 'Other / Unclassified Income'
    };

    const previous = String(select.value || '').trim();
    const mapped = legacyMap[normal(previous)] || previous;
    const expected = [''].concat(revenueCategories);
    const actual = Array.from(select.options).map(option => option.value);
    const alreadyCurrent = select.dataset.molmsRevenueCategoriesV14 === '1' &&
      actual.length === expected.length &&
      actual.every((value, index) => value === expected[index]);
    if (alreadyCurrent) return;

    select.replaceChildren();
    const prompt = document.createElement('option');
    prompt.value = '';
    prompt.textContent = 'Select revenue category';
    select.appendChild(prompt);

    revenueCategories.forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });

    select.value = mapped && revenueCategories.includes(mapped) ? mapped : '';
    select.dataset.molmsRevenueCategoriesV14 = '1';
  }
  function apply() {
    upgradeRevenueCategory(document);
    const page = document.getElementById('page-findash');
    if (!page) return;
    installStyle();
    const scroll = Array.from(page.children).find(el => /overflow-y:\s*auto/i.test(el.getAttribute('style') || ''));
    if (!scroll) return;

    // Apply visual hierarchy without moving dashboard nodes; avoids mutation-observer loops.
    // The full Manual Financial Transactions card already provides these actions.
    // Do not create a second quick-action strip with a duplicate heading.
    page.querySelectorAll('.fd-simple-quick-actions').forEach(el => el.remove());

    // Remove any legacy duplicate quick-action strip; keep the full transactions card.
    page.querySelectorAll('.fd-simple-quick-actions, [class*="quick-action"]').forEach(el => {
      if (/MANUAL FINANCIAL TRANSACTIONS/i.test(textOf(el)) &&
          el !== page.querySelector('#fdManualBody') &&
          !el.contains(page.querySelector('#fdManualBody'))) el.remove();
    });

    // Keep only the detailed registers and chart-like analytics out of the landing view.
    ['fdRegBody','fdTimeline','fdRevByType','fdExpByCategory'].forEach(id => {
      const el = page.querySelector('#' + id);
      if (!el) return;
      const card = dashboardCardFor(el, scroll);
      if (card && card !== scroll && card !== page.querySelector('#fdPriorityRowV7')) card.style.display = 'none';
    });

    // Restore the complete manual financial transactions card and its saved entries.
    const restoredManualBody = page.querySelector('#fdManualBody');
    if (restoredManualBody) {
      const restoredManualCard = dashboardCardFor(restoredManualBody, scroll);
      if (restoredManualCard && restoredManualCard !== scroll) restoredManualCard.style.display = '';
      restoredManualBody.style.display = '';
    }

    // Give the full manual register its own real scroll container; card-level overflow was clipping columns/actions.
    if (restoredManualBody) {
      // fdManualBody is a TBODY, so the table must be found through its parent.
      const manualTable = restoredManualBody.closest('table');
      if (manualTable) {
        let tableScroll = manualTable.closest('.fd-manual-table-scroll');
        if (!tableScroll) {
          tableScroll = document.createElement('div');
          tableScroll.className = 'fd-manual-table-scroll';
          tableScroll.setAttribute('role','region');
          tableScroll.setAttribute('aria-label','Manual financial transactions; scroll horizontally and vertically to view all columns and actions');
          manualTable.parentNode.insertBefore(tableScroll, manualTable);
          tableScroll.appendChild(manualTable);
        }
      }
    }

    // Replace dense tabular bodies with short management lists while preserving source data.
    ['fdExpenseBody','fdBudgetBody','fdTopClients','fdMatterLeaderboard'].forEach(id => compactTable(id, page));

    // Give the manual register the full content width so all columns can be inspected.
    const manual = page.querySelector('#fdManualBody');
    const practice = page.querySelector('#fdPracticePerformance');
    const manualCard = manual && dashboardCardFor(manual, scroll);
    const practiceCard = practice && dashboardCardFor(practice, scroll);
    let workspace = page.querySelector('.fd-compact-workspace');
    if (workspace && manualCard && practiceCard) {
      if (manualCard.parentElement === workspace) scroll.insertBefore(manualCard, workspace);
      if (practiceCard.parentElement === workspace) scroll.insertBefore(practiceCard, workspace.nextSibling);
      workspace.remove();
    }
    if (manualCard && manualCard !== scroll) {
      manualCard.classList.remove('fd-compact-workspace-card');
      manualCard.style.setProperty('display','block','important');
      manualCard.style.setProperty('width','100%','important');
      manualCard.style.setProperty('max-width','100%','important');
      manualCard.style.setProperty('height','auto','important');
      manualCard.style.setProperty('min-height','0','important');
      manualCard.style.setProperty('max-height','none','important');
      manualCard.style.setProperty('overflow','visible','important');
      manualCard.style.setProperty('margin-bottom','14px','important');
    }
    // Final practice layout guard: the legacy renderer outputs three TZS tiles,
    // a USD section heading, then three USD tiles. Keep all six tiles in a
    // compact 3-column grid and suppress only the redundant currency divider.
    const practiceHost=page.querySelector('#fdRevByPractice');
    const practiceTitle=page.querySelector('#fdPracticePerformance');
    if(practiceHost && !practiceHost.querySelector('.fd-practice-currency-panels')){
      const applyPracticeGrid=()=>{
        practiceHost.style.setProperty('display','grid','important');
        practiceHost.style.setProperty('grid-template-columns','repeat(3,minmax(0,1fr))','important');
        practiceHost.style.setProperty('gap','8px','important');
        practiceHost.style.setProperty('align-items','stretch','important');
        practiceHost.style.setProperty('width','100%','important');
        practiceHost.style.setProperty('min-width','0','important');
        Array.from(practiceHost.children).forEach(child=>{
          const label=String(child.textContent||'').trim().toUpperCase();
          if(label==='USD PRACTICE REVENUE'){
            child.style.setProperty('display','none','important');
          }else{
            child.style.setProperty('min-width','0','important');
            child.style.setProperty('width','100%','important');
            child.style.setProperty('padding','8px 10px','important');
            child.style.setProperty('margin','0','important');
            child.style.setProperty('border-radius','8px','important');
            child.style.setProperty('box-sizing','border-box','important');
            child.style.setProperty('overflow-wrap','anywhere','important');
          }
        });
      };
      applyPracticeGrid();
      if(!window.MOLMSFinancialDashboardSimpleV1.practiceObserver){
        const observer=new MutationObserver(()=>requestAnimationFrame(applyPracticeGrid));
        observer.observe(practiceHost,{childList:true});
        window.MOLMSFinancialDashboardSimpleV1.practiceObserver=observer;
      }
    }
    if(practiceTitle){
      let outer=practiceTitle;
      const stop=page.querySelector('div[style*="overflow-y: auto"],div[style*="overflow-y:auto"]');
      for(let depth=0;depth<7&&outer.parentElement&&outer.parentElement!==stop;depth++){
        if(/border-radius:\\s*12px/i.test(outer.getAttribute('style')||'')&&/background:\\s*#fff/i.test(outer.getAttribute('style')||''))break;
        outer=outer.parentElement;
      }
      outer.style.setProperty('width','min(100%, 760px)','important');
      outer.style.setProperty('max-width','760px','important');
      outer.style.setProperty('min-width','0','important');
      outer.style.setProperty('box-sizing','border-box','important');
      outer.style.setProperty('justify-self','start','important');
    }
    if (!document.getElementById('molms-phase2-practice-compact-css')) {
      const style=document.createElement('style');
      style.id='molms-phase2-practice-compact-css';
      style.textContent=`
        #page-findash #fdPracticePerformance{width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;box-sizing:border-box!important}
        #page-findash div:has(> #fdPracticePerformance){width:min(100%,760px)!important;max-width:760px!important;min-width:0!important;justify-self:start!important;box-sizing:border-box!important}
        #page-findash div:has(> #fdPracticePerformance) #fdRevByPractice{width:100%!important;max-width:100%!important;min-width:0!important}
        #page-findash #fdPracticePerformance *{box-sizing:border-box}
        #page-findash #fdRevByPractice{width:100%!important;max-width:100%!important;min-width:0!important;overflow-x:auto!important}
        #page-findash #fdRevByPractice .fd-practice-compact{width:100%;min-width:0}
        #page-findash #fdRevByPractice>div{min-width:0!important;max-width:100%!important}
        @media(max-width:760px){#page-findash #fdRevByPractice:not(:has(.fd-practice-currency-panels)){grid-template-columns:repeat(2,minmax(0,1fr))!important}}
        @media(max-width:440px){#page-findash #fdRevByPractice:not(:has(.fd-practice-currency-panels)){grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}}

        @media(max-width:600px){#page-findash #fdPracticePerformance{max-width:100%!important}#page-findash #fdRevByPractice .fd-practice-compact{grid-template-columns:minmax(105px,1.1fr) repeat(auto-fit,minmax(88px,1fr))!important}}
      `;
      document.head.appendChild(style);
    }
    if (practiceCard && practiceCard !== scroll) {
      practiceCard.classList.remove('fd-compact-workspace-card');
      practiceCard.style.setProperty('display','block','important');
      practiceCard.style.setProperty('width','min(100%, 760px)','important');
      practiceCard.style.setProperty('max-width','100%','important');
      practiceCard.style.setProperty('height','auto','important');
      practiceCard.style.setProperty('min-height','0','important');
      practiceCard.style.setProperty('max-height','none','important');
      practiceCard.style.setProperty('overflow','visible','important');
      practiceCard.style.setProperty('margin-bottom','12px','important');
    }
    window.MOLMSFinancialDashboardSimpleV1.applied = true;
  }

  // Restore the manual transactions ledger as a visible, full list.
  // It is intentionally independent of the dashboard KPI period selector.
  function restoreManualLedger() {
    const page=document.getElementById('page-findash');
    const tbody=document.getElementById('fdManualBody');
    if(!page||!tbody)return;

    // V10 previously placed both detailed registers and this ledger inside
    // a collapsed disclosure. Keep the general register collapsible, but
    // move the manual transactions card back into the visible dashboard.
    const details=document.getElementById('fdV10Registers');
    if(details){
      const body=details.querySelector('.fdv10-body');
      const manualChild=body&&Array.from(body.children).find(node=>node.contains(tbody));
      if(manualChild){
        details.insertAdjacentElement('afterend',manualChild);
      }
    }

    let card=tbody.closest('.card');
    if(!card){
      let node=tbody.parentElement;
      while(node&&node!==page){
        const style=node.getAttribute('style')||'';
        if(/border-radius:\\s*12px/i.test(style)&&/background:\\s*#fff/i.test(style)){card=node;break;}
        node=node.parentElement;
      }
    }
    if(card){
      card.style.setProperty('display','block','important');
      card.style.setProperty('visibility','visible','important');
      card.style.setProperty('height','auto','important');
      card.style.setProperty('max-height','none','important');
      card.style.setProperty('overflow','visible','important');
      card.style.setProperty('width','100%','important');
      card.style.setProperty('max-width','100%','important');
    }

    // V15 used the dashboard period selector to hide ledger rows. The ledger
    // instead has a fixed year-to-date window beginning 1 June.
    const now=new Date();
    const year=now.getFullYear();
    const pad=n=>String(n).padStart(2,'0');
    const start=year+'-06-01';
    const end=year+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
    const dateLabel=now.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
    const heading=Array.from((card||page).querySelectorAll('span,div')).find(el=>
      el.children.length===0&&/MANUAL FINANCIAL TRANSACTIONS/i.test(el.textContent||'')
    );
    if(heading){
      let note=heading.parentElement.querySelector('.fd-manual-ledger-range');
      if(!note){
        note=document.createElement('span');
        note.className='fd-manual-ledger-range';
        note.style.cssText='display:block;font-size:10px;color:var(--muted);margin-top:3px';
        heading.insertAdjacentElement('afterend',note);
      }
      note.textContent='Transactions recorded from 1 June '+year+' to '+dateLabel+' · independent of dashboard period';
    }

    const source=(typeof _fdAllManual!=='undefined'&&Array.isArray(_fdAllManual))?_fdAllManual:
      ((typeof _fdManualTx!=='undefined'&&Array.isArray(_fdManualTx))?_fdManualTx:[]);
    const rows=source.filter(tx=>{
      const date=String(tx.date||'').slice(0,10);
      return date>=start&&date<=end;
    }).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||
      String(b.created_at||'').localeCompare(String(a.created_at||'')));

    const statusOf=tx=>typeof fdManualStatus==='function'?fdManualStatus(tx):
      String(tx.status||(tx.is_approved?'approved':'pending')).toLowerCase();
    const escape=typeof esc==='function'?esc:value=>String(value??'').replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
    const ledgerHtml=rows.length?rows.map(tx=>{
      const status=statusOf(tx);
      const color={approved:'#16a34a',rejected:'#dc2626',cancelled:'#64748b',pending:'#d97706'}[status]||'#64748b';
      const id=String(tx.id||'').replace(/'/g,'\\\\\\\'');
      const actions=status==='pending'
        ? `<button onclick="fdSetManualStatus('${id}','approved')" title="Approve">✓</button><button onclick="fdSetManualStatus('${id}','rejected')" title="Reject">✕</button><button onclick="fdSetManualStatus('${id}','cancelled')" title="Cancel">⊘</button><button onclick="fdEditManual('${id}')" title="Edit">✎</button>`
        : status==='approved'
        ? `<button onclick="fdEditManual('${id}')" title="Edit — reopens for approval">✎</button><button onclick="fdSetManualStatus('${id}','cancelled')" title="Cancel">⊘</button>`
        : status==='cancelled'
        ? `<button onclick="fdEditManual('${id}')" title="Edit & Resubmit">✎</button><button onclick="fdDeleteManual('${id}')" title="Delete">🗑</button>`
        : `<button onclick="fdEditManual('${id}')" title="Edit — reopens for approval">✎</button>`;
      return `<tr><td style="padding:5px;font:10px monospace;color:#1e40af">${escape(tx.reference||'—')}</td><td>${String(tx.date||'').slice(0,10)}</td><td>${escape(tx.tx_type||'—')}</td><td>${escape(tx.category||'—')}</td><td>${escape(tx.description||'—')}</td><td style="text-align:right;font-weight:700">${escape(tx.currency||'TZS')} ${Number(tx.amount||0).toLocaleString()}</td><td>${escape(tx.counterparty||'—')}</td><td>${escape(tx.approved_by||'—')}</td><td><span style="color:${color};font-weight:700">${escape(status)}</span></td><td>${actions}</td></tr>`;
    }).join(''):`<tr><td colspan="10" style="padding:12px;text-align:center;color:var(--muted)">No manual transactions recorded between 1 June ${year} and ${dateLabel}.</td></tr>`;
    if(tbody.innerHTML!==ledgerHtml)tbody.innerHTML=ledgerHtml;

    tbody.querySelectorAll('tr').forEach(row=>row.removeAttribute('data-fdv15-outside'));
    tbody.querySelectorAll('tr[data-fdv15-empty]').forEach(row=>row.remove());
    const table=tbody.closest('table');
    if(table){
      let scroller=table.closest('.fd-manual-table-scroll');
      if(!scroller){
        scroller=document.createElement('div');
        scroller.className='fd-manual-table-scroll';
        scroller.setAttribute('role','region');
        scroller.setAttribute('aria-label','Manual financial transactions from June to current date');
        table.parentNode.insertBefore(scroller,table);
        scroller.appendChild(table);
      }
    }
  }

  function installManualLedgerBridge() {
    if(window.__molmsManualLedgerRestored)return;
    window.__molmsManualLedgerRestored=true;
    const base=window.fdRenderManual;
    if(typeof base==='function'){
      window.fdRenderManual=function(){
        const result=base.apply(this,arguments);
        restoreManualLedger();
        return result;
      };
    }
    const refresh=window.fdRefresh;
    if(typeof refresh==='function'){
      window.fdRefresh=async function(){
        const result=await refresh.apply(this,arguments);
        restoreManualLedger();
        return result;
      };
    }
    const page=document.getElementById('page-findash');
    if(page){
      let queued=false;
      const observer=new MutationObserver(()=>{
        if(queued)return;
        queued=true;
        requestAnimationFrame(()=>{
          queued=false;
          if(page.isConnected&&page.style.display!=='none')restoreManualLedger();
        });
      });
      observer.observe(page,{childList:true,subtree:true});
      window.MOLMSFinancialDashboardSimpleV1.manualLedgerObserver=observer;
    }
    [250,700,1400,2600].forEach(delay=>setTimeout(restoreManualLedger,delay));
  }

  function installRevenueModalBridge() {
    const original = window.fdOpenManualModal;
    if (typeof original !== 'function' || original.__molmsRevenueCategoriesV14) return;
    const wrapped = function(txType) {
      const result = original.apply(this, arguments);
      // fdOpenManualModal rebuilds fdManualCategory from the legacy constants.
      // Reapply the current taxonomy synchronously before the user opens it.
      upgradeRevenueCategory(document);
      return result;
    };
    wrapped.__molmsRevenueCategoriesV14 = true;
    window.fdOpenManualModal = wrapped;
  }

  function start() {
    installRevenueModalBridge();
    installManualLedgerBridge();
    // V16 is the sole owner of KPI rendering. This module only applies
    // non-KPI presentation improvements to the dashboard.
    apply();
    const page=document.getElementById('page-findash');
    if (!window.MOLMSFinancialDashboardSimpleV1.observer && page) {
      let queued=false;
      const observer = new MutationObserver(() => {
        if(queued)return;
        queued=true;
        requestAnimationFrame(()=>{
          queued=false;
          if(page.isConnected&&page.style.display!=='none')apply();
        });
      });
      observer.observe(page, { childList:true, subtree:true });
      window.MOLMSFinancialDashboardSimpleV1.observer = observer;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once:true });
  else start();
  window.addEventListener('load', start, { once:true });
})();