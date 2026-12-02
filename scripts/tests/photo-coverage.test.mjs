import assert from 'node:assert/strict';
import {test} from 'node:test';
import {auditPhotos} from '../audit-photos.mjs';

test('local portraits with exact character IDs are linked except the mislabeled upload',()=>{
  const report=auditPhotos();
  assert.equal(report.total,report.assigned.length+report.withFile.length+report.withoutFile.length);
  // The existing file named for Von Kovak depicts Trevor Slattery.
  assert.ok(!report.assigned.some(c=>c.id==='von-kovak' && c.path.split('?')[0]==='img/c-von-kovak-mw6xqhoe-gb201k.jpg'));
  assert.ok(!report.assigned.some(c=>c.id==='mel' && c.path.split('?')[0]==='img/c-mel-mw6xplot-13ua8s.jpg'));
  assert.ok(report.assigned.length>0,'Published portraits are missing');
  assert.equal(report.broken.length,0,'A published image URL points to a missing repository file');
});

test('do not borrow a different universe or version image for a missing character',()=>{
  const report=auditPhotos();
  for(const id of ['wolverine','storm','groot-what-if']){
    const portrait=report.assigned.find(c=>c.id===id);
    assert.ok(portrait?.path.startsWith('img/c-'+id+'-'),id);
  }
  // The original adult Groot has his own verified 2014 portrait.
  for(const id of ['bruce-2003','captain-carter','peter-b-parker','white-vision','groot-original'])assert.ok(report.assigned.some(c=>c.id===id),id);
});
