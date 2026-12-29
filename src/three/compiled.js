// Predkompilovanie programov grafiky za oponou, ktoré nikdy neostane visieť. Three v compileAsync spadne v časovači,
// keď sa materiál medzitým zahodí (odchod zo scény, iné mesto), a prísľub potom nesplní: hra by ostala za oponou.
// Po LIMIT_MS sa preto pokračuje, program sa dokončí pri prvom kreslení. Overuje tests/compiled.test.mjs.
const LIMIT_MS = 3000;

export async function compiled(renderer, scene, camera, ms = LIMIT_MS) {
  const job = renderer.compileAsync(scene, camera);
  let timer;
  const late = new Promise((done) => { timer = setTimeout(done, ms); });
  try { await Promise.race([job, late]); } finally { clearTimeout(timer); }
}
