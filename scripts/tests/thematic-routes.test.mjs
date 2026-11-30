import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=p=>JSON.parse(readFileSync(new URL('../../data/'+p+'.json',import.meta.url),'utf8'));
const catalog=load('catalog'), projects=new Map(load('projects').p.map(p=>[p.id,p]));
const routes=new Map(catalog.routes.map(r=>[r[0],r]));
const ids=id=>routes.get(id)[3].map(x=>x[0]);
test('thematic routes contain unique existing released projects and substantial editorial text',()=>{
  assert.equal(routes.size,catalog.routes.length);
  for(const [id,title,desc,steps] of routes.values()){
    assert.ok(title.length>5&&desc.length>40&&desc.length<=170,id);
    assert.equal(new Set(steps.map(x=>x[0])).size,steps.length,id);
    for(const [key,reason] of steps){
      assert.ok(projects.has(key),id+': '+key);
      assert.ok(!['soon','dev'].includes(projects.get(key).s),key);
      assert.ok(reason.length>35,id+': '+key);
    }
  }
});
test('both Doomsday routes cover key announced characters and the latest direct connections',()=>{
  const min=ids('doomsday-min'),full=ids('doomsday-full');
  for(const key of ['endgame','fws','shang-chi','thor-lt','wakanda-forever','loki-1','loki-2','visionquest','x-men','dofp','deadpool-wolverine','bnw','thunderbolts','ff-first-steps'])assert.ok(min.includes(key),key);
  assert.ok(min.every(key=>full.includes(key)));
  assert.ok(full.includes('nwh'));
  assert.ok(full.length>min.length*2);
  assert.deepEqual(catalog.dt[0][3],min);
  assert.equal(full.at(-1),'ff-first-steps');
});
test('Infinity Saga complete route has all 23 theatrical films in release order',()=>{
  const complete=ids('infinity-saga-full'),short=ids('infinity-saga');
  assert.deepEqual(complete,'iron-man incredible-hulk iron-man-2 thor cap1 avengers iron-man-3 thor2 cap2 gotg aou ant-man civil-war doctor-strange gotg2 homecoming ragnarok black-panther infinity-war amw captain-marvel endgame ffh'.split(' '));
  assert.deepEqual(complete.filter(x=>short.includes(x)),short);
  assert.ok(complete.every(x=>projects.get(x).k==='film'));
});
test('removed routes stay absent and family route is retained',()=>{
  for(const id of ['magic','cosmic','fantastic-four'])assert.ok(!routes.has(id));
  assert.equal(routes.size,18);
  assert.equal(ids('wanda-family').at(-1),'visionquest');
});
