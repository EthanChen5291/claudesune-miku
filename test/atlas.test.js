// D35: the Pattern Atlas — generated feature records, sections, neighborhoods,
// and the hand-curated Undertale context axis.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ATLAS, ATLAS_SECTIONS, neighborhood, sectionOf, pickFrom } from '../src/lib/atlas.js';
import { ALL_PROGRESSIONS } from '../src/lib/progressions.js';
import { PROGRESSIONS_UNDERTALE } from '../src/lib/progressions-undertale.js';
import { FIGURATIONS_UNDERTALE } from '../src/lib/figurations-undertale.js';
import { UNDERTALE_CONTEXT } from '../src/lib/undertale-context.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('D35: every progression across all pools has a record, a section, and neighbors', () => {
  for (const name of Object.keys(ALL_PROGRESSIONS)) {
    const r = ATLAS.progressions[name];
    assert.ok(r, `${name} missing from the atlas`);
    assert.ok(r.vibe && r.vibe.family && r.vibe.rootMotion, `${name} has no vibe features`);
    assert.ok(ATLAS_SECTIONS.progressions[r.section]?.members.includes(name), `${name} not in its section`);
    assert.ok(r.neighbors.blend.length > 0 && !r.neighbors.blend.includes(name), `${name} bad blend neighbors`);
  }
  assert.equal(Object.keys(ATLAS.progressions).length, Object.keys(ALL_PROGRESSIONS).length);
});

test('D35: sections are real groupings, not one giant bucket', () => {
  for (const [kind, secs] of Object.entries(ATLAS_SECTIONS)) {
    const pools = new Map();
    for (const s of Object.values(secs)) {
      pools.set(s.pool, (pools.get(s.pool) ?? 0) + 1);
      assert.ok(s.members.length >= 1 && typeof s.label === 'string' && s.label.length > 0, `${kind}: bad section`);
    }
    for (const [pool, n] of pools) {
      const total = Object.values(secs).filter((s) => s.pool === pool).reduce((a, s) => a + s.members.length, 0);
      if (total >= 24) assert.ok(n >= 3 && n <= 15, `${kind}/${pool}: ${n} sections for ${total} entries`);
    }
  }
});

test('D35: the anti-copy-paste contract — retrieval returns a family', () => {
  const hood = neighborhood('progressions', 'ut_megalovania_p1', 'vibe');
  assert.ok(Array.isArray(hood) && hood.length >= 2, 'a neighborhood is plural');
  assert.ok(!hood.includes('ut_megalovania_p1'), 'an entry is not its own neighbor');
  // seeded pick is deterministic and stays inside the family
  assert.equal(pickFrom(hood, 42), pickFrom(hood, 42));
  assert.ok(hood.includes(pickFrom(hood, 42)));
  assert.throws(() => pickFrom([], 1));
});

test('D35: vibe features read the harmony honestly (Megalovania as ground truth)', () => {
  const v = ATLAS.progressions.ut_megalovania_p1.vibe;
  assert.equal(v.family, 'minor');
  assert.equal(v.rootMotion.step, 1); // the D-C-B-Bb lament walks entirely by step
  assert.equal(v.cadence, 'loop');
});

test('D35: uncurated songs stay honestly empty (empty beats invented)', () => {
  for (const [song, c] of Object.entries(UNDERTALE_CONTEXT)) {
    if (c.role === null) {
      assert.ok(/not curated/.test(c.notes ?? ''), `${song}: null role needs the not-curated note`);
      assert.equal(c.motifs.length, 0, `${song}: uncurated song must not claim motifs`);
    }
  }
});

test('D35: sectionOf and neighborhood throw on unknown entries', () => {
  assert.throws(() => sectionOf('progressions', 'nope'));
  assert.throws(() => neighborhood('figures', 'nope'));
  const s = sectionOf('figures', Object.keys(ATLAS.figures)[0]);
  assert.ok(s.id && s.label && s.members.length >= 1);
});
