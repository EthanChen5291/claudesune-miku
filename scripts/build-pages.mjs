#!/usr/bin/env node
// Builds the audition pages the test suite reads, in parallel.
//   node scripts/build-pages.mjs            -> songs, reels, mixlab, serious, vocaloid, vocal, cells, vocalab
//   node scripts/build-pages.mjs reels cells -> just those
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MODES = { songs: null, reels: 'REELS', mixlab: 'MIXLAB', serious: 'SERIOUS', vocaloid: 'VOCALOID', vocal: 'VOCAL', cells: 'CELLS', vocalab: 'VOCALAB' };
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(MODES);
for (const w of wanted) if (!(w in MODES)) { console.error(`unknown page "${w}" (known: ${Object.keys(MODES).join(', ')})`); process.exit(1); }

function build(page) {
  const env = { ...process.env };
  if (MODES[page]) env[MODES[page]] = '1';
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/audition-songs.mjs'], { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => (code === 0 ? resolve(page) : reject(new Error(`${page} page failed (exit ${code})\n${err}`))));
  });
}

const queue = [...wanted];
const workers = Array.from({ length: Math.min(availableParallelism(), queue.length) }, async () => {
  while (queue.length) console.log(`built audition/${await build(queue.shift())}.html`);
});
await Promise.all(workers);
