// patents.json と metrics.json、patents/*.md、guides/*.md を読み、ページで使う形にする
import patents from '../../patents.json';
import metrics from '../../metrics.json';
export const REPO = 'https://github.com/hashrock-sandbox/instrument-patents';
export const GUIDES = [['piano', 'ピアノ'], ['plucked', 'ギター・ベース'], ['bowed', 'バイオリン属'], ['woodwind', '木管楽器'], ['brass', '金管楽器'], ['drums', '太鼓・鍵盤打楽器'], ['cymbals', 'シンバル・ゴング'], ['voice', '歌声']];
export const url = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;
export const issue = (title) => `${REPO}/issues/new${title ? `?title=${encodeURIComponent(title)}` : ''}`;
export const short = (s) => [[/Stanford/, 'スタンフォード大学'], [/Massachusetts Institute/, 'MIT'], [/Yamaha|ヤマハ/, 'ヤマハ'], [/Casio|カシオ/, 'カシオ'], [/Roland|ローランド/, 'ローランド'], [/Korg|コルグ/, 'コルグ'], [/North Carolina/, 'ノースカロライナ大学'], [/Recherche Scientifique/, 'CNRS'], [/Google/, 'Google']].find(([r]) => r.test(s))?.[1] ?? s.replace(/\(.*?\)|, Inc\.| Inc\.| S\.p\.A\./g, '');

const byName = (files) => new Map(Object.entries(files).map(([path, s]) => [path.split('/').pop().slice(0, -3), s]));
const summaries = byName(import.meta.glob('/patents/*.md', { query: '?raw', import: 'default', eager: true }));
export const guideText = byName(import.meta.glob('/guides/*.md', { query: '?raw', import: 'default', eager: true }));

export const list = patents.map((p) => {
  const slug = p.summary.slice('patents/'.length, -3), md = summaries.get(slug), [head, ...rest] = md.split('\n## '), basis = p.end_date_basis ?? '';
  return { ...p, slug, href: url(`patents/${slug}/`), what: p.methods.join('、'), start: p.filed ?? p.priority_date, watch: p.may_be_in_force || p.pending, m: metrics[p.id],
    basis: ['推定', '官報', '表示'].find((k) => basis.includes(k)) ?? '不明',
    cell: Object.fromEntries([...head.matchAll(/^\| *([^|]+?) *\| *(.*?) *\|\s*$/gm)].map((m) => [m[1].replace(/\(.*/, ''), m[2]])),
    body: rest.map((s) => `## ${s}`).join('\n'), about: rest.find((s) => s.startsWith('何をどう解くか'))?.split('\n').slice(1).join('\n').trim() ?? '',
    guides: GUIDES.filter(([g]) => guideText.get(g).includes(`](../${p.summary})`)) };
});
export const byId = new Map(list.map((p) => [p.id, p]));

// 重要度: 被引用数の合計と、年あたりの被引用数。それぞれ、この一覧の中で何%の特許を上回るかを平均する
const has = list.filter((p) => p.m), below = (v, all) => (all.filter((x) => x < v).length + all.filter((x) => x === v).length / 2) / all.length;
for (const p of has) p.perYear = p.m.cited / Math.max(1, (Date.now() - new Date(p.granted ?? p.start)) / (365.2425 * 864e5));
const perYears = has.map((p) => p.perYear), totals = has.map((p) => p.m.cited);
for (const p of has) p.score = Math.round((below(p.perYear, perYears) + below(p.m.cited, totals)) * 50);
[...has].sort((a, b) => b.score - a.score || b.perYear - a.perYear).forEach((p, i) => { p.place = i + 1; p.rank = i < has.length * .2 ? 'A' : i < has.length * .5 ? 'B' : 'C'; });
export const checked = list.map((p) => p.checked).sort()[0];
