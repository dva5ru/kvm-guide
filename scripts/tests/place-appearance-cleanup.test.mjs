import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadGuide,html} from './guide-dom.mjs';
import {hydrateAppearances} from '../lib/appearance-registry.mjs';

const db=JSON.parse(html.match(/id="kvm-data">([\s\S]*?)<\/script>/)[1]);
test('Nick Fury has episode-specific notes, without biography repetition',t=>{
  const season=db.appearances.find(a=>a.id==='aos-1::fury');
  assert.match(season.description,/дважды/);
  assert.match(season.episodes.find(e=>e.episodeId==='aos-1-s1-e2').description,/самолёт/);
  assert.match(season.episodes.find(e=>e.episodeId==='aos-1-s1-e22').description,/Гарретт/);
  assert.ok(season.episodes.every(e=>e.description!==db.c.find(c=>c.id==='fury').ab));
  const s=loadGuide();t.after(s.close);s.g.SPO.mode='off';s.g.go('c-fury');
  assert.match(s.doc.querySelector('main').textContent,/отчитывает Колсона/);
});
test('place links are localized and New Skrullos has confirmed scenes',t=>{
  const s=loadGuide();t.after(s.close);s.g.SPO.mode='off';s.g.go('p-new-skrullos');
  assert.equal(s.doc.querySelector('main h1').textContent,'Нью Скруллос');
  const scenes=s.doc.querySelector('.place-scenes');assert.ok(scenes);
  assert.match(scenes.textContent,/Сезон 1, серия 1/);
  assert.ok(scenes.querySelector('a[href="#ep-secret-invasion-s1-e6"]'));
  assert.doesNotMatch(scenes.textContent,/S0?1E/);
  assert.doesNotMatch(s.doc.querySelector('main').textContent,/Показана общая область/);
  assert.equal(db.ev.find(e=>e.id==='accords').n,'Заковианский договор');
});
test('unverified duplicate biographies are removed from episode notes, not cast',()=>{
  const c=new Map(db.c.map(c=>[c.id,c]));
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  let count=0;
  for(const a of db.appearances)for(const e of a.episodes){
    if((a.pendingEpisodeDescriptions||[]).includes(e.episodeId)){assert.equal(e.description,'');count++;}
    else if(e.description)assert.notEqual(norm(e.description),norm(c.get(a.characterId).ab),a.id+'/'+e.episodeId);
  }
  assert.ok(count>1000);
  assert.doesNotThrow(()=>hydrateAppearances(structuredClone(db)));
});
