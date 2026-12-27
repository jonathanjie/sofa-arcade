# The Good Seats

[Listen to one loop](audio-evidence/the-good-seats.mp3) · [Menu effects](audio-evidence/menu-effects.mp3) · [Score](score.mjs) · [Render checks](audio-evidence/render-report.json)

The shelf plays **32 bars in G major, 4/4 at 96 BPM**. A beat takes 625 ms. Each eight-bar phrase lasts 20 seconds. Count the bass on one and three and the rim on two and four. The brushes fall on the last third of a beat. You can tap a straight quarter against them all the way through the loop.

| Time | Bars | Listen for |
| --- | --- | --- |
| 0 s | 1–8 | The piano climbs a third, steps up and leaves space. The plucked chords answer it. |
| 20 s | 9–16 | The piano repeats the opening. The bass slips through F, then C major turns to C minor. A reed answers between phrases. |
| 40 s | 17–24 | The reed takes the tune over a descending bass. A9 gives way to Am9 before the line settles over D. |
| 60 s | 25–32 | The piano comes home over a quiet reed line. Bar 31 lands on G6. A short pickup over D9 turns back to bar one. |

## Across the estate

The [Cats band](../../party/games/void-deck-cats/music.mjs) uses the same instruments with straight eighths. *Two Cups of Kopi* gives the melody eight bars, moves to the reed for eight, then brings the piano back for eight. Both the lobby and the street recording are in F at 100 BPM. The first 20 bars on the street take 48 seconds. An eight-bar answer follows. If decoding misses the start, the players cover all 28 bars from the score.

The shared [porch sample reel](../ensemble/porch.mp3) holds individual drum and piano sounds generated with Sound and trimmed for quick attacks. The band reuses them at written pitches, with synthesized support and the existing ensemble. All phrases, voicings, rests and drum patterns live in the scores. The previews are for listening and stay out of the game packages.

## Playback checks

The [audio engine](../../audio.js) schedules in beats against Web Audio time. Late calls skip missed attacks and keep the next downbeat in place. Backgrounding, a change of game and muting still go through the shared audio controls. Controllers start quiet.

Run `node --test ui/media/sofa-menu/score.test.mjs tests/integration/audio-lifecycle.test.mjs` for phrasing, the live clock and a delayed timer. To regenerate the listening files, install Chromium for Playwright or set `SOFA_CHROMIUM_EXECUTABLE` to a Chromium executable, then run with FFmpeg available.

```sh
node ui/media/sofa-menu/audio-preview.mjs --write --encode
node ui/media/sofa-menu/audio-preview.mjs --verify
```

The preview uses the game scheduler and compressor in Chromium's offline Web Audio graph. Recording the second lap keeps the tail of the last note under the pickup. The report records the browser, decoded instruments, source checksums, stereo measurements and encoded files.
