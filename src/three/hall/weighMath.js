// Miesta na váhe v herných px (bez Three): vec v kufri, vec v košíku, výchylka misiek. Kamera je ako pri
// kontrole (xrayMath.stationCam), takže herný px = bod na obrazovke v každom okne. Berie si ich kreslenie,
// dotyk, robot aj test.

/** Stred veci i z n v kufri (bez výchylky): 4 = dva rady po dve, 5 = tri hore a dve dole. */
export function caseSlot(L, i, n) {
  const C = L.case, top = n === 5 ? 3 : 2, row = i < top ? 0 : 1;
  const cols = row ? n - top : top, col = row ? i - top : i;
  return { x: C.x + (col - (cols - 1) / 2) * C.dx, y: C.y + row * C.dy };
}

export const basketSlot = (L, i, n) => ({ x: L.basket.x + (i - (n - 1) / 2) * L.basket.dx, y: L.basket.y });

/**
 * Výchylka v px: kladná = kufor klesne (ťažší než závažie), záporná = stúpne. Rozsah je z vecí tohto kufra,
 * takže rameno sa pohne pri každom ťuku: plný kufor aj samotná najľahšia vec = tiltMax, rozdiel 1 = tiltMin.
 */
export function tiltOf(L, weights, target, sum) {
  const diff = sum - target;
  if (!diff) return 0;
  const range = diff > 0 ? weights.reduce((a, b) => a + b, 0) - target : target - Math.min(...weights);
  const k = range > 1 ? Math.min(1, (Math.abs(diff) - 1) / (range - 1)) : 1;
  return Math.sign(diff) * (L.tiltMin + (L.tiltMax - L.tiltMin) * k);
}

/** Plocha na ťuk veci i; d = výchylka. */
export function itemZone(L, i, n, out, d) {
  const p = out ? basketSlot(L, i, n) : caseSlot(L, i, n);
  const [w, h] = out ? L.basket.slot : L.case.slot;
  return { x: p.x, y: p.y + (out ? 0 : d), w, h };
}
