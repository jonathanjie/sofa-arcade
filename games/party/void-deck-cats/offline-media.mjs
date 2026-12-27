/** esbuild injects this binding into the standalone game only. Keep the
 * arcade mixer's requests intact without changing window.fetch or opening
 * a connection from a downloaded page. */
import reed from '../../../ui/media/ensemble/reed.mp3';
import felt from '../../../ui/media/ensemble/felt.mp3';
import pluck from '../../../ui/media/ensemble/pluck.mp3';
import porch from '../../../ui/media/ensemble/porch.mp3';
import low from '../../../ui/media/ensemble/low.mp3';
import track from '../../../ui/media/party/void-deck-cats/kopi.mp3';
import call from '../../../ui/media/party/void-deck-cats/call.mp3';
import neighbourhood from '../../../ui/media/party/void-deck-cats/angsana.mp3';

const clips = new Map([
  ['/media/ensemble/reed.mp3', reed],
  ['/media/ensemble/felt.mp3', felt],
  ['/media/ensemble/pluck.mp3', pluck],
  ['/media/ensemble/low.mp3', low],
  ['/media/ensemble/porch.mp3', porch],
  ['/assets/party/void-deck-cats/kopi.mp3', track],
  ['/assets/party/void-deck-cats/call.mp3', call],
  ['/assets/party/void-deck-cats/angsana.mp3', neighbourhood],
]);

export async function fetch(url) {
  if (!clips.has(url)) throw new Error('Missing embedded audio: ' + url);
  return globalThis.fetch(clips.get(url));
}
