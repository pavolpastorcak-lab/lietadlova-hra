// Voľby robota; číta ich strážca (run.mjs) aj samotný beh (runner.mjs).
export const DEFAULT_SPEED = 4;
export const DEFAULT_JOBS = 6;
export const DEFAULT_LIMIT_MIN = 10;   // celý beh pri predvolenej --speed a aspoň LIMIT_JOBS naraz
const LIMIT_JOBS = 4;
const MAX_LIMIT_MIN = 1440;

export function options(argv) {
  const o = { speed: DEFAULT_SPEED, jobs: DEFAULT_JOBS, seed: Math.floor(Math.random() * 1e9), only: null, show: false, url: null, verbose: false, limit: null };
  for (const arg of argv) {
    const [key, ...rest] = arg.split('=');
    const value = rest.join('=');
    if (key === '--speed' && Number(value) >= 1 && Number(value) <= 16) o.speed = Number(value);
    else if (key === '--jobs' && /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 14) o.jobs = Number(value);
    else if (key === '--seed' && /^\d+$/.test(value)) o.seed = Number(value);
    else if (key === '--only' && value) o.only = value.split(',');
    else if (key === '--show' && !value) o.show = true;
    else if (key === '--verbose' && !value) o.verbose = true;
    else if (key === '--url' && value) o.url = value;
    else if (key === '--limit' && /^\d+(\.\d+)?$/.test(value) && Number(value) > 0 && Number(value) <= MAX_LIMIT_MIN) o.limit = Number(value);
    else throw new Error(`neznáma voľba "${arg}" (--only=a,b, --jobs=1..14, --speed=1..16, --seed=N, --show, --url=…, --verbose, --limit=minúty)`);
  }
  return o;
}

// Menej scenárov naraz alebo pomalšia hra = dlhší beh, predvolený limit sa preto úmerne predĺži. --limit platí vždy.
export const limitMinutes = (o) => o.limit
  ?? DEFAULT_LIMIT_MIN * Math.max(1, LIMIT_JOBS / o.jobs) * Math.max(1, DEFAULT_SPEED / o.speed);
