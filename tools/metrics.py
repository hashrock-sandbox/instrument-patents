#!/usr/bin/env python3
"""保存した Google Patents のページから、重要度の指標を metrics.json にまとめる。
使い方: python3 tools/metrics.py <番号.html を置いたフォルダ>
今ある metrics.json に足すので、増えた分のページだけを渡してもよい。"""
import json
import re
import sys
from datetime import date
from pathlib import Path

out = Path(__file__).resolve().parent.parent / 'metrics.json'
data = json.loads(out.read_text()) if out.exists() else {}
listed = {re.match(r'# (\w+)', p.read_text())[1] for p in (out.parent / 'patents').glob('*.md')}
for page in sorted(Path(sys.argv[1]).glob('*.html')):
    if page.stem not in listed:
        continue  # 要約のないページ(調べただけのもの)
    s = page.read_text(errors='ignore')
    count = lambda name: len(re.findall(f'itemprop="{name}"', s))
    data[page.stem] = {
        'cited': count('forwardReferencesOrig') + count('forwardReferencesFamily'),  # この特許と、その家族を引用した特許
        'countries': count('countryStatus'),  # 同じ発明を出願した国・地域
        'fetched': date.fromtimestamp(page.stat().st_mtime).isoformat(),
    }
data = {k: v for k, v in data.items() if k in listed}
print('ページがない:', sorted(listed - set(data)))
out.write_text(json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + '\n')
print(len(data), '件')
