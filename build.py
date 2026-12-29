"""Inline the app's own scripts and stylesheet into a portable HTML file."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parent
doc = (root / 'index.html').read_text(encoding='utf-8')

def inline(match):
    file = root / 'src' / (match[1] or match[2])
    content = file.read_text(encoding='utf-8')
    if match[1]:
        return '<script>' + content.replace('</script>', '<\\/script>') + '</script>'
    return '<style>' + content + '</style>'

pattern = r'<script src="src/([\w.-]+\.js)"></script>|<link rel="stylesheet" href="src/([\w.-]+\.css)">'
doc = re.sub(pattern, inline, doc)
args = sys.argv[1:]
if args[:1] == ['--demo']:
    args.pop(0)
    tour = (root / 'examples' / 'walkthrough.html').read_text(encoding='utf-8')
    doc = doc.replace('</body>', tour + '\n</body>')
    doc = doc.replace('<title>SuiteGrid · Compare JUnit XML reports</title>',
                      '<title>SuiteGrid demo · Explore eight JUnit runs</title>')
license_text = (root / 'LICENSE').read_text(encoding='utf-8')
doc += '\n<!--\n' + license_text + '\n-->\n'
if len(args) != 1:
    raise SystemExit('Usage: python build.py [--demo] OUT.html')
out = Path(args[0])
if out.resolve() == root / 'index.html':
    raise SystemExit('Choose an output outside the source file.')
out.write_text(doc, encoding='utf-8', newline='\n')
