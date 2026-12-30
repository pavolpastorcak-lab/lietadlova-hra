// Okrúhle tlačidlo albumu vľavo dole na 3D letisku (HTML nad plátnom, žiadne vykreslenie navyše).
// Prvých armMs po objavení ťuk neberie: na glóbuse je na tom istom mieste tlačidlo späť na letisko.
import { add, addIcon, onTap, rim } from './hudParts.js';

let node = null, open = null, since = 0;

/** B = port/album.json → button. Vytvorí sa raz. */
export function showAlbumButton(root, icons, B, onOpen) {
  open = onOpen;
  since = performance.now();
  if (!node) {
    node = add(root, 'button', { type: 'button', ariaLabel: 'Album suvenírov' }, {
      ...rim(icons.style), width: `${B.size}px`, height: `${B.size}px`, left: `${B.margin}px`, right: 'auto', bottom: `${B.margin}px`,
      boxShadow: `0 6px 18px ${icons.style.shadow}`,
    });
    addIcon(node, icons, 'album', Math.round(B.size * 0.7));
    onTap(node, () => open?.(), () => performance.now() - since >= B.armMs);
  }
  node.style.display = 'flex';
}

export function hideAlbumButton() {
  open = null;
  if (node) node.style.display = 'none';
}

/** Obdĺžnik tlačidla v CSS px (bublina nad terminálom ho nesmie zakryť), null = nie je. */
export function albumButtonBox() {
  if (!node || node.style.display === 'none') return null;
  const r = node.getBoundingClientRect();
  return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
}
