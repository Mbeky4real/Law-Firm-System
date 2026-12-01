(function molmsFinanceRefreshCoordinator(){
  'use strict';
  if(window.MOLMSFinanceRefreshCoordinatorV1)return;
  const api=window.MOLMSFinanceRefreshCoordinatorV1={version:2,busy:false,lastReason:null};
  let scheduled=false,pendingReason=null,baseDashboardRefresh=null;

  function schedule(reason){
    pendingReason=reason||'manual';
    if(scheduled)return;
    scheduled=true;
    window.setTimeout(async function(){
      scheduled=false;
      const next=pendingReason;pendingReason=null;
      await refreshAll(next);
    },180);
  }

  async function refreshViews(reason){
    const jobs=[];
    if(typeof window.invLoadSavedList==='function')jobs.push(window.invLoadSavedList());
    if(window.MOLMSInvoiceRegisterRepairV1&&typeof window.MOLMSInvoiceRegisterRepairV1.refresh==='function')
      jobs.push(window.MOLMSInvoiceRegisterRepairV1.refresh());
    if(window.MOLMSFinanceV16&&typeof window.MOLMSFinanceV16.refresh==='function')
      jobs.push(window.MOLMSFinanceV16.refresh());
    if(window.MOLMSFinanceReconciliationV1&&typeof window.MOLMSFinanceReconciliationV1.refresh==='function')
      jobs.push(window.MOLMSFinanceReconciliationV1.refresh());
    const results=await Promise.allSettled(jobs);
    const failures=results.filter(x=>x.status==='rejected');
    if(failures.length)console.warn('[MOLMS finance refresh] One or more finance views did not refresh:',reason,failures);
    api.lastRefreshAt=new Date().toISOString();
    api.lastRefreshReason=reason||'manual';
    api.lastRefreshCount=jobs.length;
    return {reason:api.lastRefreshReason,refreshed:jobs.length,failures:failures.length};
  }

  async function refreshAll(reason){
    if(api.busy){pendingReason=reason||'queued';return {queued:true};}
    api.busy=true;
    try{
      // Reload the canonical dashboard data first; downstream cards render only
      // after the source arrays have completed their refresh.
      if(typeof baseDashboardRefresh==='function')await baseDashboardRefresh();
      return await refreshViews(reason);
    }finally{
      api.busy=false;
      if(pendingReason&&!scheduled)schedule(pendingReason);
    }
  }

  function wrapMutation(name){
    const original=window[name];
    if(typeof original!=='function'||original.__molmsFinanceRefreshWrapped)return;
    const wrapped=async function(){
      const result=await original.apply(this,arguments);
      schedule(name);
      return result;
    };
    wrapped.__molmsFinanceRefreshWrapped=true;
    window[name]=wrapped;
  }

  function install(){
    ['invSaveDraft','invIssueInvoice','invSubmitPayment','invVoidInvoice','invDeleteDraft',
     'fdSaveManual','fdSetManualStatus','fdDeleteManual'].forEach(wrapMutation);
    const originalRefresh=window.fdRefresh;
    if(typeof originalRefresh==='function'&&!originalRefresh.__molmsFinanceRefreshWrapped){
      baseDashboardRefresh=originalRefresh;
      const wrapped=async function(){
        const result=await baseDashboardRefresh.apply(this,arguments);
        await refreshViews('financial-dashboard-refresh');
        return result;
      };
      wrapped.__molmsFinanceRefreshWrapped=true;
      window.fdRefresh=wrapped;
    }
    window.addEventListener('molms:invoice-data-changed',function(event){
      schedule(event.detail&&event.detail.reason||'invoice-data-changed');
    });
  }

  install();
  window.addEventListener('load',install);
  window.setTimeout(install,1200);
  window.setTimeout(install,3000);
  api.refresh=refreshAll;
})();