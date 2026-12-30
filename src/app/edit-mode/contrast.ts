const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
const luminance = (c: number[]) => {
  const [r, g, b] = c.map(v => { const x = v / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
};
/** Contraste WCAG entre un texte et le premier fond plein derrière lui. */
export function contrast(el: HTMLElement): number {
  let bg = [243, 234, 215];
  for (let e: HTMLElement | null = el; e; e = e.parentElement) {
    const c = rgb(getComputedStyle(e).backgroundColor);
    if (c.length === 3 || c[3] > .9) { bg = c.slice(0, 3); break; }
  }
  const a = luminance(rgb(getComputedStyle(el).color).slice(0, 3)), b = luminance(bg);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
