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
license_text = (root / 'LICENSE').read_text(encoding='utf-8')
doc += '\n<!--\n' + license_text + '\n-->\n'
if len(sys.argv) != 2:
    raise SystemExit('Usage: python build.py OUT.html')
out = Path(sys.argv[1])
if out.resolve() == root / 'index.html':
    raise SystemExit('Choose an output outside the source file.')
out.write_text(doc, encoding='utf-8')
