import { RUNTIME_JS } from '../audition-runtime.js';
import { WEB_BUNDLE, fnv } from './build-song.mjs';

export function page(DATA) {
  // r41 — HIS ASK: "can you add a label if you change a song? like a 'changed'
  // if i havent played it after the change". Every song carries a signature of
  // what he would HEAR — the mix, the instrumental twin and the drum rows —
  // and the page remembers the signature that was playing the last time he hit
  // play. Card text, card notes, the `why` trace and the BUILD stamp are all
  // deliberately excluded: a reworded explanation is not a changed song, and a
  // badge that cried wolf on every rebuild would be worse than no badge.
  DATA = { ...DATA, songs: DATA.songs.map((s) => ({
    ...s,
    sig: s.sig ?? fnv(`${s.mix}|${s.mixInstrumental ?? ''}|${(s.drums ?? []).join('|')}`).toString(36),
  })) };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>vibe songs — audition</title>
<style>
  :root { color-scheme: dark; --bg:#14141a; --panel:#1b1b24; --line:#2b2b36; --fg:#e8e8ee; --dim:#9a9ab0; --accent:#4c6ef5; --keep:#37b24d; --kill:#e03131; }
  * { box-sizing: border-box; }
  body { font: 13.5px/1.5 -apple-system, system-ui, sans-serif; margin:0; background:var(--bg); color:var(--fg); }
  header { position:sticky; top:0; z-index:5; background:var(--bg); border-bottom:1px solid var(--line); padding:10px 18px 8px; }
  .row { display:flex; flex-wrap:wrap; gap:10px 18px; align-items:center; }
  h1 { font-size:15px; margin:0 8px 0 0; }
  .dim { color:var(--dim); font-size:12.5px; }
  a.dl { color:#9fdcb0; font-size:12px; text-decoration:none; border:1px solid #2a4a38; padding:0 6px; border-radius:3px; }
  a.dl:hover { background:#1d3a2a; }
  button { font:inherit; border-radius:6px; border:1px solid #3a3a4a; background:#1e1e28; color:#cfcfe0; cursor:pointer; padding:4px 10px; }
  button:hover { border-color:#5a5a6e; }
  button.on { background:var(--accent); border-color:var(--accent); color:#fff; }
  .now { font-variant-numeric:tabular-nums; color:var(--accent); font-weight:600; }
  main { padding:14px 18px 90px; max-width:1100px; margin:0 auto; }
  .card { background:var(--panel); border:1px solid var(--line); border-radius:9px; padding:12px 14px; margin-bottom:12px; }
  .card.playing { border-color:var(--accent); background:#1e2438; }
  .card.keep { border-left:3px solid var(--keep); }
  .card.kill { border-left:3px solid var(--kill); opacity:.7; }
  .vibe { font-size:16px; font-weight:700; }
  .meta { font-size:12px; color:var(--dim); margin:3px 0; }
  .lyrl { font-size:12px; margin:2px 0 2px 8px; } .lyrv b { color:#e0c07a; } .lyrl b { font-weight:500; font-size:13px; } .lyrr { color:#9fb4dc; }
  .sym { font-family: ui-monospace, Menlo, monospace; font-size:12.5px; margin:4px 0; }
  select { background:#1e1e28; color:var(--fg); border:1px solid #3a3a4a; border-radius:6px; padding:3px 7px; font:inherit; }
  .acts { display:flex; gap:6px; margin-top:8px; align-items:center; }
  .acts button.k.on { background:var(--keep); border-color:var(--keep); color:#fff; }
  .acts button.x.on { background:var(--kill); border-color:var(--kill); color:#fff; }
  .notebox { width:100%; margin-top:7px; padding:4px 7px; font-size:12px;
    background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.12); border-radius:4px; color:inherit; }
  .notebox::placeholder { opacity:.4; }
  details { margin-top:5px; font-size:12px; color:var(--dim); }
  footer { position:fixed; bottom:0; left:0; right:0; background:var(--panel); border-top:1px solid var(--line); padding:7px 18px; display:flex; gap:16px; align-items:center; font-size:12.5px; }
</style>
</head>
<body>
<header>
  <div class="row">
    <h1>vibe songs — 10 environmental + emotional prompts</h1>
    <span class="now" id="now">— click ▶ on a card —</span>
    <button id="hqmode" title="play pre-rendered HQ wavs (audition/hq/) where available">HQ: off</button>
    <button id="vocalmode" title="with HQ on: play the render with the sung vocal (audition/hq/<song>.withvocal.wav) where one exists">Vocal: off</button>
    <button id="instmode" title="r40: play the INSTRUMENTAL TWIN \u2014 the same mix with the melody instrument never ducked to its 0.45 guide. A sung song ducks its lead because the VOICE carries the tune, so in the browser (no vocal render) the tune is a hole. This plays the twin instead.">Instrumental: off</button>
    <button id="stop">■ stop</button>
    <span class="dim" id="rtstatus">first play loads the instruments</span>
  </div>
  <div class="row" style="margin-top:6px">
    <span class="dim">each song: varied click-kept harmony · letter-form melody · foundation accompaniment that TRAVELS between letters · environment-cast instruments on the ensemble dial · treat at the last reprise · articulation per vibe (staccato/legato/damper) · drums = YOUR vouched patterns where the note fits · #11 is the buildup→drop song from your b-52's note</span>
  </div>
</header>
<main id="cards"></main>
<footer>
  <span id="tally"></span>
  <span style="flex:1"></span>
  <button id="export">copy verdicts JSON</button>
</footer>
<script src="${WEB_BUNDLE}"></script>
<script src="sample-pack.js"></script>
<script>
${RUNTIME_JS}
const DATA = ${JSON.stringify(DATA)};
const LS = 'motif-engine:song-verdicts';
const LSN = 'motif-engine:song-notes';
let verdicts = {};
try { verdicts = JSON.parse(localStorage.getItem(LS) || '{}'); } catch {}
let notes = {};
try { notes = JSON.parse(localStorage.getItem(LSN) || '{}'); } catch {}
// D73 (the videolab export broke on a removed card's stale verdict): keys
// that name no current card are pruned on load — they were imported the
// round they were made, and dereferencing them breaks export.
const known = {};
DATA.songs.forEach(function (s) { known[s.name] = true; });
Object.keys(verdicts).forEach(function (n) { if (!known[n]) delete verdicts[n]; });
Object.keys(notes).forEach(function (n) { if (!known[n]) delete notes[n]; });
// r41 — the CHANGED badge. The key is derived from LS, which every page
// already rewrites to its own namespace, so this needs no per-page wiring and
// cannot leak one page's listening history into another.
const LSPLAY = LS.replace('-verdicts', '-played');
let played = {};
try { played = JSON.parse(localStorage.getItem(LSPLAY) || '{}'); } catch {}
Object.keys(played).forEach(function (n) { if (!known[n]) delete played[n]; });
function markPlayed(s) {
  if (played[s.name] === s.sig) return;
  played[s.name] = s.sig;
  try { localStorage.setItem(LSPLAY, JSON.stringify(played)); } catch {}
  render();
}
let playing = null;
const $ = (id) => document.getElementById(id);
const save = () => { localStorage.setItem(LS, JSON.stringify(verdicts)); localStorage.setItem(LSN, JSON.stringify(notes)); };
const solo = {};

// D81: HQ mode — play the pre-rendered wav where one exists (mix only;
// solos use the browser synth unless a per-solo wav exists)
const LSHQ = 'motif-engine:songs-hq';
let hqMode = false;
try { hqMode = localStorage.getItem(LSHQ) === '1'; } catch {}
const HQ_AUDIO = new Audio();
HQ_AUDIO.loop = true;
function hqButton() { $('hqmode').textContent = 'HQ: ' + (hqMode ? 'ON' : 'off'); $('hqmode').style.fontWeight = hqMode ? 'bold' : ''; }
const LSVOC = 'motif-engine:songs-vocal';
const LSINST = 'audition:instrumental';
let vocalMode = false;
try { vocalMode = localStorage.getItem(LSVOC) === '1'; } catch {}
function vocalButton() { $('vocalmode').textContent = 'Vocal: ' + (vocalMode ? 'ON' : 'off'); $('vocalmode').style.fontWeight = vocalMode ? 'bold' : ''; }
// r40 — THE INSTRUMENTAL TWIN, reachable. mixInstrumental (r37) has been on
// every sung song's DATA since D142 and nothing in the browser could play it:
// a sung song ducks its melody instrument to a 0.45 guide because the VOICE
// carries the tune, so with no vocal render (a fresh page) the browser mix has
// a HOLE where the melody goes. That is what eleven of his twelve band cards
// were written against. This toggle plays the twin — the same mix with the
// duck never applied.
let instMode = false;
try { instMode = localStorage.getItem(LSINST) === '1'; } catch {}
function instButton() {
  const b = $('instmode');
  if (!b) return;
  b.textContent = 'Instrumental: ' + (instMode ? 'ON' : 'off');
  b.style.fontWeight = instMode ? 'bold' : '';
}

function codeFor(s) {
  const which = solo[s.name] || 'mix';
  const expr = which === 'mix' ? ((instMode && s.mixInstrumental) || s.mix) : s.solos[which];
  if (!expr) return null;
  return 'setcpm(' + s.bpm + '/' + s.beats + ')\\np: stack(' + expr + ')';
}
async function play(s) {
  const which = solo[s.name] || 'mix';
  // r41: hearing the MIX is what clears the CHANGED badge. Auditioning one
  // solo is not hearing the song, so a solo leaves the badge standing.
  if (which === 'mix') markPlayed(s);
  if (hqMode && s.hq && which === 'mix') {
    rtStop();
    const withVocal = !!(vocalMode && s.vocal);
    HQ_AUDIO.src = 'hq/' + s.name + (withVocal ? '.withvocal.wav' : '.wav');
    HQ_AUDIO.currentTime = 0;
    try { await HQ_AUDIO.play(); } catch (e) { $('now').textContent = 'HQ playback failed: ' + e.message; return; }
    playing = s.name;
    $('now').textContent = '\\u25b6 ' + s.name + ' (HQ wav' + (withVocal ? ' + vocal' : (vocalMode ? ' \\u00b7 no vocal render' : '')) + (s.hqStale ? ' \\u00b7 STALE RENDER, older than this mix' : '') + ')';
    render();
    return;
  }
  HQ_AUDIO.pause();
  const code = codeFor(s);
  if (!code) return;
  $('now').textContent = RT.ready ? '…' : 'starting audio…';
  const ok = await rtPlay(code);
  if (!ok) { playing = null; render(); return; }
  playing = s.name;
  $('now').textContent = '\\u25b6 ' + s.name + ' (' + which + (hqMode && !s.hq ? ' \\u00b7 no HQ render' : '') + (vocalMode && which !== 'mix' ? ' \\u00b7 solos have no vocal' : '') + ')';
  render();
}
function stop() { rtStop(); HQ_AUDIO.pause(); HQ_AUDIO.currentTime = 0; playing = null; $('now').textContent = '\\u2014 stopped \\u2014'; render(); }
// r24 — HIS BUG REPORT: "when i put notes in and click play button on another
// song, some text gets capped and after the cap it just disappears".
// div.textContent -> innerHTML escapes &, < and > but NOT the double quote, and
// every note is written back into a value="..." attribute on re-render. His own
// writing style is full of quotes — "somber aftermath", "forceful", "relaxed",
// "tip toe-y" — so the attribute closed at his first quote and the rest of the
// note was parsed as markup and dropped. It bit 7 of the 8 audition pages
// (audition-triage.mjs was the one that escaped quotes correctly).
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(t) { return t == null ? '' : String(t).replace(/[&<>"']/g, function (c) { return ESC_MAP[c]; }); }

function render() {
  $('cards').innerHTML = DATA.songs.map(function (s) {
    const v = verdicts[s.name];
    const opts = ['mix'].concat(Object.keys(s.solos)).map(function (k) {
      return '<option' + ((solo[s.name] || 'mix') === k ? ' selected' : '') + '>' + k + '</option>';
    }).join('');
    return '<div class="card' + (playing === s.name ? ' playing' : '') + (v ? ' ' + v : '') + '">' +
      // r37 — THE CARD SHOWED THE PARSED LABEL, NOT THE PROMPT. On the band
      // page every row is a SCENE ("four kids in a garage playing their first
      // real song"), which describePrompt compiles down to an emotion x
      // environment pair for the engine — and the card printed only the pair.
      // So he judged that song against the words "happy shop" and wrote "this
      // sounds like a tense mission rather than a happy shop"; three of his
      // twelve cards are that mismatch. The scene is what he wrote, so the
      // scene is what the card leads with; the compiled pair stays beside it,
      // dimmed, because it is what the engine actually built from and he
      // should be able to see when the parse is the thing that went wrong.
      '<div class="row">' +
      (s.description
        ? '<span class="vibe" title="the prompt as written">' + esc(s.description) + '</span>'
          + '<span class="dim" title="what the engine compiled it to">' + esc((s.prompt.emotion ? s.prompt.emotion + ' \u00d7 ' : '') + s.prompt.environment) + '</span>'
        : '<span class="vibe">' + esc((s.prompt.emotion ? s.prompt.emotion + ' ' : '') + s.prompt.environment) + '</span>') +
      '<span class="dim">' + esc(s.name) + '</span>' +
      // r41 (his ask): NEW = never played on this page; CHANGED = what you
      // last played is not what this card now plays. Cleared by playing the mix.
      (played[s.name] == null
        ? '<span class="dim" style="background:#2a2a3e;color:#a9b0dc;padding:0 6px;border-radius:3px" title="you have not played this song on this page yet">NEW</span>'
        : played[s.name] !== s.sig
          ? '<span class="dim" style="background:#4a2f10;color:#f0c078;padding:0 6px;border-radius:3px;font-weight:600" title="the mix changed since you last played it — play it to clear this">CHANGED</span>'
          : '') +
      (s.hq ? (s.hqStale
        ? '<span class="dim" style="background:#4a1d1d;color:#f0a0a0;padding:0 6px;border-radius:3px;font-weight:600" title="the HQ wav was rendered from an OLDER mix than this card plays. HQ mode will play the stale audio — use HQ off, or ask for a re-render.">HQ STALE</span>'
        : '<span class="dim" style="background:#1d3a2a;color:#9fdcb0;padding:0 6px;border-radius:3px" title="has an HQ render, and it matches the current mix">HQ</span>') : '') +
      (s.vocal ? '<span class="dim" style="background:#3a1d3a;color:#dc9fdc;padding:0 6px;border-radius:3px" title="has a sung vocal render (HQ on + Vocal on)">VOCAL</span>' : '') +
      // download links for the rendered wavs (his ask): the HQ mix and, where one
      // exists, the HQ mix with the sung vocal — the same files HQ/Vocal play
      (s.hq ? '<a class="dl" href="hq/' + s.name + '.wav" download="' + s.name + '.wav" title="download the HQ render (no vocal)">\\u2b07 wav</a>' : '') +
      (s.vocal ? '<a class="dl" href="hq/' + s.name + '.withvocal.wav" download="' + s.name + '.withvocal.wav" title="download the HQ render with the sung vocal">\\u2b07 vocal wav</a>' : '') +
      '<button data-play="' + s.name + '">\\u25b6 play</button>' +
      '<select data-solo="' + s.name + '">' + opts + '</select></div>' +
      '<div class="meta">' + s.key + ' \\u00b7 ' + s.bpm + 'bpm ' + s.meter + ' \\u00b7 ' + s.totalBars + ' bars \\u00b7 form ' + esc(s.scheme || '(no letters)') + ' \\u00b7 role ' + s.role + ' \\u00b7 ' + s.salience + '</div>' +
      '<div class="sym">' + esc(s.symbols.join(' ')) + (s.treat ? '  \\u2192 treat(' + esc(s.treat.op) + '): ' + esc(s.treat.symbols.join(' ')) : '') + '</div>' +
      '<div class="meta">acc: ' + esc(s.accompaniment) + ' (' + esc(s.accClass) + ')' + (s.travel.length ? ' \\u00b7 travel: ' + esc(s.travel.join(' \\u00b7 ')) : '') + '</div>' +
      '<div class="meta">voices ' + s.ensemble.count + ' of cast ' + s.ensemble.fullCast + ': ' + esc(s.cast.join(', ') || 'piano only') + (s.drums.length ? ' \\u00b7 drums: ' + esc(s.drums.join(' + ')) : ' \\u00b7 no drums') + '</div>' +
      (s.lyricSheet ? '<details class="lyr"><summary>lyrics (' + s.lyricSheet.length + ' lines \\u00b7 kana / romaji / gloss; \\u21bb = the chorus returning its words' + (s.lyricVoc ? ' \\u00b7 vocalise: ' + esc(s.lyricVoc) : '') + ')</summary>' +
        s.lyricSheet.map(function (l) { return '<div class="lyrl' + (l.v ? ' lyrv' : '') + '"><span class="dim">' + esc(l.s) + ' @' + l.t + 's</span> <b>' + esc(l.k) + '</b> <span class="lyrr">' + esc(l.r) + '</span> <span class="dim">\\u2014 ' + esc(l.g) + (l.f === 'r' ? ' \\u21bb' : l.f === 'v' ? ' \\u2248' : '') + '</span></div>'; }).join('') + '</details>' : '') +
      '<details><summary>why (compile trace + harmony lineage)</summary>' +
      esc('exemplar ' + s.exemplar + (s.ops.length ? ' \\u2192 ' + s.ops.join(', ') : ' (unvaried)')) + '<br>' +
      s.vibeNotes.map(esc).join('<br>') + '</details>' +
      '<div class="acts">' +
      '<button class="k' + (v === 'keep' ? ' on' : '') + '" data-v="keep" data-n="' + s.name + '">keep</button>' +
      '<button class="x' + (v === 'kill' ? ' on' : '') + '" data-v="kill" data-n="' + s.name + '">kill</button>' +
      '</div>' +
      '<input class="notebox" data-note="' + s.name + '" placeholder="notes\\u2026 (what works, what breaks the vibe)" value="' + esc(notes[s.name] || '') + '">' +
      '</div>';
  }).join('');
  // r41: how many still need an ear — never played, or changed since you did
  const nNew = DATA.songs.filter(function (s) { return played[s.name] == null; }).length;
  const nChg = DATA.songs.filter(function (s) { return played[s.name] != null && played[s.name] !== s.sig; }).length;
  $('tally').textContent = Object.keys(verdicts).length + '/' + DATA.songs.length + ' judged \\u00b7 ' + Object.keys(notes).filter(function (k) { return notes[k]; }).length + ' notes'
    + (nChg ? ' \\u00b7 ' + nChg + ' CHANGED since you played them' : '') + (nNew ? ' \\u00b7 ' + nNew + ' unplayed' : '');
  document.querySelectorAll('[data-play]').forEach(function (b) {
    b.onclick = function () { play(DATA.songs.find(function (s) { return s.name === b.dataset.play; })); };
  });
  // the download links: a bare <a download> is ignored on a file:// page (Safari
  // opens the wav in a new tab and plays it), so fetch the file and hand the
  // browser a blob to save. fetch of file:// is blocked too — then show where
  // the file lives and how to serve the page (node scripts/serve.mjs).
  document.querySelectorAll('a.dl').forEach(function (a) {
    a.onclick = function (ev) {
      ev.preventDefault();
      const href = a.getAttribute('href'), fname = a.getAttribute('download');
      $('now').textContent = 'downloading ' + fname + '\u2026';
      fetch(href).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (blob) {
        const url = URL.createObjectURL(blob);
        const t = document.createElement('a'); t.href = url; t.download = fname; document.body.appendChild(t); t.click(); t.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        $('now').textContent = 'saved ' + fname;
      }).catch(function () {
        $('now').textContent = 'this browser blocks downloads from a file:// page \u2014 the file is audition/' + href + ' (open it in Finder), or serve the page: node scripts/serve.mjs, then open http://localhost:8765/' + location.pathname.split('/').pop();
      });
    };
  });
  document.querySelectorAll('[data-solo]').forEach(function (sel) {
    sel.onchange = function () {
      solo[sel.dataset.solo] = sel.value;
      if (playing === sel.dataset.solo) play(DATA.songs.find(function (s) { return s.name === sel.dataset.solo; }));
    };
  });
  document.querySelectorAll('.acts button').forEach(function (b) {
    b.onclick = function () {
      const n = b.dataset.n;
      verdicts[n] = verdicts[n] === b.dataset.v ? undefined : b.dataset.v;
      if (!verdicts[n]) delete verdicts[n];
      save(); render();
    };
  });
  document.querySelectorAll('.notebox').forEach(function (inp) {
    inp.oninput = function () { notes[inp.dataset.note] = inp.value; save(); };
    inp.onkeydown = function (ev) { ev.stopPropagation(); };
  });
}
$('stop').onclick = stop;
$('hqmode').onclick = function () {
  hqMode = !hqMode;
  try { localStorage.setItem(LSHQ, hqMode ? '1' : '0'); } catch {}
  hqButton();
  stop();
};
hqButton();
$('vocalmode').onclick = function () {
  vocalMode = !vocalMode;
  try { localStorage.setItem(LSVOC, vocalMode ? '1' : '0'); } catch {}
  // the vocal lives in the HQ render: turning it on turns HQ on too (his
  // "i dont hear the vocals" — HQ off plays the browser synth, which has none)
  if (vocalMode && !hqMode) { hqMode = true; try { localStorage.setItem(LSHQ, '1'); } catch {} hqButton(); }
  vocalButton();
  stop();
};
vocalButton();
if ($('instmode')) {
  $('instmode').onclick = function () {
    instMode = !instMode;
    try { localStorage.setItem(LSINST, instMode ? '1' : '0'); } catch {}
    // the twin is the BROWSER mix; an HQ wav was rendered from the ducked mix,
    // so playing the twin means playing the browser synth
    if (instMode && hqMode) { hqMode = false; try { localStorage.setItem(LSHQ, '0'); } catch {} hqButton(); }
    instButton();
    stop();
  };
  instButton();
}
$('export').onclick = function () {
  // DERIVED format (D60): page-local songs export degrees + exemplar base, so
  // import-verdicts.mjs lands them in DERIVED_VERDICTS unchanged
  const derived = {};
  Object.keys(verdicts).forEach(function (n) {
    const s = DATA.songs.find(function (x) { return x.name === n; });
    if (!s) return; // stale key from an earlier round — already imported then
    derived[n] = { verdict: verdicts[n], family: s.family, degrees: s.degrees, base: s.exemplar };
  });
  const out = {
    page: 'songs', generated: new Date().toISOString(),
    derived: derived,
    notes: Object.fromEntries(Object.entries(notes).filter(function (kv) { return kv[1] && kv[1].trim(); })),
    songs: DATA.songs.map(function (s) { return { name: s.name, prompt: s.prompt, degrees: s.degrees, base: s.exemplar, family: s.family }; }),
  };
  navigator.clipboard.writeText(JSON.stringify(out, null, 2));
  $('export').textContent = 'copied!';
  setTimeout(function () { $('export').textContent = 'copy verdicts JSON'; }, 1200);
};
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') stop(); });
render();
</script>
</body>
</html>
`;
}

