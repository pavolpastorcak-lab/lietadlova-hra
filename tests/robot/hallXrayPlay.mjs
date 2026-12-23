// Ako robot hrá kontrolu kufrov (D4): zakázané veci do koša a zelené tlačidlo, hľadanú vec majiteľovi.
// Číta len to, čo vidí hráč (robotState haly), miesta koša a tlačidiel z data/hall/xray.json.
import { readFileSync } from 'node:fs';

export const XRAY = JSON.parse(readFileSync(new URL('../../data/hall/xray.json', import.meta.url), 'utf8'));
const L = XRAY.layout;
export const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export const state = (game) => game.run((R) => {
  const s = R.scene();
  return s && s.sys.settings.key === 'Hall' && s.live ? s.robotState() : { ready: false };
});

/** Počká, kým kufor na obrazovke prijíma dotyky (a `want(xray)` sedí). Vráti stav kontroly. */
export async function xrayReady(game, want = () => true, tries = 400) {
  let st;
  for (let i = 0; i < tries; i++) {
    st = await state(game);
    if (st.ready && st.xray?.ready && want(st.xray)) return { ...st.xray, smiles: st.smiles };
    await game.pause(100);
  }
  throw new Error(`röntgen neprijíma dotyky (${JSON.stringify(st?.xray || { scene: (await game.snap()).scene })})`);
}

/** Vec, ktorú treba odstrániť (alebo hľadanú), navrchu aspoň kúskom. */
export const wanted = (x) => x.items.find((o) => !o.gone && o.grab && (x.kind === 'find' ? o.id === x.target : o.bad));

export async function throwOut(game, item) {
  await game.drag(item.grab.x, item.grab.y, ...Object.values(center(L.bin)));
}

/** Jeden kufor od začiatku po odchod. */
export async function solveBag(game) {
  let x = await xrayReady(game);
  const no = x.bag;
  if (x.kind === 'find') {
    const to = center(L.owner), item = wanted(x);
    await game.drag(item.grab.x, item.grab.y, to.x, to.y);
  } else {
    for (let item = wanted(x), i = 0; item && i < 8; i++, item = wanted(x)) {
      await throwOut(game, item);
      x = await xrayReady(game, (s) => s.items.filter((o) => !o.gone).length < x.items.filter((o) => !o.gone).length);
    }
    await game.tap(L.go.x, L.go.y);
  }
  // počká, kým sa začne ďalší kufor alebo kontrola skončí
  for (let i = 0; i < 400; i++) {
    const st = await state(game);
    if (!st.xray || st.xray.bag !== no) return x.kind;
    await game.pause(100);
  }
  throw new Error(`kufor ${no} (${x.kind}) neodišiel`);
}
