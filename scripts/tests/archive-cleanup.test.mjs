import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadGuide} from './guide-dom.mjs';
test('reader view uses actual labels, flat groups and no story source links',t=>{
  const s=loadGuide();t.after(s.close);const {g,doc}=s;g.SPO.mode='off';
  assert.equal(doc.querySelector('.main-archive-brand'),null);
  assert.equal(doc.querySelector('.h6-analysis'),null);
  g.go('heroes');assert.equal(doc.querySelector('.hero-group-panel'),null);
  assert.ok(doc.querySelectorAll('[data-hs-g]').length>10);
  g.go('ep-loki-1-s1-e1');assert.match(doc.querySelector('#main a.chip[href="#p-tva"]')?.textContent||'',/УВИ|Управление временными изменениями/);
  g.go('c-rebecca-kaplan');assert.ok(doc.querySelector('#main a[href="#c-william-kaplan"]'));
  g.go('c-william-kaplan');assert.match(doc.querySelector('#main h1')?.textContent||'',/Уильям Каплан/);
  g.go('c-heimdall');assert.match(doc.querySelector('#main').textContent,/В видении, вызванном магией Ванды/);
  g.go('c-valkyrie');assert.match(doc.querySelector('#main').textContent,/выживших скруллов/);
  g.go('f-ffh');assert.equal(doc.querySelector('.story-references a[href^="https://"]'),null);
  g.go('f-aou');assert.match(doc.querySelector('.nextl').textContent,/Продолжение|продолжение/);
});

test('all existing watch-next edges have an individual reason and no appearance repeats its biography',t=>{
  const s=loadGuide();t.after(s.close);const {g}=s;
  for(const p of g.D.p)for(const id of p.next||[])assert.ok(typeof p.nextReasons?.[id]==='string'&&p.nextReasons[id].trim().length>20,p.id+'::'+id);
  for(const a of g.D.appearances){const bio=g.C[a.characterId]?.ab;assert.ok(!a.description||!bio||a.description.trim()!==bio.trim(),a.id);}
});

test('film and episode cast corrections preserve real participants and separate depictions',t=>{
  const s=loadGuide();t.after(s.close);const {g}=s;const a=(pid,cid)=>g.D.appearances.find(x=>x.projectId===pid&&x.characterId===cid);
  assert.ok(a('aou','cooper-barton'));assert.ok(a('aou','lila-barton'));
  assert.ok(a('endgame','nathaniel-barton'));assert.ok(a('captain-marvel','minn-erva'));assert.ok(a('captain-marvel','soren'));
  assert.ok(a('ant-man','janet'));assert.ok(a('gotg2','meredith-quill'));
  assert.equal(a('gotg2','adam-warlock'),undefined);assert.ok(a('gotg3','adam-warlock'));
  assert.equal(a('thor2','steve'),undefined);assert.equal(a('ffh','hill'),undefined);
  assert.equal(a('ffh','fury').appearanceType,'credits');
  assert.equal(a('wandavision','carol').appearanceType,'voice');assert.equal(a('wandavision','maria-rambeau').appearanceType,'voice');
  assert.ok(a('wandavision','jimmy').episodes.some(e=>e.episodeId==='wandavision-s1-e7'));
  assert.ok(a('loki-1','casey-tva').episodes.some(e=>e.episodeId==='loki-1-s1-e2'));
  assert.equal(a('loki-1','odin').appearanceType,'archival');
  assert.ok(a('agatha','harold-proctor').episodes.some(e=>e.episodeId==='agatha-s1-e1'));
  assert.ok(g.D.storyReferences.some(r=>r.projectId==='ffh'&&r.characterId==='hill'&&r.kind==='portrayal'));
});
