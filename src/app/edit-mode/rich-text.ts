/** Ne garde que le gras, l'italique, le souligné et les retours à la ligne. */
const KEEP: Record<string, string> = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u' };
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function cleanHtml(node: Node): string {
  const walk = (n: Node): string => [...n.childNodes].map((c, i) => {
    if (c.nodeType === Node.TEXT_NODE) return escape(c.textContent ?? '');
    if (!(c instanceof Element) || /^(SCRIPT|STYLE)$/.test(c.tagName)) return '';
    if (c.tagName === 'BR') return '<br>';
    const inner = walk(c), tag = KEEP[c.tagName];
    if (/^(DIV|P)$/.test(c.tagName)) return (i ? '<br>' : '') + inner.replace(/<br>$/, '');
    return tag && inner ? `<${tag}>${inner}</${tag}>` : inner;
  }).join('');
  return walk(node).replace(/^(<br>)+|(<br>)+$/g, '').replace(/\u00a0(?=\S)/g, m => m).trim();
}
