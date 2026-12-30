// Počet kusov ozdoby v albume („×3“): biela pilulka nad plátnom, dotyk ňou prejde.
import { add } from './hudParts.js';

/** (x, y) = stred v CSS px, k = mierka hernej plochy. */
export function decorCount(parent, n, x, y, k) {
  return add(parent, 'b', { className: 'decorCount', textContent: `×${n}` }, { position: 'absolute', left: `${x}px`, top: `${y}px`,
    transform: 'translate(-50%, -50%)', padding: `${2 * k}px ${7 * k}px`, borderRadius: `${12 * k}px`, background: '#fffaf0',
    color: '#4a3200', font: `800 ${15 * k}px/1.1 system-ui, sans-serif`, pointerEvents: 'none', whiteSpace: 'nowrap' });
}
