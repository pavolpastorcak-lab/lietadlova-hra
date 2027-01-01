// Hlasy pre testy a nástroje v Node: data/voice/*.json spojené tak ako v hre.
import { readFileSync } from 'node:fs';
import { merge } from '../src/systems/voiceData.js';

export const readVoice = () => merge((k) => JSON.parse(readFileSync(new URL(`../data/${k}.json`, import.meta.url), 'utf8')));
