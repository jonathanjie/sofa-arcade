/** The same stereo field for an illustrated board and a 3D scene. Stereo
 * speakers are often close together on a TV. Keep a little of every sound
 * in both channels and leave dialogue, music and shared cues in the centre. */
export function balance(value) {
  return Number.isFinite(value) ? Math.max(-0.78, Math.min(0.78, value)) : 0;
}

/** Horizontal position with the edges of the screen at +/- 1. The same
 * lens drives the art. A 2D stage stores its translation in pixels. */
export function screenPan(point, camera) {
  if (!camera?.w || !point) return 0;
  const { k, w, sin, cos, x, z } = camera;
  const dx = z === undefined ? x + point.x * k - w / 2 : ((point.x - x) * cos - (point.z - z) * sin) * k;
  return balance((1.44 * dx) / w);
}

/** House and village share the Dossier's isometric camera. 'span' is the
 * sum of the two floor dimensions, before projection to the right axis. */
export function roomPan(point, centre, span) {
  if (!point || !centre || !(span > 0)) return 0;
  return balance((1.44 * (point.x - centre[0] - (point.z - centre[2]))) / span);
}

/** A disposable channel on the caller's own effects bus. Browsers without
 * StereoPannerNode retain a centred, full-level route through that same bus. */
export function stereo(output, pan = 0) {
  const ctx = output.context;
  const node = ctx.createStereoPanner?.() ?? ctx.createGain();
  if (node.pan) node.pan.value = balance(pan);
  node.connect(output);
  return node;
}

export function followPan(channel, target, seconds = 0.07) {
  if (channel.pan) channel.pan.setTargetAtTime(balance(target), channel.context.currentTime, seconds);
}
