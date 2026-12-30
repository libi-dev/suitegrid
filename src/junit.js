'use strict';
const JUnit = (() => {
  const maxBytes = 20*1024*1024, maxCases = 50000;
  const attr = (el,key) => el.getAttribute(key)?.trim() || '';
  // Only direct testcase children carry outcomes. Never interpret log contents.
  const metadata = new Set(['properties','system-out','system-err']);
  const retries = new Set(['flakyFailure','flakyError','rerunFailure','rerunError']);
  const outcomeAttrs = new Set(['status','result','outcome','state']);
  function classify(node) {
    let error=false, failure=false, skipped=false, retryMarkers=0, unsupported;
    for (const child of node.children) {
      const tag=child.localName;
      if (retries.has(tag)) retryMarkers++;
      if (tag==='error' || tag==='rerunError') error=true;
      else if (tag==='failure' || tag==='rerunFailure') failure=true;
      else if (tag==='skipped') skipped=true;
      else if (!retries.has(tag) && !metadata.has(tag)) unsupported ??= '<'+child.tagName+'>';
    }
    // A terminal JUnit result still wins over vendor-specific annotations.
    if (error || failure || skipped) return {state:error?'error':failure?'fail':'skip',retryMarkers};
    for (const attribute of node.attributes) {
      if (attribute.namespaceURI==='http://www.w3.org/2000/xmlns/') continue;
      const name=attribute.localName.toLowerCase();
      if (!outcomeAttrs.has(name)) continue;
      const value=attribute.value.trim().toLowerCase();
      if (value==='pass' || value==='passed' || value==='success') continue;
      // Accept an explicit run/completed pair, but never infer a pass from run alone.
      if (node.getAttribute('status')==='run' && node.getAttribute('result')==='completed'
          && (attribute.name==='status' || attribute.name==='result')) continue;
      unsupported ??= '@'+attribute.name;
    }
    if (unsupported) return {state:'unknown',retryMarkers,unsupported:unsupported.slice(0,100)};
    return {state:retryMarkers?'retry':'pass',retryMarkers};
  }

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
        const outcome = classify(node);
        const value = attr(node,'time');
        const seconds = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(+value) ? +value : null;
        cases.push({name:testName,group,seconds,...outcome});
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
