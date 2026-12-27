/** Authoring helper only. Run the live music graph against a virtual clock
 * and render the output of the actual compressor to interleaved stereo. */
import { readFile } from 'node:fs/promises';

export const sampleRate = 32000;
export const instruments = ['reed', 'felt', 'pluck', 'low', 'porch'].map(name => 'media/ensemble/' + name + '.mp3');
export const sources = ['audio.js', 'score.mjs', 'ensemble.mjs', 'media/sofa-menu/score.mjs',
  'media/sofa-menu/effects.mjs', ...instruments];
const ui = new URL('../../', import.meta.url);

export async function render(browser, cues = []) {
  const page = await browser.newPage();
  const chunks = [];
  const faults = [];
  try {
    // Serve a closed inventory to Playwright. No server or network access.
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice(1);
      if (url.origin !== 'http://menu.test' || (file && !sources.includes(file))) {
        faults.push(file);
        return route.abort();
      }
      if (!file) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Menu mix</title>' });
      return route.fulfill({
        contentType: file.endsWith('.mp3') ? 'audio/mpeg' : 'text/javascript',
        body: await readFile(new URL(file, ui)),
      });
    });
    await page.goto('http://menu.test/');
    await page.exposeFunction('writeFrames', bytes => chunks.push(Buffer.from(bytes, 'base64')));
    const metadata = await page.evaluate(async ({ cues, rate, instruments }) => {
      const { SCORE } = await import('/media/sofa-menu/score.mjs');
      const bar = SCORE.beatsPerBar * 60 / SCORE.bpm;
      const loop = Math.round(rate * bar * SCORE.bars.length);
      const first = Math.round(rate * .051); // 45 ms scheduling lead + compressor lookahead.
      const effects = cues.length > 0;
      const length = effects ? Math.round(rate * (cues.length * 1.75 + .5)) : loop;
      let offset = effects ? 0 : loop + first;
      const graph = new OfflineAudioContext(2, offset + length + rate, rate);
      let now = 0, tick;
      const decoded = new Set();
      const nativeFetch = window.fetch.bind(window);
      let ready;
      // Track each decoded buffer so a cold or missing sample never
      // silently turns the evidence into a recording of the fallback voices.
      const loaded = new Promise(resolve => { ready = resolve; });
      const assets = new WeakMap();
      window.fetch = async url => {
        const response = await nativeFetch(url);
        const bytes = await response.arrayBuffer();
        assets.set(bytes, url.slice(1));
        return { ok: response.ok, arrayBuffer: async () => bytes };
      };
      window.AudioContext = class {
        constructor() {
          return new Proxy({}, {
            get(_, key) {
              if (key === 'state') return 'running';
              if (key === 'currentTime') return now;
              if (key === 'onstatechange') return null;
              if (['resume', 'suspend', 'close'].includes(key)) return () => Promise.resolve();
              if (key === 'decodeAudioData') return async bytes => {
                const buffer = await graph.decodeAudioData(bytes);
                decoded.add(assets.get(bytes));
                if (instruments.every(file => decoded.has(file))) ready();
                return buffer;
              };
              const value = graph[key];
              return typeof value === 'function' ? value.bind(graph) : value;
            },
            set() { return true; },
          });
        }
      };
      window.setInterval = callback => {
        if (tick) throw new Error('Multiple music clocks');
        tick = callback;
        return 1;
      };
      window.clearInterval = () => { tick = null; };
      const { audio } = await import('/audio.js');
      audio.setScore('sofa-menu');
      audio.setContext({ role: null, view: 'collection' });
      audio.setVolume(1);
      audio.setMusic(!effects);
      await audio.unlock();
      if (effects) {
        cues.forEach((name, i) => {
          now = .25 + i * 1.75;
          audio.effect(name);
        });
      } else {
        const timeout = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Missing instrument in offline mix')), 10000);
        });
        await Promise.race([loaded, timeout]);
        // Queue bar 1 only after the instrument bank has finished loading.
        await new Promise(resolve => setTimeout(resolve, 0));
        for (let i = 1; i <= SCORE.bars.length * 2; i++) {
          now = .045 + i * bar - .15;
          tick();
        }
      }
      const mix = await graph.startRendering();
      const left = mix.getChannelData(0), right = mix.getChannelData(1);
      // Include up to 25 ms of pickup. Choose a quiet crossing in both
      // speakers so MP3 priming ends cleanly, keeping every frame of a lap.
      let pickup = 0;
      if (!effects) {
        let best = Infinity;
        for (let j = 0; j < rate * .025; j++) {
          let cost = 0;
          for (const channel of [left, right]) {
            const a = channel[offset - j], b = channel[offset + length - 1 - j];
            cost += a * a + b * b + 2 * (a - b) ** 2;
          }
          if (cost < best) {
            best = cost;
            pickup = j;
          }
        }
        offset -= pickup;
      }
      for (let i = 0; i < length; i += 32768) {
        const n = Math.min(32768, length - i);
        const block = new Float32Array(n * 2);
        for (let j = 0; j < n; j++) {
          block[2 * j] = left[offset + i + j];
          block[2 * j + 1] = right[offset + i + j];
        }
        const bytes = new Uint8Array(block.buffer);
        let binary = '';
        for (let j = 0; j < bytes.length; j += 4096) binary += String.fromCharCode(...bytes.subarray(j, j + 4096));
        await window.writeFrames(btoa(binary));
      }
      return { decoded: [...decoded].sort(), frames: length, pickup };
    }, { cues, rate: sampleRate, instruments });
    if (faults.length) throw new Error('Unexpected audio requests ' + faults.join(', '));
    return { ...metadata, pcm: Buffer.concat(chunks) };
  } finally {
    await page.close();
  }
}

export function measurements(pcm) {
  if (!pcm.byteLength || pcm.byteLength % 8) throw new Error('Expected whole stereo frames');
  const data = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
  let peak = 0, sum = 0, dc = 0, clipped = 0;
  for (const x of data) {
    if (!Number.isFinite(x)) throw new Error('Non-finite sample');
    if (Math.abs(x) >= 1) clipped++;
    sum += x * x;
    dc += x;
    peak = Math.max(peak, Math.abs(x));
  }
  const boundaryStep = Math.max(Math.abs(data[0] - data.at(-2)), Math.abs(data[1] - data.at(-1)));
  return { frames: data.length / 2, peak, rms: Math.sqrt(sum / data.length), dc: dc / data.length, clipped, boundaryStep };
}
