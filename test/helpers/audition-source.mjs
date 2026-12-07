// The audition generator is split across scripts/audition-songs.mjs and
// scripts/audition/*. Source-shape tests read all of it, in original order.
import { readFileSync } from 'node:fs';

const PARTS = [
  'audition/build-song.mjs',
  'audition/default-songs.mjs',
  'audition/experiment-pages.mjs',
  'audition-songs.mjs',
  'audition/page-template.mjs',
];

export function auditionSource() {
  return PARTS.map((p) => readFileSync(new URL(`../../scripts/${p}`, import.meta.url), 'utf8')).join('\n');
}
