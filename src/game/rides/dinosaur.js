// DINOSAUR: a jeep ride in DinoLand, for a girl who loves T-Rexes. Behind a
// warm amber museum front with a big footprint on it, the family rides a
// time-travel jeep along a jungle trail at night, past glowing ferns and
// gentle giant dinosaurs (a long-necked grazer, triceratops, stegosaurus,
// duck-billed parasaurolophus and little raptors) and, at the end, a big
// friendly T-Rex who roars hello and waves. Never scary: every dinosaur is a
// bright, friendly colour and nothing chases anyone. Tap the wand as you pass
// each dinosaur to take its photo (with a flash); lean to catch glowing amber.
// Built under the park, behind the soft fade, like the small world (whose shape
// this shares through rides/pirates.js). The real ride's name, as plain text.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, at DinoLand's east side.
export const DINO_RIDE = { x: -360, z: 170 };
const R = { x: -360, y: -380, z: 170 }; // the jungle, deep under the park
// The dinosaurs along the trail, and the big friendly T-Rex at the end. Kit models from rides/jungle.js, painted bright.
const DINOS = [
  { file: 'Parasaurolophus', height: 4.2, coat: { Green: '#5fd0a8', LightGreen: '#c9f5d6', LightYellow: '#fff3b0', Red: '#ff8f7a' } },
  { file: 'Triceratops', height: 3.2, coat: { Purple: '#b98cff', LightBrown: '#fff0d8', Brown: '#8a63d6' } },
  { file: 'Stegosaurus', height: 3.6, coat: { DarkBrown: '#ff9f5a', LightBrown: '#ffe9c4', Brown: '#ffc24a' } },
  { file: 'Velociraptor', height: 1.8, coat: {} },
  { file: 'Triceratops', height: 2.2, coat: { Purple: '#ff8fb8', LightBrown: '#fff0e4', Brown: '#e0679a' } },
  { file: 'TRex', height: 7.5, coat: {} },
];
// The canal: [x, z] from the middle of the room, round its six corners.
const PATH = [[-24, -2], [-20, -14], [-6, -17], [6, -12], [18, -17], [27, -6], [24, 8], [12, 15], [0, 10], [-12, 16], [-24, 11]];
const START = 1;
const LEVELS = [
  { name: 'Dino Trail', icon: '🦕', speed: 2.6, notes: 10, spacing: 8 },
  { name: 'Photo Safari', icon: '📸', speed: 3.1, notes: 14, spacing: 6.5 },
  { name: 'T-Rex Night', icon: '🦖', speed: 3.6, notes: 18, spacing: 5.2 },
];
const MAX_NOTES = 18;
// The shanty the pirates sing: a jolly tune of our own (semitones above C).
const TUNE = [7, 7, 12, 12, 11, 9, 7, 4, 5, 7, 9, 7, 4, 2];
const SKIN = ['#f6d3b8', '#e8b48f', '#c98a5e', '#a86a42', '#7a4a2c', '#5a3420'];
const BRIGHT = ['#ff6fa8', '#ffcf3a', '#5fd0ff', '#7ee07a', '#b98aff', '#ff8a5a', '#ffffff'];

function makePirate(i) {
  const pirate = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: SKIN[(i * 2 + 1) % SKIN.length] });
  const shirt = new THREE.MeshLambertMaterial({ color: ['#ffffff', '#f2e6cf', '#ffe6a0'][i % 3] });
  const stripe = new THREE.MeshLambertMaterial({ color: ['#e8475c', '#3b6fd6', '#5fae4a'][i % 3] });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a2230' });
  const boots = new THREE.MeshLambertMaterial({ color: '#3a2a20' });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.8, 14), shirt);
  body.position.y = 0.75;
  pirate.add(body);
  for (let k = 0; k < 3; k += 1) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.4 + k * 0.02, 0.41 + k * 0.02, 0.08, 14), stripe);
    band.position.y = 0.5 + k * 0.22;
    pirate.add(band);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skin);
  head.position.y = 1.42;
  const bandana = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), stripe);
  bandana.position.y = 1.45;
  pirate.add(head, bandana);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark);
    eye.position.set(side * 0.11, 1.46, 0.29);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.35, 0.34), boots);
    boot.position.set(side * 0.17, 0.18, 0.03);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), shirt);
    arm.position.set(side * 0.46, 0.9, 0);
    arm.rotation.z = side * 0.5;
    pirate.add(eye, boot, arm);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12, Math.PI), dark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 1.34, 0.3);
  pirate.add(smile);
  return mergeInside(pirate);
}

function makeBoat() {
  const boat = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: '#4a7a3a' });
  const trim = new THREE.MeshLambertMaterial({ color: '#f2c04a' });
  const gold = new THREE.MeshLambertMaterial({ color: '#ffd24a' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.6, 4.6), hull);
  base.position.y = 0.15;
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.6, 16, 1, false, -Math.PI / 2, Math.PI), hull);
  bow.position.set(0, 0.15, 2.3);
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.14, 4.66), trim);
  band.position.y = 0.4;
  boat.add(base, bow, band);
  for (const z of [1.1, -0.9]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.5), gold);
    bench.position.set(0, 0.5, z);
    boat.add(bench);
  }
  boat.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(boat);
}

export function createDinosaur({ scene, world, loader, models }) {
  // ---- the front: a warm amber museum with a big dinosaur footprint ----
  const F = DINO_RIDE;
  const front = new THREE.Group();
  const amber = new THREE.MeshLambertMaterial({ color: '#e8b45a' });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  put(new THREE.BoxGeometry(10, 5.5, 3), amber, 0, 2.75, 0);
  put(new THREE.CylinderGeometry(3, 3, 3, 24, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: '#d89a3a' }), 0, 5.5, 0).rotation.x = Math.PI / 2;
  put(new THREE.BoxGeometry(2.6, 3.2, 0.2), new THREE.MeshLambertMaterial({ color: '#4a3a2a' }), 0, 1.6, 1.55);
  // A three-toed footprint above the door.
  const print = new THREE.MeshLambertMaterial({ color: '#6a4a2a' });
  put(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 16), print, 0, 4.1, 1.56).rotation.x = Math.PI / 2;
  for (const a of [-0.5, 0, 0.5]) {
    const toe = put(new THREE.BoxGeometry(0.3, 1, 0.1), print, Math.sin(a) * 0.9, 4.1 + Math.cos(a) * 0.9, 1.56);
    toe.rotation.z = -a;
  }
  for (const x of [-3.6, 3.6]) {
    put(new THREE.CylinderGeometry(0.25, 0.3, 4.6, 8), new THREE.MeshLambertMaterial({ color: '#8a5a3a' }), x - Math.sign(x) * 2.4, 2.3, 2.3);
    const fern = put(new THREE.ConeGeometry(1.6, 2.4, 7), new THREE.MeshLambertMaterial({ color: '#3fae5a' }), x - Math.sign(x) * 2.4, 5.2, 2.3);
  }
  front.position.set(F.x, 0, F.z);
  front.rotation.y = Math.atan2(-24, -12); // facing DinoLand's middle, to the west
  mergeInside(front, [], true);
  scene.add(front);
  const facing = { x: Math.sin(front.rotation.y), z: Math.cos(front.rotation.y) };
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: F.x + Math.cos(front.rotation.y) * i * 2, z: F.z - Math.sin(front.rotation.y) * i * 2, r: 1.6 });
  const gate = { x: F.x + facing.x * 4.2, z: F.z + facing.z * 4.2 };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('DINOSAUR', { width: 5, height: 3.6, color: '#d8743c' });
  sign.position.set(gate.x + Math.cos(front.rotation.y) * 5.6, 0, gate.z - Math.sin(front.rotation.y) * 5.6);
  sign.rotation.y = front.rotation.y;
  scene.add(sign);

  // ---- the room, with its canal (drawn only while the ride is on) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const room = new THREE.Group();
  room.position.set(R.x, R.y, R.z);
  const flat = (color, options) => new THREE.MeshLambertMaterial({ color, fog: false, ...options }); // (indoors: no haze)
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    room.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#2a4a2a'), 0, -0.2, 0);
  // Walls in soft stripes, a ceiling of pale blue with gold stars.
  // Night in the jungle: deep green walls and sky, tall trees and glowing ferns along the edges.
  for (const z of [-23, 23]) add(new THREE.BoxGeometry(70, 20, 0.4), flat('#1a3a3a'), 0, 10, z);
  for (const x of [-35, 35]) add(new THREE.BoxGeometry(0.4, 20, 46), flat('#1a3a3a'), x, 10, 0);
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#101e3a'), 0, 20, 0);
  for (let i = 0; i < 22; i += 1) {
    const x = -33 + (i % 11) * 6.6;
    const z = i < 11 ? -20.5 : 20.5;
    add(new THREE.CylinderGeometry(0.5, 0.8, 12, 8), flat('#5a3a2a'), x, 6, z);
    add(new THREE.SphereGeometry(3.6, 10, 8), flat('#2f7a4a'), x, 13, z).scale.y = 0.5;
    const fern = add(new THREE.ConeGeometry(1.2, 2, 7), flat(['#5fe0a0', '#5fd0ff', '#b8f08a'][i % 3], { emissive: ['#2a8a5a', '#2a7aa0', '#6a9a3a'][i % 3], emissiveIntensity: 0.8 }), x + 2, 1, z + (i < 11 ? 2.5 : -2.5));
    fern.rotation.x = Math.PI;
  }
  // The canal: a ribbon of bright blue water along the path.
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(R.x + x, R.y + 0.12, R.z + z)), true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const UP = new THREE.Vector3(0, 1, 0);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  const frame = (s) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, f.position);
    curve.getTangentAt(u, f.forward);
    f.right.crossVectors(f.forward, UP).normalize();
    return f;
  };
  {
    const steps = 220;
    const positions = [];
    const index = [];
    for (let i = 0; i <= steps; i += 1) {
      frame((i / steps) * length);
      for (const side of [-1, 1]) {
        const p = f.position.clone().addScaledVector(f.right, side * 2.6);
        positions.push(p.x, p.y, p.z);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#8a6a4a', emissive: '#3a2a1a', emissiveIntensity: 0.3, side: THREE.DoubleSide, fog: false })));
  }

  // ---- six corners of the world, each with its own scenery and a group of dolls ----
  const corners = [];
  const CORNERS = DINOS.map((d) => d.file);
  const lanternSpots = [];
  const dinoSpots = [];
  CORNERS.forEach((kind, i) => {
    const s = START + 6 + ((i + 0.5) / CORNERS.length) * (length - 10);
    frame(s);
    const side = i % 2 ? 1 : -1;
    const at = f.position.clone().addScaledVector(f.right, side * (DINOS[i].height > 5 ? 8 : 6));
    const x = at.x - R.x;
    const z = at.z - R.z;
    add(new THREE.CylinderGeometry(4.2, 4.6, 0.3, 20), flat('#3a6a3a'), x, 0.15, z);
    for (let k = 0; k < 3; k += 1) {
      const glow = add(new THREE.ConeGeometry(0.7, 1.4, 6), flat('#7ef0b0', { emissive: '#3aa070', emissiveIntensity: 0.9 }), x + Math.cos(k * 2.2) * 3, 0.7, z + Math.sin(k * 2.2) * 3);
      lanternSpots.push([at.x + Math.cos(k * 2.2) * 3, R.y + 1, at.z + Math.sin(k * 2.2) * 3]);
    }
    dinoSpots.push({ at: at.clone(), face: Math.atan2(f.position.x - at.x, f.position.z - at.z) - side * 0.5, i });
    // The dolls, in a little ring at the front of the island.
    const dolls = [];
    const crew = 0;
    for (let k = 0; k < crew; k += 1) {
      const doll = makePirate(i * 5 + k);
      const a = -0.9 + (k / Math.max(1, crew - 1)) * 1.8;
      doll.position.set(at.x + Math.sin(a) * 2.6 * -side, R.y + (kind === 'ship' ? 2.1 : kind === 'fort' ? 3.1 : 0.5), at.z + Math.cos(a) * 2.6 - (kind === 'town' ? 0 : 1.6));
      doll.userData.base = doll.position.clone();
      const dx = f.position.x - doll.position.x;
      const dz = f.position.z - doll.position.z;
      doll.rotation.set(0, Math.atan2(dx, dz), 0);
      doll.userData.yaw = doll.rotation.y;
      inside.add(doll);
      dolls.push(doll);
    }
    const spark = at.clone().addScaledVector(f.right, -side * 2.4);
    spark.y = R.y + 3;
    corners.push({ s, kind, dolls, spark, sung: false, since: 0, i });
  });
  room.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });
  inside.add(mergeInside(room, [], true));
  // Warm glows for the lanterns.
  const lampGlow = makeGlow(Math.max(1, lanternSpots.length), { twinkle: 0.3, speed: 3, strength: 1 });
  lanternSpots.forEach(([lx, ly, lz], k) => {
    lampGlow.position.setXYZ(k, lx, ly, lz);
    lampGlow.color.setXYZ(k, 1, 0.75, 0.4);
    lampGlow.size.setX(k, 2.2);
    lampGlow.phase.setX(k, k * 0.13);
  });
  inside.add(lampGlow.points);
  // The dinosaurs themselves (kit models, painted bright) arrive a moment after the park opens.
  const trex = { root: null, happy: 0, arm: 0 };
  const dinoMixers = [];
  (async () => {
    if (!loader) return;
    const files = {};
    for (const spot of dinoSpots) {
      const kind = DINOS[spot.i];
      try {
        files[kind.file] = files[kind.file] || (await loader.loadAsync(`${models}/kit/dino/${kind.file}.glb`));
      } catch {
        continue;
      }
      const gltf = files[kind.file];
      const model = SkeletonUtils.clone(gltf.scene);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false;
        if (Object.keys(kind.coat).length) {
          const paint = (material) => new THREE.MeshLambertMaterial({ color: kind.coat[material.name] || '#ffffff', fog: false });
          o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
        }
      });
      const box = new THREE.Box3().setFromObject(model);
      model.scale.setScalar(kind.height / (box.max.y - box.min.y));
      const root = new THREE.Group();
      root.add(model);
      root.position.set(spot.at.x, R.y + 0.3, spot.at.z);
      root.rotation.set(0, spot.face, 0);
      inside.add(root);
      const mixer = new THREE.AnimationMixer(model);
      const idle = gltf.animations.find((c) => /idle/i.test(c.name));
      if (idle) mixer.clipAction(idle).play();
      mixer.update(spot.i * 0.7);
      dinoMixers.push(mixer);
      if (kind.file === 'TRex') trex.root = root;
    }
  })();
  const sparks = makeGlow(corners.length, { twinkle: 0.6, speed: 4, strength: 1 });
  corners.forEach((corner, i) => {
    sparks.position.setXYZ(i, corner.spark.x, corner.spark.y, corner.spark.z);
    sparks.color.setXYZ(i, 1, 0.85, 1);
    sparks.size.setX(i, 2.4);
    sparks.phase.setX(i, i * 0.2);
  });
  inside.add(sparks.points);
  // Twinkly lights all over the ceiling.
  const twinkles = makeGlow(60, { twinkle: 0.8, speed: 2, strength: 0.9 });
  for (let i = 0; i < 60; i += 1) {
    twinkles.position.setXYZ(i, R.x - 32 + ((i * 37) % 64), R.y + 17.5, R.z - 21 + ((i * 23) % 42));
    twinkles.color.setXYZ(i, 1, 0.97, 0.85);
    twinkles.size.setX(i, 1.4);
    twinkles.phase.setX(i, (i * 0.37) % 1);
  }
  inside.add(twinkles.points);

  // ---- music notes to catch ----
  const noteMat = new THREE.MeshBasicMaterial({ color: '#ffb84a' });
  const notes = [];
  for (let i = 0; i < MAX_NOTES; i += 1) {
    const note = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), noteMat);
    gem.scale.y = 1.4;
    note.add(gem);
    note.visible = false;
    inside.add(note);
    notes.push({ note, s: 0, side: 1, live: false, used: false });
  }
  const noteGlow = makeGlow(MAX_NOTES, { twinkle: 0.4, speed: 3, strength: 1 });
  notes.forEach((n, i) => {
    noteGlow.color.setXYZ(i, 1, 0.85, 0.4);
    noteGlow.size.setX(i, 0);
    noteGlow.phase.setX(i, i * 0.11);
  });
  inside.add(noteGlow.points);
  const setNote = (n, i, on) => {
    n.live = on;
    n.note.visible = on;
    noteGlow.size.setX(i, on ? 1.6 : 0);
    noteGlow.size.needsUpdate = true;
  };

  function layOut(level) {
    let s = START + 8;
    let side = 1;
    let count = 0;
    notes.forEach((n, i) => {
      n.used = i < level.notes && s < length - 4;
      if (n.used) {
        frame(s);
        n.s = s;
        n.side = side;
        n.note.position.copy(f.position).addScaledVector(f.right, side * 1.5);
        n.note.position.y += 1.6;
        noteGlow.position.setXYZ(i, n.note.position.x, n.note.position.y, n.note.position.z);
        count += 1;
        side = (i + 1) % 2 ? side : -side;
        s += level.spacing;
      }
      setNote(n, i, n.used);
    });
    noteGlow.position.needsUpdate = true;
    corners.forEach((corner) => {
      corner.sung = false;
      sparks.size.setX(corner.i, 2.4);
    });
    sparks.size.needsUpdate = true;
    return count + corners.length * 2;
  }

  const boat = makeBoat();
  inside.add(boat);
  const keeper = levelKeeper('omft.dinosaur', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'photos and amber' });
  const state = { s: START, speed: 0, lean: 0, points: 0, possible: 1, travelled: 0, done: false, caught: 0, auto: false };
  const place = (t) => {
    frame(state.s);
    boat.position.copy(f.position).addScaledVector(f.right, state.lean * 0.5);
    boat.position.y += Math.sin(t * 1.6) * 0.05;
    boat.rotation.set(0, Math.atan2(f.forward.x, f.forward.z), Math.sin(t * 1.2) * 0.03 - state.lean * 0.05);
  };
  place(0);
  const seat = new THREE.Vector3();
  const SEATS = [[-0.42, 1.1], [0.42, 1.1], [-0.42, -0.9], [0.42, -0.9]];

  return {
    id: 'dinosaur',
    name: 'DINOSAUR',
    icon: '🦖',
    gate,
    exit: { x: gate.x + facing.x * 1.8, z: gate.z + facing.z * 1.8, yaw: Math.atan2(facing.x, facing.z) },
    teleports: true,
    seconds: 150,
    hint: 'Tap your wand to take a photo of each dinosaur, and lean to catch the glowing amber! Watch out for a big friendly T-Rex!',
    score: () => `📸 ${state.points}`,
    summary: () => (state.points === 1 ? 'You scored 1 point!' : `You scored ${state.points} points!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, riding) {
      marker.idle(time, riding);
    },

    begin({ people }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: START, speed: 0, lean: 0, points: 0, travelled: 0, done: false, caught: 0 });
      state.possible = layOut(level);
      place(0);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = length - 2;
      const left = total - state.travelled;
      let want = level.speed;
      if (state.travelled < 3) want = Math.min(want, 0.8 + state.travelled);
      if (left < 6) want = Math.max(0.5, left * 0.6);
      state.speed += (want - state.speed) * Math.min(1, dt * 2);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;
      const here = state.s;

      let lean = move.x;
      let wave = tap;
      if (state.auto) {
        let nearest = Infinity;
        for (const n of notes) {
          const gap = n.used && n.live ? n.s - here : -99;
          if (gap > -1.2 && gap < nearest) {
            nearest = gap;
            lean = n.side;
          }
        }
        wave = corners.some((c) => !c.sung && Math.abs(c.s - here) < 2);
      }
      state.lean += (lean - state.lean) * Math.min(1, dt * 6);
      place(t);
      if (tap) {
        audio.chime(Math.floor(Math.random() * 6));
        burst(boat.position.x, boat.position.y + 2.2, boat.position.z, 12, { speed: 2.5, size: 0.28, span: 0.7, color: new THREE.Color('#ff9ac0') });
      }
      for (const mixer of dinoMixers) mixer.update(dt);
      if (trex.root) {
        trex.happy = Math.max(0, trex.happy - dt);
        trex.root.position.y = R.y + 0.3 + (trex.happy > 0 ? Math.abs(Math.sin(t * 8)) * 0.4 : 0);
      }
      corners.forEach((corner) => {
        const gap = corner.s - here;
        if (!corner.sung && wave && gap > -5 && gap < 6) {
          corner.sung = true;
          corner.since = t;
          state.points += 2;
          sparks.size.setX(corner.i, 0);
          sparks.size.needsUpdate = true;
          // The pirates sing a few notes of the shanty; the dog barks happily; the chests burst with gold.
          TUNE.slice((corner.i * 3) % 8, ((corner.i * 3) % 8) + 6).forEach((step, k) => setTimeout(() => audio.chime(step % 12), k * 170));
          // A photo! A flash, a click, and the dinosaur says hello.
          audio.clack();
          setTimeout(() => audio.clack(), 70);
          if (corner.kind === 'TRex') {
            audio.roar();
            trex.happy = 2.5;
          } else audio.boing();
          burst(corner.spark.x, corner.spark.y, corner.spark.z, 50, { speed: 6, size: 0.6, span: 0.5, color: new THREE.Color('#ffffff') });
          burst(corner.spark.x, corner.spark.y, corner.spark.z, 34, { speed: 3.5, size: 0.36, span: 1, color: new THREE.Color(BRIGHT[corner.i % BRIGHT.length]) });
        }
        // Dancing: a spin and a hop for a few seconds after they sing, a gentle sway otherwise.
        const dancing = corner.sung && t - corner.since < 4;
        corner.dolls.forEach((doll, k) => {
          const { base, yaw } = doll.userData;
          doll.position.y = base.y + (dancing ? Math.abs(Math.sin(t * 8 + k)) * 0.45 : 0);
          doll.rotation.set(0, yaw + (dancing ? (t - corner.since) * 6 : Math.sin(t * 2 + k) * 0.25), 0);
        });
      });
      notes.forEach((n, i) => {
        if (!n.used || !n.live) return;
        n.note.rotation.y = t * 2 + i;
        if (Math.abs(n.s - here) < 1.2 && state.lean * n.side > 0.35) {
          setNote(n, i, false);
          state.caught += 1;
          state.points += 1;
          audio.chime(state.caught - 1);
          burst(n.note.position.x, n.note.position.y, n.note.position.z, 16, { speed: 2.6, size: 0.3, span: 0.8, color: new THREE.Color('#ff9ac0') });
        }
      });

      people.forEach((person, i) => {
        const [side, back] = SEATS[i % SEATS.length];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, back).applyAxisAngle(UP, boat.rotation.y).add(boat.position);
        person.root.position.copy(seat);
        person.heading = boat.rotation.y;
        person.root.rotation.set(0, boat.rotation.y, 0);
      });
    },

    view(t, ctx, position, look) {
      frame(state.s - 7.5);
      position.copy(f.position);
      position.y += 4;
      frame(state.s + 4);
      look.copy(f.position);
      look.y += 1.2;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      notes.forEach((n, i) => setNote(n, i, false));
      state.s = START;
      place(0);
    },
  };
}
