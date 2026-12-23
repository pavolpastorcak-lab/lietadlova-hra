// Cestujúci a kufre haly zo semienka (čisté, bez Three): rovnaké semienko = rovnakí ľudia, aj po návrate do hry
// (semienko je v lietadla.pending). V jednom lete nie sú dvaja rovnakí. Vzhľad: data/hall/people.json a bags.json.

/** Vlastný generátor (mulberry32), nie spoločný rad letiska z three/util.js. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;

function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** To, podľa čoho sa dvaja cestujúci líšia na pohľad. */
export const looks = (p) => [p.type, p.style, p.hair, p.hat || '-'].join('|');
export const outfit = (p) => [p.top, p.topColor].join('|');

/** n cestujúcich a ich kufre. cfg = people.json, bagCfg = bags.json. */
export function crowd(seed, n, cfg, bagCfg) {
  const rand = rng(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const between = ([a, b]) => a + rand() * (b - a);
  const kids = Math.max(1, Math.round(n * cfg.childShare));
  const types = shuffle(Array.from({ length: n }, (_, i) => {
    if (i < kids) return i % 2 ? 'boy' : 'girl';
    return (i - kids) % 2 ? 'man' : 'woman';
  }), rand);
  const tops = shuffle(cfg.tops, rand);
  const skins = shuffle(cfg.skin.map((_, i) => i), rand);   // odtiene pleti v lete rovnomerne
  // Prirodzená farba vlasov podľa pleti (váhy v hairBySkin).
  const natural = (skin) => {
    const weights = cfg.hairBySkin[skin];
    let left = rand() * weights.reduce((a, b) => a + b, 0);
    return cfg.hair.natural[weights.findIndex((w) => (left -= w) < 0)];
  };
  const colors = shuffle(bagCfg.colors, rand);
  const seen = new Set();

  const people = types.map((type, i) => {
    const child = type === 'boy' || type === 'girl';
    const male = type === 'man' || type === 'boy';
    let p;
    for (let tries = 0; tries < 60; tries++) {
      p = {
        type, child,
        height: between(cfg.height[child ? 'child' : 'adult']),
        skin: cfg.skin[skins[i % skins.length]],
        style: pick(cfg.styles[type]),
        hair: !child && rand() < cfg.gray ? pick(cfg.hair.gray) : natural(skins[i % skins.length]),
        beard: type === 'man' && rand() < cfg.beard,
        glasses: rand() < cfg.glasses,
        hat: rand() < cfg.hat ? pick(cfg.hats) : null,
        hatColor: pick(cfg.hatColor),
        top: pick(cfg.topKinds[type]),
        topColor: tops[i % tops.length],
        under: pick(cfg.under),
        print: pick(cfg.prints),
        bottom: pick(cfg.bottomKinds[type]),
        pants: pick(cfg.pants),
        shoes: pick(cfg.shoes),
        male,
      };
      if (!seen.has(looks(p))) break;
    }
    seen.add(looks(p));
    return p;
  });

  const bags = people.map((p, i) => ({
    kind: pick(bagCfg[p.child ? 'child' : 'adult']),
    color: colors[i % colors.length],
    trim: pick(bagCfg.trim),
    size: between(bagCfg[p.child ? 'childSize' : 'size']),
  }));
  return { people, bags };
}
