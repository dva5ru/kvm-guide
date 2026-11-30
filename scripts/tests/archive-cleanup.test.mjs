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
