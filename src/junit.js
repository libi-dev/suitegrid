'use strict';
const JUnit = (() => {
  const maxBytes = 20*1024*1024, maxCases = 50000;
  const attr = (el,key) => el.getAttribute(key)?.trim() || '';
  function parse(name,xml,remaining=maxCases) {
    if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) throw Error('DTD and entity declarations are unsupported.');
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    const root = doc.documentElement;
    if (!root || doc.getElementsByTagNameNS('*','parsererror').length) throw Error('Malformed XML.');
    if (!['testsuites','testsuite'].includes(root.localName)) throw Error('Expected a testsuite or testsuites root.');
    const cases = [];
    function visit(suite,ancestors) {
      if (ancestors.length>64) throw Error('Suites nested too deeply.');
      const path = [...ancestors,attr(suite,'name')];
      for (const node of suite.children) {
        if (['testsuites','testsuite'].includes(node.localName)) { visit(node,path); continue; }
        if (node.localName!=='testcase') continue;
        if (cases.length>=remaining) throw Error('Use at most 50,000 test cases across all files.');
        const testName = attr(node,'name');
        if (!testName) throw Error('Every test case needs a name.');
        const group = attr(node,'classname') || attr(node,'file') || path.filter(Boolean).join(' / ') || '(unnamed suite)';
        if (group.length+testName.length>4096) throw Error('Test ID exceeds 4,096 characters.');
        const tags = Array.from(node.children,c=>c.localName);
        const retryMarkers = tags.filter(t=>['flakyFailure','flakyError','rerunFailure','rerunError'].includes(t)).length;
        const state = tags.includes('error') || tags.includes('rerunError') ? 'error' :
          tags.includes('failure') || tags.includes('rerunFailure') ? 'fail' :
          tags.includes('skipped') ? 'skip' : retryMarkers ? 'retry' : 'pass';
        const value = attr(node,'time');
        const seconds = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(+value) ? +value : null;
        cases.push({name:testName,group,state,seconds,retryMarkers});
      }
    }
    visit(root,[]);
    return {name,cases};
  }
  async function read(files) {
    if (!files.length || files.length>30) throw Error('Select between 1 and 30 XML files.');
    if (files.reduce((s,f)=>s+f.size,0)>maxBytes) throw Error('Use at most 20 MiB combined.');
    const ordered = [...files].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
    const runs = [];
    let remaining = maxCases;
    for (const f of ordered) {
      try {
        const xml = new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        const run = parse(f.name,xml,remaining);
        remaining -= run.cases.length;
        runs.push(run);
      } catch (err) { throw Error(f.name+' — '+err.message); }
    }
    return runs;
  }
  return {parse,read};
})();
