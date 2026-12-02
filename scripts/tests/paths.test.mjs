import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const source = readFileSync(new URL('../../assets/js/paths.js', import.meta.url), 'utf8');

test('legacy bookmarks, card links and back navigation use public paths', async t => {
  const dom = new JSDOM('<base href="/" data-archive-paths><main></main>', {
    url:'https://example.test/#heroes', runScripts:'outside-only'
  });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.eval(source);
  const routes = w.KVMPaths;
  assert.equal(w.location.pathname, '/heroes/');
  assert.equal(w.location.hash, '');
  assert.equal(w.history.length, 1);
  assert.equal(routes.pathFor('catalog?k=series'), '/catalog/?k=series');
  assert.equal(routes.pathFor('routes-list'), '/watch/');
  const main = w.document.querySelector('main');
  main.innerHTML = '<a href="#c-tony">Тони</a><a href="#heading">К разделу</a>';
  await Promise.resolve();
  const link = main.firstElementChild;
  assert.equal(link.pathname, '/heroes/tony/');
  assert.equal(main.lastElementChild.getAttribute('href'), '#heading');
  link.click();
  assert.equal(routes.current(), '#c-tony');
  const back = new Promise(resolve => w.addEventListener('kvmnavigate', resolve, {once:true}));
  w.history.back();
  await back;
  assert.equal(routes.current(), '#heroes');
});
