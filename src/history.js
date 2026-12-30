'use strict';
const RunHistory = (() => {
  const labels = {
    pass:'Passed', retry:'Passed on retry', fail:'Failed', error:'Error',
    skip:'Skipped', unknown:'Unknown', duplicate:'Duplicate ID', absent:'Not in report'
  };
  const failed = s => s === 'fail' || s === 'error';
  const passed = s => s === 'pass' || s === 'retry';
  const median = values => {
    const a = [...values].sort((x,y)=>x-y), mid = Math.floor(a.length / 2);
    return a.length ? (a[mid]+a[Math.floor((a.length-1)/2)])/2 : null;
  };

  function compare(runs) {
    if (!runs.length) throw Error('Select one or more reports.');
    const registry = new Map();
    for (const [i,run] of runs.entries()) {
      for (const entry of run.cases) {
        const {name,group} = entry, key = JSON.stringify([group,name]);
        if (!registry.has(key)) registry.set(key,{key,name,group,cells:Array(runs.length).fill(null)});
        const cells = registry.get(key).cells;
        const prev = cells[i];
        cells[i] = prev ? {state:'duplicate',count:(prev.count||1)+1,seconds:null,
          unsupported:prev.unsupported || entry.unsupported} : entry;
      }
    }
    const rows = [...registry.values()];
    const totals = {all:rows.length,failed:0,newFailure:0,retry:0,slow:0,absent:0,duplicate:0,skipped:0,unknown:0};
    for (const row of rows) {
      const cells = row.cells;
      const latest = cells.at(-1), prev = cells.at(-2);
      const state = latest?.state || 'absent';
      row.latest = state;
      row.flags = [];
      function note(key) { row.flags.push(key); totals[key]++; }
      if (failed(state)) {
        note('failed');
        if (passed(prev?.state)) note('newFailure');
      }
      if (cells.some(c=>c?.state==='unknown' || c?.unsupported)) note('unknown');
      if (state==='retry') note('retry');
      if (state==='absent') note('absent');
      if (state==='skip') note('skipped');
      if (cells.some(c=>c?.state==='duplicate')) note('duplicate');
      const times = cells.slice(0,-1).filter(c=>c?.state==='pass' && Number.isFinite(c.seconds)).map(c=>c.seconds);
      row.baseline = times.length < 3 ? null : median(times);
      if (state==='pass' && row.baseline!==null && Number.isFinite(latest.seconds) &&
          latest.seconds >= row.baseline*2 && latest.seconds-row.baseline >= 0.5) note('slow');
    }
    const priority = r=>r.flags.includes('newFailure') ? 0 : failed(r.latest) ? 1 : r.latest==='unknown' ? 2 : r.latest==='retry' ? 3 :
      r.latest==='absent' ? 4 : r.flags.includes('duplicate') ? 5 : r.flags.includes('slow') ? 6 : r.latest==='skip' ? 7 : 8;
    rows.sort((a,b)=>priority(a)-priority(b) || a.name.localeCompare(b.name,'en') || a.group.localeCompare(b.group,'en'));
    return {runs:runs.map(r=>r.name),rows,totals};
  }

  // Omit failure bodies and each case's repeated name from the download.
  function summary(model) {
    return {format:'suitegrid-2',runs:model.runs,totals:model.totals,
      tests:model.rows.map(({name,group,latest,flags,baseline,cells})=>({
        name,group,latest,flags,baseline,history:cells.map(c=>c && ({
          state:c.state,seconds:c.seconds,retryMarkers:c.retryMarkers,count:c.count
        }))
      }))};
  }
  return {compare,labels,summary};
})();
if (typeof module !== 'undefined') module.exports=RunHistory;
