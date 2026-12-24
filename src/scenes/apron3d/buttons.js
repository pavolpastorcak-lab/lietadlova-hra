// Tlačidlá uvoľňovania nad hrou: otočenie pohľadu (vyzerá ako na letisku) a lampa pomoci. Žijú vo vrstve haly
// (ui/hall/layer.js, tá má aj domov), pri odchode zo scény zmiznú.
import * as data from '../../systems/data.js';
import { add, addIcon, onTap, frame, rim } from '../../ui/hudParts.js';

const CSS = `
#hall > .a3 { position: absolute; display: flex; align-items: center; justify-content: center; box-sizing: border-box; border-style: solid;
  border-radius: 50%; padding: 0; touch-action: none; }
#hall > .a3:active { transform: scale(.92); }
#hall > .a3turn { right: 18px; bottom: 18px; }
#hall > .a3lamp { display: none; animation: a3pulse .9s ease-in-out infinite; }
@keyframes a3pulse { 50% { transform: scale(1.1); } }`;
let styled = false;

export function createButtons(root, { turn, lamp }) {
  if (!styled) { add(document.head, 'style', { textContent: CSS }); styled = true; }
  const icons = data.get('icons'), size = data.get('port/game').hud.turn.size;
  const look = (px) => ({ ...rim(icons.style), width: `${px}px`, height: `${px}px`, boxShadow: `0 6px 18px ${icons.style.shadow}` });

  const turnNode = add(root, 'button', { type: 'button', ariaLabel: 'Otočiť pohľad', className: 'a3 a3turn' }, look(size));
  addIcon(turnNode, icons, 'turn', Math.round(size * 0.62));
  onTap(turnNode, turn);

  const lampNode = add(root, 'button', { type: 'button', ariaLabel: 'Pomoc', className: 'a3 a3lamp' });
  onTap(lampNode, lamp);
  const place = () => {
    const f = frame(), px = 120 * f.k;
    Object.assign(lampNode.style, look(px), { left: `${f.x + 1190 * f.k - px / 2}px`, top: `${f.y + 85 * f.k - px / 2}px` });
    lampNode.replaceChildren();
    addIcon(lampNode, icons, 'xrayLamp', px * 0.72);
  };
  place();
  addEventListener('resize', place);

  return {
    turn: turnNode,
    lamp: lampNode,
    remove() {
      removeEventListener('resize', place);
      turnNode.remove();
      lampNode.remove();
    },
  };
}
