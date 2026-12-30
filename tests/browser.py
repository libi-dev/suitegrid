"""Smoke test the local source page, or pass a standalone HTML filename."""
from pathlib import Path
import sys
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / 'index.html'
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('CHROME_CHANNEL', 'chrome'), headless=True)
    page = browser.new_page(viewport={'width': 1360, 'height': 1000}, offline=True)
    page.set_default_timeout(4500)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    page.goto(source.as_uri())
    assert not errors, errors
    if os.getenv('PREVIEW'):
        page.screenshot(path=str(root / 'docs' / 'preview.png'), full_page=True)
    page.set_viewport_size({'width':390, 'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= 390'), 'mobile overflow'
    page.set_viewport_size({'width':1360, 'height':1000})
    import json
    # The demo, downloadable reports and app must all tell the same story.
    fixtures = sorted((root / 'examples').glob('run-*.xml'))
    samples = page.evaluate('sampleRuns')
    assert samples == {f.name: f.read_text(encoding='utf-8').strip() for f in fixtures}
    expected = dict(all=24, failed=3, newFailure=2, retry=2, slow=1, absent=2, duplicate=1, skipped=1, unknown=0)
    assert page.evaluate('model.totals') == expected
    page.set_input_files('#files', list(reversed(fixtures)))
    page.locator('#sample[hidden]').wait_for(state='attached')
    assert page.evaluate('model.runs') == [f.name for f in fixtures]
    assert page.evaluate('model.totals') == expected
    assert page.locator('#matrix tr').count() == 8
    assert page.inner_text('button[data-id=retry] b') == '2'
    page.click('button[data-id=retry]')
    assert page.locator('#matrix tr').count() == 2
    with page.expect_download() as export:
        page.click('#export')
    full = json.loads(export.value.path().read_text(encoding='utf-8'))
    assert full['totals'] == expected and len(full['tests']) == 24
    page.click('#matrix tr:nth-child(2) button')
    assert page.inner_text('#matrix tr:nth-child(2) button') == page.inner_text('#detail h3')
    page.click('#order')
    page.click('#reverse')
    page.click('#apply')
    assert 'run-481.xml' in page.inner_text('#context')
    def file(name, contents):
        return {'name':name, 'mimeType':'text/xml', 'buffer':contents.encode('utf-8')}
    def load(*files):
        page.set_input_files('#files', list(files))
        page.locator('#message:visible').filter(has_text='Reading XML…').wait_for(state='hidden')
    load(file('report-10.xml','''<j:testsuites xmlns:j="urn:reports"><j:testsuite name="main">
      <j:testcase classname="t" name="pay" time="0.1"><j:failure>private log</j:failure><j:rerunFailure/></j:testcase>
      <j:testcase name="&lt;img src=x&gt;"><j:flakyError/></j:testcase>
      <j:testcase name="duplicate"/><j:testcase name="duplicate"><j:failure/></j:testcase>
      <j:testcase name="other"><j:skipped/></j:testcase></j:testsuite></j:testsuites>'''),
         file('report-2.xml','<testsuite><testcase classname="t" name="pay"/><testcase name="gone"/></testsuite>'))
    assert 'report-10.xml' in page.inner_text('#context')
    assert page.locator('img').count() == 0
    with page.expect_download() as download:
        page.click('#export')
    data=download.value.path().read_text(encoding='utf-8')
    result=json.loads(data)
    assert 'private log' not in data
    assert result['totals']==dict(all=5, newFailure=1, failed=1, absent=1, retry=1, slow=0, duplicate=1, skipped=1, unknown=0), result['totals']
    assert result['tests'][0]['history'][1]['retryMarkers']==1
    page.fill('#search','pay')
    assert page.locator('#matrix tr').count()==1
    for xml in ['<a/>','<testsuite>','<!DOCTYPE foo><testsuite/>','<testsuite><testcase/></testsuite>']:
        load(file('bad.xml',xml))
        assert page.is_visible('#message')
        assert 'report-10.xml' in page.inner_text('#context')
    from compatibility import check_reports
    check_reports(page, load, file)
    load(file('none.xml','<testsuite/>'))
    assert page.is_hidden('#warning')
    assert page.locator('#matrix tr').count()==0
    page.goto(source.as_uri() + '?sample=1#unknown')
    assert page.is_visible('#warning')
    assert '0 new failures' in page.inner_text('#context')
    assert '<inconclusive>' in page.inner_text('#detail')
    page.get_by_role('button', name='refund', exact=True).click()
    assert 'Unknown' in page.inner_text('#detail') and '<pending>' in page.inner_text('#detail')
    page.goto((root / 'docs/demo.html').as_uri())
    page.set_viewport_size({'width':375, 'height':812})
    assert page.evaluate('document.documentElement.scrollWidth <= 375')
    page.set_viewport_size({'width':1024, 'height':720})
    assert 'flakyFailure' in page.inner_text('#evidence mark')
    page.click('#matrix tr:nth-child(2) button')
    assert 'refreshesToken' in page.inner_text('#evidence')
    for key, count in [('retry', 2), ('absent', 2), ('slow', 1)]:
        assert page.locator('#filter').input_value() == key
        assert page.locator('#matrix tr').count() == count
        if key == 'absent':
            assert 'No matching test case' in page.inner_text('#evidence')
        if key == 'slow':
            assert 'time="5.46"' in page.inner_text('#evidence')
            assert '5.46' in page.inner_text('#tourHint')
            assert '1.82' in page.inner_text('#detail')
        page.click('#forward')
    page.click('#exitTour')
    assert not page.locator('#evidence').count()
    assert page.locator('#metrics button:enabled').count() == 5
    assert page.locator('#filter').input_value() == 'all'
    assert not errors, errors
    browser.close()
    print(source.name, 'passed offline browser checks')
