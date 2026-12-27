/** Angsana Close catches the late sun from above the right-hand galleries.
 * Draw the reflections on the existing painted ground so the trees shadow
 * the water and the boat, lilies, cats and jetty stay in front of the sun. */
import * as T from '../../vendor/three.module.min.js';
import { clamp } from './block.mjs';
import { BLOCK_D, BLOCK_W, FLAG } from './districts.mjs';
import { palette, rng, TAU } from './paint.mjs';

// The same sun aims the shadow camera and the beams through the lens.
export const sunDirection = { x: 1002, y: 1744, z: 638 };

const water = `
uniform vec2 canalSize;
uniform vec2 canalCentre;
uniform vec2 swimmers[3];
uniform vec2 hull;
uniform vec2 bow;
uniform vec2 wake;
uniform vec4 sunlight;
varying vec2 groundPoint;

vec3 seed(vec2 cell) {
  vec3 s = fract(cell.xyx * vec3(0.1031, 0.11369, 0.13787));
  s += dot(s, s.yzx + 19.19);
  return fract((s.xxy + s.yzz) * s.zyx);
}
float ring(float r, float radius, float width) {
  return 1.0-smoothstep(0.0, width, abs(r-radius));
}

// First drops on the exposed courtyard. Keep the tiles under the lift dry.
vec3 wetTiles(vec2 p, vec3 base) {
  vec2 at = p/117.0;
  vec3 s = seed(floor(at));
  vec2 d = (fract(at) - 0.5 + (s.xy-0.5)*0.53) * 117.0;
  float age = fract(s.z + sunlight.x * 0.73);
  float drop = ring(length(d), age*48.0, 2.3) * (1.0-smoothstep(0.0,0.47,age));
  float glaze = smoothstep(0.14,1.0,cos(p.x*0.017 + p.y*0.01 + sin(p.y*0.078)*0.24));
  float rain = sunlight.w * smoothstep(190.0,399.0,p.y);
  vec3 sky = vec3(0.65,0.84,1.0);
  return mix(base, base*0.89 + sky*(0.034+0.091*glaze+drop*0.58),rain);
}

// Stagger the glints across rows of ripples. The seed stays put as the camera
// crosses the canal and each glint has its own slow, rounded crest.
vec3 glints(vec2 p, float time, float scale) {
  vec2 at = p / vec2(91.0, 47.0);
  at.x += floor(at.y)*0.43;
  vec3 s = seed(floor(at));
  vec2 d = (fract(at) - 0.5 + (s.xy-0.5)*vec2(0.49,0.55)) * vec2(91.0,47.0);
  float phase = time * (1.6+s.y*0.9) + s.z * 6.28;
  d.x += sin(phase) * 3.2;
  d.y += sin(phase*0.77) * 1.7;
  float glint = smoothstep(0.18, 1.0, cos(phase));
  d *= mix(1.8,0.95,glint)*scale;
  vec2 a = abs(d);
  float bead = 1.0-smoothstep(0.8,3.7,a.y+a.x*(0.11+s.x*0.30));
  float star = 1.0-smoothstep(0.1,3.3,min(a.x+a.y*0.20,a.y+a.x*0.15)+a.x*a.y*0.48);
  float haze = max(0.0, 1.0 - dot(d,d)*0.003);
  return vec3(bead,star*step(0.54,s.x),haze*haze)*glint;
}
vec3 reflection(vec2 point, vec3 base, float lit) {
  float time = sunlight.x;
  float dusk = sunlight.y;
  vec2 p = point - canalCentre;
  vec2 edge = 0.5 * canalSize - abs(p);
  float bank = smoothstep(5.0, 34.0, min(edge.x,edge.y));
  if (p.x*p.y < 0.0) bank *= smoothstep(153.0,186.0, length(edge));

  // A path of reflected sky fragmented by the current.
  float chop = sin(p.y*0.196+time*1.3 + sin(p.x*0.038+p.y*0.047-time)*1.8);
  float swell = sin(p.y*0.094+time + sin(p.x*0.019+time*0.4) + p.x*0.006);
  float stripe = abs(p.x - 183.0 + p.y*0.38 + 43.0*chop + 76.0*swell);
  float glimmer = 1.0-smoothstep(0.0,326.0,stripe);
  float bands = smoothstep(0.82,1.68,chop+swell);
  vec3 bits = glints(p+vec2(174.0,302.0), time, sunlight.z);
  vec3 sun = mix(vec3(1.0,0.78,0.36),vec3(1.0,0.33,0.086),dusk);
  vec3 sky = vec3(0.69,0.88,1.0);
  vec3 light = sun * glimmer * (0.089 + 0.17*bands + 0.38*bands*bands);
  light += sky * (0.024 + 0.067 * bands);
  light += mix(sky,sun,glimmer) * (0.31 + glimmer) * (bits.x*1.43 + bits.y*2.2 + bits.z*0.28);

  // Fine bow waves and a spreading ring when the cat rocks the sampan.
  vec2 toBoat = point-hull;
  vec2 local = vec2(dot(toBoat,vec2(bow.y,-bow.x)),dot(toBoat,bow));
  float boat = length(local*vec2(1.0,0.55));
  float foam = ring(boat,55.0+1.7*chop,4.4) * 0.44;
  float spread = abs(local.x) + local.y*0.32;
  foam += (ring(spread,46.0+chop*1.5,4.9) + ring(spread,55.0,2.9)*0.55)
    * smoothstep(-166.0,0.0,local.y) * (1.0-smoothstep(0.0,63.0,local.y)) * wake.x;
  foam += ring(length(local)+chop*1.6, 90.0+(1.0-wake.y)*151.0, 5.6) * wake.y * (0.62+0.26*swell);
  for (int i=0; i<3; i++) {
    float r = length(point - swimmers[i]);
    float ripple = fract(time*0.43+float(i)*0.31);
    foam += 0.42*ring(r,21.0+chop*1.4,3.4)
      + 0.30*ring(r,23.0+ripple*39.0,4.2)*sin(3.14159*ripple);
  }
  float daylight = 1.0-smoothstep(0.48,1.0,dusk);
  return base + bank * (light * (0.03+0.97*lit) * daylight + sky * foam * (0.24+0.76*daylight));
}
`;

// Contact where courtyard objects meet the floor is soft even in the shade.
// Print into the existing floor atlas before it goes to the GPU.
export function contactShadows(c, { FIXTURES }) {
  for (const { x, z, w, d, kind } of FIXTURES) {
    if (kind === 'water') continue;
    c.save();
    c.translate(x, z);
    c.scale(w * 0.82 + 23, d * 0.82 + 26);
    const shade = c.createRadialGradient(0, 0, 0.12, 0, 0, 1);
    shade.addColorStop(0, '#4620396b');
    shade.addColorStop(0.47, '#54263c3e');
    shade.addColorStop(0.77, '#63264310');
    shade.addColorStop(1, '#63264300');
    c.fillStyle = shade;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
}

// Bake the broad glow, shafts between the trees and faint aperture images
// once. Their position follows the lens, independently of the painted floor.
function flare(kit, scene, doc) {
  const canvas = palette(doc, 1024, 1024, 0.75, (c) => {
    const random = rng(328);
    function glow(x, y, r, colour, strength, stretch = 1) {
      c.save();
      c.translate(x, y);
      c.scale(1, stretch);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [p, fade] of [
        [0, 1],
        [0.24, 0.57],
        [0.58, 0.18],
        [1, 0],
      ]) {
        g.addColorStop(p, 'rgba(' + colour + ',' + fade * strength + ')');
      }
      c.fillStyle = g;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.restore();
    }
    const honey = '255,201,99',
      cream = '255,245,182';
    glow(880, 201, 456, honey, 0.31);
    glow(911, 179, 223, cream, 0.54);
    c.save();
    c.translate(960, 118);
    c.rotate(0.69);
    for (let i = 0; i < 32; i++) {
      const offset = (random() - 0.5) * 659;
      const width = 4 + random() ** 2 * 116;
      const g = c.createLinearGradient(offset - width, 0, offset + width, 0);
      g.addColorStop(0, '#ffe59d00');
      g.addColorStop(0.37, '#fff5b5a8');
      g.addColorStop(0.54, '#fff4c8ff');
      g.addColorStop(1, '#ffe59d00');
      c.globalAlpha = 0.16 + 0.24 * random();
      c.fillStyle = g;
      c.fillRect(offset - width, -400, 2 * width, 1390);
    }
    c.restore();
    c.globalCompositeOperation = 'destination-in';
    glow(903, 162, 853, cream, 1);
    // Rolled lenses can reveal the texture corners on narrow screens.
    for (const ends of [
      [931, 0, 1024, 0],
      [0, 114, 0, 0],
    ]) {
      const fade = c.createLinearGradient(...ends);
      fade.addColorStop(0, '#fff');
      fade.addColorStop(1, '#fff0');
      c.fillStyle = fade;
      c.fillRect(0, 0, 1024, 1024);
    }
    c.globalCompositeOperation = 'source-over';
    for (const [x, y, r, tint] of [
      [853, 209, 12, '#ffdc924e'],
      [819, 231, 35, '#ffbb503d'],
      [742, 289, 7, '#ffffbb85'],
      [365, 650, 24, '#70e7dc18'],
      [330, 684, 6, '#f9fff027'],
      [218, 795, 53, '#ff91741b'],
    ]) {
      c.fillStyle = tint;
      c.beginPath();
      for (let i = 0; i < 7; i++) c.lineTo(x + r * Math.sin((i * TAU) / 7), y + r * Math.cos((i * TAU) / 7));
      c.closePath();
      c.fill();
    }
    glow(742, 289, 21, cream, 0.3);
    glow(742, 289, 55, cream, 0.47, 0.044);
    // A few flecks in the brightest shafts, well above the cat.
    for (let i = 0; i < 33; i++) {
      const x = 526 + random() * 427;
      const y = 89 + random() * 257;
      const size = 1 + random() * 3.2;
      glow(x, y, size, cream, 0.26 + random() * 0.6);
    }
  });
  const veil = kit.surface(scene, canvas, 0, 0, 0, 1, 1, 0, 0, true);
  veil.material.depthWrite = false;
  veil.material.depthTest = false;
  veil.frustumCulled = false;
  veil.renderOrder = 9;
  return veil;
}

export function sunlight(kit, scene, doc, ground, { LAKE }, compact) {
  const veil = flare(kit, scene, doc);
  const swimmers = Array.from({ length: 3 }, () => new T.Vector2());
  const bow = new T.Vector2(),
    hull = new T.Vector2(),
    wake = new T.Vector2();
  const light = new T.Vector4();
  ground.material.onBeforeCompile = (shader) => {
    shader.uniforms.canalCentre = { value: new T.Vector2(LAKE.x, LAKE.z) };
    shader.uniforms.canalSize = { value: new T.Vector2(LAKE.w, LAKE.d) };
    shader.uniforms.swimmers = { value: swimmers };
    shader.uniforms.hull = { value: hull };
    shader.uniforms.bow = { value: bow };
    shader.uniforms.wake = { value: wake };
    shader.uniforms.sunlight = { value: light };
    shader.vertexShader =
      'varying vec2 groundPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngroundPoint = (modelMatrix*vec4(position,1.0)).xz;',
      );
    shader.fragmentShader =
      water +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float lit = smoothstep(0.04,0.31,reflectedLight.directDiffuse.r / max(diffuseColor.r,0.008));
      outgoingLight *= mix(vec3(0.58,0.59,1.19),vec3(1.0),lit);
      if (all(lessThan(abs(groundPoint-canalCentre),0.5*canalSize))) {
        outgoingLight = reflection(groundPoint,outgoingLight,lit);
      } else if (sunlight.w > 0.0 && all(greaterThan(groundPoint,vec2(0.0))) &&
                 all(lessThan(groundPoint,vec2(${BLOCK_W}.0,${BLOCK_D}.0)))) {
        outgoingLight = wetTiles(groundPoint,outgoingLight);
      }
      #include <opaque_fragment>`,
      );
  };
  return function update(s, camera, cam, t, still, rain, dusk, clouds) {
    const boat = s.boat;
    const pilot = boat.on && s.cats.find((c) => c.id === boat.on);
    light.set(t * 0.001, dusk, clamp(cam.k * 1.08, 0.59, 1.0), rain);
    bow.set(Math.sin(boat.heading), Math.cos(boat.heading));
    hull.set(boat.x, boat.z);
    wake.set(still ? 0 : (pilot?.walk || 0) / 220, still ? 0 : boat.splash / 840);
    for (let i = 0; i < swimmers.length; i++) {
      const p = s.pups[i];
      if (!(s.lights & FLAG.canal) && boat.aboard & (1 << i)) swimmers[i].set(-500, -500);
      else swimmers[i].set(p.x, p.z);
    }

    const strength = (1 - clouds) * (1 - clamp((dusk - 0.37) / 0.53, 0, 1));
    const framing = clamp((1900 * cam.k) / cam.w, 0.19, 1);
    veil.visible = strength > 0 && !s.won;
    if (!veil.visible) return;
    const span = Math.min(cam.w * 1.54, cam.h * 1.34) / cam.k;
    veil.scale.set(span, span, 1);
    veil.position.copy(camera.position);
    veil.quaternion.copy(camera.quaternion);
    veil.translateZ(-3);
    veil.translateX((cam.w / cam.k - span * 0.84) * 0.48);
    veil.translateY((cam.h / cam.k - span * 0.62) * 0.46);
    const { x, y, z } = sunDirection;
    const right = x * cam.cos - z * cam.sin;
    const high = y * cam.forward - (x * cam.sin + z * cam.cos) * cam.up;
    const tilt = Math.atan2(high, right) - (Math.PI / 2 - 0.69);
    veil.translateX(span * 0.394);
    veil.translateY(span * 0.325);
    veil.rotateZ(tilt);
    veil.translateX(-span * 0.394);
    veil.translateY(-span * 0.325);
    // Vary the glimpse between the trees by street position. The shimmer
    // uses the same clock as the water, so pausing or reducing motion holds it.
    const throughTrees = Math.sin(cam.x * 0.006 + cam.z * 0.004);
    veil.translateX(span * (0.032 * throughTrees + 0.011 * Math.sin(t * 0.00043)));
    veil.material.opacity =
      strength * framing * (compact ? 0.76 : 0.91) * (0.88 + 0.1 * throughTrees + 0.05 * Math.sin(t * 0.0008));
  };
}
