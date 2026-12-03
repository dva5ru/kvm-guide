import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {JSDOM} from 'jsdom';

const loader=readFileSync(new URL('../../assets/js/data-loader.js',import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t,fetch,status=true){
  const manifest={order:['routes'],app:'/assets/js/app.stamped.js',content:'/content.stamped.json',files:[
    {path:'data/catalog.json',hash:'4db07607ad',releaseURL:'/data/catalog.4db07607ad.json'}
  ]};
  const dom=new JSDOM(`<main id="main"${status?' data-static-path="/"':''}><h1>Архив КВМ</h1></main><script id="kvm-data-files" type="application/json">${JSON.stringify(manifest)}</script><script id="kvm-ovr" type="application/json">{}</script>`,{url:'https://example.test/',runScripts:'outside-only'});
  t.after(()=>dom.window.close());
  dom.window.fetch=fetch;
  return dom;
}
const file=(value)=>({ok:true,json:async()=>value});
const notFound={ok:false,status:404};

test('published pages load versioned paths rather than old cached asset URLs',async t=>{
  const seen=[];
  const {window:w}=fixture(t,async url=>{seen.push(url);return file(url.includes('catalog')?{routes:['test']}:{})});
  w.eval(loader);
  await settle();
  assert.ok(seen.includes('/data/catalog.4db07607ad.json'));
  assert.ok(!seen.some(url=>url.includes('data/catalog.json')));
  assert.equal(w.KVM_DATA.routes[0],'test');
  assert.equal(w.document.getElementById('kvm-app').getAttribute('src'),'/assets/js/app.stamped.js');
});

test('if the catalog returns 404, retry through a different URL path',async t=>{
  const seen=[];
  const {window:w}=fixture(t,async url=>{
    seen.push(url);
    return url.includes('/%63atalog.json')?file({routes:['recovered']}):url.includes('content')?file({}):notFound;
  });
  w.eval(loader);
  await settle();
  assert.ok(seen.includes('data/%63atalog.json?v=4db07607ad'));
  assert.equal(w.KVM_DATA.routes[0],'recovered');
  assert.equal(w.document.querySelector('[role=alert]'),null);
});

test('readable static HTML survives a persistent 404 and the retry restores the app',async t=>{
  let healthy=false;
  const {window:w}=fixture(t,async url=>url.includes('content')?file({}):healthy?file({routes:['recovered']}):notFound);
  w.eval(loader);
  await settle();
  assert.equal(w.document.querySelector('main h1').textContent,'Архив КВМ');
  assert.match(w.document.querySelector('[role=alert]').textContent,/404/);
  healthy=true;
  w.document.querySelector('#kvm-retry').click();
  await settle();
  assert.equal(w.document.querySelector('[role=alert]'),null);
  assert.equal(w.KVM_DATA.routes[0],'recovered');
});

test('the plain branch shell still shows a full error if no static page exists',async t=>{
  const {window:w}=fixture(t,async()=>notFound,false);
  w.eval(loader);
  await settle();
  assert.equal(w.document.querySelector('main h1'),null);
  assert.match(w.document.querySelector('[role=alert]').textContent,/Не удалось загрузить данные сайта/);
});
