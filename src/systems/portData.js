// Kontrola dát 3D letiska (data/port/*.json a model lietadla v data/planes.json). Chyby pridá do zoznamu.
const LIVERY = ['body', 'belly', 'stripe', 'tail', 'wing', 'tip', 'engine'];

export function checkPort(store, errors) {
  const g = store['port/game'];
  const nums = (obj, name, keys) => keys.forEach((k) => {
    if (!obj || typeof obj[k] !== 'number') errors.push(`port/game.${name}: chýba číslo "${k}"`);
  });
  nums(g, 'koreň', ['loadTimeoutMs', 'hangarDelayMs', 'terminalDelayMs']);
  nums(g && g.contextLoss, 'contextLoss', ['repeatMs']);
  nums(g && g.zoom, 'zoom', ['ms', 'dist', 'lengthK', 'pitch']);
  nums(g && g.voice, 'voice', ['idleMs', 'repeats']);
  nums(g && g.mapButton, 'mapButton', ['x', 'y', 'size']);
  nums(g && g.quality, 'quality', ['fpsMin', 'slowSeconds', 'settleMs']);
  const steps = g && g.quality && g.quality.steps;
  if (!Array.isArray(steps) || !steps.length || steps.some((s) => !(s.ratio > 0))) errors.push('port/game.quality.steps: očakávam stupne {ratio, lite}');
  if (!g || !g.voice || !store.voice || !store.voice[g.voice.key]) errors.push('port/game.voice.key: chýba kľúč vo voice.json');
  if (!g || !g.hud || !g.hud.turn || !(g.hud.turn.size >= 96)) errors.push('port/game.hud.turn.size: aspoň 96 px');
  const p = g && g.hud && g.hud.pending;
  nums(p, 'hud.pending', ['size', 'bob', 'bobMs']);
  nums(p && p.anchor, 'hud.pending.anchor', ['x', 'y', 'z']);
  if (p && p.size < 96) errors.push('port/game.hud.pending.size: aspoň 96 px');
  if (!p || ['edge', 'skin', 'case'].some((k) => typeof p[k] !== 'string') || !Array.isArray(p.people) || p.people.length !== 3) {
    errors.push('port/game.hud.pending: chýba farba (edge, skin, case) alebo tri farby people');
  }
  const t = g && g.hud && g.hud.trip;
  nums(t, 'hud.trip', ['x', 'y', 'size', 'pulse', 'pulseMs', 'armMs']);
  nums(t && t.flag, 'hud.trip.flag', ['w', 'dx']);
  nums(t && t.bar, 'hud.trip.bar', ['w', 'h', 'dx']);
  if (t && t.size < 120) errors.push('port/game.hud.trip.size: aspoň 120 px');
  if (!t || !t.voice || !store.voice || ['fuel', 'go'].some((k) => !store.voice[t.voice[k]])) errors.push('port/game.hud.trip.voice: chýba kľúč (fuel, go) vo voice.json');
  const models = store['port/models'] || [];
  (store.planes || []).forEach((p) => {
    const m = p.model;
    if (!m || !models.some((x) => x.id === m.type)) errors.push(`planes.${p.id}.model.type: neznámy 3D model`);
    else if (LIVERY.some((k) => typeof (m.livery || {})[k] !== 'string')) errors.push(`planes.${p.id}.model.livery: chýba farba (${LIVERY.join(', ')})`);
  });
}
