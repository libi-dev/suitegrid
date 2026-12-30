'use strict';
const $ = id=>document.getElementById(id);
function element(tag,text,cls) {
  const e = document.createElement(tag);
  if (text!==undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
const icons = {pass:'✓',retry:'↻',fail:'×',error:'!',skip:'»',unknown:'?',duplicate:'\u2261',absent:'–'};
const filters = {all:'All tests',failed:'Failures & errors',retry:'Passed on retry',absent:'Missing in latest',
  slow:'Slow passes',newFailure:'New failures',duplicate:'Duplicate IDs',skipped:'Skipped',unknown:'Unknown in any run'};
const size = 8;
let model, runs, page, selected, shown, pending, generation=0, isDemo;
const time = s=>Number.isFinite(s) ? Number(s.toFixed(4))+' s' : '—';
function dot(cell,name='') {
  const state = cell?.state || 'absent';
  const d = element('span',icons[state],'dot '+state);
  d.title = [name,RunHistory.labels[state],cell?.unsupported,cell?.count ? cell.count+' entries' : time(cell?.seconds),
    cell?.retryMarkers ? cell.retryMarkers+' retry marker(s)' : ''].filter(Boolean).join(' · ');
  d.setAttribute('aria-label',d.title);
  return d;
}
function detail(row) {
  const box = $('detail');
  box.replaceChildren(element('div','Selected test','eyebrow'));
  if (!row) {
    box.append(element('p','No tests match the current filters.'));
    return;
  }
  const latest = row.cells.at(-1);
  const status = element('strong');
  status.append(dot(latest),RunHistory.labels[row.latest]);
  let note = ({
    pass:'Passed in the latest report.',
    unknown:'Unrecognized result. Check the original report before treating this test as successful.',
    absent:'Present in an earlier file. Check naming, test selection and shard coverage.',
    retry:'The latest pass includes an explicit retry marker. This can be hidden in a green build.',
    fail:'The latest report records a test failure.',
    error:'The latest report records a test error.',
    duplicate:'Multiple entries share this ID. They are not counted as retries.',
    skip:'The test was explicitly skipped in the latest report.'
  })[row.latest];
  if (row.flags.includes('newFailure')) note='New failure after a pass in the previous report.';
  if (row.flags.includes('slow')) note='Slower than the previous clean passes. Check the test environment.';
  if (row.baseline!==null) note+=' Median of prior clean passes was '+time(row.baseline)+'.';
  box.append(element('h3',row.name),element('p',row.group),status,element('p',note,'note'),element('strong','Run history'));
  for (let i=row.cells.length-1;i>=0;i--) {
    const c = row.cells[i];
    const pair = element('div',undefined,'pair');
    pair.append(element('span','R'+(i+1)+' · '+model.runs[i]),element('small',c?.count ? c.count+' entries' : time(c?.seconds)),dot(c));
    box.append(pair);
    if (c?.unsupported) box.append(element('p','R'+(i+1)+' unsupported marker '+c.unsupported,'marker'));
  }
}
function show() {
  const body=$('matrix');
  body.replaceChildren();
  const slice=shown.slice(page*size,(page+1)*size);
  selected = slice.find(r=>r.key===selected?.key) || slice[0];
  detail(selected);
  for (const row of slice) {
    const tr=element('tr'), td=element('td'), btn=element('button',row.name);
    btn.title=row.name+' · '+row.group;
    td.append(btn,element('small',row.group));
    tr.append(td);
    for (const [i,c] of row.cells.entries()) {
      const td=element('td');
      td.append(dot(c,model.runs[i]));
      tr.append(td);
    }
    const mark = () => {
      tr.classList.toggle('selected',row===selected);
      btn.setAttribute('aria-pressed',String(row===selected));
    };
    tr.onclick=()=>{
      body.querySelector('.selected button')?.setAttribute('aria-pressed','false');
      body.querySelector('.selected')?.classList.remove('selected');
      selected=row;
      mark();detail(row);
    };
    mark();
    body.append(tr);
  }
  $('back').disabled=!page;
  $('next').disabled=(page+1)*size>=shown.length;
  $('page').textContent=shown.length ? (page*size+1)+'–'+(page*size+slice.length)+' of '+shown.length+' tests' : 'No matching tests';
}
function refresh() {
  const q=$('search').value.toLowerCase();
  const key=$('filter').value;
  shown=model.rows.filter(r=>(key==='all'||r.flags.includes(key)) &&
    (r.name+' '+r.group).toLowerCase().includes(q));
  for (const b of $('metrics').children) b.setAttribute('aria-pressed',String(b.dataset.id===key));
  page=0;
  show();
}
function render(input,demo=false) {
  model=RunHistory.compare(input);
  runs=input;
  isDemo=demo;
  selected=null;
  $('sample').hidden=!demo;
  $('search').value='';
  $('filter').value='all';
  $('message').hidden=true;
  const count=model.totals.unknown;
  $('warning').hidden=!count;
  $('unknownCount').textContent=count+' test '+(count===1?'ID has':'IDs have')+
    ' an unknown result in at least one run. Unknown outcomes are excluded from passes and timing baselines.';
  $('showUnknown').onclick=()=>{ $('search').value=''; $('filter').value='unknown'; refresh(); };
  $('context').textContent=runs.length+' reports · '+model.totals.newFailure+' new failures · Latest run '+model.runs.at(-1);
  const head=element('tr');
  head.append(element('th','Test / class'));
  model.runs.forEach((name,i)=>{
    const th=element('th','R'+(i+1));
    th.title=name;
    head.append(th);
  });
  $('names').replaceChildren(head);
  $('metrics').replaceChildren();
  for (const key of ['all','failed','retry','absent','slow']) {
    const btn=element('button',key==='all' ? 'Distinct tests' : filters[key]);
    btn.dataset.id=key;
    btn.append(element('b',model.totals[key]));
    btn.onclick=()=>{ $('filter').value=key; refresh(); };
    $('metrics').append(btn);
  }
  refresh();
  document.querySelector('.viewport').scrollTop=0;
  document.querySelector('.viewport').scrollLeft=1e6;
}
function reorder(focus) {
  const panel=$('sequence');
  panel.replaceChildren();
  pending.forEach((r,i)=>{
    const pair=element('div',undefined,'pair');
    pair.append(element('span','R'+(i+1)+' · '+r.name));
    for (const delta of [-1,1]) {
      const btn=element('button',delta===-1?'↑':'↓'), j=i+delta;
      btn.setAttribute('aria-label','Move '+r.name+(delta===1?' later':' earlier'));
      btn.disabled=j<0 || j>=pending.length;
      btn.onclick=()=>{ [pending[i],pending[j]]=[pending[j],pending[i]]; reorder(j); };
      pair.append(btn);
    }
    panel.append(pair);
  });
  if (focus!==undefined) panel.children[focus].querySelector('button:enabled')?.focus();
}
async function load(files) {
  const token=++generation;
  $('message').hidden=false;
  $('message').textContent='Reading XML…';
  try {
    const parsed=await JUnit.read(files);
    if (generation===token) render(parsed);
  } catch (err) {
    if (generation===token) $('message').textContent=err.message+' Previous reports remain open.';
  }
}
for (const [key,label] of Object.entries(filters)) $('filter').add(new Option(label,key));
for (const [state,label] of Object.entries(RunHistory.labels)) {
  const s=element('span');
  s.append(dot({state}),label);
  $('legend').append(s);
}
$('order').onclick=()=>{ pending=[...runs]; reorder(); $('ordering').showModal(); };
$('reverse').onclick=()=>{ pending.reverse();reorder(); };
$('cancel').onclick=()=>$('ordering').close();
$('apply').onclick=()=>{ generation++; $('ordering').close(); render(pending,isDemo); };
$('back').onclick=()=>{ page--;show(); };
$('next').onclick=()=>{ page++;show(); };
$('filter').onchange=$('search').oninput=refresh;
$('info').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('example').onclick=()=>{
  generation++;
  render(Object.entries(sampleRuns).map(([name,data])=>JUnit.parse(name,data)),true);
};
$('export').onclick=()=>{
  const blob=new Blob([JSON.stringify(RunHistory.summary(model),null,2)],{type:'application/json'});
  const a=element('a');
  a.href=URL.createObjectURL(blob);
  a.download='suitegrid-summary.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('load').onclick=()=>$('files').click();
$('files').onchange=e=>{ if (e.target.files.length) load([...e.target.files]); e.target.value=''; };
document.ondragover=e=>{ e.preventDefault(); document.body.classList.add('drag'); };
document.ondragleave=()=>document.body.classList.remove('drag');
document.ondrop=e=>{ e.preventDefault(); document.body.classList.remove('drag'); load([...e.dataTransfer.files]); };
// A small, reproducible comparison for the compatibility guide.
if (location.hash==='#unknown' && !location.pathname.endsWith('/demo.html')) {
  const before='<testsuite><testcase name="checkout"><inconclusive/></testcase><testcase name="refund"/></testsuite>';
  const after='<testsuite><testcase name="checkout"><failure/></testcase><testcase name="refund"><pending/></testcase></testsuite>';
  render([JUnit.parse('before.xml',before),JUnit.parse('after.xml',after)],true);
} else {
  $('example').click();
}
