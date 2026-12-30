// Odznak úrovne pilota (S2): veľké číslo, pilotské krídelká a modrý krúžok postupu. HTML nad 3D (žiadne vykreslenie
// navyše) a dotyk prepúšťa. Tmavý obrys a biely lem ho oddelia od nočnej oblohy aj od snehu.
// B = port/game.json → hud.badge, state = pilot.badge() → { number, part } (null = odznak nie je).
import { add, frame } from './hudParts.js';

const VIEW = 112, R = 43.5, LEN = 2 * Math.PI * R;
const WING = 'M50 33C41 26 31 26 23 29q5 2 8 5-4 0-7 1 5 3 10 4-3 1-5 2 10 5 21 1z';

function picture(c) {
  return `<svg viewBox="0 0 ${VIEW} ${VIEW}" width="100%" height="100%" aria-hidden="true">`
    + `<circle cx="56" cy="56" r="55" fill="${c.edge}"/><circle cx="56" cy="56" r="52" fill="#fff"/>`
    + `<circle cx="56" cy="56" r="${R}" fill="${c.bg}" stroke="${c.track}" stroke-width="11"/>`
    + `<circle class="ring" cx="56" cy="56" r="${R}" fill="none" stroke="${c.ring}" stroke-width="11" transform="rotate(-90 56 56)"`
    + ` stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}"/>`
    + `<g fill="${c.wing}" stroke="${c.edge}" stroke-width="1.5" stroke-linejoin="round"><path d="${WING}"/>`
    + `<path d="${WING}" transform="matrix(-1 0 0 1 112 0)"/><circle cx="56" cy="35" r="7"/></g>`
    + `<text x="56" y="79" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="38" fill="${c.ink}"></text></svg>`;
}

// Odznak letiska (jeden na celý beh, ako tlačidlo albumu).
let port = null;
export function showBadge(root, B, state) {
  port ||= createBadge(root, B);
  port.place();
  port.set(state);
}
export function hideBadge() { port?.set(null); }
export const badgeBox = () => port?.box() || null;

export function createBadge(parent, B) {
  const node = add(parent, 'div', { className: 'pilot' }, { position: 'absolute', width: `${B.size}px`, height: `${B.size}px`,
    pointerEvents: 'none', borderRadius: '50%', boxShadow: `0 6px 16px ${B.colors.shadow}`, transformOrigin: '0 0', display: 'none' });
  node.innerHTML = picture(B.colors);
  const ring = node.querySelector('.ring'), text = node.querySelector('text');
  let state = null;

  return {
    node,
    get state() { return state; },
    /** next = { number, part } alebo null; animate = krúžok sa na nové miesto posunie plynulo. */
    set(next, animate = false) {
      state = next;
      node.style.display = next ? 'block' : 'none';
      if (!next) return;
      ring.style.transition = animate ? `stroke-dashoffset ${B.ringMs}ms ease-out` : 'none';
      ring.style.strokeDashoffset = LEN * (1 - next.part);
      text.textContent = next.number;
      node.setAttribute('aria-label', `Úroveň pilota ${next.number}`);
    },
    /** Nová úroveň: krátke nafúknutie (svg vnútri, aby sa nebilo s mierkou uzla). */
    pulse() { node.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], 500); },
    /** Na letisku vľavo hore v CSS px (ako tlačidlá), inde na herných súradniciach ako domček a mince. */
    place(game = false) {
      const f = game ? frame() : null;
      Object.assign(node.style, f
        ? { left: `${f.x + B.x * f.k}px`, top: `${f.y + B.y * f.k}px`, transform: `scale(${f.k})` }
        : { left: `${B.margin}px`, top: `${B.margin}px`, transform: 'none' });
    },
    /** Obdĺžnik v CSS px (bublina nad terminálom ho nesmie zakryť), null = nie je. */
    box() {
      if (!state) return null;
      const r = node.getBoundingClientRect();
      return r.width ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null;
    },
    remove() { node.remove(); },
  };
}
