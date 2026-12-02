// The Pages build adds identifiers only when the owner configures them.
(() => {
  const script = document.currentScript;
  const ga = /^G-[A-Z0-9]+$/.test(script.dataset.ga || '') && script.dataset.ga;
  const ymId = /^[1-9]\d*$/.test(script.dataset.ym || '') && Number(script.dataset.ym);
  if (!ga && !ymId) return;
  const key = 'kvm-analytics-consent';
  let enabled = false, previous = '', timer;
  const decision = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = value => { try { localStorage.setItem(key,value); } catch {} };
  const origin = 'https://kvmarchive.ru';
  const ref = () => { try { return new URL(document.referrer).origin; } catch { return ''; } };
  function addScript(src) {
    const node = document.createElement('script');
    node.src = src; node.async = true; node.referrerPolicy = 'origin';
    document.head.append(node);
  }
  function page() {
    // Use the canonical value from the built metadata. Unknown addresses, raw
    // queries, fragments, titles supplied by visitors and editor screens stay local.
    if (document.querySelector('[data-navigation-error]')) return '/404/';
    if (!document.querySelector('script[data-page-seo][type="application/ld+json"]')) return '';
    const url = new URL(document.querySelector('link[rel="canonical"]').href);
    return url.origin === origin && url.pathname === location.pathname ? url.pathname : '';
  }
  function event(name) {
    const path = page();
    if (!enabled || !path) return;
    if (ga) window.gtag('event',name,{page_location:origin+path,page_title:path,page_referrer:ref()});
    if (ymId) window.ym(ymId,'reachGoal',name);
  }
  function view() {
    const path = page();
    if (!enabled || !path || path === previous) return;
    previous=path;
    if (ga) window.gtag('event','page_view',{page_location:origin+path,page_title:path,page_referrer:ref()});
    if (ymId) window.ym(ymId,'hit',origin+path,{title:path,referer:ref()});
    if (path === '/404/') event('navigation_error');
    else if (/^\/watch\/.+/.test(path)) event('view_route');
    else if (path.split('/').filter(Boolean).length===2) event('view_card');
  }
  function start() {
    if (enabled || !page()) return;
    enabled=true;
    if (ga) {
      window.dataLayer=window.dataLayer||[];
      window.gtag=function(){window.dataLayer.push(arguments)};
      window.gtag('js',new Date());
      window.gtag('config',ga,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:origin+page(),page_title:page(),page_referrer:ref()});
      addScript('https://www.googletagmanager.com/gtag/js?id='+ga);
    }
    if (ymId) {
      window.ym=function(){(window.ym.a=window.ym.a||[]).push(arguments)};
      window.ym.l=Date.now();
      window.ym(ymId,'init',{defer:true,clickmap:false,trackLinks:false,webvisor:false,sendTitle:false});
      addScript('https://mc.yandex.ru/metrika/tag.js');
    }
    view();
  }
  function init() {
    const box=document.createElement('aside');
    box.className='wrap';box.setAttribute('aria-label','Статистика посещений');
    const settings=document.createElement('button');
    settings.type='button';settings.textContent='Настройки статистики';
    const panel=document.createElement('div');
    const text=document.createElement('p');
    text.textContent='Разрешить сбор статистики посещений и действий через '+[ga&&'Google Analytics',ymId&&'Яндекс Метрику'].filter(Boolean).join(' и ')+'? Сервисы могут использовать cookies. Выбор можно изменить здесь.';
    panel.append(text);
    for(const [label,value] of [['Разрешить','yes'],['Отклонить','no']]){
      const btn=document.createElement('button');
      btn.type='button';btn.textContent=label;
      btn.onclick=()=>{
        save(value);panel.hidden=true;
        if(value==='yes') start();
        else if(enabled) { enabled=false; if(ga)window['ga-disable-'+ga]=true; if(ymId)window.ym(ymId,'destruct'); location.reload(); }
      };
      panel.append(btn);
    }
    settings.onclick=()=>{panel.hidden=!panel.hidden};
    panel.hidden=!!decision();
    box.append(settings,panel);(document.querySelector('footer')||document.body).append(box);
    if(decision()==='yes') start();
    document.addEventListener('kvm:metadata',()=>{if(decision()==='yes')start();view()});
    document.addEventListener('input',e=>{
      if(!enabled || !e.target.matches('#q,[data-ct-q2]')) return;
      clearTimeout(timer);
      if(e.target.value.trim()) timer=setTimeout(()=>event('internal_search'),700);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
