// Konfety nad 3D (HTML, žiadne vykreslenie navyše, dotyk prejde). Padajú samy; upratuje ich ten, kto ich vysypal.
import { add, frame } from './hudParts.js';

/** C = { n, ms, colors }. Vráti { nodes, remove() }. */
export function confetti(parent, C) {
  const f = frame(), box = add(parent, 'div', { className: 'confetti' }, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' });
  for (let i = 0; i < C.n; i++) {
    const x = f.x + (140 + Math.random() * 1000) * f.k, drift = (Math.random() - 0.5) * 220 * f.k;
    const piece = add(box, 'i', {}, { position: 'absolute', left: `${x}px`, top: '-30px', width: `${14 * f.k}px`, height: `${22 * f.k}px`,
      background: C.colors[i % C.colors.length], borderRadius: '3px' });
    piece.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { opacity: 1, offset: 0.7 },
      { transform: `translate(${drift}px, ${innerHeight * (0.55 + Math.random() * 0.4)}px) rotate(${360 + Math.random() * 720}deg)`, opacity: 0 },
    ], { duration: C.ms * (0.65 + Math.random() * 0.35), delay: Math.random() * C.ms * 0.2, easing: 'ease-in', fill: 'both' });
  }
  return { nodes: C.n, remove() { box.remove(); } };
}
