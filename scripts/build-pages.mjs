import {appendFileSync,cpSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {guideData,read} from './lib/guide-source.mjs';
import {assetHash,manifestFiles,readManifest,MANIFEST_RE} from './stamp-assets.mjs';
import {createRenderer,describe,esc,inventory,metaHTML,normalizeBody} from './lib/seo-pages.mjs';
import '../assets/js/paths.js';

const root=new URL('../',import.meta.url);
const destination=mkdtempSync(resolve(process.env.RUNNER_TEMP||tmpdir(),'kvm-pages-'));
const {pathFor}=globalThis.KVMPaths;
const origin='https://'+read('CNAME').trim();
const original=read('index.html');
const overrides=JSON.parse(read('content.json'));
const data=guideData();
const renderer=createRenderer(original,data,overrides,origin);
const {pages,aliases}=inventory(data,overrides);
const copyNames=['assets','data','img','sw.js','CNAME','content.json'];
for(const name of readdirSync(root)){
  if(/^(?:google[0-9a-f]+|yandex_[0-9a-f]+)\.html$/i.test(name)) copyNames.push(name);
  if(!/^(?:article.*|legal)\.html$/.test(name)) continue;
  const legacy=read(name).replace('<head>','<head><meta name="robots" content="noindex">');
  writeFileSync(join(destination,name),legacy);
  if(name.startsWith('article-')) pages.set(name.slice(0,-5),{id:name.slice(0,-5),technical:true});
}
pages.set('article-army',{id:'article-army',technical:true});
for(const name of copyNames) cpSync(new URL(name,root),join(destination,name),{recursive:true});

// A query string is not a new CDN path. Give each release a fresh path for
// boot-critical assets, leaving the old URLs available for previous HTML.
const manifest=readManifest(original);
if(!manifest)throw Error('Missing data manifest');
const versioned=new Map();
function versionedFile(path){
  path=path.replace(/^\//,'').split('?')[0];
  if(!versioned.has(path)){
    const name=path.replace(/(\.[a-z]+)$/i,'.'+assetHash(path)+'$1');
    cpSync(new URL(path,root),join(destination,name));
    versioned.set(path,name);
  }
  return versioned.get(path);
}
for(const file of manifestFiles(manifest))file.releaseURL='/'+versionedFile(file.path);
manifest.app='/'+versionedFile(manifest.app);
manifest.content='/'+versionedFile('content.json');
const base='<base href="/" data-archive-paths>';
const script=name=>'<script src="/assets/js/'+name+'.js?v='+assetHash('assets/js/'+name+'.js')+'"></script>';
const {GA4_ID='',METRIKA_ID=''}=process.env;
if((GA4_ID && !/^G-[A-Z0-9]+$/.test(GA4_ID)) || (METRIKA_ID && !/^[1-9]\d*$/.test(METRIKA_ID))) throw Error('Некорректный идентификатор аналитики');
const analytics=GA4_ID||METRIKA_ID?script('analytics').replace('<script ', '<script defer data-ga="'+GA4_ID+'" data-ym="'+METRIKA_ID+'" '):'';
const head=base+analytics+'\n'+script('paths').replace('<script ', '<script defer ')+'\n<link rel="icon" sizes="192x192" href="/assets/archive-icon.png"><link rel="apple-touch-icon" href="/assets/archive-icon.png">';
// Leave reading and painting the HTML independent of downloading the catalog.
const shell=original.replace(/<script (src="assets\/js\/|id="kvm-loader")/g,'<script defer $1')
  .replace(/<link rel="preload" as="script" href="assets\/js\/app\.js[^"]*">/,'')
.replace('<meta charset="utf-8">','<meta charset="utf-8">\n'+head)
  .replace(/<title>[^<]*<\/title>|<link rel="canonical"[^>]*>|<meta (?:name="(?:description|twitter:image)"|property="og:(?:title|description|url|image[^"]*)")[^>]*>/g,'')
  .replace(/href="#([^"]+)"/g,(match,r)=>pathFor(r)?'href="'+esc(pathFor(r))+'"':match)
  .replace(MANIFEST_RE,(_,open,body,close)=>open+JSON.stringify(manifest)+close)
  .replace(/((?:src|href)=")\/?(assets\/(?:css|js)\/[^"?#]+)\?v=[0-9a-f]+(")/g,(_,start,path,end)=>start+'/'+versionedFile(path)+end);
function write(path,name,body){
  const dir=join(destination,path);
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,name),body);
}
const mark=head=>head.replace(/<(title|link|meta|script)(?=[ >])/g,'<$1 data-page-seo');
const marker=path=>'<meta name="archive-static" content="'+esc(path)+'">';
const paths=new Set(),titles=new Set(),descriptions=new Set(),index=[],audit=[];
const pagesByKind={};
for(const page of pages.values()){
  const path=pathFor(page.id);
  if(!path || paths.has(path)) throw Error('Некорректный или повторный URL '+page.id);
  paths.add(path);
  if(page.technical){
    const tags=mark('<title>Архив КВМ</title><meta name="robots" content="noindex">');
    write(path,'index.html',shell.replace('</head>',marker(path)+tags+'</head>'));
    write(path,'seo.json',JSON.stringify({head:tags}));
    continue;
  }
  const main=renderer.render(page.id);
  normalizeBody(main,aliases);
  page.heading=main.querySelector('h1').textContent.trim();
  const meta=describe(page,main,pages,origin,overrides);
  if(descriptions.has(meta.description)){
    audit.push([path,'Повтор исходного описания',meta.description]);
    meta.description=page.heading+'. '+meta.description;
    meta.schema['@graph'][0].description=meta.description;
  }
  if(titles.has(meta.title)||descriptions.has(meta.description)) throw Error('Повтор метаданных '+path+' '+meta.title);
  titles.add(meta.title);descriptions.add(meta.description);
  if(page.kind!=='section' && (!page.summary || page.summary.length<75)) audit.push([path,'Короткое исходное описание или требуется проверка текста',page.summary||'']);
  if(/(?:Уточняется|информация уточняется|подробности появятся|добавьте описание)/i.test(page.summary||'')) audit.push([path,'Возможная редакционная заглушка',page.summary]);
  const tag=mark(metaHTML(meta));
  const separator='<span aria-hidden="true">/</span>';
  const crumbs=meta.breadcrumbs.slice(0,-1).map(b=>'<a href="'+esc(b.url.slice(origin.length))+'">'+esc(b.name)+'</a>').join(separator);
  const nav=crumbs?'<nav data-seo-crumb aria-label="Хлебные крошки">'+crumbs+separator+'<span aria-current="page">'+esc(page.heading)+'</span></nav>':'';
  write(path,'seo.json',JSON.stringify({head:tag,crumb:nav}));
  const html=shell.replace('</head>',()=>marker(path)+tag+'\n</head>').replace(/(<main id="main"[^>]*)(><\/main>)/,(_,start)=>start+' data-static-path="'+esc(path)+'">'+nav+main.innerHTML+'</main>');
  write(path,'index.html',html);
  index.push(meta.url);
  pagesByKind[page.kind]=(pagesByKind[page.kind]||0)+1;
}
renderer.close();
for(const [id,target] of aliases){
  const path=pathFor(id),dest=pathFor(target);
  if(paths.has(path)||!paths.has(dest)) throw Error('Некорректный старый адрес '+id);
  const tags='<title>Переход к серии | Архив КВМ</title><link rel="canonical" href="'+origin+dest+'">';
  write(path,'index.html','<!doctype html><html lang="ru"><meta charset="utf-8">'+tags+'<meta http-equiv="refresh" content="0;url='+dest+'"><main><a href="'+dest+'">Открыть серию</a></main></html>');
  write(path,'seo.json',JSON.stringify({redirect:dest}));
}
const xml=(name,body)=>'<?xml version="1.0" encoding="UTF-8"?>\n<'+name+' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+body+'</'+name+'>\n';
const chunks=[];let chunk='',count=0,bytes=0;
for(const url of index){
  const row='<url><loc>'+esc(url)+'</loc></url>\n';
  const length=Buffer.byteLength(row);
  if(count===50000||bytes+length>50000000){chunks.push(chunk);chunk='';count=0;bytes=0;}
  bytes+=length;
  chunk+=row;count++;
}
chunks.push(chunk);
if(chunks.length===1) write('/','sitemap.xml',xml('urlset',chunk));
else {
  chunks.forEach((s,i)=>write('/','sitemap-'+(i+1)+'.xml',xml('urlset',s)));
  write('/','sitemap.xml',xml('sitemapindex',chunks.map((_,i)=>'<sitemap><loc>'+origin+'/sitemap-'+(i+1)+'.xml</loc></sitemap>\n').join('')));
}
write('/','robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml\n');
write('/','404.html','<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Страница не найдена | Архив КВМ</title><link rel="stylesheet" href="/assets/css/app.css"><main class="wrap" data-navigation-error><h1>Страница не найдена</h1><p>Проверьте адрес или откройте <a href="/">главную страницу</a>.</p></main>'+analytics+'</html>');
if(process.env.SEO_AUDIT) writeFileSync(process.env.SEO_AUDIT,JSON.stringify({pagesByKind,audit},null,2));
if(process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT,'directory='+destination+'\n');
console.log('Built '+index.length+' indexable pages, '+aliases.size+' legacy redirects in '+destination);
