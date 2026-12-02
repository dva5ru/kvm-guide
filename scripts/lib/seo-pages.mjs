import {readFileSync} from 'node:fs';
import {JSDOM, VirtualConsole} from 'jsdom';
import {imageSize} from 'image-size';
import {read} from './guide-source.mjs';

export const site = 'Архив КВМ';
const landingTitle = 'Архив КВМ — энциклопедия киновселенной Marvel';
const landingText = 'Энциклопедия киновселенной Marvel на русском языке. Фильмы, сериалы, персонажи, артефакты, хронология событий и порядок просмотра КВМ.';
export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export const json = value => JSON.stringify(value).replaceAll('<','\\u003c');
const compact = value => (value || '').replace(/\s+/gu,' ').trim();
const sections = {
  home:[landingTitle,landingText], heroes:['Персонажи КВМ','Герои и злодеи киновселенной Marvel, их биографии, альтернативные версии и появления на экране.'],
  catalog:['Фильмы и сериалы Marvel','Каталог фильмов, сериалов, спецвыпусков и короткометражек Marvel. Даты выхода, сюжеты и участники каждого проекта.'],
  timeline:['Хронология КВМ','Последовательность фильмов, сериалов и событий Marvel во внутренней хронологии КВМ.'],
  watch:['Порядок просмотра Marvel','Порядок знакомства с киновселенной Marvel и тематические подборки фильмов и сериалов.'],
  encyclopedia:['Энциклопедия Marvel','Предметы, организации, народы, места и события киновселенной Marvel.'],
  map:['Места и локации Marvel','Карта Земли, космоса и Девяти миров. Места действия фильмов и сериалов и связанные с ними события.'],
  events:['События КВМ','События киновселенной Marvel в хронологическом порядке, их участники и связанные проекты.'],
  stones:['Предметы киновселенной Marvel','Камни Бесконечности, оружие, броня, устройства и материалы с историей их появления на экране.'],
  'infinity-stones':['Все Камни Бесконечности','Шесть Камней Бесконечности, их свойства, владельцы и история в фильмах Marvel.'],
  armor:['Броня и костюмы Marvel','Модели брони Железного человека и костюмы других персонажей, их создание и применение.'],
  links:['Связи персонажей Marvel','Отношения между героями и злодеями и проекты, в которых развиваются их истории.'],
  'post-credits':['Сцены после титров Marvel','Бонусные сцены после титров фильмов и сериалов Marvel и их связь с другими проектами.']
};
const by = (records,key) => new Map(records.map(r=>[r[key],r]));
export function inventory(d, overrides) {
  const pages = new Map(), aliases = new Map();
  function add(id, props) {
    if (pages.has(id)) throw Error('Повтор маршрута '+id);
    pages.set(id,{id,...props});
  }
  for(const id of globalThis.KVMPaths.sections) {
    const technical = ['admin','admin/articles','images','articles'].includes(id) ||
      (['lines','universes','orgs','teams','map','races','stones','artifacts','armor','weapons','materials','infinity-stones','post-credits','sacred-timeline'].includes(id) && overrides.nav?.[id]);
    add(id,{technical,kind:'section',parent:'home'});
  }
  const projects = by(d.p,'id');
  for(const p of d.p) {
    const series = ['anim','series'].includes(p.k);
    const year = p.release?.year || (p.r || '').match(/^\d{4}/)?.[0];
    add('f-'+p.id,{kind:'project',parent:'catalog',name:p.t,summary:p.ab,
      title:p.t+(year?' ('+year+')':'')+' — '+(series?'сюжет и серии':'сюжет и персонажи'),
      entity:{'@type':series?(p.sn?'TVSeason':'TVSeries'):(p.k==='special'?'CreativeWork':'Movie'),name:p.t,
        ...(series && p.sn ? {seasonNumber:p.sn,partOfSeries:{'@type':'TVSeries',name:p.t.replace(/\s*\(сезон \d+\)$/i,'')}} : {})}});
  }
  for(const c of d.c) add('c-'+c.id,{kind:'character',parent:'heroes',name:c.n,summary:c.ab,
    title:c.n.replace(' / ',' (')+(c.n.includes(' / ')?')':'')+(c.verLabel && c.verLabel!=='Основная версия'?' · '+c.verLabel:'')+' — биография и появления в КВМ',
    entity:{'@type':'Person',name:c.n}});
  for(const e of Object.values(d.episodes)) {
    const project=projects.get(e.projectId);
    add('ep-'+e.id,{kind:'episode',parent:'f-'+e.projectId,name:e.title,summary:e.lead||e.plot,
      title:project.t+' · сезон '+e.season+', серия '+e.number+' — '+e.title,
      entity:{'@type':'TVEpisode',name:e.title,episodeNumber:e.number,partOfSeason:{'@type':'TVSeason',seasonNumber:e.season,name:project.t}}});
  }
  const numbered=Map.groupBy(Object.values(d.episodes),e=>e.projectId+'-'+e.number);
  for(const [key,es] of numbered) if(es.length===1) aliases.set('ep-'+key,'ep-'+es[0].id);
  for(const [pid,ids] of Object.entries(d.episodeLegacyKeys||{})) for(const id of ids) {
    const ep=d.episodes[id]; if(ep) aliases.set('ep-'+pid+'-'+ep.number,'ep-'+id);
  }
  for(const [key,target] of aliases) if(key===target || pages.has(key)) aliases.delete(key);
  for(const [prefix,list,parent,label] of [['p',d.pl,'map','место действия'],['e',d.ev,'events','событие КВМ'],['l',d.ln,'timeline','сюжетная линия']]) {
    for(const entry of list) add(prefix+'-'+entry.id,{kind:prefix,parent,technical:prefix==='l' && !!overrides.nav?.lines,name:entry.n,summary:entry.ab,title:entry.n+' — '+label});
  }
  for(const [prefix,list,parent,field,label] of [['w',d.routes,'watch',2,'маршрут просмотра'],['o',d.enc.orgs,'orgs',2,'организация Marvel'],['r',d.enc.races,'races',3,'народ Marvel']]) {
    for(const row of list) add(prefix+'-'+row[0],{kind:prefix,parent,name:row[1],summary:row[field],title:row[1]+' — '+label});
  }
  function item(id,name,summary,fallback) {
    const category=d.enc.itemMeta[id]?.category||fallback;
    add('a-'+id,{kind:'item',parent:category==='stones'?'infinity-stones':category,name,summary,title:name+' — история и свойства в КВМ'});
  }
  for(const row of d.enc.stones) item(row[0],row[1],row[4],'stones');
  for(const row of [...d.enc.artifacts,...d.enc.materials]) item(row[0],row[1],row[3],'artifacts');
  for(const [name,summary,,id] of d.enc.gauntlets) item(id,name,summary,'artifacts');
  return {pages,aliases};
}

// Render the public interface itself. This applies the same editor overrides, cast
// registry and visibility settings as the browser without running external scripts.
export function createRenderer(shell,data,overrides,origin) {
  const dom=new JSDOM(shell,{url:origin,runScripts:'outside-only',virtualConsole:new VirtualConsole()});
  const w=dom.window;
  w.KVM_DATA=data;
  w.fetch=async()=>({ok:false});
  w.requestAnimationFrame=()=>0;
  w.scrollTo=()=>{};
  w.matchMedia=()=>({matches:true,addListener(){},removeListener(){}});
  w.HTMLCanvasElement.prototype.getContext=()=>null;
  w.document.querySelector('#kvm-ovr').textContent=json(overrides);
  for(const file of ['spoiler-index','home-v6','archive-pages','app']) w.eval(read('assets/js/'+file+'.js'));
  const main=w.document.querySelector('main');
  return {render(id) {
    w.history.replaceState(null,'','#'+id);
    w.dispatchEvent(new w.HashChangeEvent('hashchange'));
    if(id==='legal') main.innerHTML=new JSDOM(read('legal.html')).window.document.querySelector('main').innerHTML;
    if(!main.querySelector('h1') || main.querySelector('h1').textContent==='Страница не найдена') throw Error('Нет содержимого '+id);
    return main;
  },close:()=>dom.window.close()};
}

const imageCache=new Map();
export function imageInfo(path) {
  if(!path || !/^\/?(?:img|assets)\/[\w./%-]+(?:\?[^#]*)?$/.test(path) || path.includes('..')) return null;
  const file=path.split('?')[0].replace(/^\//,'');
  if(!imageCache.has(file)){
    const info=imageSize(readFileSync(new URL('../../'+file,import.meta.url)));
    imageCache.set(file,{url:'/'+file,width:info.width,height:info.height,type:'image/'+(info.type==='jpg'?'jpeg':info.type)});
  }
  return imageCache.get(file);
}
export function normalizeBody(main, aliases) {
  for(const a of main.querySelectorAll('a[href]')) {
    let href=a.getAttribute('href');
    if(href.startsWith('./#')) href=href.slice(2);
    if(!href.startsWith('#')) continue;
    const route=href.slice(1);
    const path=globalThis.KVMPaths.pathFor(aliases.get(route)||route);
    if(path) a.setAttribute('href',path);
  }
  for(const img of main.querySelectorAll('img[src]')){
    const info=imageInfo(img.getAttribute('src'));
    if(info){img.width=info.width;img.height=info.height;}
    if(!img.hasAttribute('alt')) img.alt='';
  }
  main.querySelectorAll('h2,h3,h4,h5,h6').forEach(el=>{if(!el.textContent.trim())el.remove()});
}
function excerpt(value) {
  const s=compact(value);
  if(s.length<=180) return s;
  const first=s.slice(0,177);
  const end=first.match(/^(.{65,}[.!?…])(?:\s|$)/u);
  return end?end[1]:first.replace(/\s+\S*$/u,'')+'…';
}
export function describe(page,main,pages,origin,overrides) {
  const path=globalThis.KVMPaths.pathFor(page.id), url=origin+path;
  const h1=compact(main.querySelector('h1').textContent);
  const section=sections[page.id];
  const title=(section?.[0]||page.title||h1)+(page.id==='home'?'':' | '+site);
  const bodyText=compact(main.querySelector('.about,.lead,.story,.archive-legal__lead')?.textContent);
  const summary=section?.[1]||page.summary||bodyText;
  const links=[...main.querySelectorAll('a[href]')].map(a=>compact(a.textContent)).filter(t=>t.length>2 && t!==h1 && !t.includes('Энциклопедия'));
  const description=excerpt(summary || h1+'. '+[...new Set(links)].slice(0,5).join(', ')+'.');
  const imgKey=page.kind==='p'?'pl-'+page.id.slice(2):page.id;
  const image=imageInfo(overrides.img?.[imgKey])||imageInfo('assets/preview-20261202.jpg');
  const imageAlt=image.url.startsWith('/img/')?h1:landingTitle;
  const breadcrumbs=[];
  if(page.id!=='home') {
    breadcrumbs.push({name:'Главная',url:origin+'/'});
    const parent=pages.get(page.parent);
    if(parent && parent.id!=='home' && !parent.technical) breadcrumbs.push({name:parent.name||sections[parent.id]?.[0]||parent.heading,url:origin+globalThis.KVMPaths.pathFor(parent.id)});
    breadcrumbs.push({name:h1,url});
  }
  const graph=[{'@type':page.kind==='section' && page.id!=='home' && page.id!=='legal'?'CollectionPage':'WebPage','@id':url+'#page',url,name:title,description,inLanguage:'ru',isPartOf:{'@id':origin+'/#website'},
    ...(page.entity?{mainEntity:{...page.entity,'@id':url+'#entity'}}:{}),
    ...(breadcrumbs.length?{breadcrumb:{'@id':url+'#breadcrumbs'}}:{})}];
  if(page.id==='home') graph.push({'@type':'WebSite','@id':origin+'/#website',url,name:site,inLanguage:'ru'});
  if(breadcrumbs.length) graph.push({'@type':'BreadcrumbList','@id':url+'#breadcrumbs',itemListElement:breadcrumbs.map((b,i)=>({'@type':'ListItem',position:i+1,name:b.name,item:b.url}))});
  return {path,title,description,url,image:origin+image.url,imageAlt,width:image.width,height:image.height,imageType:image.type,schema:{'@context':'https://schema.org','@graph':graph},breadcrumbs};
}
export function metaHTML(m) {
  const tags=[['name','description',m.description],['property','og:title',m.title],['property','og:description',m.description],['property','og:url',m.url],['property','og:image',m.image],['property','og:image:alt',m.imageAlt],['property','og:image:width',m.width],['property','og:image:height',m.height],['property','og:image:type',m.imageType],['name','twitter:title',m.title],['name','twitter:description',m.description],['name','twitter:image',m.image],['name','twitter:image:alt',m.imageAlt]];
  return '<title>'+esc(m.title)+'</title>\n<link rel="canonical" href="'+esc(m.url)+'">\n'+tags.map(([attr,key,v])=>'<meta '+attr+'="'+key+'" content="'+esc(v)+'">').join('\n')+'\n<script type="application/ld+json">'+json(m.schema)+'</script>';
}
