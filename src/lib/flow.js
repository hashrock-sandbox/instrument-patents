// 図(Mermaid)を描く。読み込めないときは、元の文字のまま残す
let mermaid, drawn = 0;
export async function drawFlows(root) {
  const figures = root.querySelectorAll('figure.flow'); if (!figures.length) return;
  try {
    mermaid ??= import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.esm.min.mjs').then((m) => m.default);
    const m = await mermaid, dark = matchMedia('(prefers-color-scheme: dark)').matches, [ink, line, panel, core, coreInk] = dark ? ['#e9e7e1', '#9ba1a9', '#15171a', '#5cc4cf', '#15171a'] : ['#1d1f22', '#5f646b', '#f6f5f1', '#1f6f78', '#ffffff'];
    m.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif', themeVariables: { primaryColor: panel, primaryTextColor: ink, primaryBorderColor: line, lineColor: line, edgeLabelBackground: panel, fontSize: '14px' } });
    for (const f of figures) f.innerHTML = (await m.render(`flow${drawn++}`, `${f.textContent.trim()}\nclassDef core fill:${core},stroke:${core},color:${coreInk}`)).svg;
  } catch (e) { mermaid = undefined; console.warn(e.message); }
}
