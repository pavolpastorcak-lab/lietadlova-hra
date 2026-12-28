// Ťuk pri stojacich herných hodinách (game.tap, game.tapElement): zaťažený počítač ho nesmie roztiahnuť na podržanie.
// Hra ťuk na 3D plátne uzná len do TAP_MS herného času (three/input.js), ktorý pri zrýchlení beží rýchlejšie.
// Keď hodiny drží už niekto iný (timed v drive.mjs), nepúšťa ich. Pri --speed=1 virtuálne hodiny nie sú.
export async function still(run, touch) {
  const mine = await run(() => window.__clock?.hold(true) === false).catch(() => false);
  // Ťuk môže stránku obnoviť: nová má vlastné, bežiace hodiny, preto nevadí, že sa staré už pustiť nedajú.
  try { await touch(); } finally { if (mine) await run(() => window.__clock?.hold(false)).catch(() => {}); }
}
