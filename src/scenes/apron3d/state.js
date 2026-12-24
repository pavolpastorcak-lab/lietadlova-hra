// Pre robota: stav hádanky; vozidlá s bodom, kde ich vidno (herné px), a či majú voľnú cestu. s = scenes/Apron3d.js.
import { canMove } from '../apron/board.js';
import { frame } from '../../ui/hudParts.js';
import * as math from '../../three/apron/math.js';

export function robotState(s) {
  if (!s.live) return { ready: false, phase: s.phase };
  const f = frame(), shot = math.shotOf(s.cfg, s.yaw, s.fit), list = s.standing();
  const game = (p) => ({ x: (p.x - f.x) / f.k, y: (p.y - f.y) / f.k });
  return {
    ready: s.phase === 'play' && !s.blend, phase: s.phase, ...s.plan, yaw: s.yaw, shot, size: [innerWidth, innerHeight],
    cols: s.board.cols, mistakes: s.mistakes, smiles: s.args.smiles, rotated: s.rotated,
    lamp: s.help.offered(), circled: s.help.target()?.i ?? null, leaving: s.cars.filter((c) => c.dep).length,
    vehicles: list.map((car, k) => {
      const at = math.seen(shot, list, k, innerWidth, innerHeight);
      return { i: car.i, kind: car.piece.kind, dir: car.piece.dir, free: canMove(s.board, car.piece), share: at.share, ...(at.share ? game(at) : {}) };
    }),
  };
}

/** Pre robota: kde na obrazovke leží bod sveta podľa čistého výpočtu (ten istý, ktorým sa trafí ťuk). */
export const robotProject = (s, point) => math.screen(math.shotOf(s.cfg, s.yaw, s.fit), point, innerWidth, innerHeight);
