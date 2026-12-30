"""Import reports through the same file picker used by the standalone viewer."""
import json
from pathlib import Path

fixtures = Path(__file__).resolve().parent / 'fixtures'
common = {'ok': 'pass', 'fail': 'fail', 'skip': 'skip'}
reports = {
    'pytest': {'test_' + name: state for name, state in {**common, 'error': 'error'}.items()},
    'jest-junit': common,
    'playwright': common,
    'gradle': {**common, 'error': 'fail', 'retry': 'fail'},
    'surefire': {**common, 'error': 'error', 'retry': 'retry'},
}


def check_reports(page, load, file):
    for producer, expected in reports.items():
        path = fixtures / (producer + '.xml')
        load(file(path.name, path.read_text(encoding='utf-8')))
        assert page.is_hidden('#message') and page.is_hidden('#warning'), producer
        results = page.evaluate('model.rows.map(r => [r.name, r.latest])')
        assert len(results) == len(expected) and dict(results) == expected, (producer, results)
        if producer == 'surefire':
            markers = page.evaluate('model.rows.filter(r => r.cells[0].retryMarkers).map(r => r.name)')
            assert sorted(markers) == ['error', 'fail', 'retry']
        print(producer, len(results), 'outcomes verified')

    previous = '''<testsuite><testcase name="changed"><inconclusive/></testcase></testsuite>'''
    current = '''<testsuite xmlns:x="urn:vendor">
      <testcase name="changed"><failure/></testcase>
      <testcase name="extension"><x:pending message="private text"/></testcase>
      <testcase name="ambiguous"><flakyFailure/><unresolved/></testcase>
      <testcase name="metadata"><properties><property name="key"/></properties>
        <system-out>private log</system-out><system-err/></testcase>
      <testcase name="plain"/>
      <testcase name="executed" status="run" result="completed"/>
      <testcase name="explicit" result="passed"/>
      <testcase name="attr" status="private status"/>
      <testcase name="other" x:outcome="pending"/>
      <testcase name="terminal"><x:annotation/><error/></testcase>
      <testcase name="ignored"><skipped/><annotation/></testcase>
      <testcase name="dup"><pending/></testcase><testcase name="dup"/>
    </testsuite>'''
    load(file('run-1.xml', previous), file('run-2.xml', current))
    assert page.is_visible('#warning') and page.is_hidden('#message')
    assert page.evaluate('model.totals.unknown') == 6
    assert page.evaluate('model.totals.newFailure') == 0
    assert page.evaluate('model.totals.retry') == 0
    page.click('#showUnknown')
    assert page.input_value('#filter') == 'unknown'
    assert page.locator('#matrix tr').count() == 6
    assert '<inconclusive>' in page.inner_text('#detail')
    page.get_by_role('button', name='extension', exact=True).click()
    assert '<x:pending>' in page.inner_text('#detail')
    assert page.locator('#matrix .unknown').count() == 5
    page.set_viewport_size({'width': 375, 'height': 812})
    assert page.evaluate('document.documentElement.scrollWidth <= 375')
    page.set_viewport_size({'width': 1360, 'height': 1000})
    with page.expect_download() as download:
        page.click('#export')
    raw = download.value.path().read_text(encoding='utf-8')
    assert 'private' not in raw and 'x:pending' not in raw
    report = json.loads(raw)
    assert report['format'] == 'suitegrid-2' and report['totals']['unknown'] == 6
    rows = {r['name']: r for r in report['tests']}
    assert {k: r['latest'] for k, r in rows.items()} == {
        'changed': 'fail', 'extension': 'unknown', 'ambiguous': 'unknown',
        'executed': 'pass', 'explicit': 'pass',
        'metadata': 'pass', 'plain': 'pass', 'attr': 'unknown', 'other': 'unknown',
        'terminal': 'error', 'ignored': 'skip', 'dup': 'duplicate',
    }
    assert rows['changed']['history'][0]['state'] == 'unknown'
    assert 'unknown' in rows['dup']['flags']
    page.click('#order')
    page.click('#reverse')
    page.click('#apply')
    assert page.evaluate('model.totals.unknown') == 6
    page.click('#example')
    assert page.is_hidden('#warning')
