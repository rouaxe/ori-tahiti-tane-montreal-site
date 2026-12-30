/** Un clic à côté d'une fenêtre la ferme, comme la touche Échap. Une seule règle pour toutes les fenêtres du site. */
export function closeOutside(doc: Document): void {
  const outside = (e: MouseEvent) => {
    const d = e.target;
    if (!(d instanceof HTMLDialogElement)) return null;
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom ? d : null;
  };
  // Sélectionner un texte et relâcher la souris à côté ne ferme rien : le clic doit aussi commencer dehors
  let from: HTMLDialogElement | null = null;
  doc.addEventListener('pointerdown', e => { from = outside(e); });
  doc.addEventListener('click', e => {
    const d = outside(e);
    // « data-stay » : fermer ferait perdre un travail non enregistré
    if (!d || d !== from || 'stay' in d.dataset) return;
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  });
}
