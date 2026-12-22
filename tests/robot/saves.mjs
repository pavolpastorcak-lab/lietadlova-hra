// Pripravené save pre scenáre. Tvar starých verzií je podľa histórie src/systems/save.js.

export const save5 = (over = {}) => ({
  saveVersion: 5, coins: 0, planes: { zelene: { capacity: 0, range: 3, engine: 0 } }, activePlane: 'zelene',
  owned: ['zelene'], location: 'bts', fuel: 1500, unlocked: ['bts', 'lon'], bestStars: {}, ...over,
});

const v1 = { saveVersion: 1, coins: 123, planes: { zelene: { capacity: 1, range: 1 } }, unlocked: ['bts', 'lon'], bestStars: { 'bts-lon': 5 } };

// stary = obsah localStorage, chcem = čo z neho musí po načítaní byť (dolet: verzie 1 a 2 posunú stupeň o 3).
export const OLD_SAVES = [
  { name: 'v1', stary: v1,
    chcem: { coins: 123, location: 'bts', zelene: { capacity: 1, range: 4, engine: 0 }, fuel: 2000 } },
  { name: 'v2', stary: { ...v1, saveVersion: 2, coins: 456, location: 'lon' },
    chcem: { coins: 456, location: 'lon', zelene: { capacity: 1, range: 4, engine: 0 }, fuel: 2000 } },
  { name: 'v3', stary: { ...v1, saveVersion: 3, coins: 789, location: 'par', planes: { zelene: { capacity: 2, range: 4, engine: 1 } } },
    chcem: { coins: 789, location: 'par', zelene: { capacity: 2, range: 4, engine: 1 }, fuel: 2000 } },
  { name: 'v4', stary: { ...v1, saveVersion: 4, coins: 1011, location: 'ber', fuel: 700, planes: { zelene: { capacity: 2, range: 5, engine: 2 } } },
    chcem: { coins: 1011, location: 'ber', zelene: { capacity: 2, range: 5, engine: 2 }, fuel: 700 } },
];
