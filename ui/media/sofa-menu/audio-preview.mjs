/** --verify needs only Node on a clean checkout. --write --encode runs
 * the production scheduler in Chromium and decodes both MP3s with ffmpeg. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SCORE, eventsForBar, eventsForEffect } from './score.mjs';
import { instruments, sources, render, sampleRate, measurements } from './offline-render.mjs';

const write = process.argv.includes('--write');
const encode = process.argv.includes('--encode');
if ((!write && !process.argv.includes('--verify')) || (encode && !write)) throw new Error('Use --verify or --write [--encode].');
const output = new URL('./audio-evidence/', import.meta.url);
const ui = new URL('../../', import.meta.url);
const work = new URL('../../../work/sofa-menu/', import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const files = [...sources, 'media/sofa-menu/audio-preview.mjs', 'media/sofa-menu/offline-render.mjs'];
const sourceSha256 = {};
for (const name of files) sourceSha256[name] = hash(await readFile(new URL(name, ui)));
const cues = ['menu-select', 'menu-back', 'menu-confirm'];
const eventCount = SCORE.bars.reduce((n, _, i) => n + eventsForBar(i).length, 0);
const duration = SCORE.bars.length * SCORE.beatsPerBar * 60 / SCORE.bpm;
const score = { bpm: SCORE.bpm, beatsPerBar: SCORE.beatsPerBar, key: SCORE.key, title: SCORE.title,
  eventCount, duration, sampleRate, channels: 2, sourceSha256 };
const reportFile = new URL('render-report.json', output);
const previews = { music: 'the-good-seats', cues: 'menu-effects' };
const ffmpeg = (args, input) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args],
  { input, maxBuffer: 32 * 1024 * 1024 });
const raw = ['-f', 'f32le', '-ar', String(sampleRate), '-ac', '2'];
function inspect(mix, label) {
  assert.equal(mix.clipped, 0, label);
  assert.ok(mix.peak < .65 && Math.abs(mix.dc) < .0005 && mix.rms > .001, 'Missing signal, overload or DC offset in ' + label);
  if (label === 'music') {
    assert.equal(mix.frames, Math.round(duration * sampleRate), 'A gapless decode covers one whole loop');
    assert.ok(mix.boundaryStep < 10 ** (-50 / 20), 'Loop boundary exceeds −50 dBFS');
  }
}

let report;
if (write) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE || undefined });
  try {
    await mkdir(work, { recursive: true });
    await mkdir(output, { recursive: true });
    report = { ...score,
      browser: browser.version(),
      method: 'Chromium Web Audio with the live scheduler, compressor and local instruments at full volume. Capture the second complete lap and decode the gapless stereo MP3. Each navigation cue plays in isolation on its usual effects bus.',
      effects: {}, previews: {} };
    for (const [label, name] of Object.entries(previews)) {
      const { pcm, frames, decoded, pickup } = await render(browser, label === 'music' ? [] : cues);
      const source = measurements(pcm);
      assert.equal(frames, source.frames);
      inspect(source, label);
      if (label === 'music') assert.deepEqual(decoded, [...instruments].sort());
      else cues.forEach((cue, i) => {
        const signal = measurements(pcm.subarray(i * 1.75 * sampleRate * 8, (i + 1) * 1.75 * sampleRate * 8));
        inspect(signal, cue);
        report.effects[cue] = { at: .25 + 1.75 * i, count: eventsForEffect(cue).length, ...signal };
      });
      const target = new URL(name + '.mp3', output);
      const wav = fileURLToPath(new URL(name + '.wav', work));
      ffmpeg(['-y', ...raw, '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'pcm_s16le', wav], pcm);
      report.previews[label] = { source, decoded, pickupFrames: pickup };
      if (encode) {
        ffmpeg(['-y', '-i', wav, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '2', fileURLToPath(target)]);
        const compressed = measurements(ffmpeg(['-i', fileURLToPath(target), ...raw, 'pipe:1']));
        inspect(compressed, label);
        assert.equal(compressed.frames, frames);
        const bytes = await readFile(target);
        Object.assign(report.previews[label], { file: name + '.mp3', bytes: bytes.length, sha256: hash(bytes), compressed });
      }
    }
    if (encode) await writeFile(reportFile, JSON.stringify(report, null, 2) + '\n');
  } finally {
    await browser.close();
  }
} else {
  report = JSON.parse(await readFile(reportFile, 'utf8'));
  for (const [key, value] of Object.entries(score)) assert.deepEqual(report[key], value, 'Regenerate the menu mix for ' + key);
  for (const cue of cues) {
    inspect(report.effects[cue], cue);
    assert.equal(report.effects[cue].count, eventsForEffect(cue).length);
  }
  assert.deepEqual(report.previews.music.decoded, [...instruments].sort());
  for (const [label, name] of Object.entries(previews)) {
    const preview = report.previews[label];
    assert.equal(preview.file, name + '.mp3');
    const bytes = await readFile(new URL(preview.file, output));
    assert.equal(preview.bytes, bytes.length);
    assert.equal(preview.sha256, hash(bytes));
    inspect(preview.source, label);
    inspect(preview.compressed, label);
    assert.equal(preview.compressed.frames, preview.source.frames);
  }
}
console.log(JSON.stringify({ title: SCORE.title, duration, eventCount, music: report.previews.music.source, write, encode }));
