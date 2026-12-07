import { PROMPTS, SONG_OPTS, buildSong } from './build-song.mjs';

for (const prompt of PROMPTS) {
  const n = `vs_${prompt.emotion ?? 'x'}_${prompt.environment}`;
  buildSong(prompt, n, SONG_OPTS[n] ?? {});
}
// the 11th song — a buildup drop, on the beat whose note requested it (dp_b_52_s)
buildSong({ emotion: 'excited', environment: 'festival', meter: '4/4' }, 'vs_excited_festival_drop', {
  bpm: 160, loop4: true,
  dropIntro: { pattern: 'dp_b_52_s', note: 'first 4 measures are buildup, so don\u2019t loop those. also do the buildup with the melody and harmony (try a song with this buildup). energetic upbeat' },
});
