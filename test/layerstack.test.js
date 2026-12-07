// The layer-stack rules, pinned.
//
// The layer-stack suite applies the layering and patterning techniques taken
// from the reference synth reels.
//
// These tests pin the three things that would silently undo it: the niche gate
// (engine changes must not affect the niche genres), the `noteBlind` fix for the
// keep-transition law (without it, importing verdicts rewrote 15 judged songs),
// and the downward register allocation (support stays under the lead).

import { auditionSource } from './helpers/audition-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SRC = auditionSource();
const BIND = readFileSync(new URL('../src/binder/bind.js', import.meta.url), 'utf8');

test('THE NICHE GATE — every new rule goes through it', () => {
  // Engine changes from the layer-stack work must not affect the niche genres.
  // The reel-layers research says the same of its own evidence: all 9 reels
  // are minor, so nothing transfers to desert, jungle or a horror lane on its
  // own authority.
  assert.match(SRC, /const r28 = \(round = 28\) => ruleFresh\(round\) && !nicheLane;/,
    'the r28 gate must combine freshness AND the niche exclusion');
  assert.doesNotMatch(SRC, /ruleFresh\(28\)/,
    'an r28 rule is using a bare ruleFresh(28) and would fire on desert/jungle/horror');
  for (const rule of [
    /if \(opts\.reregister === true && r28\(\)\)/,
    /if \(opts\.holdMove === true && r28\(\)\)/,
    /if \(opts\.motorFall === true && r28\(\)\)/,
    /if \(opts\.finalBarBreak === true && r28\(\) && extraSolos\._reregister\)/,
    // noJitter is the DEFAULT for fresh songs (listening note: "some seemingly
    // really short notes and offbeats"; the final-slot shape measured 32.3% on
    // songs.html vs 2.6-7.5% in every reference). Both arms still route through
    // niche-gated round functions.
    /const noJitter = \(opts\.noJitter === true && r28\(\)\) \|\| \(opts\.noJitter !== false && r33\(\)\);/,
  ]) assert.match(SRC, rule, `an r28 rule stopped going through the niche gate: ${rule}`);
  // and the allocator itself is only seeded when the gate is open
  assert.match(SRC, /const r28Claimed = new Set\(\);\n  if \(r28\(\)\) \{/,
    'the register allocator must not claim bands on a niche lane');
});

test('`noteBlind` — the keep-transition law, and it is ONE flag', () => {
  // Measured: importing 23 vanriver listening notes moved 15 of the 23
  // songs on their own page with nothing else changed, because six gates read
  // `!CARD_NOTES?.[name]` and flip the moment a note exists. `colorFresh` is the
  // worst — it governs harmony, and 14 songs' degrees changed.
  // `keepFresh` is the ONE escape on the verdict half — a keep
  // CLICKED on a noteBlind page is that song's first judgement too, and
  // without it the click retracts every fresh rule the song was judged with
  // (vx_nostalgic_snow). It is a separate flag, declared per row, never implied
  // by noteBlind.
  assert.match(SRC, /const historyLess = \(\) => \(opts\.keepFresh === true \|\| !DERIVED_VERDICTS\?\.\[name\]\)\s*\n\s*&& \(opts\.noteBlind === true \|\| !CARD_NOTES\?\.\[name\]\);/,
    'the historyLess helper is gone or has changed shape');
  assert.match(SRC, /const priorKeep = judged\?\.verdict === 'keep' && opts\.keepFresh !== true;/,
    'keepFresh must suspend priorKeep for the rule gates (the keep-transition law on a noteBlind page)');
  // The first Vocaloid-page export clicked three keeps (vo_reflection,
  // vo_lullaby, vo_march) — four rows now, each a clicked keep
  assert.strictEqual((SRC.match(/keepFresh: true/g) ?? []).length, 4,
    'keepFresh is a per-row pin for a clicked keep on a noteBlind page — exactly four rows carry it (vx_nostalgic_snow + the three Vocaloid-page keeps)');
  // every history-less gate must route through it — a raw one would re-open the bug.
  // ONE declared exception, and it is a different question. `historyLess()`
  // asks "may a new RULE reach this song" and noteBlind suspends the notes half
  // on purpose; `neverAuditioned()` asks "has this song ever been HEARD", which
  // is what a RETRIEVAL re-roll must gate on — noteBlind cannot be allowed to
  // license re-rolling the pattern of a song that has listening notes. Measured when the
  // slot rotation first shipped through historyLess(): it moved ten of the eleven
  // judged serious rows, two of them pinned prose keeps. The exception is allowed
  // only as that ONE named declaration; an inline gate still fails.
  const rawGates = SRC.match(/!DERIVED_VERDICTS\?\.\[name\] && !CARD_NOTES\?\.\[name\]/g) ?? [];
  assert.strictEqual(rawGates.length, 1,
    'a gate is testing CARD_NOTES directly again instead of going through historyLess()');
  assert.match(SRC, /const neverAuditioned = \(\) => !DERIVED_VERDICTS\?\.\[name\] && !CARD_NOTES\?\.\[name\];/,
    'the one raw history gate must be the named neverAuditioned() declaration');
  assert.ok((SRC.match(/historyLess\(\)/g) ?? []).length >= 8,
    'historyLess() is no longer used by the gates it was written for');
  // a real VERDICT must still gate everything it gated before — noteBlind only
  // suspends the "listening notes exist" half
  assert.match(SRC, /opts\.noteBlind === true \|\| !CARD_NOTES/,
    'noteBlind must not be able to bypass DERIVED_VERDICTS');
  // and the pages whose own notes have landed must declare it
  assert.ok((SRC.match(/^      noteBlind: true,$/gm) ?? []).length >= 2,
    'the vanriver and citypop build loops must both declare noteBlind');
});

test('the register allocator searches DOWNWARD and is hard-capped', () => {
  // Support stays under the lead. A symmetric search put the hold/move layer
  // at midi 94-101 against a lead at 66 on 12 of 14 songs — the same defect
  // the frozen slot once had.
  assert.match(SRC, /const r28Band = \(want, range, ceil = null, spread = 4\) =>/,
    'r28Band lost its ceiling parameter');
  const body = SRC.slice(SRC.indexOf('const r28Band ='), SRC.indexOf('R1 · A NEW LAYER'));
  const down = body.indexOf('w - d');
  const up = body.indexOf('w + d');
  assert.ok(down > 0 && up > 0 && down < up,
    'the allocator must try lower octaves BEFORE higher ones');
  assert.match(body, /const hi = Math\.min\(range \? range\[1\] : 7, ceil \?\? 9\);/,
    'the ceiling must clamp the top of the search, not merely bias it');
  // every r28()-gated layer passes a ceiling derived from the lead
  for (const call of [
    /r28Band\(rrWant, rrRange, Math\.max\(2, leadOctave - 1\)\)/,
    /r28Band\(hmWant, hmRange, Math\.max\(2, leadOctave - 2\)\)/,
    /r28Band\(cfg\.octave \?\? \(leadOctave - 2\), mfRange, Math\.max\(2, leadOctave - 1\)\)/,
  ]) assert.match(SRC, call, `an r28 layer is claiming a band with no ceiling: ${call}`);
});

test('minNoteLast is OPT-IN — 47 judged songs depend on it', () => {
  // bindMelody is called by the lead, the octave partner, the companion and the
  // echo on every judged song. A default-on change rewrites judged material.
  assert.match(BIND, /minNoteLast = false,/,
    'minNoteLast must default to false or every judged melody moves');
  assert.match(BIND, /if \(i === lastIx && !dropLast\) return true;/,
    'the last-note exemption must still apply when the flag is off');
  // And the `>= 2` guard must FALL BACK to keeping the last note, not to
  // abandoning the filter. Measured: with minNoteLast on, the guard fired more
  // often, and each firing left the bar at FULL density — one cast layer went
  // from 3 onsets a bar to 8, which is the opposite of what the flag is for.
  assert.match(BIND, /const thin = \(dropLast\) => notes\.filter/,
    'the thinning pass must be reusable so the guard can fall back');
  assert.match(BIND, /else if \(minNoteLast\) \{\n\s*const softer = thin\(false\);/,
    'a bar that cannot lose its last note must still thin its interior');
  // and the generator threads it through the WHOLE melody family, not just the
  // lead — 81.9% of the offending notes were derived copies
  assert.ok((SRC.match(/minNoteLast: noJitter/g) ?? []).length >= 7,
    'noJitter must reach every melody-family bind, or the copies keep playing the gesture');
});

test('R1 takes its notes from the bind, so it cannot introduce a pitch', () => {
  // The claim on the card is "it carries no pitch the tune does not". That is
  // true BY CONSTRUCTION only because the skeleton is read off the same
  // bindMelody result the lead's own letter uses. Three earlier cuts derived it
  // some other way and each was wrong; this pins the mechanism, not the number.
  assert.match(SRC, /const rrSkeleton = \(res\) => \{/, 'the skeleton builder is gone');
  assert.match(SRC, /for \(const n of res\.boundMeta\?\.notes \?\? \[\]\) \{/,
    'the skeleton must be built from boundMeta, not re-derived');
  assert.match(SRC, /if \(first\.has\(n\.cycle\)\) continue;/,
    'the skeleton must take the FIRST qualifying note of each cycle');
  // and the legibility rule: a voice that HOLDS must be diatonic. Measured, the floor ran 12.9%
  // out-of-key — above the lead's own 9.5% — because it keeps whatever note
  // opens the bar, so a chromatic the tune passes through in an eighth became
  // the floor's whole bar. With the filter it is 0.0% out-of-key on all 14
  // songs, at a cost of 6 notes out of 319.
  assert.match(SRC, /if \(pc != null && !rrKeyPcs\.has\(pc\)\) continue;/,
    'the held floor may not sustain an out-of-key pitch (a line that holds must be diatonic)');
  assert.match(SRC, /const rrKeyPcs = \(\(\) => \{/, 'the key scale is no longer computed for the floor');
  assert.doesNotMatch(SRC, /rrRaw\}\)\.segment\(1\)/,
    'segment(1) samples the downbeat and goes silent on a melody that breathes there');
  // and R1's transposition is the rule's own range
  assert.match(SRC, /const rrShift = Math\.max\(-24, Math\.min\(-12, \(rrOct - leadOctave\) \* 12\)\);/,
    'R1 transposes by ±12/±24 — an unclamped shift measured -43 semitones');
});

test('the four fixes from the layer-stack listening notes, pinned', () => {
  // (1) THE TEXTURE MONOCULTURE. Listening note: "the offbeat strum synth thing
  // (the one that does like one every other beat) has been used in every song so
  // far". Measured: fnd_offbeat_chords / gm_kalimba was 14 of 14 on the
  // layer-stack page, 3 of 3 on the previous page and 13 of 22 on the judged
  // suite — 30 of 39.
  // The cause was a FIXED class whose pool has exactly one entry, so the hash
  // rotation used everywhere else in the file was a no-op.
  assert.match(SRC, /const TEX_CLASSES = \['offbeat', 'comp', 'block', 'broken_octave'\];/,
    'the texture class rotation is gone — it is back to a single fixed class');
  assert.match(SRC, /texVary \? TEX_CLASSES\[fnv\(`\$\{name\}\|texclass`\) % TEX_CLASSES\.length\] : 'offbeat'/,
    'the class must be hash-rotated, not fixed');
  assert.match(SRC, /const texPick = texVary/, 'the texture VOICE must rotate too — ti % length gave index 0 every time');
  // and the metronome test must reach the newly-reachable options: after fixing
  // any list-based rule, measure what the newly reachable options are —
  // broken_octave brought a 16-onsets-per-bar figure in
  assert.match(SRC, /THE METRONOME TEST REACHES THE TEXTURE TOO/,
    'opening the class rotation without the metronome test lets a gear-change figure in');

  // (2) "SUPPORT UNDER THE LEAD" IS RELATIVE. Measured on the layer-stack page:
  // the texture was 0.481 mean on ALL 14 songs and LOUDER than the lead on 11;
  // all four "too loud" listening notes are in that 11 and the three where it
  // sat under drew none.
  assert.match(SRC, /const texCap = \(r29\(\) && opts\.supportUnderLead === true\)/,
    'the texture gain cap is gone');
  assert.match(SRC, /Math\.min\(0\.52, Math\.round\(0\.75 \* leadGain \* 100\) \/ 100\)/,
    'the cap must be RELATIVE to the lead, not another absolute number');
  // ...and the same law over the cast, where arrange.js caps at 0.9 ABSOLUTE
  assert.match(SRC, /const castCap = \(l\) => \{/, 'the cast gain cap is gone');
  assert.match(SRC, /if \(!castCapOn \|\| !\(l\.gain > leadGain\)\) return null;/,
    'a cast layer may reach the lead but not exceed it');

  // (3) noteBlind must be on ALL THREE unjudged-page loops. Importing the
  // layer-stack listening notes moved 2 of the 14 songs before any engine
  // change — both by deleting the marcato, a layer one of those notes praises.
  assert.ok((SRC.match(/^      noteBlind: true,$/gm) ?? []).length >= 3,
    'the layerstack loop must declare noteBlind too — its notes deleted its own marcato');

  // (4) the no-jitter law must reach the ARRANGER's lead-derived layers
  const ARR = readFileSync(new URL('../src/binder/arrange.js', import.meta.url), 'utf8');
  assert.match(ARR, /\.\.\.\(ctx\.leadOpts\.minNoteLast \? \{ minNoteLast: true \} : \{\}\),/,
    'minNoteLast must reach derived layers, or the lead drops its final 16th and its copies keep it');
});
