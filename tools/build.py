#!/usr/bin/env python3
"""patents/*.md の表から patents.json を作り、guides/*.md に状態を書き込み、抜けと食い違いを検査する。
使い方: python3 tools/build.py"""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
errors, items = [], {}
split = lambda s: [x.strip() for x in s.split('、') if x.strip()]
for path in sorted((root / 'patents').glob('*.md')):
    s = path.read_text()
    title = re.match(r'# (\w+) — (.+)', s)
    cell = dict(re.findall(r'^\| ([^|]+?) \| (.*?) \|$', s, re.M))
    plain = lambda k: re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', cell.get(k, '')).strip()
    date = lambda k: (re.search(r'\d{4}-\d{2}-\d{2}', cell.get(k, '')) or [None])[0]
    live = cell['状態'].startswith('存続中')
    pdf = root / 'pdf' / f'{path.stem}.pdf'
    items[title[1]] = {
        'id': title[1], 'title': title[2], 'country': title[1][:2], 'owner': plain('権利者(公報などの表示)') or plain('権利者'),
        'may_be_in_force': live, 'status': cell['状態'], 'end_date': date('満了・失効日'), 'end_date_basis': cell.get('根拠の種類'),
        'priority_date': date('優先日'), 'filed': date('出願日'), 'granted': date('登録日'),
        'instruments': split(plain('楽器')), 'methods': split(plain('関係する方式')),
        'summary': f'patents/{path.name}', 'claims': f'claims/{path.stem}.txt' if (root / 'claims' / f'{path.stem}.txt').exists() else None,
        'pdf': f'pdf/{pdf.name}' if pdf.exists() else None,
        'source': f'https://patents.google.com/patent/{title[1]}/' + ('ja' if title[1].startswith('JP') else 'en'),
        'checked': (re.search(r'確認日: (\S+?)。', s) or [None, None])[1],
    }
(root / 'patents.json').write_text(json.dumps(list(items.values()), ensure_ascii=False, indent=1) + '\n')

def state(p):
    if p['may_be_in_force']:
        return f"存続中の可能性、{p['end_date'][:7]}まで"
    return p['status'] if '登録の記録なし' in p['status'] else f"{p['status']}、{p['end_date'][:7]}"

for path in (root / 'guides').glob('*.md'):
    def line(m):
        p = items.get(m[2])
        if not p:
            errors.append(f'{path.name}: {m[2]} の要約がない')
            return m[0]
        if (m[1] == '使える') == p['may_be_in_force']:
            errors.append(f"{path.name}: {m[2]} は「{m[1]}」だが、状態は「{p['status']}」")
        return f'- {m[1]} [{m[2]}]({m[3]}) 〔{state(p)}〕: '
    path.write_text(re.sub(r'^- (使える|注意) \[(\w+)\]\(([^)]+)\)(?: 〔[^〕]*〕)?: ', line, path.read_text(), flags=re.M))

check = root / 'checklist.md'
flag = {'US': '米', 'JP': '日', 'EP': '欧'}
check.write_text(re.sub(r'\[(\w+)\]\((patents/\w+\.md)\)(?:〔[^〕]*〕)?', lambda m: f"[{m[1]}]({m[2]})〔{flag[m[1][:2]]} {items[m[1]]['end_date'][:7]}〕" if m[1] in items else m[0], check.read_text()))
listed = set(re.findall(r'\[((?:US|JP|EP)\d+[AB]\d?)\]\(', check.read_text()))
live = {k for k, p in items.items() if p['may_be_in_force']}
errors += [f'checklist.md に {k} がない' for k in sorted(live - listed)] + [f'checklist.md の {k} は存続中の一覧にない' for k in sorted(listed - live)]
errors += [f'claims/{k} がない' for k in sorted(live) if k.startswith('US') and not items[k]['claims']]
for path in root.rglob('*.md'):
    for href in re.findall(r'\]\(([^)#\s]+)', path.read_text()):
        if not href.startswith('http') and not (path.parent / href).exists():
            errors.append(f'{path.relative_to(root)}: リンク切れ {href}')
print(f'{len(items)} 件、存続中の可能性 {len(live)} 件')
print('\n'.join(errors))
sys.exit(bool(errors))
