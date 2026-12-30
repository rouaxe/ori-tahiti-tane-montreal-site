/** Texte à coller dans un tableur : une ligne par inscription, une tabulation entre les colonnes. */
export const sheetText = (rows: readonly (readonly string[])[]) => rows.map(r => r.map(cell).join('\t')).join('\n');

/** Une réponse du public ne doit jamais devenir une formule ni déborder de sa case : l'apostrophe force le texte. */
function cell(v: string) {
  const s = v.replace(/\s+/g, ' ').trim();
  return /^[=+\-@"']/.test(s) ? `'${s}` : s;
}
