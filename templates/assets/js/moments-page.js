/* Month navigation uses bounded public API queries, not full-history preload. */
(function () {
 const root=document.querySelector('.moments-page');if(!root||root.dataset.pagingReady)return;
 root.dataset.pagingReady='true';
 // Lazy images can change card heights after AOS measured the page.
 let revealFrame=0;
 function refreshReveals(){
  if(revealFrame)return;
  revealFrame=requestAnimationFrame(()=>{
   revealFrame=0;
   if(root.isConnected&&window.AOS&&typeof window.AOS.refresh==='function')window.AOS.refresh();
  });
 }
 const revealObserver=typeof ResizeObserver==='function'?new ResizeObserver(refreshReveals):null;
 if(revealObserver){
  revealObserver.observe(root);
  root.querySelectorAll('.moment-item').forEach(item=>revealObserver.observe(item));
 }
 root.addEventListener('load',refreshReveals,true);
 refreshReveals();
 if(typeof window.__pjaxOnLeave==='function')window.__pjaxOnLeave(()=>{
  if(revealObserver)revealObserver.disconnect();
  root.removeEventListener('load',refreshReveals,true);
  cancelAnimationFrame(revealFrame);
 });
 const entries=[...root.querySelectorAll('.moment-item[data-release-time]')];
 const dates=entries.map(e=>new Date(e.dataset.releaseTime)).filter(d=>!isNaN(d));
 const now=new Date(), selected=new URL(location.href).searchParams.get('month');
 const selectedValid=/^\d{4}-(0[1-9]|1[0-2])$/.test(selected||'');
 const year=selectedValid?Number(selected.slice(0,4)):(dates[0]?.getFullYear()||now.getFullYear());
 root.querySelector('[data-moment-year]').textContent=year+' 年';
 const months=root.querySelector('.moments-months');
 const status=document.createElement('p');status.className='moments-month-status';status.setAttribute('role','status');status.hidden=true;months.after(status);
 const controller=new AbortController();let pending=false;
 async function query(params){
  const url=new URL('/apis/api.moment.halo.run/v1alpha1/moments',location.origin);
  url.searchParams.set('page','1');url.searchParams.set('size','1');
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
  const response=await fetch(window.SerenityCompat ? window.SerenityCompat.apiUrl(url) : url,{signal:controller.signal});if(!response.ok)throw Error();return response.json();
 }
 for(let month=0;month<12;month++){
  const count=dates.filter(d=>d.getFullYear()===year&&d.getMonth()===month).length;
  const key=year+'-'+String(month+1).padStart(2,'0');
  const button=document.createElement('button');button.type='button';button.dataset.month=String(month);button.textContent=(month+1)+'月';
  button.className=count?'has-record':'';button.setAttribute('aria-pressed',String(selectedValid&&selected===key));button.title='查看'+year+'年'+(month+1)+'月';
  button.addEventListener('click',async()=>{
   if(pending)return;pending=true;root.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在定位月份…';
   const timeout=setTimeout(()=>controller.abort(),12000);
   try{
    const start=new Date(year,month,1).toISOString(),end=new Date(year,month+1,1).toISOString();
    const [match,newer]=await Promise.all([query({startDate:start,endDate:new Date(new Date(end).getTime()-1).toISOString()}),query({startDate:end})]);
    if(!match.total){status.textContent=year+'年'+(month+1)+'月暂无记录';return;}
    const page=Math.floor(Number(newer.total||0)/5)+1;
    const url=new URL(location.href);url.searchParams.set('page',String(page));url.searchParams.set('month',key);url.hash='moments-records';
    const link=document.createElement('a');link.href=url.pathname+url.search+url.hash;document.body.append(link);link.click();link.remove();
   }catch(_){if(root.isConnected)status.textContent='月份定位失败，请刷新后重试';}
   finally{clearTimeout(timeout);pending=false;root.removeAttribute('aria-busy');}
  });months.append(button);
 }
 const current=dates.filter(d=>d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()).length;
 root.querySelector('[data-moment-rhythm]').textContent=now.getFullYear()+'年'+(now.getMonth()+1)+'月 · 本页 '+current+' 条';
 const label=d=>d.getFullYear()+'年'+(d.getMonth()+1)+'月';
 root.querySelector('[data-moment-period]').textContent=selectedValid?year+'年'+Number(selected.slice(5))+'月':dates.length?(label(dates[0])===label(dates.at(-1))?label(dates[0]):label(dates[0])+' — '+label(dates.at(-1))):'时间手记';
 if(selectedValid){const target=entries.find(e=>{const d=new Date(e.dataset.releaseTime);return d.getFullYear()===year&&d.getMonth()+1===Number(selected.slice(5));});if(target)requestAnimationFrame(()=>{target.classList.add('aos-animate');target.scrollIntoView({block:'start'});});}
 if(typeof window.__pjaxOnLeave==='function')window.__pjaxOnLeave(()=>controller.abort());
})();
