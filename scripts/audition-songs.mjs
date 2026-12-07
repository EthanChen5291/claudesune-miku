// Entry point: builds the audition pages. See scripts/audition/ for the parts.
import * as acorn from 'acorn';
import { CHECKS, OUT, WEB_BUNDLE, fnv, songs } from './audition/build-song.mjs';
import { RUNTIME_JS } from './audition-runtime.js';
import { SERIOUS_FIGURES, SERIOUS_STACKS } from '../src/lib/serious-layers.js';
import { evaluateSong, hapsByLabel } from '../src/harness/evaluate.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mixlabPage } from './audition-mixlab-page.js';
import './audition/default-songs.mjs';
import { page } from './audition/page-template.mjs';
import { BAND_FIRST, BAND_PAGE, CC_FIRST, CC_PROMPTS, CELLS_PAGE, CHORDCAM, CL_FIRST, CS_COMPARE, ENERGY_PAGE, EN_FIRST, LAYERSTACK, LS_FIRST, LS_PROMPTS, MIXLAB_PAGE, ML_FIRST, R22, R23, REELS_PAGE, RL_FIRST, SERIOUS_PAGE, SR_FIRST, SUITE, SUITE_FIRST, VANRIVER, VK_FIRST, VL_CARDS, VL_FIRST, VOCALAB_PAGE, VOCALOID_PAGE, VOCAL_PAGE, VOCAROCK_PAGE, VO_FIRST, VR_FIRST, VR_PROMPTS, VX_FIRST } from './audition/experiment-pages.mjs';


// ---- every mix through the engine's own transpiler -------------------------
let checked = 0;
for (const [name, tid, expr, bpm, beats, totalBars] of CHECKS) {
  const code = `setcpm(${bpm}/${beats})\np: stack(${expr})`;
  let ev;
  try { ev = await evaluateSong(code); } catch (e) { if (process.env.VO_DUMP) writeFileSync(process.env.VO_DUMP, code); throw new Error(`${name}/${tid}: ${e.message}`); }
  const haps = hapsByLabel(ev, 0, Math.max(8, totalBars ?? 8)).get('p');
  if (!haps || haps.error || !haps.haps.length) {
    throw new Error(`${name}/${tid} produced no haps: ${haps?.error ?? 'empty'}`);
  }
  checked++;
}

// D81: songs with an HQ render (audition/hq/<name>.wav, scripts/render-hq.mjs)
// get an hq flag — the page offers the same HQ playback mode as videolab
for (const s of songs) s.hq = existsSync(join(OUT, 'hq', `${s.name}.wav`));
// Vocal tier (r34): a song with audition/hq/<name>.withvocal.wav (scripts/
// render-vocal.mjs — the tune sung by a DiffSinger voice, timbre-converted
// with RVC, laid over the HQ mix) gets a vocal flag; the page's "Vocal"
// toggle swaps it in when HQ mode is on. The field is only SET when the file
// exists, so songs without a vocal render keep their DATA byte-identical.
for (const s of songs) if (existsSync(join(OUT, 'hq', `${s.name}.withvocal.wav`))) s.vocal = true;
// r41/D146 — THE PLAY SIGNATURE, AND WHETHER THE RENDER STILL MATCHES IT.
// His ask was the CHANGED badge; this is the half of it I missed first time,
// and missing it cost him a whole export. The badge tracks the MIX, but HQ mode
// plays a WAV, and a wav can be older than the mix it was rendered from — which
// is exactly what happened between his two serious exports: HQ on played 12:17
// audio against a 14:32 page, so half his notes were about a build that no
// longer existed and two repeated a complaint I had already fixed.
//
// `render-vocal.mjs` writes the page's own `sig` to <name>.mixsig when it
// renders. One definition of the signature, computed here and consumed there,
// so the two can never drift.
for (const s of songs) {
  s.sig = fnv(`${s.mix}|${s.mixInstrumental ?? ''}|${(s.drums ?? []).join('|')}`).toString(36);
  if (!s.hq) continue;
  const sigPath = join(OUT, 'hq', `${s.name}.mixsig`);
  // no sidecar at all = a render from before r41: unknown, not stale. Claiming
  // staleness we cannot prove would cry wolf on every older page.
  if (!existsSync(sigPath)) continue;
  if (readFileSync(sigPath, 'utf8').trim() !== s.sig) s.hqStale = true;
}
// r36 — the LYRIC SHEET: a vocal-suite song whose exported score carries the
// writer's lines (src/lib/lyrics-ja-writer.js: kana / romaji / gloss per
// 2-bar phrase, keyed by section) shows them on its card. Read from the score
// file only, set only when it exists and only on vocal-suite songs — the
// judged pages' DATA stays byte-identical.
for (const s of songs) {
  if (!s.vocalSuite) continue;
  const p = join(OUT, 'hq', `${s.name}.vocal-score.json`);
  if (!existsSync(p)) continue;
  try {
    const sc = JSON.parse(readFileSync(p, 'utf8'));
    if (sc.lyricMode !== 'ja' || !Array.isArray(sc.lyrics) || !sc.lyrics.some((l) => l.kana)) continue;
    s.lyricSheet = sc.lyrics.map((l) => ({ t: +l.start.toFixed(1), s: l.section ?? '', k: l.kana ?? '', r: l.romaji ?? l.text, g: l.gloss ?? '', f: l.refrain ? 'r' : l.variant ? 'v' : '', v: l.vocalise ?? '' }));
    // r36 — the vocalise plan (his "it doesnt have to always be lyrics"): which
    // set, chosen how, and where it lands
    if (sc.vocalise) s.lyricVoc = `${sc.vocalise.mode}${sc.vocalise.set ? ` · ${sc.vocalise.set}` : ''} · ${sc.vocalise.hook} · ${sc.vocalise.why}`;
  } catch { /* a half-written score mid-render: no sheet this build */ }
}
const DATA = { songs: songs.map(({ solos, ...rest }) => ({ ...rest, solos })) };
const html = page(DATA);
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
acorn.parse(inline, { ecmaVersion: 'latest' });
mkdirSync(OUT, { recursive: true });
// CS_COMPARE builds extra songs into `songs`; writing songs.html from that
// array would append 16 unjudged cards to the judged baseline. The comparison
// mode writes its own JSON (above) and leaves songs.html alone.
if (SUITE) {
  // Same card UI as the judged page — he judges these the way he judges
  // everything — but rekeyed so a paste from here can never be imported as a
  // judged-suite export, and so its localStorage cannot collide with his
  // in-progress verdicts on songs.html.
  //
  // ONLY the su_* songs. `buildSong` appends to the shared `songs` array, so the
  // page built above carries all 47 judged cards as well; rendering that would
  // put judged material on an unjudged page under a different verdict key, which
  // is precisely how a stale keep gets re-litigated.
  const suiteHtml = page({ songs: songs.slice(SUITE_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:suite-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:suite-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:suite-cards')
    .replace("page: 'songs'", "page: 'r23-suite'")
    .replace('<title>vibe songs — audition</title>', '<title>r23 suite — everything wired</title>');
  writeFileSync(join(OUT, 'suite.html'), suiteHtml);
  const inl = suiteHtml.slice(suiteHtml.lastIndexOf('<script>') + 8, suiteHtml.lastIndexOf('</script>'));
  acorn.parse(inl, { ecmaVersion: 'latest' });
  console.log(`wrote audition/suite.html — ${songs.length - SUITE_FIRST} songs, full r22+r23 stack (page script parses clean, ${(inl.length / 1024).toFixed(0)} KB)`);
} else if (CHORDCAM) {
  // Same rule as the suite page: render ONLY the cc_* songs. buildSong appends
  // to the shared array, so `page()` above carries all 47 judged cards too, and
  // putting judged material on an unjudged page under a different verdict key is
  // how a stale keep gets re-litigated.
  const ccHtml = page({ songs: songs.slice(CC_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:chordcam-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:chordcam-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:chordcam-cards')
    .replace("page: 'songs'", "page: 'r26-chordcam'")
    .replace('<title>vibe songs — audition</title>', '<title>r26 — songs on the @ChordCamera progressions</title>');
  writeFileSync(join(OUT, 'chordcam.html'), ccHtml);
  const inl2 = ccHtml.slice(ccHtml.lastIndexOf('<script>') + 8, ccHtml.lastIndexOf('</script>'));
  acorn.parse(inl2, { ecmaVersion: 'latest' });
  console.log(`wrote audition/chordcam.html — ${songs.length - CC_FIRST} songs on ${new Set(CC_PROMPTS.map((r) => r.pin)).size} transcribed progressions (page script parses clean, ${(inl2.length / 1024).toFixed(0)} KB)`);
} else if (REELS_PAGE) {
  const rlHtml = page({ songs: songs.slice(RL_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:reels-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:reels-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:reels-cards')
    .replace("page: 'songs'", "page: 'r31-reels'")
    .replace('<title>vibe songs — audition</title>', '<title>r31 — the reel layer patterns, recombined</title>');
  writeFileSync(join(OUT, 'reels.html'), rlHtml);
  const inl6 = rlHtml.slice(rlHtml.lastIndexOf('<script>') + 8, rlHtml.lastIndexOf('</script>'));
  acorn.parse(inl6, { ecmaVersion: 'latest' });
  const built = songs.slice(RL_FIRST);
  const byBlock = {};
  for (const b of built) byBlock[b.block] = (byBlock[b.block] ?? 0) + 1;
  console.log(`wrote audition/reels.html — ${built.length} songs (${Object.entries(byBlock).map(([k, v]) => `${v} ${k}`).join(', ')}), page script parses clean, ${(inl6.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(28)} ${b.reelLayersCast}`);
} else if (VOCAL_PAGE) {
  const vxHtml = page({ songs: songs.slice(VX_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:vocal-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:vocal-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:vocal-cards')
    .replace(/motif-engine:songs-hq/g, 'motif-engine:vocal-hq')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:vocal-vocal')
    .replace("page: 'songs'", "page: 'r34-vocal'")
    .replace('<title>vibe songs — audition</title>', '<title>r34 — the vocal suite</title>');
  writeFileSync(join(OUT, 'vocal.html'), vxHtml);
  const inlv = vxHtml.slice(vxHtml.lastIndexOf('<script>') + 8, vxHtml.lastIndexOf('</script>'));
  acorn.parse(inlv, { ecmaVersion: 'latest' });
  const built = songs.slice(VX_FIRST);
  console.log(`wrote audition/vocal.html — ${built.length} songs (${built.filter((s) => s.vocal).length} with a vocal render), page script parses clean, ${(inlv.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(24)} ${b.bpm}bpm ${b.key}  ${b.hq ? 'HQ' : '--'} ${b.vocal ? 'VOCAL' : '--'}`);
} else if (VOCALOID_PAGE) {
  const voHtml = page({ songs: songs.slice(VO_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:vocaloid-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:vocaloid-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:vocaloid-cards')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:vocaloid-vocal')
    .replace("page: 'songs'", "page: 'r35-vocaloid'")
    .replace('<title>vibe songs — audition</title>', '<title>r35 — the Vocaloid suite (description prompts)</title>');
  writeFileSync(join(OUT, 'vocaloid.html'), voHtml);
  const inlvo = voHtml.slice(voHtml.lastIndexOf('<script>') + 8, voHtml.lastIndexOf('</script>'));
  acorn.parse(inlvo, { ecmaVersion: 'latest' });
  const built = songs.slice(VO_FIRST);
  console.log(`wrote audition/vocaloid.html — ${built.length} songs (${built.filter((s) => s.vocal).length} with a vocal render), page script parses clean, ${(inlvo.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(18)} ${String(b.bpm).padStart(3)}bpm ${b.key.padEnd(9)} ${b.hq ? 'HQ' : '--'} ${b.vocal ? 'VOCAL' : '--'}  ${b.parsed}`);
} else if (BAND_PAGE) {
  const bdHtml = page({ songs: songs.slice(BAND_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:band-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:band-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:band-cards')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:band-vocal')
    .replace("page: 'songs'", "page: 'r37-band'")
    .replace('<title>vibe songs — audition</title>', '<title>r37 — the band page (scene prompts, sung, written kits)</title>');
  writeFileSync(join(OUT, 'band.html'), bdHtml);
  const inlbd = bdHtml.slice(bdHtml.lastIndexOf('<script>') + 8, bdHtml.lastIndexOf('</script>'));
  acorn.parse(inlbd, { ecmaVersion: 'latest' });
  const built = songs.slice(BAND_FIRST);
  console.log(`wrote audition/band.html — ${built.length} scene songs, page script parses clean, ${(inlbd.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(16)} ${String(b.bpm).padStart(3)}bpm ${String(b.key).padEnd(9)} ${b.parsed}`);
} else if (SERIOUS_PAGE) {
  const srHtml = page({ songs: songs.slice(SR_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:serious-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:serious-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:serious-cards')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:serious-vocal')
    .replace("page: 'songs'", "page: 'r40-serious'")
    .replace('<title>vibe songs — audition</title>', '<title>r40 — serious songs (the layer stack, the slow theme)</title>');
  writeFileSync(join(OUT, 'serious.html'), srHtml);
  const inlsr = srHtml.slice(srHtml.lastIndexOf('<script>') + 8, srHtml.lastIndexOf('</script>'));
  acorn.parse(inlsr, { ecmaVersion: 'latest' });
  const built = songs.slice(SR_FIRST);
  console.log(`wrote audition/serious.html — ${built.length} songs, page script parses clean, ${(inlsr.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(14)} ${String(b.bpm).padStart(3)}bpm ${String(b.key).padEnd(9)} ${b.totalBars}b  ${b.parsed}`);
} else if (MIXLAB_PAGE) {
  // r43 — the combination lab's DATA is not a list of mixes, it is a list of
  // BEDS each carrying its layers as separate expressions. The page stacks the
  // ticked ones at listen time; `mix` is never played here and is not emitted,
  // which is also what keeps the file from being several megabytes.
  const ML_GROUPS = {
    cell: { what: 'the mid-register ostinato you named in r42 — “the one where it’s rising and repeating”, and every variation of it', voice: 'vsco_cello (the VSCO section, same samples the renderer uses — not the browser soundfont)' },
    bass: { what: 'the low layer — “they also do the bass too in the attack on titan”, plus the four lines that answer “can also have its own melody”', voice: 'vsco_bass (the VSCO contrabass, same samples the renderer uses)' },
    riff: { what: 'the upper-mid driving figure: gallops, motors, runs', voice: 'gm_electric_guitar_muted (the staccato you liked)' },
    stabs: { what: 'chords that ANSWER rather than accompany — short, on the beat, brass', voice: 'gm_french_horn' },
    vln: { what: 'YOUR "along with cello there should also be a repeat on violin like an octave up or something because its all strings" — every cell again, an octave up, on the violin section, under the cello in level. Tick a cell and its violin twin together to hear the cell as a SECTION rather than one instrument.', voice: 'vsco_violin (the VSCO section, same samples the renderer uses)' },
    pad: { what: 'sustained chords under everything, the voicing rotating each bar', voice: 'gm_string_ensemble_1' },
    acc: { what: 'THE VOICE TEST, and the exception to the one-voice rule: the SAME four-note chorale on four different instruments. Your note, six times over — “the pitched percussion in the harmony should be replaced with another instrument”. Tick them one at a time.', voice: null },
    theme: { what: 'the tune itself and its two doubles — an octave below and a third below (63–100% of reference theme strikes carry one)', voice: null },
    kit: { what: 'the drums', voice: null },
  };
  const ML_LABEL = {
    cell_orig: 'the one you have (R R b3 5)', cell_fall: 'falling', cell_return: '3 notes, root again',
    cell_arch: 'arch', cell_step: 'steps (as judged)', cell_step_ct: 'steps between chord tones',
    cell_open5: 'fifths and the octave', cell_octleap: 'octave leap (as judged)', cell_octleap_b: 'octave leap, 2nd note fixed',
    cell_pairs: 'each note twice', cell_neighbor: 'the other AoT cell (lower voice only)',
    cell_neighbor_full: 'the other AoT cell, BOTH voices', cell_shuffle: 'triplet run (12 per bar)',
    cell_pedal4: 'inner pedal on the 4th',
    bass_push: 'the push (AoT x16)', bass_hold: 'one hit a bar', bass_oct8: 'octaves on 8ths',
    bass_wander: 'two hits, the second moves', bass_push5: 'push with a fifth', bass_332: '3+3+2',
    bass_pump5: 'fifth pump', bass_pump_rise: 'fifth pump, 3rd repeat rises', bass_octalt: 'low high low high',
    bass_walkdown: 'walking down (Zoltraak)', bass_lament: 'lament: R b7 b6 5', bass_offbeat: 'weight off the beat',
    bass_walk4: 'WALKING: 4 beats, 4 degrees', bass_line: 'a bass with its own line', bass_synco: 'syncopated, no downbeat',
    bass_synco_dn: 'syncopated, downbeat struck',
    riff_gallop: 'pairs, arching', riff_fall: 'pairs, falling', riff_motor16: '16th motor (as judged)',
    riff_motor_tri: '16th motor, TRIPLET grid (fixed)', riff_tri_dyad: 'triplet riff, dyads',
    riff_rundown: 'falling run, octave-doubled', riff_three_two: 'three and three, then rest', riff_power: 'power chords on 1 3 4',
    stabs_332: '3+3+2 stabs', stabs_four: 'four-note stabs, off the beat', stabs_answer: 'block chords answering the tune',
    pad: 'chorale, voicing rotating',
    // the violin twins take their cell's label so the pair reads as a pair
    ...Object.fromEntries(['orig', 'fall', 'return', 'arch', 'step', 'step_ct', 'open5', 'octleap', 'octleap_b', 'pairs', 'neighbor', 'neighbor_full', 'shuffle']
      .map((k) => [`vln_${k}`, `+8ve violin: ${({ orig: 'the one you have', fall: 'falling', return: '3 notes, root again', arch: 'arch', step: 'steps (as judged)', step_ct: 'steps between chord tones', open5: 'fifths and the octave', octleap: 'octave leap (as judged)', octleap_b: 'octave leap, 2nd note fixed', pairs: 'each note twice', neighbor: 'the other AoT cell', neighbor_full: 'the other AoT cell, BOTH voices', shuffle: 'triplet run' })[k]}`])),
    acc_piano: 'piano', acc_guitar: 'clean guitar', acc_strings: 'harp', acc_epiano: 'electric piano (the one you keep rejecting)',
    theme8: 'the tune an octave below', theme3: 'the tune a third below (see the caveat)',
  };
  const groupOf = (id) => (id.startsWith('cell_') ? 'cell' : id.startsWith('vln_') ? 'vln' : id.startsWith('bass_') ? 'bass'
    : id.startsWith('riff_') ? 'riff' : id.startsWith('stabs_') ? 'stabs' : id.startsWith('acc_') ? 'acc'
      : id === 'pad' ? 'pad' : 'theme');
  // the suggested starting stack: one of each job, which is the shape every
  // reference file actually plays (a tune, a double, a cell, a bass, chords).
  const ML_PRESET = ['lead', 'theme8', 'cell_orig', 'bass_push', 'pad', 'acc_piano', 'drums'];
  const entries = SERIOUS_STACKS.sr_stack_mixlab.entries;
  const beds = songs.slice(ML_FIRST).map((S) => {
    const layers = [];
    const push = (id, group, label, what, stat, expr) => { if (expr) layers.push({ id, group, label, what, stat, expr }); };
    push('lead', 'theme', `the tune (${S.leadSound ?? 'lead'})`, 'the theme itself, written in THEME mode: 2.5 notes a bar, 40% dotted values, phrases starting on a beat', '', S.solos._lead_mix ?? S.solos._lead);
    for (const e of entries) {
      const expr = S.solos[`_sr_${e.id}`];
      if (!expr) { console.log(`  ${S.name}: layer ${e.id} NOT CAST`); continue; }
      const F = e.kind === 'figure' ? SERIOUS_FIGURES[e.fig] : null;
      // r44 VERIFY CATCH: the chip printed the FIGURE ROW's octave while the
      // binder seats the layer at the ENTRY's (`e.octave`), so 117 cards read
      // "octave 2" for a layer realized an octave higher — measured at a +12.0
      // median on 9 of 9 beds, and on exactly the +8ve violin group that exists
      // to answer his "along with cello there should also be a repeat on violin
      // like an octave up". The chip said the double was in the cell's octave.
      const stat = F
        ? `${Math.round((F.onsets.length / F.bars) * 10) / 10} onsets/bar · ${F.bars}-bar figure · octave ${e.octave ?? F.octave} · ${F.invented ? 'HIS ASK' : 'MEASURED'}`
        : 'the theme itself, shifted';
      push(e.id, groupOf(e.id), ML_LABEL[e.id] ?? e.id, F ? F.source : 'the tune doubled — the same line at a fixed interval, never a new rhythm', stat, expr);
    }
    // r43 VERIFY CATCH, and this lab found it on its first build: the THIRD
    // BELOW is sometimes a SIXTH ABOVE. Measured across the nine beds, 0-22% of
    // its shared onsets sit above the lead, and every one of them is exactly
    // (the correct third below) + 12 — the writer's degree shift wraps inside
    // the octave instead of descending out of it. It is NOT a range clamp: the
    // numbers are bit-identical with gm_bassoon (range [2,4]) in place of
    // gm_viola ([3,5]). serious.html shows 0% only because theme3 enters late
    // there and never covers the bars where the tune dips. Left in with the
    // caveat on the chip rather than silently dropped — it is one of his
    // measured support devices, and a layer he judges badly for a reason that
    // is not the pattern is worse than one he judges knowing.
    const t3 = layers.find((l) => l.id === 'theme3');
    if (t3) t3.what += ' — CAVEAT: a known engine bug puts this a sixth ABOVE the tune on a few notes per song (the degree shift wraps); judge the DEVICE, not those notes';
    push('acc_engine', 'acc', 'the engine’s own harmony hand', 'not the chorale — this is the accompaniment the generator writes for every song, here on the piano rather than the electric piano', '', S.solos._acc_mix ?? S.solos._acc);
    push('drums', 'kit', 'the kit', 'the cinematic kit: frame drum, war drum, military snare, timpani', '', S.solos._drums);
    const ids = new Set(layers.map((l) => l.id));
    return { name: S.name, description: S.description, bedWhat: S.bedWhat, bpm: S.bpm, beats: S.beats,
      key: S.key, symbols: S.symbols, degrees: S.degrees, numerals: S.numerals,
      numeralsLine: S.numeralsLine, loopName: S.loopName,
      loopSource: S.loopSource, totalBars: S.totalBars,
      preset: ML_PRESET.filter((x) => ids.has(x)), layers };
  });
  const mlHtml = mixlabPage({ beds, groups: ML_GROUPS }, RUNTIME_JS, WEB_BUNDLE);
  writeFileSync(join(OUT, 'mixlab.html'), mlHtml);
  const inlml = mlHtml.slice(mlHtml.lastIndexOf('<script>') + 8, mlHtml.lastIndexOf('</script>'));
  acorn.parse(inlml, { ecmaVersion: 'latest' });
  const nL = beds.map((b) => b.layers.length);
  console.log(`wrote audition/mixlab.html — ${beds.length} beds x ${Math.min(...nL)}-${Math.max(...nL)} layers, page script parses clean, ${(mlHtml.length / 1024).toFixed(0)} KB`);
  for (const b of beds) console.log(`   ${b.name.padEnd(14)} ${String(b.bpm).padStart(3)}bpm ${String(b.key).padEnd(9)} ${b.layers.length} layers  ${b.numeralsLine}`);
} else if (CELLS_PAGE) {
  const clHtml = page({ songs: songs.slice(CL_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:cells-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:cells-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:cells-cards')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:cells-vocal')
    .replace("page: 'songs'", "page: 'r42-cells'")
    .replace('<title>vibe songs — audition</title>', '<title>r42 — the pattern lab (the cell, the bass, one variable a card)</title>')
    // the page's own header, so what he is listening FOR is on screen: one bed,
    // one figure per card, and the tested layer alone for the first eight bars
    .replace('<h1>vibe songs — 10 environmental + emotional prompts</h1>',
      '<h1>r42 — the pattern lab: 23 cards, one variable each</h1>')
    .replace(/each song: varied click-kept harmony[\s\S]*?b-52's note/,
      'ONE bed on every card — same key, tempo, harmony, kit and tune — with exactly ONE figure swapped. '
      + 'The layer under test plays ALONE for the first 8 bars (the way attack on titan introduces its own cell), '
      + 'then the build enters on top of it one layer per section: bass, chords, the theme an octave below. '
      + '9 CELL cards (the rising 16th cello cell you liked, and variations of it) · 10 BASS cards · 4 RIFF cards. '
      + 'Each card says whether its figure was MEASURED off one of your reference files (with the bars and the repeat count) or is one of the variations you asked for. '
      + 'COMPARE WITHIN A GROUP: the tested layer has to enter alone, so the cell, bass and riff groups each have their own bed — inside a group every other layer is identical, across groups it is not. '
      + 'The riff cards also sit an octave above the cell cards, so they carry less low end by nature.');
  writeFileSync(join(OUT, 'cells.html'), clHtml);
  const inlcl = clHtml.slice(clHtml.lastIndexOf('<script>') + 8, clHtml.lastIndexOf('</script>'));
  acorn.parse(inlcl, { ecmaVersion: 'latest' });
  const built = songs.slice(CL_FIRST);
  const groups = built.reduce((m, s) => ({ ...m, [s.labGroup]: (m[s.labGroup] ?? 0) + 1 }), {});
  console.log(`wrote audition/cells.html — ${built.length} cards (${Object.entries(groups).map(([k, v]) => `${v} ${k}`).join(', ')}), page script parses clean, ${(inlcl.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(18)} ${String(b.bpm).padStart(3)}bpm ${String(b.key).padEnd(9)} ${b.totalBars}b  ${b.labFig}`);
} else if (VOCAROCK_PAGE) {
  const vrHtml = page({ songs: songs.slice(VK_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:vocarock-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:vocarock-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:vocarock-cards')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:vocarock-vocal')
    .replace("page: 'songs'", "page: 'r38-vocarock'")
    .replace('<title>vibe songs — audition</title>', '<title>r38 — the Vocaloid form (verse/chorus loops, line/block figures, a bass, an intro riff)</title>');
  writeFileSync(join(OUT, 'vocarock.html'), vrHtml);
  const inlvr = vrHtml.slice(vrHtml.lastIndexOf('<script>') + 8, vrHtml.lastIndexOf('</script>'));
  acorn.parse(inlvr, { ecmaVersion: 'latest' });
  const built = songs.slice(VK_FIRST);
  console.log(`wrote audition/vocarock.html — ${built.length} songs, page script parses clean, ${(inlvr.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(14)} ${String(b.bpm).padStart(3)}bpm ${String(b.key).padEnd(9)} bars ${b.totalBars}  ${b.why.slice(b.why.indexOf('·'))}`);
} else if (VOCALAB_PAGE) {
  const vlHtml = page({ songs: songs.slice(VL_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:vocalab-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:vocalab-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:vocalab-cards')
    .replace(/motif-engine:songs-vocal/g, 'motif-engine:vocalab-vocal')
    .replace("page: 'songs'", "page: 'r35-vocalab'")
    .replace('<title>vibe songs — audition</title>', '<title>r35 — the vocal lab (one variable per card, sung)</title>');
  writeFileSync(join(OUT, 'vocalab.html'), vlHtml);
  const inlvl = vlHtml.slice(vlHtml.lastIndexOf('<script>') + 8, vlHtml.lastIndexOf('</script>'));
  acorn.parse(inlvl, { ecmaVersion: 'latest' });
  const built = songs.slice(VL_FIRST);
  console.log(`wrote audition/vocalab.html — ${built.length} variants on ${VL_CARDS.length} cards (${built.filter((s) => s.vocal).length} with a vocal render), page script parses clean, ${(inlvl.length / 1024).toFixed(0)} KB`);
  for (const b of built) console.log(`   ${b.name.padEnd(22)} ${String(b.bpm).padStart(3)}bpm ${b.key.padEnd(9)} ${b.hq ? 'HQ' : '--'} ${b.vocal ? 'VOCAL' : '--'}`);
} else if (ENERGY_PAGE) {
  const enHtml = page({ songs: songs.slice(EN_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:energy-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:energy-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:energy-cards')
    .replace("page: 'songs'", "page: 'r30-energy'")
    .replace('<title>vibe songs — audition</title>', '<title>r30 — his labels, served at a higher energy</title>');
  writeFileSync(join(OUT, 'energy.html'), enHtml);
  const inl5 = enHtml.slice(enHtml.lastIndexOf('<script>') + 8, enHtml.lastIndexOf('</script>'));
  acorn.parse(inl5, { ecmaVersion: 'latest' });
  const built = songs.slice(EN_FIRST);
  console.log(`wrote audition/energy.html — ${built.length} songs (${built.length / 2} cores x base/energised), page script parses clean, ${(inl5.length / 1024).toFixed(0)} KB`);
  for (const b of built.filter((x) => x.name.endsWith('_energised'))) console.log(`   ${b.name}: ${b.devices}`);
} else if (LAYERSTACK) {
  // Same rule as the chordcam and vanriver pages: render ONLY the ls_* songs.
  // buildSong appends to the shared array, so `page()` carries every judged card
  // too, and putting judged material on an unjudged page under a different
  // verdict key is how a stale keep gets re-litigated.
  const lsHtml = page({ songs: songs.slice(LS_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:layerstack-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:layerstack-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:layerstack-cards')
    .replace("page: 'songs'", "page: 'r28-layerstack'")
    .replace('<title>vibe songs — audition</title>', '<title>r28 — the layer stack, all seven reel rules</title>');
  writeFileSync(join(OUT, 'layerstack.html'), lsHtml);
  const inl4 = lsHtml.slice(lsHtml.lastIndexOf('<script>') + 8, lsHtml.lastIndexOf('</script>'));
  acorn.parse(inl4, { ecmaVersion: 'latest' });
  const lsBuilt = songs.slice(LS_FIRST);
  const missing = lsBuilt.filter((x) => x.rulesMissing !== '(none)');
  console.log(`wrote audition/layerstack.html — ${lsBuilt.length} songs on ${new Set(LS_PROMPTS.map((r) => r.pin)).size} reel progressions (page script parses clean, ${(inl4.length / 1024).toFixed(0)} KB)`);
  if (missing.length) {
    console.log(`  RULES NOT FIRING on ${missing.length} song(s):`);
    for (const m of missing) console.log(`    ${m.name}: ${m.rulesMissing}`);
  } else {
    console.log('  all eight tracked rules fired on all songs');
  }
} else if (VANRIVER) {
  // Same rule as the chordcam page: render ONLY the vr_* songs. buildSong
  // appends to the shared array, so `page()` carries every judged card too, and
  // putting judged material on an unjudged page under a different verdict key is
  // how a stale keep gets re-litigated.
  const vrHtml = page({ songs: songs.slice(VR_FIRST).map(({ solos, ...rest }) => ({ ...rest, solos })) })
    .replace(/motif-engine:song-verdicts/g, 'motif-engine:vanriver-verdicts')
    .replace(/motif-engine:song-notes/g, 'motif-engine:vanriver-notes')
    .replace(/motif-engine:song-cards/g, 'motif-engine:vanriver-cards')
    .replace("page: 'songs'", "page: 'r27-vanriver'")
    .replace('<title>vibe songs — audition</title>', '<title>r27 — songs on the @vanrivermusic progressions</title>');
  writeFileSync(join(OUT, 'vanriver.html'), vrHtml);
  const inl3 = vrHtml.slice(vrHtml.lastIndexOf('<script>') + 8, vrHtml.lastIndexOf('</script>'));
  acorn.parse(inl3, { ecmaVersion: 'latest' });
  const built = songs.slice(VR_FIRST);
  const barsRange = built.length ? `${Math.min(...built.map((x) => x.totalBars))}-${Math.max(...built.map((x) => x.totalBars))}` : '-';
  console.log(`wrote audition/vanriver.html — ${built.length} songs on ${new Set(VR_PROMPTS.map((r) => r.pin)).size} transcribed progressions, ${barsRange} bars (page script parses clean, ${(inl3.length / 1024).toFixed(0)} KB)`);
} else if (!CS_COMPARE && !R22 && !R23) {
  writeFileSync(join(OUT, 'songs.html'), html);
  console.log(`wrote audition/songs.html — ${songs.length} vibe-prompted songs (10 + the buildup/drop song)`);
} else {
  console.log(`${CS_COMPARE ? 'CS_COMPARE' : R23 ? 'R23' : 'R22_LAYERS'}=1 — audition/songs.html NOT written (judged baseline untouched)`);
}
for (const s of songs) {
  console.log(`  ${s.name}: ${s.key} @${s.bpm} ${s.meter} · ${s.scheme || 'no letters'} over ${s.totalBars} bars · acc ${s.accompaniment} (${s.articulation})${s.travel.length ? ` → ${s.travel.length} travel` : ''} · ${s.ensemble.count}/${s.ensemble.fullCast} voices [${s.cast.join(', ') || 'piano only'}]${s.drums.length ? ` · drums: ${s.drums.join(' + ')}` : ''}${s.treat ? ` · treat ${s.treat.op}` : ''}${s.drop ? ' · BUILDUP+DROP' : ''}`);
}
console.log(`  ${checked}/${CHECKS.length} exprs evaluated green through the engine's own transpiler`);
console.log(`  inline page script parses clean (${(inline.length / 1024).toFixed(0)} KB)`);

