# Licences

The engine (`src/`, `scripts/`, `test/`) is licensed under the
[GNU AGPL v3.0 or later](LICENSE); see [NOTICE](NOTICE). Everything below is
third-party material the engine uses. Each item keeps its own licence.

## Dependencies

| Package | Licence |
|---|---|
| `@strudel/*` 1.1.0 | AGPL-3.0 |
| `@tonejs/midi`, `acorn`, `acorn-walk` | MIT |

## Included in this repository

| Asset | Path | Licence |
|---|---|---|
| Unreal Instruments "Standard Guitar" | `vendor/sfz/unreal/` | Free to use, no credit required, per the library's bundled notes (`見てね♡/説明および注意事項.txt`) |
| Sonatina Symphonic Orchestra v4, chorus samples | `vendor/sfz/SSO-Chorus/` | [CC Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/): the samples may be shared non-commercially with attribution, and rendered songs that use them may be used commercially, except in advertising |
| Neural Amp Modeler captures | `vendor/nam-models/` | GPL-3.0 (`vendor/nam-models/COPYING`) |
| `chords.py` from [ldrolez/free-midi-chords](https://github.com/ldrolez/free-midi-chords) | `vendor/ldrolez/` | MIT (`vendor/ldrolez/LICENSE`) |
| Generated SFZ maps and Surge XT patches | `vendor/sfz/gen/`, `vendor/patches/` | Part of this project. The maps point at the sample libraries below and contain no audio |

## Fetched at install time, not included

| Library | Used for | Licence |
|---|---|---|
| [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander) | Piano | CC-BY 3.0 (Alexander Holm) |
| [VSCO-2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Orchestral instruments | CC0 |
| [VCSL](https://github.com/sgossner/VCSL) | Percussion | CC0 |
| [Surge XT](https://surge-synthesizer.github.io) | Synth voices (HQ render) | GPL-3.0 |

## Vocal tier (installed separately, not included)

| Component | Licence |
|---|---|
| [DiffSinger](https://github.com/openvpi/DiffSinger) | Apache-2.0 |
| Tiger voicebank for DiffSinger | Free for non-commercial use. Commercial use needs a licence from the voicebank's author |
| RVC voice models | Community models trained on Vocaloid output, for non-commercial use |

Hatsune Miku is a trademark of Crypton Future Media, Inc. This project is not
affiliated with or endorsed by Crypton Future Media.

## Not included

The drum voices named `md_*` use a commercial sample kit (Miraleste by 685floyd)
that can't be redistributed. Supply your own copy to use them. The source MIDI
and audio that the pattern libraries were transcribed from are not included
either: the libraries in `src/lib/` store abstractions such as chord degrees,
rhythms and contours, not audio or note-for-note transcriptions.
