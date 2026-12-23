// Denník behu: beh (runner.mjs) doň synchrónne zapisuje a strážca (run.mjs) ho po limite prečíta.
// Čo sa stalo pred zaseknutím, je tak už na disku a stav nezávisí od zaseknutého procesu.
import { appendFileSync, readFileSync } from 'node:fs';

export const JOURNAL_ENV = 'LIETADLA_ROBOT_JOURNAL';

export function note(type, data = {}) {
  const file = process.env[JOURNAL_ENV];
  if (!file) return;
  try { appendFileSync(file, `${JSON.stringify({ t: Date.now(), type, ...data })}\n`); } catch { /* denník nesmie zhodiť test */ }
}

// Nedopísaný posledný riadok (ukončený proces) sa preskočí.
export function readJournal(file) {
  let text = '';
  try { text = readFileSync(file, 'utf8'); } catch { return []; }
  return text.split('\n').flatMap((line) => { try { return line ? [JSON.parse(line)] : []; } catch { return []; } });
}
