// Cesta medzi letiskami: hádanka, vzlet, let a pristátie. Jediné miesto, kde ich robot hrá
// (sem patrí aj ďalší, napríklad 3D spôsob). Rovnaký tvar ako hráči v play.mjs.
//
// Krátky let (game.short, v scenarios.mjs `short: true`): robot preskočí prvých 90 % trasy. Scény ani prechody
// neubudnú, ale prekážky, hviezdičky a deň → noc po ceste prejdú len celé lety. Bez prepisu dát, takže ide aj s --url.

export const leverHandle = (game) => game.run((R) => {
  const lever = R.scene().lever;
  if (!lever?.root) return null;
  const h = lever.root.list.find((o) => o.type === 'Container');
  return h ? { x: h.x, y: h.y, value: lever.value } : null;
});

// Let v 3D má rovnaký stav aj ovládanie, hrá ho ten istý hráč. Kým sa krajina skladá za oponou, čaká.
// Medzihru „Pohľad zozadu“ preskakuje (skúša ju let3d-zozadu), inak by sa každý celý let predĺžil.
const wait3d = async (game) => {
  if (await game.run((R) => { const s = R.scene(); s.mid?.skip(); return !!s.live; })) return FLIGHT_PLAYERS.Flight(game);
  await game.pause(100);
  return 'let v 3D: krajina za oponou';
};

export const FLIGHT_PLAYERS = {
  Flight3d: wait3d,

  async Apron3d(game) {
    const st = await game.run((R) => { const s = R.scene(); return s.sys.settings.key === 'Apron3d' ? s.robotState() : null; });
    if (st?.ready && st.vehicles.length) {
      const v = st.vehicles.filter((o) => o.free).sort((a, b) => b.share - a.share)[0];
      if (!v) return `hádanka 3D nemá pohyblivé vozidlo (ostáva ${st.vehicles.length})`;
      if (v.share < 0.3) await game.tapElement('#hall > .a3turn');   // zakryté: pozrieť z inej strany
      else await game.tap(v.x, v.y);
    }
    await game.pause(250);
    return 'hádanka 3D: všetky vozidlá preč';
  },

  async Apron(game) {
    const v = await game.run((R) => {
      const s = R.scene();
      if (s.done) return null;
      const p = R.mods.board.movable(s.board)[0];
      return p ? { x: s.cx(p.x), y: s.cy(p.y) } : { stuck: s.board.pieces.length };
    });
    if (v && v.stuck !== undefined) return `hádanka nemá pohyblivé vozidlo (ostáva ${v.stuck})`;
    if (v) await game.tap(v.x, v.y);
    await game.pause(300);
    return 'hádanka: všetky vozidlá preč';
  },

  async Takeoff3d(game) {
    const st = await game.run((R) => { const s = R.scene(); return s.sys.settings.key === 'Takeoff3d' ? s.robotState() : null; });
    if (st?.live && !st.cloud && st.phase === 'roll' && st.throttle < 1) await game.drag(st.lever.x, st.lever.y, st.lever.x, st.lever.top - 40);
    await game.pause(300);
    return `vzlet 3D: po plnom plyne vzlietne a zakryje ho oblak (fáza ${st?.phase}, páka ${st?.throttle})`;
  },

  async Takeoff(game) {
    const h = await leverHandle(game);
    if (h && h.value < 1) await game.drag(h.x, h.y, h.x, h.y - 500);
    await game.pause(500);
    return `vzlet: lietadlo vzlietne po plnom plyne (páka ${h ? h.value.toFixed(2) : '?'})`;
  },

  // Drží prst na obrazovke a naháňa najbližšiu hviezdičku.
  async Flight(game) {
    const f = await game.run((R, short) => {
      const s = R.scene();
      if (short) s.elapsed = Math.max(s.elapsed, s.flight.durationSec * 0.9);
      const star = s.items.filter((o) => o.kind === 'star' && o.x > s.plane.x - 80).sort((a, b) => a.x - b.x)[0];
      return { returning: s.returning, x: s.cfg.returnX - s.cfg.fingerOffsetX, y: star ? star.y : s.plane.y };
    }, !!game.short);
    if (f.returning) { await game.up(); await game.pause(100); return 'let: návrat na pristátie'; }
    if (!game.touching) {
      await game.down(f.x + 60, f.y);
    }
    await game.move(f.x, f.y);
    await game.pause(30);
    return 'let: koniec trasy';
  },

  // Drží šípku k osi, ťukne klapky a kolesá, potiahne brzdu a poskladá číslo stojiska.
  async Touchdown3d(game) {
    const s = await game.run((R) => { const q = R.scene(); return q.sys.settings.key === 'Touchdown3d' ? q.robotState() : null; });
    if (s?.live && !s.cloud && s.phase === 'approach') {
      const B = s.buttons, side = Math.abs(s.d) > 0.9 ? (s.d > 0 ? 'left' : 'right') : null;
      if (s.ask) { await game.down(B.part.x, B.part.y); await game.up(); }
      if (side) { await game.down(B[side].x, B[side].y); await game.pause(120); await game.up(); }
      await game.pause(30);
      return `pristátie 3D: navádzanie na os (od osi ${s.d.toFixed(1)}, pokus ${s.attempt + 1})`;
    }
    if (s?.live && s.state === 'brake' && s.brake > 0) await game.drag(s.lever.x, s.lever.y, s.lever.x, s.lever.bottom + 40);
    if (s?.live && s.stand?.active) {   // po jednej číslici: tá, čo patrí do prvého prázdneho okienka
      await game.pause(900);
      const tile = s.stand.tiles.find((q) => !q.used && q.digit === s.stand.want[s.stand.filled]);
      if (tile) await game.tap(tile.x, tile.y);
    }
    await game.pause(200);
    return `pristátie 3D: stav "${s?.state}", fáza ${s?.phase} sa posunie ďalej`;
  },

  async Touchdown(game) {
    const state = await game.run((R) => R.scene().state);
    if (state === 'brake') {
      const h = await leverHandle(game);
      if (h && h.value > 0) await game.drag(h.x, h.y, h.x, h.y + 500);
      await game.pause(500);
      return 'pristátie: brzdenie pákou až do zastavenia';
    }
    if (state === 'stand') {
      const pad = await game.run((R) => { const st = R.scene().stands; const p = st.pads[st.target]; return { x: p.x, y: p.y }; });
      await game.pause(600);
      await game.tap(pad.x, pad.y);
      await game.pause(500);
      return 'pristátie: ťuk na správne stojisko';
    }
    await game.pause(200);
    return `pristátie: stav "${state}" sa posunie ďalej`;
  },
};
