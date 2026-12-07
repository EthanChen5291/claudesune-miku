// The foundational accompaniment canon (pack fnd_), its audition page,
// and the FIGURE_VERDICTS loop through import-verdicts.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { acquireVerdictsLock, releaseVerdictsLock } from './_verdicts-lock.mjs';
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIGURATIONS_FOUNDATION } from '../src/lib/figurations-foundation.js';
import { bindFigure } from '../src/binder/bind.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MET = new Set(['4/4', '3/4', '2/4', '2/2', '6/8', '12/8']);

test('canon shape: 30 entries, candidate discipline, aligned arrays', () => {
  const entries = Object.entries(FIGURATIONS_FOUNDATION);
  // 29 canon entries + fnd_funk_bounce (ratified by the vl_funkbounce card keep)
  assert.equal(entries.length, 30);
  for (const [name, e] of entries) {
    assert.ok(name.startsWith('fnd_'), `${name} lacks the fnd_ prefix`);
    assert.equal(e.pack, 'foundation');
    // 'card-keep': ratified by a videolab card keep, not part of the canon
    assert.ok(['canon', 'card-keep'].includes(e.provenance), `${name}: provenance ${e.provenance}`);
    assert.equal(e.character, null, `${name}: character is earned by ear, never at authoring`);
    assert.equal(e.figure.length, e.onsets.length, `${name}: figure/onsets mismatch`);
    assert.equal(e.accents.length, e.onsets.length, `${name}: accents mismatch`);
    assert.ok(MET.has(e.meter_class), `${name}: unknown meter ${e.meter_class}`);
    assert.ok(e.octave >= 1 && e.octave <= 4, `${name}: octave ${e.octave} out of accompaniment range`);
    if (e.microtiming) assert.equal(e.microtiming.length, e.onsets.length, `${name}: microtiming mismatch`);
    // an unratified canon entry either awaits the ear or has been judged
    if (e.verdict == null && e.provenance !== 'card-keep') assert.equal(e.needsEar, true, `${name}: unjudged but not needsEar`);
  }
});

test('every canon entry binds over major and minor probe contexts', () => {
  for (const ctx of [
    { harmony: ['C', 'F', 'G7', 'C'], barsPerChord: 1, key: 'C:major' },
    { harmony: ['Cm', 'Ab', 'G7', 'Cm'], barsPerChord: 1, key: 'C:minor' },
  ]) {
    for (const [name, e] of Object.entries(FIGURATIONS_FOUNDATION)) {
      const bound = bindFigure(e, ctx, e.meter_class, { rhythmName: name });
      assert.ok(bound.expr && bound.expr.length > 10, `${name} bound to nothing`);
    }
  }
});

