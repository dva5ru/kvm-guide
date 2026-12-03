import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {html,loadGuide} from './guide-dom.mjs';

test('first screen uses inline vector art while catalog photos remain lazy',t=>{
  const s=loadGuide();t.after(s.close);
  s.g.setOvr({img:{'f-iron-man':'img/iron-man.jpg'}});
  s.g.go('home');
  assert.equal(s.doc.querySelectorAll('.h6-space-stage img, .h6-space-stage video, .h6-space-stage canvas').length,0);
  assert.equal(s.doc.querySelectorAll('.h6-space-art svg').length,2);
  const poster=s.doc.querySelector('.h6-way-poster img');
  assert.equal(poster.getAttribute('loading'),'lazy');
  assert.equal(poster.getAttribute('fetchpriority'),'low');
});

test('SVG map images remain available without IntersectionObserver', t => {
  const s=loadGuide();t.after(s.close);
  s.g.setOvr({img:{'mi-contraxia':'img/contraxia-test.png','map-space':'img/space-test.png','map-tree':'img/tree-test.png'}});
  s.g.go('map');
  const planet=s.doc.querySelector('#spacebox [data-sp="contraxia"] image');
  assert.ok(planet);
  assert.equal(planet.getAttribute('href'),'img/contraxia-test.png');
  assert.ok(s.doc.querySelector('#spacebox svg[data-lazy-images]'));
  assert.ok(s.doc.querySelector('#ygbox svg[data-lazy-images]'));
});

test('browser cache handles only same-origin images, without overriding published content', () => {
  const code=readFileSync(new URL('../../sw.js',import.meta.url),'utf8');
  assert.doesNotThrow(()=>new Function(code));
  assert.match(code,/request\.destination !== 'image'/);
  assert.match(code,/scopePath \+ 'img\/'/);
  assert.match(html,/data-map-src/);
  assert.match(html,/data:image\/webp/);
});
