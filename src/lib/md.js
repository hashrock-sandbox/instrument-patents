// Markdown を HTML にする。リンクはサイトの中のページへ、ページのない .md は GitHub の表示へ送る
import { Marked } from 'marked';
import { url, REPO, byId, short } from './site.js';
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function resolve(href, dir) {
  if (/^(https?:|#)/.test(href)) return href;
  const u = new URL(href, `http://x/${dir}`), path = u.pathname.slice(1), page = /^(patents|guides)\/(\w+)\.md$/.exec(path);
  return page ? url(`${page[1]}/${page[2]}/`) : /\.md$/.test(path) ? `${REPO}/blob/main/${path}${u.hash}` : url(path);
}
export function render(md, dir) {
  const marked = new Marked({ renderer: {
    link({ href, tokens }) { return `<a href="${escape(resolve(href, dir))}">${this.parser.parseInline(tokens)}</a>`; },
    // 図はブラウザで描く。描くまでと、描けないときは、元の文字を出す
    code({ text, lang }) { return lang === 'mermaid' ? `<figure class="flow"><pre>${escape(text)}</pre></figure>\n` : `<pre>${escape(text)}</pre>\n`; },
  } });
  return marked.parse(md
    .replace(/^- ([^:\n]+): <([^>\s]+)>/gm, '- [$1]($2)')
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')); // 日本語の約物の隣では ** が効かないことがある
}
// ガイドの「使える」「注意」の行を、状態の付いた一覧にする
export function renderGuide(md) {
  const uses = /(?:^- (?:使える|注意) \[.*(?:\n|$))+/gm;
  return render(md.replace(uses, (block) => `<ul class="uses">${block.trim().split('\n').map((line) => {
    const [, kind, id, note] = /^- (使える|注意) \[([^\]]+)\]\([^)]+\)(?: 〔[^〕]*〕)?: (.*)/.exec(line), p = byId.get(id);
    if (!p) throw Error(`ガイドにある ${id} の要約がない`);
    const inline = render(note, 'guides/').trim().replace(/^<p>|<\/p>$/g, '');
    return `<li${kind === '注意' ? ' class="watch"' : ''}><span class="tag">${kind}</span><div class="id"><a href="${p.href}">${id}</a><small>${escape(short(p.owner))}・${escape(stateText(p))}</small></div><div>${inline}</div></li>`;
  }).join('')}</ul>\n\n`), 'guides/');
}
export const stateText = (p) => p.pending ? '審査中、未登録' : p.may_be_in_force ? `存続中の可能性、${p.end_date.slice(0, 7)}まで` : `${p.status}、${p.end_date.slice(0, 7)}`;
export const lead = (md) => md.split(/\n\s*\n/)[0].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/\n/g, '').trim();
