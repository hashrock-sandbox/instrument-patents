// 年表(index.html)と楽器別ガイド(guide.html)の共通部分
export const GUIDES = [['piano', 'ピアノ'], ['plucked', 'ギター・ベース'], ['bowed', 'バイオリン属'], ['woodwind', '木管楽器'], ['brass', '金管楽器'], ['drums', '太鼓・鍵盤打楽器'], ['cymbals', 'シンバル・ゴング'], ['voice', '歌声']];
export const $ = (id) => document.getElementById(id);
export const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null)); return e; };
export const YEAR = 365.2425 * 864e5, now = new Date();
export const short = (s) => [[/Stanford/, 'スタンフォード大学'], [/Massachusetts Institute/, 'MIT'], [/Yamaha|ヤマハ/, 'ヤマハ'], [/Casio|カシオ/, 'カシオ'], [/Roland|ローランド/, 'ローランド'], [/Korg|コルグ/, 'コルグ'], [/North Carolina/, 'ノースカロライナ大学'], [/Recherche Scientifique/, 'CNRS'], [/Google/, 'Google']].find(([r]) => r.test(s))?.[1] ?? s.replace(/\(.*?\)|, Inc\.| Inc\.| S\.p\.A\./g, '');
const day = (s) => { const m = /\d{4}-\d{2}-\d{2}/.exec(s ?? ''); return m && new Date(m[0]); };
export const iso = (d) => d.toISOString().slice(0, 10);
export const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').trim();
export const get = async (path) => { const r = await fetch(path); if (!r.ok) throw Error(`${path}: ${r.status}`); return r.text(); };

function parse(file, md, metrics) {
  const cell = {}; for (const m of md.split('\n## ')[0].matchAll(/^\| *([^|]+?) *\| *(.*?) *\|\s*$/gm)) cell[m[1].replace(/\(.*/, '')] = m[2];
  const part = (name) => new RegExp(`^## ${name}[^\\n]*\\n+([^#][^]*?)(?=\\n## |$(?![^]))`, 'm').exec(md)?.[1].trim();
  const start = day(cell['出願日']) ?? day(cell['優先日']), state = cell['状態'] ?? '不明';
  let end = /^不明/.test(cell['満了・失効日'] ?? '不明') ? null : day(cell['満了・失効日']);
  const live = state.startsWith('存続'), pending = state.startsWith('審査中'); // 審査中は、存続中でも失効でもない
  return { file, id: cell['番号'] ?? file, title: cell['名称'], owner: cell['権利者'] ?? '不明', what: cell['関係する方式'] ?? '', cell, state, kinds: (cell['楽器'] ?? '').split('、').filter(Boolean), start, field: cell['分野'] ?? '', grant: /^登録の記録なし/.test(cell['登録日'] ?? '') ? null : day(cell['登録日']), end, live, pending, m: metrics[cell['番号']],
    basis: /推定/.test(cell['根拠の種類']) ? '推定' : /官報/.test(cell['根拠の種類']) ? '官報' : /表示/.test(cell['根拠の種類']) ? '表示' : '不明',
    about: part('何をどう解くか') ?? part('主要な独立請求項の要点')?.replace(/^これは要約で.*$/m, '') ?? '', flow: part('信号の流れ') ?? '', claims: part('独立請求項の要約') ?? '', links: [...(part('出典') ?? '').matchAll(/^- ([^:\n]+): <([^>]+)>/gm)].map((m) => [m[1], m[2]]) };
}
export const remain = (p) => {
  if (p.pending) return ['審査中', '未登録・期限は未定'];
  if (!p.end) return [p.state === '不明' ? '不明' : p.state, '日付は不明'];
  const y = (p.end - now) / YEAR;
  if (!p.live) return [iso(p.end).slice(0, 7), p.state === '満了' ? '満了' : p.state];
  return [y < 0 ? '期限を過ぎた' : y < 1 ? `あと${Math.ceil(y * 12)}か月` : `あと${y.toFixed(1)}年`, `${iso(p.end).slice(0, 7)}・${p.basis}`];
};

export async function load() {
  const readme = await get('README.md'), metrics = JSON.parse(await get('metrics.json').catch(() => '{}'));
  const files = [...new Set([...readme.matchAll(/\]\((patents\/[^)]+\.md)\)/g)].map((m) => m[1]))];
  // 一度に全部頼むと簡易サーバーが接続を断るので、8件ずつ
  const got = [];
  for (let i = 0; i < files.length; i += 8) got.push(...await Promise.allSettled(files.slice(i, i + 8).map(async (f) => parse(f, await get(f), metrics))));
  const bad = files.filter((_, i) => got[i].status === 'rejected' || !got[i].value.start);
  const list = got.filter((g) => g.value?.start).map((g) => g.value);
  rate(list);
  return { list, bad };
}

// 要約の Markdown のうち、段落・箇条書き・小見出しだけを扱う
export function text(md) {
  const out = []; let list;
  for (const block of md.split(/\n\s*\n/)) for (const line of block.split(/\n(?=\s*(?:[-*]|\d+\.) |#)/)) {
    const t = plain(line.replace(/\n/g, '')); if (!t) continue;
    const item = /^(?:[-*]|\d+\.) +(.*)/.exec(t), head = /^#+ +(.*)/.exec(t);
    if (item) { const kind = /^\d/.test(t) ? 'ol' : 'ul'; if (list?.localName !== kind) out.push(list = el(kind)); const li = el('li', '', item[1]); if (/^\s{2,}/.test(line)) li.style.marginLeft = '1.2em'; list.append(li); continue; }
    list = null; out.push(head ? el('h4', '', head[1]) : el('p', '', t));
  }
  return out;
}
// 図は開いたときに初めて描く
let mermaid, drawn = 0;
export async function diagram(box, code) {
  box.textContent = '図を描いています…';
  try {
    mermaid ??= import('https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs').then((m) => m.default);
    const m = await mermaid, dark = matchMedia('(prefers-color-scheme: dark)').matches, [ink, line, panel, core, coreInk] = dark ? ['#e9e7e1', '#9ba1a9', '#15171a', '#5cc4cf', '#15171a'] : ['#1d1f22', '#5f646b', '#f6f5f1', '#1f6f78', '#ffffff'];
    m.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif', themeVariables: { primaryColor: panel, primaryTextColor: ink, primaryBorderColor: line, lineColor: line, edgeLabelBackground: panel, fontSize: '14px' } });
    const { svg } = await m.render(`flow${drawn++}`, `${code.trim()}\nclassDef core fill:${core},stroke:${core},color:${coreInk}`);
    box.innerHTML = svg;
  } catch (e) { mermaid = undefined; box.replaceChildren(el('pre', '', code)); console.warn(e.message); } // オフラインでは図の元の文字を出す
}
// 重要度: 被引用数の合計と、年あたりの被引用数。それぞれ、この一覧の中で何%の特許を上回るかを平均する
function rate(list) {
  const has = list.filter((p) => p.m), below = (v, all) => (all.filter((x) => x < v).length + all.filter((x) => x === v).length / 2) / all.length;
  for (const p of has) p.perYear = p.m.cited / Math.max(1, (now - (p.grant ?? p.start)) / YEAR);
  const cites = has.map((p) => p.perYear), totals = has.map((p) => p.m.cited);
  for (const p of has) p.score = Math.round((below(p.perYear, cites) + below(p.m.cited, totals)) * 50);
  has.sort((a, b) => b.score - a.score || b.perYear - a.perYear).forEach((p, i) => { p.place = i + 1; p.rank = i < has.length * .2 ? 'A' : i < has.length * .5 ? 'B' : 'C'; });
}
