/** The palace in three dimensions. The TV frames all of it and a phone follows one clerk. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { C, smooth } from './kit.mjs';
import { createPalace } from './palace.mjs';
import { createFurniture } from './furniture.mjs';
import { createCords, createMosaic } from './mosaic.mjs';
import { behindHouse, createTown } from './town.mjs';
import { createCaptain, createClerk, createHerod, createItem, createShape } from './people.mjs';
import { PATROLS, mapOf } from './town-map.mjs';
import { VIEW, phoneTall } from './view.mjs';
import { STUDY_HEIGHT, cellSpot, sameFloor } from './world.mjs';

/** A thread is taken at a peg or at its loose end, whichever is nearer. */
function threadSpot({ p, l }, n, { x, z }) {
  const away = spot => Math.hypot(spot.x - x, spot.z - z);
  return [...p.slice(n * 2, n * 2 + 2), ...l[n].slice(-1)].map(letter => cellSpot(letter.charCodeAt(0) - 97)).reduce((best, spot) => (away(spot) < away(best) ? spot : best));
}

const TOWARDS_CAMERA = new THREE.Vector3(...VIEW);
/** The night pales as they play, and stops well short of dawn. */
const DEEP_NIGHT = { air: '#05080f', sky: '#7f9cd6', ground: '#1a1420', moon: '#9db8f2' };
const LAST_NIGHT = { air: '#1b2a4c', sky: '#a9b4e6', ground: '#3a2c3a', moon: '#cfcdf4' };
const turnTowards = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

function glowTexture(document) {
  const picture = document.createElement('canvas');
  picture.width = picture.height = 128;
  const context = picture.getContext('2d');
  const fade = context.createRadialGradient(64, 64, 4, 64, 64, 64);
  fade.addColorStop(0, '#ffc873');
  fade.addColorStop(0.35, '#a9671f');
  fade.addColorStop(1, '#000');
  context.fillStyle = fade;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(picture);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** `follow` tracks one clerk for a phone. `lineup` stands at eye level before the great door for the lobby. */
export function createStage(canvas, { follow = false, lineup = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = follow ? 1.15 : 1.25;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(DEEP_NIGHT.air);
  const camera = lineup ? new THREE.PerspectiveCamera(27, 1, 1, 80) : new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  const palace = createPalace({ close: follow });
  const furniture = createFurniture({ close: follow });
  const mosaic = createMosaic({ close: follow });
  const cords = createCords();
  const indoors = new THREE.Group();
  indoors.add(palace.group, furniture.group, mosaic.group, cords.group);
  scene.add(indoors);
  let town = null;

  // Night: a dim cold fill, moonlight raking in from the open side, and small fierce flames doing the rest.
  const sky = new THREE.HemisphereLight(DEEP_NIGHT.sky, DEEP_NIGHT.ground, follow ? 0.75 : 1.05);
  scene.add(sky);
  const skylight = sky.intensity;
  const moon = new THREE.DirectionalLight(DEEP_NIGHT.moon, follow ? 1.05 : 1.45);
  const moonlight = moon.intensity;
  moon.position.set(27, 17, 19);
  moon.target.position.set(11, 0, 8);
  moon.castShadow = true;
  moon.shadow.mapSize.set(follow ? 1024 : 2048, follow ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 60 });
  moon.shadow.bias = -0.002;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);
  const lantern = new THREE.PointLight('#ffb45c', follow ? 26 : 0, 8, 1.6);
  if (follow) scene.add(lantern);
  // On the TV each clerk gets a faint pool of light on the floor, cheaper than sixteen real lamps.
  const glow = follow || lineup ? null : glowTexture(canvas.ownerDocument);

  const ringGeometry = new THREE.RingGeometry(0.52, 0.66, 28).rotateX(-Math.PI / 2);
  const ringMaterial = (colour, opacity) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false });
  const poolGeometry = new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2);
  const poolMaterial = new THREE.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
  const target = new THREE.Mesh(ringGeometry, ringMaterial('#ffffff', 0.9));
  target.visible = false;
  scene.add(target);
  // A wide gold ring on the floor marks each place that matters now.
  const placeGeometry = new THREE.RingGeometry(0.86, 1.04, 40).rotateX(-Math.PI / 2);
  const placeRings = [];
  // Gaze: a flat fan on the floor in front of the captain.
  const gaze = new THREE.Mesh(new THREE.CircleGeometry(6, 24, Math.PI / 2 - 50 * Math.PI / 180, 100 * Math.PI / 180).rotateX(-Math.PI / 2).rotateY(Math.PI),
    ringMaterial('#ff5a3c', 0.32));
  const officer = createCaptain({ close: follow });
  const captain = officer.group;
  // It only falls on the palace floor, never on the night outside the door.
  renderer.localClippingEnabled = true;
  gaze.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 24)];
  captain.add(gaze);
  gaze.position.y = 0.06;
  captain.visible = false;
  scene.add(captain);

  const herod = createHerod({ close: follow });
  herod.group.position.set(22.3, STUDY_HEIGHT, -5);
  herod.group.visible = false;
  scene.add(herod.group);

  const clerks = new Map();
  const items = new Map();
  let map = mapOf();
  const centre = new THREE.Vector3(...map.centre);
  let reveal = 0;
  let zoomed = 1;
  const point = new THREE.Vector3();
  let width = 1;
  let height = 1;
  let still = false;
  let clock = 0;
  let sharpness = 1;
  let slow = 0;
  let steps = 0;

  /** Older phones and TVs trade sharpness, then shadows, for smooth walking. */
  function keepUp(seconds) {
    // A device far behind gets relief within a dozen frames. One stutter changes nothing.
    slow = Math.max(0, slow + (seconds >= 0.09 ? 4 : seconds > 0.03 ? 1 : -1));
    if (slow < 45 || steps >= 3) return;
    slow = 0;
    steps++;
    if (steps === 2) {
      renderer.shadowMap.enabled = moon.castShadow = false;
    } else {
      renderer.setPixelRatio(Math.max(0.6, sharpness * (steps === 1 ? 0.7 : 0.5)));
      renderer.setSize(width, height, false);
    }
  }

  const paler = new THREE.Color();
  /** `late` is how late the host says it is, from 0 to 1. */
  function paint(late) {
    for (const [colour, name] of [[scene.background, 'air'], [sky.color, 'sky'], [sky.groundColor, 'ground'], [moon.color, 'moon']]) colour.set(DEEP_NIGHT[name]).lerp(paler.set(LAST_NIGHT[name]), late);
    sky.intensity *= 1 + 0.55 * late;
    moon.intensity *= 1 + 0.2 * late;
    town?.paint(late);
  }
  /** Show the palace or the town. The town is built the first time it is wanted, and neither is ever thrown away. */
  function enter(outside, part, late = 0) {
    if (outside && !town) {
      town = createTown({ close: follow });
      scene.add(town.group);
    }
    if (town) town.group.visible = outside;
    indoors.visible = !outside;
    // Part one is the palace on a working evening, and the town has the whole sky over it.
    sky.intensity = skylight * (outside ? 1.35 : part === 1 ? 1.2 : 1);
    moon.intensity = moonlight * (outside ? 1.35 : 1);
    paint(late);
  }
  /** Houses hide the ground behind them, so a ring back there is drawn over everything. Says whether this is such a place. */
  function mark(mesh, { x, z }) {
    const over = map.id === 'town' && behindHouse(x, z);
    mesh.material.depthTest = !over;
    mesh.renderOrder = over ? 3 : 0;
    return over;
  }

  function removeClerk(look, clerk) {
    scene.remove(clerk.group);
    clerk.person.dispose();
    clerk.ring.material.dispose();
    clerk.shape.dispose();
    clerks.delete(look);
  }

  function placeClerks({ clerks: list, floor }, seconds) {
    const present = new Set();
    for (const data of list) {
      present.add(data.look);
      let clerk = clerks.get(data.look);
      if (clerk && clerk.style !== data.style) {
        removeClerk(data.look, clerk);
        clerk = null;
      }
      if (!clerk) {
        const person = createClerk(data.look, { close: follow, style: data.style });
        const { group } = person;
        const shape = createShape(group, LOOKS[data.look].colour);
        const ring = new THREE.Mesh(ringGeometry, ringMaterial(LOOKS[data.look].colour, 0.85));
        ring.position.y = 0.04;
        group.add(ring);
        if (glow) {
          const pool = new THREE.Mesh(poolGeometry, poolMaterial);
          pool.position.y = 0.03;
          group.add(pool);
        }
        group.scale.setScalar(follow ? 1 : 1.18);
        scene.add(group);
        clerk = { group, person, ring, shape, style: data.style, x: data.x, z: data.z, d: data.d };
        clerks.set(data.look, clerk);
      }
      const jump = Math.hypot(data.x - clerk.x, data.z - clerk.z) > 1.7 || !sameFloor(data, clerk, map);
      // The clerk you steer is already predicted. Other clerks ease between packets.
      const ease = jump || data.exact ? 1 : smooth(16, seconds);
      clerk.x += (data.x - clerk.x) * ease;
      clerk.z += (data.z - clerk.z) * ease;
      clerk.d = turnTowards(clerk.d, data.d, smooth(14, seconds));
      clerk.group.position.set(clerk.x, map.heightAt(clerk.x, clerk.z), clerk.z);
      clerk.group.rotation.y = clerk.d;
      // Three people can each hold a thread, and the floor knows whose is whose.
      const item = data.i === 'thread' ? `thread${Math.max(0, floor?.h?.indexOf(data.look) ?? 0)}` : data.i;
      clerk.shape.show(mark(clerk.ring, clerk));
      clerk.person.update({ walking: Boolean(data.w), badge: data.b, item }, seconds, clock, still);
    }
    for (const [look, clerk] of clerks) if (!present.has(look)) removeClerk(look, clerk);
  }

  function placeItems(list) {
    for (const [id, item] of items) if (!list.some(entry => entry.id === id)) {
      scene.remove(item.group);
      item.thing.dispose();
      item.ring.material.dispose();
      item.shape.dispose();
      items.delete(id);
    }
    for (const { id, x, z } of list) {
      let item = items.get(id);
      if (!item) {
        const group = new THREE.Group();
        const thing = createItem(id.replace(/\d+$/, ''), { close: follow });
        const ring = new THREE.Mesh(ringGeometry, ringMaterial(C.gold, 0.9));
        thing.group.scale.setScalar(follow ? 1.2 : 1.6);
        ring.position.y = 0.05;
        group.add(thing.group, ring);
        scene.add(group);
        item = { group, thing, ring, shape: createShape(thing.group, '#e8efff') };
        items.set(id, item);
      }
      item.group.position.set(x, map.heightAt(x, z), z);
      item.shape.show(mark(item.ring, item.group.position));
      if (item.thing.stands) continue;
      item.thing.group.position.y = still ? 0.35 : 0.4 + Math.sin(clock * 3) * 0.1;
      item.thing.group.rotation.y = still ? 0.6 : clock * 1.2;
    }
  }

  /** `bring` lists the places that something in a clerk's hands belongs to. Their rings are larger, and may be a bare spot. */
  function placePlaces(places, bring) {
    const ids = [...new Set([...places, ...bring])];
    while (placeRings.length < ids.length) {
      const ring = new THREE.Mesh(placeGeometry, ringMaterial(C.gold, 0.8));
      placeRings.push(ring);
      scene.add(ring);
    }
    placeRings.forEach((ring, n) => {
      const id = ids[n];
      const spot = Array.isArray(id) ? { x: id[0], z: id[1] } : map.stations.find(station => station.id === id);
      ring.visible = Boolean(spot);
      if (!spot) return;
      ring.position.set(spot.x, map.heightAt(spot.x, spot.z) + 0.06, spot.z);
      mark(ring, spot);
      const wanted = bring.includes(id);
      // Save the pulse for an actual delivery. Ordinary floor rings remain quiet landmarks.
      ring.material.opacity = wanted ? (still ? 0.8 : 0.7 + Math.sin(clock * 2.5) * 0.2) : 0.48;
      ring.material.color.set(wanted ? '#ffe9a0' : C.gold);
      ring.scale.setScalar(!wanted ? 1 : still ? 1.3 : 1.3 + Math.sin(clock * 4) * 0.14);
    });
  }

  function frameCamera(focus, zoom) {
    const aspect = width / height;
    if (lineup) {
      camera.aspect = aspect;
      camera.position.set(18.6, 4.7, 20.5);
      camera.lookAt(18.6, 4.45, 4);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return;
    }
    // The TV steps back as the study opens above the hall.
    const tall = follow ? phoneTall(aspect) : Math.max(20.4, 30.6 / aspect) + reveal * 2.4;
    camera.top = tall / 2;
    camera.bottom = -tall / 2;
    camera.right = tall * aspect / 2;
    camera.left = -camera.right;
    camera.position.copy(focus).addScaledVector(TOWARDS_CAMERA, 50);
    camera.lookAt(focus);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  return {
    setStill(value) { still = value; },
    resize(nextWidth, nextHeight, ratio) {
      width = Math.max(1, nextWidth);
      height = Math.max(1, nextHeight);
      sharpness = ratio;
      renderer.setPixelRatio(steps ? Math.max(0.6, ratio * (steps < 3 ? 0.7 : 0.5)) : ratio);
      renderer.setSize(width, height, false);
    },
    /** `view` is the merged picture for this frame: part, clerks, items, places, captain, locks, open, lit. A phone looks at its own clerk unless it gets a `focus`. */
    draw(view, elapsed, { self, prompt, zoom = 1, focus } = {}) {
      // A first frame can be stamped before the palace finished building. Time never runs backwards here.
      const seconds = Math.max(0, elapsed);
      clock += seconds;
      keepUp(seconds);
      map = mapOf(view.part);
      const outside = map.id === 'town';
      enter(outside, view.part, view.late);
      placeClerks(view, seconds);
      placeItems(view.items);
      placePlaces(view.places ?? [], view.bring ?? []);
      captain.visible = Boolean(view.captain) && !outside;
      if (view.captain) {
        const { x, z, d } = view.captain;
        const near = Math.hypot(captain.position.x - x, captain.position.z - z) < 3;
        captain.position.x += (x - captain.position.x) * (near ? smooth(16, seconds) : 1);
        captain.position.z += (z - captain.position.z) * (near ? smooth(16, seconds) : 1);
        captain.position.y = map.heightAt(captain.position.x, captain.position.z);
        captain.rotation.y = near ? turnTowards(captain.rotation.y, d, smooth(16, seconds)) : d;
        officer.update(seconds, clock, still);
      }
      if (outside) town.update(view, seconds, clock, still, follow ? self : null);
      else for (const part of [palace, furniture, mosaic, cords]) part.update(view, seconds, clock, still);
      cords.group.visible = view.part === 1;
      herod.group.visible = Boolean(view.study) && !outside;
      if (herod.group.visible) herod.update({ mood: view.herod ?? 'asleep' }, seconds, clock, still);
      if (!follow) {
        reveal = outside ? 0 : reveal + (Number(Boolean(view.study)) - reveal) * (still ? 1 : smooth(1.6, seconds));
        centre.set(map.centre[0], map.centre[1] + reveal * 1.2, map.centre[2]);
      }
      const spot = prompt?.startsWith('thread') ? view.floor && threadSpot(view.floor, Number(prompt.slice(6)), self)
        : prompt && (items.get(prompt)?.group.position ?? map.stations.find(({ id }) => id === prompt));
      target.visible = Boolean(spot);
      if (spot) {
        mark(target, spot);
        target.position.set(spot.x, map.heightAt(spot.x, spot.z) + 0.07, spot.z);
        target.scale.setScalar(still ? 1.2 : 1.2 + Math.sin(clock * 5) * 0.12);
      }
      if (follow && self) {
        const y = map.heightAt(self.x, self.z);
        lantern.position.set(self.x + 0.4, y + 2.1, self.z + 0.4);
        // Behind a house it would only bleach the roof that hides them.
        lantern.intensity += ((outside && behindHouse(self.x, self.z) ? 5 : 26) - lantern.intensity) * (still ? 1 : smooth(8, seconds));
        const [x, z] = map.lookAt(self.x, self.z);
        if (focus) point.set(...focus); else point.set(x, y + 0.6, z);
        centre.lerp(point, centre.distanceTo(point) > 6 ? 1 : smooth(9, seconds));
      }
      zoomed += (zoom - zoomed) * (still ? 1 : smooth(5, seconds));
      frameCamera(centre, zoomed);
      try { renderer.render(scene, camera); } catch (error) {
        // It may have stopped half way through the shadows, and would paint every later picture there too.
        renderer.setRenderTarget(null);
        renderer.resetState();
        throw error;
      }
    },
    /** Build the town and send it to the graphics card while something else covers the picture. */
    prepare() {
      enter(true, 3);
      // Everybody stands behind a house for this one picture, so that they and their shapes are ready too.
      const [x, z] = [9.5, 5.2];
      town.update({ patrols: PATROLS.map(({ kind }) => [kind, x, z, 0]), family: [x, z, 0, 0] }, 0, clock, still, null);
      renderer.render(scene, camera);
      enter(map.id === 'town', 1);
    },
    /** Canvas position in CSS pixels for a point above the floor. */
    project(x, z, lift) {
      point.set(x, map.heightAt(x, z) + lift, z).project(camera);
      return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height };
    },
    /** Draw calls and triangles in the last frame, for keeping the artwork within budget. */
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    clerkAt: look => clerks.get(look),
    isLost: () => renderer.getContext().isContextLost(),
    dispose() {
      scene.traverse(node => {
        node.geometry?.dispose();
        for (const material of [node.material ?? []].flat()) { material.map?.dispose(); material.normalMap?.dispose(); material.roughnessMap?.dispose(); material.dispose(); }
        if (node.isLight) node.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

