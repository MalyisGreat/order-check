// Node.js 18 or newer, no packages required. Check all combinations of changes.
'use strict';
const assert = require('node:assert/strict');
const {example} = require('./example.js');
const options = ['BK-404', 'BK-405', 'BK-407', 'conflict'];
for (let mask=0; mask<16; mask++) {
  const chosen = new Set(options.filter((_,i)=>mask & (1<<i)));
  const s = example(chosen);
  const correction = (mask&1 ? 1000 : 0) - (mask&2 ? 1005 : 0) + (mask&4 ? 3200 : 0);
  const clash = Boolean(mask&8);
  assert.equal(s.due,96495);
  assert.equal(s.paid,93300 + correction - (clash ? 6450 : 0));
  assert.equal(s.gap,s.paid - 96495);
  assert.equal(s.raw,103650 + correction + (clash ? 350 : 0));
  assert.equal(s.excluded,clash ? 17150 : 10350);
  assert.equal(s.raw,s.paid + s.excluded);
  assert.equal(s.records.length,mask&4 ? 18 : 17);
  assert.deepEqual(s.issues.map(x=>x.id),[
    ...(clash ? ['BK-403'] : []),
    ...options.slice(0,3).filter(id=>!chosen.has(id))
  ]);
  assert.deepEqual(s.held.map(x=>x.status),clash ? ['Conflict','Conflict','No order'] : ['Extra copy','No order']);
  assert.equal(s.list[5].paid,0);
  assert.equal(s.list[5].status,'Matched');
  assert.equal(s.list[7].entries.length,2);
  assert.equal(s.list[7].paid,11240);
}
console.log('All 16 combinations balance in integer cents.');
