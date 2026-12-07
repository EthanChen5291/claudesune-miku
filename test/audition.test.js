// The audition pages are the only deliverable here that Node never executes, so
// they get executed: load each page's inline script under a DOM shim, click every
// tab and a card in each, and put the emitted Strudel source through the engine's
// own evaluator. A page that renders but cannot play is the failure mode this
// catches (and has caught before).

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { runPage } from './helpers/dom.mjs';
import { rewriteSoundfontSource, shimSource, soundfont2ShimSource, SHIM_EXPORTS, SFUMATO_URLS, SOUNDFONT2_URLS, SOUNDFONT2_EXPORTS } from '../scripts/audition-runtime.js';
import { evaluateSong, hapsByLabel } from '../src/harness/evaluate.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const flush = async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); };

/** click a card, let the async handler settle, return the last code passed to evaluate() */
async function clickFirstCard(r) {
  const card = r.byId.get('grid').children[0];
  assert.ok(card, 'no cards rendered');
  card.onclick();
  await flush();
  const ev = r.calls.filter((c) => c[0] === 'evaluate').pop();
  return ev ? ev[1] : null;
}

async function playable(code) {
  assert.ok(code, 'clicking a card emitted no pattern at all');
  // a blank control interpolated into the source ("setcpm(/4)") parses as nothing
  assert.match(code, /setcpm\(\d+(\.\d+)?\/\d+\)/, `bad transport line: ${code.slice(0, 60)}`);
  const ev = await evaluateSong(code);
  const haps = hapsByLabel(ev, 0, 4).get('p');
  assert.ok(haps && !haps.error && haps.haps.length > 0, `emitted pattern produced no haps: ${haps?.error ?? 'empty'}`);
  return haps.haps.length;
}

test('audition pages: a blocked bundle host falls back to a mirror', async () => {
  const { WEB_BUNDLE_URLS } = await import('../scripts/audition-runtime.js');
  assert.ok(WEB_BUNDLE_URLS.length >= 2, 'the bundle needs at least one mirror');
  assert.ok(WEB_BUNDLE_URLS.some((u) => u.includes('unpkg.com')));
  assert.ok(WEB_BUNDLE_URLS.some((u) => u.includes('jsdelivr')));
  // all mirrors must name the same pinned version, or a fallback silently
  // swaps the engine underneath the page
  const versions = new Set(WEB_BUNDLE_URLS.map((u) => /@strudel\/web@([^/]+)/.exec(u)[1]));
  assert.equal(versions.size, 1, `mirrors disagree on version: ${[...versions].join(', ')}`);
  // the page must report every mirror it tried, not blame the reader
  const rt = readFileSync(join(ROOT, 'scripts/audition-runtime.js'), 'utf8');
  assert.match(rt, /could not be loaded from any mirror/);
});

// ---------------------------------------------------------------------------
// The General MIDI bank has to actually load.
// ---------------------------------------------------------------------------

test('soundfonts: every bare import in the soundfont module is repointed at a real URL', () => {
  // @strudel/soundfonts ships unbundled. A browser cannot resolve "@strudel/core",
  // so a plain import() throws and every gm_* voice degrades to the triangle
  // fallback — 43 instruments that all sound like one synth.
  const shims = { sfumato: 'blob:sfumato' };
  for (const spec of Object.keys(SHIM_EXPORTS)) shims[spec] = 'blob:shim-' + spec;
  const src = [
    'import { freqToMidi, noteToMidi } from "@strudel/core";',
    'import { registerSound } from "@strudel/webaudio";',
    'import { startPresetNote, loadSoundfont as x } from "sfumato";',
    "import { startPresetNote as c } from 'sfumato';",
    'export { registerSoundfonts };',
  ].join('\n');
  const out = rewriteSoundfontSource(src, shims);
  const specs = [...out.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((m) => m[1]);
  assert.equal(specs.length, 4, 'every import statement must still be there');
  for (const s of specs) {
    assert.match(s, /^(https?:|blob:|data:)/, `${s} is still a bare specifier a browser cannot resolve`);
  }
  // both quote styles, and repeated specifiers, are handled
  assert.equal(specs.filter((s) => s === 'blob:sfumato').length, 2);
});

test('soundfonts: an unknown new dependency is reported, not silently half-imported', () => {
  const shims = { sfumato: 'blob:sfumato' };
  for (const spec of Object.keys(SHIM_EXPORTS)) shims[spec] = 'blob:shim';
  assert.throws(
    () => rewriteSoundfontSource('import { a } from "@strudel/core";\nimport { b } from "some-new-dep";', shims),
    /some-new-dep/,
    'a specifier the shims do not know about must fail loudly — importing it would throw halfway through');
  // ...and a relative or absolute URL is fine, not a bare specifier
  assert.ok(rewriteSoundfontSource('import { a } from "./local.js";\nimport { b } from "https://x/y.mjs";', shims));
});

test('soundfonts: the shim re-exports exactly what the module imports, off the LIVE instance', () => {
  // registering a sound into a second copy of @strudel/webaudio writes it to a
  // registry the running scheduler never reads, so the shim must resolve to the
  // already-loaded bundle rather than to another download of the package
  for (const [spec, names] of Object.entries(SHIM_EXPORTS)) {
    const src = shimSource(names);
    assert.match(src, /globalThis\.strudel/, `${spec} shim must bind to the running instance`);
    for (const n of names) assert.ok(src.includes(`export const ${n} = s.${n};`), `${spec} shim is missing ${n}`);
  }
});

test('soundfonts: soundfont2 is reached through its UMD global, not its exports', () => {
  // soundfont2's package.json points "module" at a UMD bundle with no export
  // statements in it, so every CDN autobuild yields a module with a default and
  // nothing named — and the browser refuses sfumato with "Importing binding
  // name 'DEFAULT_GENERATOR_VALUES' is not found". Imported as ESM the UMD
  // still runs its browser-global branch, so the shim reads the global it sets.
  const src = soundfont2ShimSource('blob:umd', SOUNDFONT2_EXPORTS);
  assert.match(src, /await import\("blob:umd"\)/, 'the UMD must be run for its side effect');
  assert.match(src, /globalThis\.SoundFont2/, 'the shim must read the global the UMD assigns');
  for (const n of SOUNDFONT2_EXPORTS) {
    assert.ok(src.includes(`export const ${n} = ns.${n};`), `the shim does not re-export ${n}`);
  }
  assert.ok(SOUNDFONT2_EXPORTS.includes('DEFAULT_GENERATOR_VALUES'), 'the binding that broke must stay covered');
});

test('soundfonts: the whole dependency chain is fetched, with mirrors at every hop', () => {
  for (const urls of [SFUMATO_URLS, SOUNDFONT2_URLS]) {
    assert.ok(urls.length >= 2, 'every hop needs a mirror — one flaky host must not mean one synth');
    assert.equal(new Set(urls.map((u) => new URL(u).host)).size, urls.length, 'mirrors must be on distinct hosts');
  }
});

// ── the ear-test page ─────────────────────────────────────────────────────
// It is the only page whose whole point is that the listener can PLAY each option
// before answering, so a demo that renders but cannot sound is the exact
// failure this catches. The generator already re-evaluates every snippet at
// build time; this proves the browser path — click handler, sound
// substitution, runtime boot — reaches evaluate() with playable source.

