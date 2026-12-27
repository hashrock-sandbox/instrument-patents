#!/usr/bin/env python3
"""astro build で作った dist/ の、ページ数、サイト内のリンク切れ、前から公開しているファイルを検査する。
使い方: python3 tools/check_site.py"""
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote

root = Path(__file__).resolve().parent.parent
dist, base, errors = root / 'dist', '/instrument-patents/', []
want = [p['summary'][:-3] + '/index.html' for p in json.loads((root / 'patents.json').read_text())]
want += [f'guides/{p.stem}/index.html' for p in (root / 'guides').glob('*.md')] + ['index.html', 'guides/index.html', 'timeline/index.html', 'compare/index.html', 'guide.html']
# AI 向けの手順や、外からのリンクが使う URL
want += ['AGENTS.md', 'README.md', 'checklist.md', 'timeline.md', 'llms.txt', 'patents.json', 'metrics.json']
want += [str(p.relative_to(root)) for d in ('patents', 'guides', 'claims', 'pdf') for p in (root / d).iterdir() if not p.name.startswith('.')]
for name in want:
    p = dist / name
    if p.is_symlink() or not p.is_file():
        errors.append(f'dist/{name} がない')
pages = list(dist.rglob('*.html'))
for page in pages:
    for href in set(re.findall(r'(?:href|src)="([^"]+)"', page.read_text())):
        if not href.startswith('/'):
            continue
        path = unquote(href.split('#')[0].split('?')[0])
        target = dist / path[len(base):]
        if not path.startswith(base) or not (target / 'index.html' if path.endswith('/') else target).is_file():
            errors.append(f'{page.relative_to(dist)}: リンク切れ {href}')
print(f'{len(pages)} ページ、ファイル {len(want)} 件を確認')
print('\n'.join(errors))
sys.exit(bool(errors))
