#!/usr/bin/env python3
"""Run before every push: python3 version.py

Browsers keep every file of the site for ten minutes on their own, so after a push a phone could
take the new page with an old script. The pages ask for each file by a version made from its contents,
and a changed file gets a new address."""
import hashlib, pathlib, re

root = pathlib.Path(__file__).parent

def version(match):
    file = root / match[2]
    if not file.exists():
        return match[0]
    return f'{match[1]}="{match[2]}?v={hashlib.sha256(file.read_bytes()).hexdigest()[:8]}"'

for page in root.glob('*.html'):
    text = page.read_text()
    new = re.sub(r'\b(src|href)="([\w-]+\.(?:js|css))(?:\?v=\w+)?"', version, text)
    if new != text:
        page.write_text(new)
        print(page.name)
