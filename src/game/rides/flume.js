// Bayou Splash: a log flume in Frontierland. Behind a wooden mill with a
// turning water wheel, a hollow-log boat floats through a warm evening bayou
// of lily pads, mossy trees, fireflies and friendly frogs, climbs a long lift
// hill... and splashes down a big drop into the pond! Tap the wand as you pass
// the frogs and they jump and sing; lean to catch the fireflies. Built under
// the park, behind the soft fade, like the small world (whose shape this shares).

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, in Frontierland's south-west corner.
export const FLUME = { x: -86, z: -24 };
const R = { x: -86, y: -340, z: -24 }; // the bayou, deep under the park
// The flume: [x, height, z] from the middle of the room. Through the bayou, up the lift hill
// on the far side, and down the big drop into the pond.
const PATH = [[-24, 0, -2], [-20, 0, -14], [-6, 0, -17], [6, 0, -12], [16, 1.5, -15], [24, 5, -9], [27, 9, 0], [22, 9.4, 8], [12, 4, 12], [4, 0, 11], [-6, 0, 9], [-14, 0, 15], [-24, 0, 11]];
const START = 1;
const LEVELS = [
  { name: 'Firefly Float', icon: '✨', speed: 2.6, notes: 10, spacing: 8 },
  { name: 'Frog Chorus', icon: '🐸', speed: 3.1, notes: 14, spacing: 6.5 },
  { name: 'Big Splash', icon: '💦', speed: 3.6, notes: 18, spacing: 5.2 },
];
const MAX_NOTES = 18;
// What the frogs sing: a bouncy little tune of our own (semitones above C).
const TUNE = [0, 0, 7, 7, 9, 7, 4, 4, 2, 4, 0, 7, 5, 4];
const SKIN = ['#f6d3b8', '#e8b48f', '#c98a5e', '#a86a42', '#7a4a2c', '#5a3420'];
const BRIGHT = ['#ff6fa8', '#ffcf3a', '#5fd0ff', '#7ee07a', '#b98aff', '#ff8a5a', '#ffffff'];

function makeFrog(i) {
  const frog = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: ['#5fbf4a', '#7ed05a', '#4aa86a'][i % 3] });
  const belly = new THREE.MeshLambertMaterial({ color: '#d8f0a0' });
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a2230' });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 18, 1, false, 0.3, Math.PI * 2 - 0.6), new THREE.MeshLambertMaterial({ color: '#3f9a4a' }));
  pad.position.y = 0.03;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), skin);
  body.scale.set(1.1, 0.75, 1);
  body.position.y = 0.38;
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), belly);
  tummy.scale.set(1, 0.7, 0.5);
  tummy.position.set(0, 0.34, 0.26);
  frog.add(pad, body, tummy);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), white);
    eye.position.set(side * 0.2, 0.7, 0.18);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), dark);
    dot.position.set(side * 0.2, 0.72, 0.31);
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skin);
    leg.scale.set(1, 0.6, 1.4);
    leg.position.set(side * 0.36, 0.18, -0.05);
    frog.add(eye, dot, leg);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 14, Math.PI), dark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.42, 0.42);
  frog.add(smile);
  return mergeInside(frog);
}

function makeBoat() {
  const boat = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: '#9a6a42' });
  const trim = new THREE.MeshLambertMaterial({ color: '#7a4a2a' });
  const gold = new THREE.MeshLambertMaterial({ color: '#c8a070' });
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

export function createFlume({ scene, world }) {
  // ---- the front: a wooden mill with a turning water wheel ----
  const F = FLUME;
  const front = new THREE.Group();
  const plank = new THREE.MeshLambertMaterial({ color: '#a8703e' });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  // In its own frame: +z toward the way in, x across.
  put(new THREE.BoxGeometry(8, 5, 4), plank, 0, 2.5, 0);
  const roof = put(new THREE.ConeGeometry(6, 3, 4), new THREE.MeshLambertMaterial({ color: '#5a6a4a' }), 0, 6.5, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.7;
  put(new THREE.BoxGeometry(2.4, 3, 0.2), new THREE.MeshLambertMaterial({ color: '#3a2a20' }), 0, 1.5, 2.05);
  for (const x of [-2.6, 2.6]) put(new THREE.BoxGeometry(1.2, 1.2, 0.2), new THREE.MeshLambertMaterial({ color: '#ffd98a', emissive: '#ffb84a', emissiveIntensity: 0.6 }), x, 3.4, 2.05);
  // The water wheel on the side, kept out of the merge so it can turn.
  const wheel = new THREE.Group();
  const rimMat = new THREE.MeshLambertMaterial({ color: '#7a4a2a' });
  for (const side of [-0.4, 0.4]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 6, 24), rimMat);
    rim.position.x = side;
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
  }
  for (let i = 0; i < 10; i += 1) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), rimMat);
    const a = (i / 10) * Math.PI * 2;
    paddle.position.set(0, Math.sin(a) * 2.4, Math.cos(a) * 2.4);
    paddle.rotation.x = a;
    wheel.add(paddle);
  }
  wheel.position.set(4.6, 2.6, 0);
  front.add(wheel);
  front.position.set(F.x, 0, F.z);
  front.rotation.y = Math.atan2(8, -19); // facing Frontierland's middle, to the north-east
  mergeInside(front, [wheel], true);
  scene.add(front);
  const facing = { x: Math.sin(front.rotation.y), z: Math.cos(front.rotation.y) };
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: F.x + Math.cos(front.rotation.y) * i * 1.8, z: F.z - Math.sin(front.rotation.y) * i * 1.8, r: 1.8 });
  world.colliders.push({ x: F.x + Math.cos(front.rotation.y) * 4.6, z: F.z - Math.sin(front.rotation.y) * 4.6, r: 1.4 });
  const gate = { x: F.x + facing.x * 4.2, z: F.z + facing.z * 4.2 };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Bayou Splash', { width: 5, height: 3.6, color: '#3f8a4a' });
  sign.position.set(gate.x - Math.cos(front.rotation.y) * 5.2, 0, gate.z + Math.sin(front.rotation.y) * 5.2);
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
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#3a5a3a'), 0, -0.2, 0);
  // Walls in soft stripes, a ceiling of pale blue with gold stars.
  // An evening sky all round, and mossy trees along the edges.
  for (const z of [-23, 23]) add(new THREE.BoxGeometry(70, 22, 0.4), flat('#e89a7a'), 0, 11, z);
  for (const x of [-35, 35]) add(new THREE.BoxGeometry(0.4, 22, 46), flat('#d88a8a'), x, 11, 0);
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#6a5a9a'), 0, 22, 0);
  for (let i = 0; i < 16; i += 1) {
    const x = -32 + (i % 8) * 9;
    const z = i < 8 ? -20 : 20;
    add(new THREE.CylinderGeometry(0.6, 1, 9, 8), flat('#6a4a3a'), x, 4.5, z);
    add(new THREE.SphereGeometry(3.4, 10, 8), flat('#4a7a4a'), x, 9.5, z).scale.y = 0.6;
    add(new THREE.ConeGeometry(1.6, 4, 6), flat('#8aa86a'), x + 1, 6.4, z + (i < 8 ? 1.5 : -1.5)).rotation.x = Math.PI; // hanging moss
  }
  // The canal: a ribbon of bright blue water along the path.
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y, z]) => new THREE.Vector3(R.x + x, R.y + 0.12 + y, R.z + z)), true, 'catmullrom', 0.5);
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
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#4a9ab0', emissive: '#2a6a7a', emissiveIntensity: 0.35, side: THREE.DoubleSide, fog: false })));
    // Wooden walls along the flume where it climbs and drops, and posts under it.
    const walls = [];
    for (let i = 0; i <= steps; i += 2) {
      frame((i / steps) * length);
      if (f.position.y < R.y + 0.6) continue;
      for (const side of [-1, 1]) {
        const p = f.position.clone().addScaledVector(f.right, side * 2.6);
        walls.push(p);
      }
    }
    const plankMat = new THREE.MeshLambertMaterial({ color: '#8a5a3a', fog: false });
    for (const p of walls) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, p.y - R.y + 0.8, 0.3), plankMat);
      post.position.set(p.x, (p.y + R.y + 0.8) / 2, p.z);
      room.add(post);
    }
  }

  // ---- six corners of the world, each with its own scenery and a group of dolls ----
  const corners = [];
  const CORNERS = ['frogs', 'frogs', 'frogs', 'frogs', 'frogs', 'frogs'];
  CORNERS.forEach((kind, i) => {
    // (the frogs live along the flat water, not on the lift hill or the drop)
    const s = START + 4 + ((i + 0.5) / CORNERS.length) * (length * 0.55);
    frame(s);
    const side = i % 2 ? 1 : -1;
    const at = f.position.clone().addScaledVector(f.right, side * 5.4);
    const x = at.x - R.x;
    const z = at.z - R.z;
    const lily = add(new THREE.CylinderGeometry(3.6, 3.6, 0.12, 20), flat('#2f6a5a'), x, 0.06, z);
    lily.receiveShadow = true;
    for (let k = 0; k < 3; k += 1) add(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 14), flat('#5fbf6a'), x + Math.cos(k * 2.1) * 2.2, 0.16, z + Math.sin(k * 2.1) * 2.2);
    add(new THREE.SphereGeometry(0.3, 10, 8), flat(['#ff9ac0', '#ffffff', '#ffe066'][i % 3]), x - 1.2, 0.35, z + 1.4);
    // The dolls, in a little ring at the front of the island.
    const dolls = [];
    for (let k = 0; k < 3; k += 1) {
      const doll = makeFrog(i * 3 + k);
      const a = -0.8 + (k / 2) * 1.6;
      doll.position.set(at.x + Math.sin(a) * 2.2 * -side, R.y + 0.15, at.z + Math.cos(a) * 2.2);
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
    const c = new THREE.Color(BRIGHT[i % BRIGHT.length]);
    twinkles.color.setXYZ(i, c.r, c.g, c.b);
    twinkles.size.setX(i, 1.4);
    twinkles.phase.setX(i, (i * 0.37) % 1);
  }
  inside.add(twinkles.points);

  // ---- music notes to catch ----
  const noteMat = new THREE.MeshBasicMaterial({ color: '#fff08a' });
  const notes = [];
  for (let i = 0; i < MAX_NOTES; i += 1) {
    const note = new THREE.Group();
    const bug = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), noteMat);
    note.add(bug);
    note.visible = false;
    inside.add(note);
    notes.push({ note, s: 0, side: 1, live: false, used: false });
  }
  const noteGlow = makeGlow(MAX_NOTES, { twinkle: 0.4, speed: 3, strength: 1 });
  notes.forEach((n, i) => {
    noteGlow.color.setXYZ(i, 1, 0.95, 0.45);
    noteGlow.size.setX(i, 0);
    noteGlow.phase.setX(i, i * 0.11);
  });
  inside.add(noteGlow.points);
  const setNote = (n, i, on) => {
    n.live = on;
    n.note.visible = on;
    noteGlow.size.setX(i, on ? 2.2 : 0);
    noteGlow.size.needsUpdate = true;
  };

  function layOut(level) {
    let s = START + 8;
    let side = 1;
    let count = 0;
    notes.forEach((n, i) => {
      n.used = i < level.notes && s < length * 0.62;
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
  const keeper = levelKeeper('omft.flume', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'fireflies and frogs' });
  const state = { s: START, speed: 0, lean: 0, points: 0, possible: 1, travelled: 0, done: false, caught: 0, auto: false };
  const place = (t) => {
    frame(state.s);
    boat.position.copy(f.position).addScaledVector(f.right, state.lean * 0.5);
    boat.position.y += Math.sin(t * 1.6) * 0.05;
    // Yaw, then the pitch of the slope (in YXZ order, so the yaw stays a plain turn round).
    state.yaw = Math.atan2(f.forward.x, f.forward.z);
    boat.rotation.set(-Math.asin(Math.max(-1, Math.min(1, f.forward.y))), state.yaw, Math.sin(t * 1.2) * 0.03 - state.lean * 0.05, 'YXZ');
  };
  place(0);
  const seat = new THREE.Vector3();
  const SEATS = [[-0.42, 1.1], [0.42, 1.1], [-0.42, -0.9], [0.42, -0.9]];

  return {
    id: 'flume',
    name: 'Bayou Splash',
    icon: '🐸',
    gate,
    exit: { x: gate.x + facing.x * 1.8, z: gate.z + facing.z * 1.8, yaw: Math.atan2(facing.x, facing.z) },
    teleports: true,
    seconds: 150,
    hint: 'Tap your wand at the frogs and they will sing! Lean to catch the fireflies. Then hold on for the big splash!',
    score: () => `🐸 ${state.points}`,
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
      wheel.rotation.x = -time * 0.6;
    },

    begin({ people }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: START, speed: 0, lean: 0, points: 0, travelled: 0, done: false, caught: 0, wasHigh: false });
      state.possible = layOut(level);
      place(0);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = length - 2;
      const left = total - state.travelled;
      let want = level.speed;
      // Up the lift hill slowly, then faster and faster down the drop.
      frame(state.s);
      const height = f.position.y - R.y;
      if (f.forward.y > 0.05) want = 2.2;
      else if (f.forward.y < -0.05) want = level.speed + (9.6 - height) * 1.6 + 4;
      if (state.travelled < 3) want = Math.min(want, 0.8 + state.travelled);
      // The big splash at the bottom.
      if (state.wasHigh && height < 0.4) {
        state.wasHigh = false;
        audio.splash(true);
        audio.whoosh();
        for (const side of [-1, 1]) burst(boat.position.x + f.right.x * side * 2, R.y + 0.4, boat.position.z + f.right.z * side * 2, 60, { speed: 6, size: 0.5, span: 1.2, up: 6, color: new THREE.Color('#d8f4ff') });
      }
      if (height > 7) state.wasHigh = true;
      if (left < 6) want = Math.max(0.5, left * 0.6);
      state.speed += (want - state.speed) * Math.min(1, dt * (want > state.speed ? 2.5 : 2));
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
      corners.forEach((corner) => {
        const gap = corner.s - here;
        if (!corner.sung && wave && gap > -5 && gap < 6) {
          corner.sung = true;
          corner.since = t;
          state.points += 2;
          sparks.size.setX(corner.i, 0);
          sparks.size.needsUpdate = true;
          // They sing a few notes of the music-box tune, one after another.
          TUNE.slice((corner.i * 3) % 8, ((corner.i * 3) % 8) + 6).forEach((step, k) => setTimeout(() => audio.chime(step % 12), k * 170));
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
        seat.set(side, 1.0 - 0.42 * s, back).applyEuler(boat.rotation).add(boat.position);
        person.root.position.copy(seat);
        person.heading = state.yaw;
        person.root.rotation.set(0, state.yaw, 0);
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
