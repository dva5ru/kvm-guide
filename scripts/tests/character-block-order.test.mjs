import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadGuide,editMode} from './guide-dom.mjs';

test('characters follow the story and contain first appearances on project and episode pages',t=>{
  const s=loadGuide();t.after(s.close);const {g,doc}=s;
  g.SPO.mode='off';editMode(g);
  function check(route,plot,cast,firsts){
    g.go(route);
    const story=doc.querySelector('[data-bk="'+plot+'"]');
    const people=doc.querySelector('[data-bk="'+cast+'"]');
    assert.ok(story&&people,route);
    assert.equal(story.nextElementSibling,people,route);
    assert.ok(people.querySelector('[data-bk="'+firsts+'"]'),route);
  }
  check('f-iron-man','p.story','p.who','p.firsts');
  const series=g.D.p.find(p=>p.eps&&p.sto&&p.firsts?.length&&p.cs.length);
  assert.ok(series);
  check('f-'+series.id,'p.story','p.who','p.firsts');
  const ep=g.D.p.flatMap(p=>p.eps||[]).find(e=>e.meta.plot&&e.meta.firsts.length&&e[3].length);
  assert.ok(ep);
  check('ep-'+ep.id,'ep.plot','ep.cast','ep.firsts');
  g.ADM.edit=false;g.go('f-iron-man');
  assert.match(doc.querySelector('.who').textContent,/Впервые появляются в КВМ/);
});
