/** The palace in three dimensions. The TV frames all of it and a phone follows one clerk. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { C, smooth } from './kit.mjs';
import { createPalace } from './palace.mjs';
import { createFurniture } from './furniture.mjs';
import { createCaptain, createClerk, createItem } from './people.mjs';
import { STATIONS, heightAt } from './world.mjs';

const VIEW = new THREE.Vector3(1, 0.86, 1).normalize();
const turnTowards = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

export function createStage(canvas, { follow = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = follow ? 0.85 : 0.95;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.night);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  const palace = createPalace({ close: follow });
  const furniture = createFurniture({ close: follow });
  scene.add(palace.group, furniture.group);

  scene.add(new THREE.HemisphereLight('#a9c1f0', '#3b2a35', follow ? 0.95 : 1.35));
  const moon = new THREE.DirectionalLight('#ffe9c4', follow ? 1.15 : 1.75);
  moon.position.set(20, 22, 10);
  moon.target.position.set(11, 0, 8);
  moon.castShadow = true;
  moon.shadow.mapSize.set(follow ? 1024 : 2048, follow ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 50 });
  moon.shadow.bias = -0.002;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);
  const lantern = new THREE.PointLight('#ffc46b', follow ? 22 : 0, 8.5, 1.5);
  if (follow) scene.add(lantern);

  const ringGeometry = new THREE.RingGeometry(0.52, 0.66, 28).rotateX(-Math.PI / 2);
  const ringMaterial = (colour, opacity) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false });
  const target = new THREE.Mesh(ringGeometry, ringMaterial('#ffffff', 0.9));
  target.visible = false;
  scene.add(target);
  // Gaze: a flat fan on the floor in front of the captain.
  const gaze = new THREE.Mesh(new THREE.CircleGeometry(6, 24, Math.PI / 2 - 50 * Math.PI / 180, 100 * Math.PI / 180).rotateX(-Math.PI / 2).rotateY(Math.PI),
    ringMaterial('#ff5a3c', 0.32));
  const officer = createCaptain();
  const captain = officer.group;
  captain.add(gaze);
  gaze.position.y = 0.06;
  captain.visible = false;
  scene.add(captain);

  const clerks = new Map();
  const items = new Map();
  const centre = new THREE.Vector3(12.3, 2.1, 7.7);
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
    slow = Math.max(0, slow + (seconds > 0.03 ? 1 : -1));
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

  function placeClerks(list, seconds) {
    const present = new Set();
    for (const data of list) {
      present.add(data.look);
      let clerk = clerks.get(data.look);
      if (!clerk) {
        const person = createClerk(data.look, { close: follow });
        const { group } = person;
        const ring = new THREE.Mesh(ringGeometry, ringMaterial(LOOKS[data.look].colour, 0.85));
        ring.position.y = 0.04;
        group.add(ring);
        group.scale.setScalar(follow ? 1 : 1.18);
        scene.add(group);
        clerk = { group, person, ring, x: data.x, z: data.z, d: data.d };
        clerks.set(data.look, clerk);
      }
      const jump = Math.hypot(data.x - clerk.x, data.z - clerk.z) > 2.5;
      // The clerk you steer is already predicted. Other clerks ease between packets.
      const ease = jump || data.exact ? 1 : smooth(16, seconds);
      clerk.x += (data.x - clerk.x) * ease;
      clerk.z += (data.z - clerk.z) * ease;
      clerk.d = turnTowards(clerk.d, data.d, smooth(14, seconds));
      clerk.group.position.set(clerk.x, heightAt(clerk.x, clerk.z), clerk.z);
      clerk.group.rotation.y = clerk.d;
      clerk.person.update({ walking: Boolean(data.w), badge: data.b, item: data.i }, seconds, clock, still);
    }
    for (const [look, clerk] of clerks) if (!present.has(look)) {
      scene.remove(clerk.group);
      clerk.person.dispose();
      clerk.ring.material.dispose();
      clerks.delete(look);
    }
  }

  function placeItems(list) {
    for (const [id, item] of items) if (!list.some(entry => entry.id === id)) {
      scene.remove(item.group);
      item.thing.dispose();
      item.ring.material.dispose();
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
        item = { group, thing, ring };
        items.set(id, item);
      }
      item.group.position.set(x, heightAt(x, z), z);
      item.thing.group.position.y = still ? 0.35 : 0.4 + Math.sin(clock * 3) * 0.1;
      item.thing.group.rotation.y = still ? 0.6 : clock * 1.2;
    }
  }

  function frameCamera(focus, zoom) {
    // World units across the picture. A phone held sideways shows about eighteen.
    const aspect = width / height;
    const tall = follow ? Math.max(9.5 / aspect, 8.2) : Math.max(20.4, 30.6 / aspect);
    camera.top = tall / 2;
    camera.bottom = -tall / 2;
    camera.right = tall * aspect / 2;
    camera.left = -camera.right;
    camera.position.copy(focus).addScaledVector(VIEW, 50);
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
    /** `view` is the merged picture for this frame: clerks, items, captain, locks, open, lit. */
    draw(view, seconds, { self, prompt, zoom = 1 } = {}) {
      clock += seconds;
      keepUp(seconds);
      placeClerks(view.clerks, seconds);
      placeItems(view.items);
      captain.visible = Boolean(view.captain);
      if (view.captain) {
        const { x, z, d } = view.captain;
        const near = Math.hypot(captain.position.x - x, captain.position.z - z) < 3;
        captain.position.x += (x - captain.position.x) * (near ? smooth(16, seconds) : 1);
        captain.position.z += (z - captain.position.z) * (near ? smooth(16, seconds) : 1);
        captain.position.y = heightAt(captain.position.x, captain.position.z);
        captain.rotation.y = near ? turnTowards(captain.rotation.y, d, smooth(16, seconds)) : d;
        officer.update(seconds, clock, still);
      }
      palace.update(view, seconds, clock, still);
      furniture.update(view, seconds, clock, still);
      const spot = prompt && (items.get(prompt)?.group.position ?? STATIONS.find(({ id }) => id === prompt));
      target.visible = Boolean(spot);
      if (spot) {
        target.position.set(spot.x, heightAt(spot.x, spot.z) + 0.07, spot.z);
        target.scale.setScalar(still ? 1.2 : 1.2 + Math.sin(clock * 5) * 0.12);
      }
      if (follow && self) {
        const y = heightAt(self.x, self.z);
        lantern.position.set(self.x + 0.4, y + 2.1, self.z + 0.4);
        point.set(self.x, y + 0.6, self.z);
        centre.lerp(point, centre.distanceTo(point) > 6 ? 1 : smooth(9, seconds));
      }
      frameCamera(centre, zoom);
      renderer.render(scene, camera);
    },
    /** Canvas position in CSS pixels for a point above the floor. */
    project(x, z, lift) {
      point.set(x, heightAt(x, z) + lift, z).project(camera);
      return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height };
    },
    /** Draw calls and triangles in the last frame, for keeping the artwork within budget. */
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    clerkAt: look => clerks.get(look),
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

