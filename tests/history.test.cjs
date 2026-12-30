const test=require('node:test');
const assert=require('node:assert/strict');
const {compare,summary}=require('../src/history');
const entry=(state,seconds)=>({name:'deposit',group:'Bank',state,seconds});
const series=(...states)=>compare(states.map((s,i)=>({name:String(i),cases:s?[entry(s)]:[]})));
test('a failure after a pass is new only for consecutive reports',()=>{
  assert.equal(series('pass','fail').totals.newFailure,1);
  assert.equal(series('retry','error').totals.newFailure,1);
  assert.equal(series('pass',null,'error').totals.newFailure,0);
  assert.equal(series('fail','fail').totals.newFailure,0);
});
test('absence, skip and retry stay distinct',()=>{
  assert.equal(series('fail','pass').totals.retry,0);
  assert.equal(series('retry').totals.retry,1);
  assert.equal(series('skip',null).totals.absent,1);
  assert.equal(series('pass','skip').totals.skipped,1);
  assert.equal(series('pass','skip').totals.absent,0);
});
test('collisions are ambiguous even for mixed outcomes',()=>{
  const m=compare([{name:'a',cases:[entry('pass'),entry('fail'),entry('pass')]}]);
  assert.equal(m.totals.duplicate,1);
  assert.equal(m.rows[0].cells[0].count,3);
  assert.equal(m.totals.retry,0);
});
test('timing uses a median with relative and absolute floors',()=>{
  const slow=(...times)=>compare(times.map(t=>({name:'x',cases:[entry('pass',t)]}))).totals.slow;
  assert.equal(slow(1,2,9,4),1);
  assert.equal(slow(1,2,9,3.9),0);
  assert.equal(slow(1,1,9),0);
  assert.equal(slow(.1,.1,.1,.3),0);
  assert.equal(slow(1,2,3,9,5),1);
});
test('summary excludes logs and handles empty runs and arbitrary names',()=>{
  const m=compare([{name:'run',cases:[{...entry('fail'),group:'__proto__',log:'secret'}]}]);
  assert.doesNotMatch(JSON.stringify(summary(m)),/secret/);
  assert.equal(compare([{name:'empty',cases:[]}]).totals.all,0);
  assert.throws(()=>compare([]));
});

test('unknown results never establish a pass or a new failure',()=>{
  const m=series('unknown','fail');
  assert.equal(m.totals.failed,1);
  assert.equal(m.totals.newFailure,0);
  assert.equal(m.totals.unknown,1);
  assert.equal(series('pass','unknown','unknown').totals.unknown,1);
  assert.equal(series('unknown').totals.absent,0);
  assert.equal(series('unknown').totals.skipped,0);
  assert.equal(summary(m).tests[0].history[0].state,'unknown');
});
test('unknown durations cannot qualify as a clean sample or slow pass',()=>{
  const testRuns=(...states)=>compare(states.map((state,i)=>({
    name:String(i),cases:[entry(state,i===3 ? 9 : 1)]
  })));
  const missing=testRuns('pass','unknown','pass','pass');
  assert.equal(missing.rows[0].baseline,null);
  assert.equal(missing.totals.slow,0);
  const final=testRuns('pass','pass','pass','unknown');
  assert.equal(final.rows[0].baseline,1);
  assert.equal(final.totals.slow,0);
});
